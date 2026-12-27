"""Admin endpoints. Reports are only ever counted here; no query selects a survivor field."""

import asyncio
import uuid
from datetime import timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import Date, cast, delete, func, or_, select, text

from ..config import get_settings
from ..deps import Admin, Db, admin_only, limiter
from ..models import (
    STATUSES, AlarmAudio, Announcement, AnnouncementRecipient, CaseHistory, Contact, Faq, HelpCenter, Invitation, KnowledgeBaseEntry, Organization, Report,
    StaffUser, UiText,
)
from ..realtime import hub
from ..schemas import (
    AiCheck, AlarmAudioOut, AnalyticsOut, AnnouncementIn, CenterIn, CenterOut, ContactIn, ContactOut, FaqIn, FaqOut, InvitationCreated, InvitationOut, InviteIn,
    KnowledgeImport, KnowledgeIn, KnowledgeOut, PartnerOut, PartnerUpdate, Reader, SentAnnouncement, SettingsIn, SettingsOut,
    TextIn, TextRow, TextsOut, TimeCount, WorkerCount,
)
from ..security import hash_password, utcnow
from ..services import alarm, cases, invitations, pdf, translations
from ..services import settings as system_settings

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(admin_only)])


async def _get(db: Db, model: type, item_id: uuid.UUID) -> Any:
    item = await db.get(model, item_id)
    if item is None:
        raise HTTPException(404, "not_found")
    return item


def _apply(item: Any, body: Any) -> None:
    for key, value in body.model_dump().items():
        setattr(item, key, value)


async def _home(db: Db) -> uuid.UUID:
    """The one organization that everything belongs to."""
    organization_id = await db.scalar(select(Organization.id).where(Organization.is_default))
    if organization_id is None:
        raise HTTPException(503, "no_organization")
    return organization_id


# ---- analytics ----------------------------------------------------------
def _median(value: Any) -> Any:
    return func.percentile_cont(0.5).within_group(value)


