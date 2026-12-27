"""Survivor endpoints. No sign-in. Report text is returned only for the secret key of the phone that sent it;
a case code and PIN show the status, and can open a text only while no phone holds a key for it."""

from datetime import timedelta
from hmac import compare_digest

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm.attributes import flag_modified

from ..deps import Db, limiter
from ..models import Contact, Faq, HelpCenter, Organization, Report, UiText
from ..realtime import hub
from ..schemas import (
    CaseCodeOut, EmergencyIn, Language, LookupIn, LookupOut, MistakeIn, OwnReport, PublicCenter, OwnReportEdit, OwnReportIn, OwnReportLink,
    PublicContact, PublicFaq, PublicSettings, ReportIn,
)
from ..security import decrypt, dummy_hash, encrypt, hash_owner_key, hash_pin, utcnow, verify_pin
from ..services import cases
from ..services import settings as system_settings
from .partner import emergency_out

router = APIRouter(prefix="/reports", tags=["survivor"])

MAX_FAILED_LOOKUPS = 5
LOOKUP_LOCK = timedelta(minutes=15)


@router.get("/app-settings")
@limiter.limit("60/minute")
async def app_settings(request: Request, db: Db) -> PublicSettings:
    """Also read by the dashboard's sign-in page, so nothing private belongs here."""
    return PublicSettings.model_validate(await system_settings.load(db))


@router.get("/contacts")
@limiter.limit("60/minute")
async def contacts(request: Request, db: Db) -> list[PublicContact]:
    rows = await db.scalars(
        select(Contact).join(Organization, Organization.id == Contact.organization_id)
        .where(Contact.is_active)
        .order_by(Organization.is_default.desc(), Contact.is_emergency_sms.desc(), Contact.label)
    )
    return [PublicContact.model_validate(r) for r in rows]


@router.get("/centers")
@limiter.limit("60/minute")
async def centers(request: Request, db: Db) -> list[PublicCenter]:
    """One Stop Centers. The phone works out the distance itself, so her place is not sent here."""
    rows = await db.scalars(select(HelpCenter).where(HelpCenter.is_active).order_by(HelpCenter.name))
    return [PublicCenter.model_validate(r) for r in rows]


@router.get("/faqs")
@limiter.limit("60/minute")
async def faqs(request: Request, db: Db, language: Language = "am") -> list[PublicFaq]:
    async def written_in(code: str) -> list[Faq]:
        return list(await db.scalars(
            select(Faq).where(Faq.is_active, Faq.language == code).order_by(Faq.question)))

    rows = await written_in(language)
    if not rows and language == "sid":
        rows = await written_in("am")
    return [PublicFaq.model_validate(r) for r in rows]


@router.get("/texts")
@limiter.limit("60/minute")
async def app_texts(request: Request, db: Db, language: Language = "sid") -> dict[str, str]:
    """The app's buttons and messages in Sidama. Anything missing stays Amharic in the app."""
    rows = await db.scalars(select(UiText).where(UiText.language == language))
    return {r.key: r.text for r in rows}


@router.post("", status_code=201)
@limiter.limit("20/hour")
async def submit(request: Request, body: ReportIn, db: Db) -> CaseCodeOut:
    report = Report(
        details_enc=encrypt(body.details), name_enc=encrypt(body.name or None),
        address_enc=encrypt(body.address), phone_enc=encrypt(body.phone),
        contact_note_enc=encrypt(body.contact_note or None),
        pin_hash=hash_pin(body.pin), language=body.language, client_ref=body.client_ref,
        owner_key_hash=hash_owner_key(body.owner_key) if body.owner_key else None,
    )
    try:
        report, is_new = await cases.create_report(db, report)
    except cases.NoDefaultOrganization as exc:
        raise HTTPException(503, "not_accepting_reports") from exc
    if is_new:
        if report.assigned_to:
            await hub.to_user(report.assigned_to, {
                "type": "case_assigned", "case_id": str(report.id), "case_code": report.case_code})
        else:
            await hub.to_all({"type": "refresh"})
    return CaseCodeOut(case_code=report.case_code)


@router.post("/emergency", status_code=201)
@limiter.limit("60/minute")
async def emergency(request: Request, body: EmergencyIn, db: Db) -> CaseCodeOut:
    has_place = body.latitude is not None and body.longitude is not None
    report = Report(
        latitude=body.latitude if has_place else None,
        longitude=body.longitude if has_place else None,
        location_accuracy_m=body.accuracy_m if has_place else None,
        location_is_last_known=body.is_last_known and has_place,
        pin_hash=hash_pin(body.pin) if body.pin else None, client_ref=body.client_ref,
    )
    try:
        report, is_new = await cases.create_emergency(db, report)
    except cases.NoDefaultOrganization as exc:
        raise HTTPException(503, "not_accepting_reports") from exc
    if is_new:
        await hub.to_all({"type": "emergency", "alert": emergency_out(report).model_dump(mode="json")})
    return CaseCodeOut(case_code=report.case_code)


