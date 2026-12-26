"""Survivor endpoints. No sign-in, and nothing here ever returns report text."""

from datetime import timedelta

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm.attributes import flag_modified

from ..deps import Db, limiter
from ..models import Contact, Faq, Organization, Report, UiText
from ..realtime import hub
from ..schemas import (
    CaseCodeOut, EmergencyIn, Language, LookupIn, LookupOut, PublicContact, PublicFaq,
    PublicSettings, ReportIn,
)
from ..security import dummy_hash, encrypt, hash_pin, utcnow, verify_pin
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


@router.post("/lookup")
@limiter.limit("10/minute")
async def lookup(request: Request, body: LookupIn, db: Db) -> LookupOut:
    # A wrong code, a wrong PIN and a locked case all look the same from outside.
    not_found = HTTPException(404, "case_not_found")
    code = body.case_code.upper().replace(" ", "")
    if not code.startswith("HW-"):
        code = "HW-" + code.removeprefix("HW")
    report = await db.scalar(select(Report).where(Report.case_code == code).with_for_update())
    now = utcnow()
    locked = bool(report and report.lookup_locked_until and report.lookup_locked_until > now)
    ok = verify_pin(body.pin, report.pin_hash if report and report.pin_hash else dummy_hash())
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
    return LookupOut(case_code=report.case_code, status=report.status,
                     created_at=report.created_at, updated_at=report.updated_at)


async def _keep_updated_at(db, report: Report) -> None:
    flag_modified(report, "updated_at")
    await db.commit()