@router.get("/analytics")
async def analytics(db: Db, days: Literal["7", "30", "90"] = "30") -> AnalyticsOut:
    """`days` is the period of the success measures at the end."""
    now = utcnow()
    since = now - timedelta(days=int(days))
    late = now - timedelta(hours=(await system_settings.load(db)).waiting_hours)
    totals = (await db.execute(select(
        func.count(),
        func.count().filter(Report.assigned_to.is_(None), Report.status != "Closed"),
        func.count().filter(Report.status == "New", Report.created_at < late),
        func.count().filter(Report.created_at >= now - timedelta(days=7)),
        func.count().filter(Report.created_at >= now - timedelta(days=30)),
        func.count().filter(Report.is_emergency),
        func.count().filter(Report.is_emergency, Report.acknowledged_at.is_(None), Report.mistake_at.is_(None)),
        func.count().filter(Report.created_at >= since, Report.status.in_(("Closed", "Referred"))),
        func.count().filter(Report.created_at >= since),
    ).select_from(Report))).one()
    grouped = await db.execute(select(Report.status, func.count()).group_by(Report.status))
    by_status = dict.fromkeys(STATUSES, 0) | {status: count for status, count in grouped}
    workers = await db.scalar(select(func.count()).select_from(StaffUser).where(
        StaffUser.role == "partner", StaffUser.is_active, StaffUser.profile_completed))

    # An alert older than five minutes with no answer counts as a miss, not as missing data.
    wait = func.extract("epoch", Report.acknowledged_at - Report.created_at)
    judged = or_(Report.acknowledged_at.is_not(None), Report.created_at < now - timedelta(minutes=5))
    alerts = (await db.execute(select(
        _median(wait), func.count().filter(judged), func.count().filter(wait <= 300),
    ).where(Report.is_emergency, Report.mistake_at.is_(None), Report.created_at >= since))).one()

    # From a normal report arriving to the first thing any caseworker does with it.
    first = (select(CaseHistory.report_id, func.min(CaseHistory.created_at).label("at"))
             .where(CaseHistory.actor_id.is_not(None)).group_by(CaseHistory.report_id).subquery())
    action = await db.scalar(
        select(_median(func.extract("epoch", first.c.at - Report.created_at)))
        .join(first, first.c.report_id == Report.id)
        .where(Report.is_emergency.is_(False), Report.created_at >= since))
    # Days as people in Hawassa count them. Thirteen weeks are easier to read than ninety days.
    unit, step, count = ("week", 7, 13) if days == "90" else ("day", 1, int(days))
    local = func.timezone(text("interval '3 hours'"), Report.created_at)
    today = (now + pdf.HAWASSA).date()
    last = today - timedelta(days=today.weekday()) if unit == "week" else today
    starts = [last - timedelta(days=step * i) for i in reversed(range(count))]
    bucket = cast(func.date_trunc(text(f"'{unit}'"), local), Date).label("bucket")
    counted = {row[0]: (row[1], row[2]) for row in await db.execute(
        select(bucket, func.count().filter(Report.is_emergency.is_(False)), func.count().filter(Report.is_emergency))
        .where(Report.created_at >= now - timedelta(days=step * (count + 1))).group_by(text("bucket")))}

    per_worker = await db.execute(
        select(StaffUser.name,
               func.count(Report.id).filter(Report.status.not_in(cases.FINISHED)).label("open"),
               func.count(Report.id).filter(Report.status.in_(cases.FINISHED)))
        .outerjoin(Report, Report.assigned_to == StaffUser.id)
        .where(StaffUser.role == "partner", StaffUser.is_active, StaffUser.profile_completed)
        .group_by(StaffUser.id).order_by(text("open DESC"), StaffUser.name))
    return AnalyticsOut(
        timeline=[TimeCount(start=s, written=counted.get(s, (0, 0))[0], emergencies=counted.get(s, (0, 0))[1])
                  for s in starts],
        caseworkers=[WorkerCount(name=name, open=open_, finished=finished) for name, open_, finished in per_worker],
        total=totals[0], by_status=by_status, unassigned=totals[1], waiting_too_long=totals[2],
        created_last_7_days=totals[3], created_last_30_days=totals[4], active_caseworkers=workers,
        emergencies_total=totals[5], emergencies_unacknowledged=totals[6],
        median_emergency_response_minutes=None if alerts[0] is None else round(float(alerts[0]) / 60, 1),
        emergencies_answered_in_5_minutes_percent=round(100 * alerts[2] / alerts[1], 1) if alerts[1] else None,
        median_first_action_hours=None if action is None else round(max(0.0, float(action)) / 3600, 1),
        closed_or_referred_percent=round(100 * totals[7] / totals[8], 1) if totals[8] else None,
    )


@router.get("/analytics/report.pdf")
@limiter.limit("20/minute")
async def analytics_pdf(request: Request, db: Db, days: Literal["7", "30", "90"] = "30") -> Response:
    """The Overview as a document. It holds counts only, like the page itself."""
    data = await analytics(db, days)
    name = (await system_settings.load(db)).platform_name
    content = await asyncio.to_thread(pdf.overview, data, name, int(days), utcnow())
    return Response(content, media_type="application/pdf", headers={
        "Content-Disposition": f'attachment; filename="overview-{utcnow():%Y-%m-%d}.pdf"'})


# ---- announcements ------------------------------------------------------
def _reachable() -> Any:
    return select(StaffUser).where(
        StaffUser.role == "partner", StaffUser.is_active, StaffUser.deleted_at.is_(None))


@router.get("/announcements")
async def list_announcements(db: Db) -> list[SentAnnouncement]:
    sent = list(await db.scalars(select(Announcement).order_by(Announcement.created_at.desc()).limit(200)))
    readers: dict[uuid.UUID, list[Reader]] = {a.id: [] for a in sent}
    for announcement_id, name, read_at in await db.execute(
            select(AnnouncementRecipient.announcement_id, StaffUser.name, AnnouncementRecipient.read_at)
            .join(StaffUser, StaffUser.id == AnnouncementRecipient.user_id)
            .where(AnnouncementRecipient.announcement_id.in_(readers)).order_by(StaffUser.name)):
        readers[announcement_id].append(Reader(name=name, read_at=read_at))
    return [SentAnnouncement(id=a.id, title=a.title, text=a.text, to_all=a.to_all, created_at=a.created_at,
                             readers=readers[a.id]) for a in sent]