@router.post("/emergency/mistake", status_code=204)
@limiter.limit("20/minute")
async def pressed_by_mistake(request: Request, body: MistakeIn, db: Db) -> None:
    """Stops the alarm. The case stays, because someone else may have made her press this."""
    report, is_new = await cases.pressed_by_mistake(db, body.client_ref)
    if report is None:
        raise HTTPException(404, "case_not_found")
    if is_new:
        await hub.to_all({"type": "emergency_mistake", "id": str(report.id), "case_code": report.case_code})


async def _by_pin(db, case_code: str, pin: str) -> Report:
    """The case for this code and PIN. A wrong code, a wrong PIN and a locked case all look the same."""
    not_found = HTTPException(404, "case_not_found")
    report = await _by_code(db, case_code)
    now = utcnow()
    locked = bool(report and report.lookup_locked_until and report.lookup_locked_until > now)
    ok = verify_pin(pin, report.pin_hash if report and report.pin_hash else dummy_hash())
    if report is None or report.pin_hash is None or locked:
        raise not_found
    # Bookkeeping must not look like case activity, so updated_at is kept as it was.
    if not ok:
        report.failed_lookups += 1
        if report.failed_lookups >= MAX_FAILED_LOOKUPS:
            report.failed_lookups = 0
            report.lookup_locked_until = now + LOOKUP_LOCK
        await _keep_updated_at(db, report)
        raise not_found
    if report.failed_lookups:
        report.failed_lookups = 0
        await _keep_updated_at(db, report)
    return report


@router.post("/lookup")
@limiter.limit("10/minute")
async def lookup(request: Request, body: LookupIn, db: Db) -> LookupOut:
    report = await _by_pin(db, body.case_code, body.pin)
    return LookupOut(case_code=report.case_code, status=report.status,
                     created_at=report.created_at, updated_at=report.updated_at)


async def _by_code(db, typed: str) -> Report | None:
    code = typed.upper().replace(" ", "")
    if not code.startswith("HW-"):
        code = "HW-" + code.removeprefix("HW")
    return await db.scalar(select(Report).where(Report.case_code == code).with_for_update())


async def _own_report(db, body: OwnReportIn) -> Report:
    report = await _by_code(db, body.case_code)
    # A wrong code, a wrong key and a report without a key all look the same.
    if (report is None or report.owner_key_hash is None
            or not compare_digest(report.owner_key_hash, hash_owner_key(body.owner_key))):
        raise HTTPException(404, "case_not_found")
    return report


def _own_out(report: Report) -> OwnReport:
    return OwnReport(
        case_code=report.case_code, status=report.status, created_at=report.created_at,
        updated_at=report.updated_at, details=decrypt(report.details_enc), name=decrypt(report.name_enc),
        address=decrypt(report.address_enc), phone=decrypt(report.phone_enc),
        contact_note=decrypt(report.contact_note_enc),
        can_edit=report.details_enc is not None and report.status not in cases.FINISHED)


@router.post("/mine")
@limiter.limit("30/minute")
async def open_own(request: Request, body: OwnReportIn, db: Db) -> OwnReport:
    return _own_out(await _own_report(db, body))


@router.post("/mine/link")
@limiter.limit("10/minute")
async def link_own(request: Request, body: OwnReportLink, db: Db) -> OwnReport:
    """Gives a report that has no key yet the key of her phone: one sent by an older version of the app.
    Once a report has a key, a code and PIN can never open its text."""
    report = await _by_pin(db, body.case_code, body.pin)
    if report.owner_key_hash is not None:
        raise HTTPException(409, "has_key")
    report.owner_key_hash = hash_owner_key(body.owner_key)
    await _keep_updated_at(db, report)
    return _own_out(report)


@router.post("/mine/edit")
@limiter.limit("20/minute")
async def edit_own(request: Request, body: OwnReportEdit, db: Db) -> OwnReport:
    report = await _own_report(db, body)
    if report.details_enc is None or report.status in cases.FINISHED:
        raise HTTPException(409, "edit_closed")
    if await cases.edit_own_report(db, report, body.model_dump(include=set(cases.EDITABLE))):
        await db.refresh(report)
        await hub.to_all({"type": "refresh"})
        # The caseworker may have read the earlier words already.
        if report.assigned_to:
            await hub.to_user(report.assigned_to, {
                "type": "case_edited", "case_id": str(report.id), "case_code": report.case_code})
    return _own_out(report)


async def _keep_updated_at(db, report: Report) -> None:
    flag_modified(report, "updated_at")
    await db.commit()