@router.post("/announcements", status_code=201)
@limiter.limit("30/minute")
async def announce(request: Request, body: AnnouncementIn, db: Db) -> dict[str, int]:
    query = _reachable()
    if body.to is not None:
        query = query.where(StaffUser.id.in_(body.to))
    users = [u.id for u in await db.scalars(query)]
    if body.to is not None and len(users) != len(set(body.to)):
        raise HTTPException(409, "not_a_coworker")
    if not users:
        raise HTTPException(409, "nobody_to_reach")
    announcement = Announcement(title=body.title, text=body.text, to_all=body.to is None)
    db.add(announcement)
    await db.flush()
    db.add_all(AnnouncementRecipient(announcement_id=announcement.id, user_id=u) for u in users)
    await db.commit()
    for user_id in users:
        await hub.to_user(user_id, {"type": "announcement"})
    return {"sent_to": len(users)}


@router.delete("/announcements/{announcement_id}", status_code=204)
async def delete_announcement(announcement_id: uuid.UUID, db: Db) -> None:
    await db.delete(await _get(db, Announcement, announcement_id))
    await db.commit()
    await hub.to_all({"type": "announcement"})


# ---- settings -----------------------------------------------------------
async def _settings_out(db: Db, row: Any) -> SettingsOut:
    out = SettingsOut.model_validate(row)
    audio = await alarm.info(db)
    out.alarm_audio_name = audio.name if audio else None
    out.email_ready = get_settings().email_ready
    out.advisor_ready = bool(get_settings().addis_api_key)
    return out


@router.get("/settings")
async def read_settings(db: Db) -> SettingsOut:
    return await _settings_out(db, await system_settings.load(db))


@router.put("/settings")
async def change_settings(body: SettingsIn, db: Db) -> SettingsOut:
    row = await system_settings.load(db)
    if body.alarm_sound == "custom" and await alarm.info(db) is None:
        raise HTTPException(409, "upload_an_alarm_first")
    _apply(row, body)
    await db.commit()
    # Open dashboards take the new alarm sound now, not at the next look.
    await hub.to_all({"type": "refresh"})
    return await _settings_out(db, row)


@router.put("/settings/alarm-audio")
@limiter.limit("20/minute")
async def upload_alarm(request: Request, db: Db, name: Annotated[str, Query(max_length=300)] = "") -> AlarmAudioOut:
    """The raw file in the body. The dashboard has already checked that a browser can play it."""
    data = await alarm.read_body(request)
    row = await alarm.info(db) or AlarmAudio(id=1)
    row.name, row.data, row.version = name.strip()[:120] or "Audio file", data, uuid.uuid4()
    db.add(row)
    await db.commit()
    await hub.to_all({"type": "refresh"})
    return AlarmAudioOut(name=row.name)


@router.get("/settings/alarm-audio")
async def listen_to_alarm(db: Db) -> Response:
    return await alarm.download(db)


@router.post("/settings/test-ai")
@limiter.limit("6/minute")
async def test_ai(request: Request, db: Db) -> list[AiCheck]:
    """Why does voice or chat not work? Runs each Addis AI service once and says."""
    await db.close()
    return [AiCheck(**r) for r in await request.app.state.addis.self_test()]


# ---- the app's Sidama texts ----------------------------------------------
@router.get("/texts")
async def list_texts(db: Db) -> TextsOut:
    saved = {r.key: r for r in await db.scalars(select(UiText).where(UiText.language == "sid"))}
    return TextsOut(working=translations.working(), rows=[
        TextRow(key=s["key"], amharic=s["am"], english=s["en"],
                text=saved[s["key"]].text if s["key"] in saved else None,
                checked=s["key"] in saved and saved[s["key"]].checked)
        for s in translations.SOURCES])


@router.post("/texts/translate", status_code=202)
@limiter.limit("6/minute")
async def translate_texts(request: Request) -> dict[str, bool]:
    if not get_settings().addis_api_key:
        raise HTTPException(409, "advisor_not_set_up")
    translations.start(request.app.state.addis)
    return {"working": translations.working()}


@router.put("/texts/{key}")
async def save_text(key: str, body: TextIn, db: Db) -> dict[str, str]:
    if key not in translations.KEYS:
        raise HTTPException(404, "not_found")
    row = await db.scalar(select(UiText).where(UiText.language == "sid", UiText.key == key))
    if row is None:
        row = UiText(language="sid", key=key)
        db.add(row)
    row.text, row.checked = body.text, body.checked
    await db.commit()
    return {"key": key}


# ---- caseworker invitations and accounts --------------------------------
@router.get("/invitations")
async def list_invitations(db: Db) -> list[InvitationOut]:
    """Open and expired ones. An accepted invitation has become an account."""
    rows = await db.scalars(select(Invitation).where(Invitation.accepted_at.is_(None))
                            .order_by(Invitation.created_at.desc()))
    return [InvitationOut.model_validate(r) for r in rows]


@router.post("/invitations", status_code=201)
async def invite(body: InviteIn, admin: Admin, db: Db) -> InvitationCreated:
    email = body.email.lower()
    if await db.scalar(select(StaffUser.id).where(StaffUser.email == email)):
        raise HTTPException(409, "email_already_used")
    await _home(db)
    invitation, link = await invitations.create(db, admin, email, body.expires_in_days)
    name = (await system_settings.load(db)).platform_name
    emailed = await invitations.email_link(invitation, link, name)
    return InvitationCreated(**InvitationOut.model_validate(invitation).model_dump(), link=link, emailed=emailed)


@router.delete("/invitations/{item_id}", status_code=204)
async def cancel_invitation(item_id: uuid.UUID, db: Db) -> None:
    invitation = await _get(db, Invitation, item_id)
    if invitation.accepted_at:
        raise HTTPException(409, "already_accepted")
    await db.delete(invitation)
    await db.commit()


@router.get("/partners")
async def list_partners(db: Db) -> list[PartnerOut]:
    rows = await db.scalars(select(StaffUser).where(
        StaffUser.role == "partner", StaffUser.deleted_at.is_(None)).order_by(StaffUser.name))
    return [PartnerOut.model_validate(r) for r in rows]


async def _partner(db: Db, user_id: uuid.UUID) -> StaffUser:
    user = await _get(db, StaffUser, user_id)
    if user.role != "partner" or user.deleted_at:
        raise HTTPException(404, "not_found")
    return user


@router.patch("/partners/{user_id}")
async def update_partner(user_id: uuid.UUID, body: PartnerUpdate, db: Db) -> PartnerOut:
    user = await _partner(db, user_id)
    if body.temporary_password:
        user.password_hash = hash_password(body.temporary_password)
        user.must_change_password = True
        user.token_version += 1
    if body.is_active is not None and body.is_active != user.is_active:
        user.is_active = body.is_active
        if not body.is_active:
            user.token_version += 1
            await cases.release_cases(db, user)
    await db.commit()
    if body.temporary_password or body.is_active is False:
        await hub.drop(user.id)
        await hub.to_all({"type": "refresh"})
    return PartnerOut.model_validate(user)


@router.delete("/partners/{user_id}", status_code=204)
async def delete_partner(user_id: uuid.UUID, db: Db) -> None:
    user = await _partner(db, user_id)
    await cases.delete_worker(db, user)
    await db.commit()
    await hub.drop(user.id)
    await hub.to_all({"type": "refresh"})


# ---- contacts -----------------------------------------------------------
@router.get("/contacts")
async def list_contacts(db: Db) -> list[ContactOut]:
    return [ContactOut.model_validate(r) for r in await db.scalars(select(Contact).order_by(Contact.label))]


def _check_contact(body: ContactIn) -> None:
    if not body.phone and not body.telegram:
        raise HTTPException(422, "phone_or_telegram_required")
    if body.is_emergency_sms and not body.phone:
        raise HTTPException(422, "emergency_sms_needs_a_phone")


@router.post("/contacts", status_code=201)
async def create_contact(body: ContactIn, db: Db) -> ContactOut:
    _check_contact(body)
    item = Contact(organization_id=await _home(db), **body.model_dump())
    db.add(item)
    await db.commit()
    return ContactOut.model_validate(item)


@router.put("/contacts/{item_id}")
async def update_contact(item_id: uuid.UUID, body: ContactIn, db: Db) -> ContactOut:
    _check_contact(body)
    item = await _get(db, Contact, item_id)
    _apply(item, body)
    await db.commit()
    return ContactOut.model_validate(item)


@router.delete("/contacts/{item_id}", status_code=204)
async def delete_contact(item_id: uuid.UUID, db: Db) -> None:
    await db.delete(await _get(db, Contact, item_id))
    await db.commit()


# ---- One Stop Centers ---------------------------------------------------
def _center(item: HelpCenter, body: CenterIn) -> HelpCenter:
    data = body.model_dump()
    place = data.pop("coordinates")
    data["latitude"], data["longitude"] = map(float, place.split(",")) if place else (None, None)
    for key, value in data.items():
        setattr(item, key, value)
    return item


@router.get("/centers")
async def list_centers(db: Db) -> list[CenterOut]:
    return [CenterOut.model_validate(r) for r in await db.scalars(select(HelpCenter).order_by(HelpCenter.name))]


@router.post("/centers", status_code=201)
async def create_center(body: CenterIn, db: Db) -> CenterOut:
    item = _center(HelpCenter(), body)
    db.add(item)
    await db.commit()
    return CenterOut.model_validate(item)


@router.put("/centers/{item_id}")
async def update_center(item_id: uuid.UUID, body: CenterIn, db: Db) -> CenterOut:
    item = _center(await _get(db, HelpCenter, item_id), body)
    await db.commit()
    return CenterOut.model_validate(item)


@router.delete("/centers/{item_id}", status_code=204)
async def delete_center(item_id: uuid.UUID, db: Db) -> None:
    await db.delete(await _get(db, HelpCenter, item_id))
    await db.commit()


# ---- FAQs ---------------------------------------------------------------
@router.get("/faqs")
async def list_faqs(db: Db) -> list[FaqOut]:
    return [FaqOut.model_validate(r)
            for r in await db.scalars(select(Faq).order_by(Faq.language, Faq.question))]


@router.post("/faqs", status_code=201)
async def create_faq(body: FaqIn, db: Db) -> FaqOut:
    item = Faq(**body.model_dump())
    db.add(item)
    await db.commit()
    return FaqOut.model_validate(item)


@router.put("/faqs/{item_id}")
async def update_faq(item_id: uuid.UUID, body: FaqIn, db: Db) -> FaqOut:
    item = await _get(db, Faq, item_id)
    _apply(item, body)
    await db.commit()
    return FaqOut.model_validate(item)


@router.delete("/faqs/{item_id}", status_code=204)
async def delete_faq(item_id: uuid.UUID, db: Db) -> None:
    await db.delete(await _get(db, Faq, item_id))
    await db.commit()


# ---- knowledge base -----------------------------------------------------
@router.get("/knowledge-base")
async def list_knowledge(db: Db) -> list[KnowledgeOut]:
    return [KnowledgeOut.model_validate(r) for r in await db.scalars(
        select(KnowledgeBaseEntry).order_by(
            KnowledgeBaseEntry.category, KnowledgeBaseEntry.language, KnowledgeBaseEntry.title))]


@router.post("/knowledge-base", status_code=201)
async def create_knowledge(body: KnowledgeIn, db: Db) -> KnowledgeOut:
    item = KnowledgeBaseEntry(**body.model_dump())
    db.add(item)
    await db.commit()
    return KnowledgeOut.model_validate(item)


@router.post("/knowledge-base/import")
async def import_knowledge(body: KnowledgeImport, db: Db) -> dict[str, int]:
    if body.replace:
        await db.execute(delete(KnowledgeBaseEntry))
    db.add_all(KnowledgeBaseEntry(**e.model_dump()) for e in body.entries)
    await db.commit()
    return {"imported": len(body.entries)}


@router.put("/knowledge-base/{item_id}")
async def update_knowledge(item_id: uuid.UUID, body: KnowledgeIn, db: Db) -> KnowledgeOut:
    item = await _get(db, KnowledgeBaseEntry, item_id)
    _apply(item, body)
    await db.commit()
    return KnowledgeOut.model_validate(item)


@router.delete("/knowledge-base/{item_id}", status_code=204)
async def delete_knowledge(item_id: uuid.UUID, db: Db) -> None:
    await db.delete(await _get(db, KnowledgeBaseEntry, item_id))
    await db.commit()
