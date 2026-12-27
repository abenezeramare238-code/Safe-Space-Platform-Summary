"""Caseworker endpoints. Every query is filtered by the caller's organization_id."""

import uuid
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import func, select
from sqlalchemy.orm import aliased

from ..deps import Db, Partner
from ..models import Announcement, AnnouncementRecipient, CaseHistory, Report, StaffUser
from ..realtime import hub
from ..schemas import (
    CaseDetail, CaseRow, Coworker, EmergencyOut, EscalateIn, HistoryRow, MyAnnouncement, PartnerSummary, Status, StatusIn,
)
from ..security import decrypt, utcnow
from ..services import alarm, cases
from ..services import settings as system_settings

router = APIRouter(prefix="/partner", tags=["partner"])
Assignee = aliased(StaffUser)


def emergency_out(r: Report) -> EmergencyOut:
    has_place = r.latitude is not None and r.longitude is not None
    return EmergencyOut(
        id=r.id, case_code=r.case_code, latitude=r.latitude, longitude=r.longitude,
        accuracy_m=r.location_accuracy_m, is_last_known=r.location_is_last_known,
        map_url=f"https://www.google.com/maps?q={r.latitude},{r.longitude}" if has_place else None,
        created_at=r.created_at,
    )


async def _own_case(db: Db, user: StaffUser, case_id: uuid.UUID, *, lock: bool = False) -> Report:
    """A case in another organization answers 404, the same as one that does not exist."""
    query = select(Report).where(Report.id == case_id, Report.organization_id == user.organization_id)
    report = await db.scalar(query.with_for_update() if lock else query)
    if report is None:
        raise HTTPException(404, "case_not_found")
    return report


def _answered_first(report: Report) -> None:
    """A ringing alarm is answered with "I am responding" before anything else."""
    if report.is_emergency and report.acknowledged_at is None and report.mistake_at is None:
        raise HTTPException(409, "acknowledge_the_alert_first")


def _row(report: Report, assigned_name: str | None, waiting_hours: int) -> dict:
    return dict(
        id=report.id, case_code=report.case_code, status=report.status,
        is_emergency=report.is_emergency, by_mistake=report.mistake_at is not None, assigned_to=report.assigned_to,
        assigned_name=assigned_name, created_at=report.created_at, updated_at=report.updated_at,
        waiting_too_long=report.status == "New"
        and report.created_at < utcnow() - timedelta(hours=waiting_hours),
    )


@router.get("/summary")
async def summary(user: Partner, db: Db) -> PartnerSummary:
    open_ = Report.status != "Closed"
    mine = Report.assigned_to == user.id
    row = (await db.execute(select(
        func.count().filter(mine, Report.status == "New"),
        func.count().filter(mine, open_),
        func.count().filter(Report.assigned_to.is_(None), open_),
        func.count().filter(open_),
    ).where(Report.organization_id == user.organization_id))).one()
    sound = (await system_settings.load(db)).alarm_sound
    audio = await alarm.info(db) if sound == "custom" else None
    return PartnerSummary(my_new=row[0], my_open=row[1], unassigned=row[2], organization_open=row[3],
                          alarm_sound=sound, alarm_version=audio.version if audio else None)


@router.get("/alarm-audio")
async def alarm_audio(user: Partner, db: Db) -> Response:
    return await alarm.download(db)


@router.get("/announcements")
async def my_announcements(user: Partner, db: Db) -> list[MyAnnouncement]:
    rows = await db.execute(
        select(Announcement, AnnouncementRecipient.read_at)
        .join(AnnouncementRecipient, AnnouncementRecipient.announcement_id == Announcement.id)
        .where(AnnouncementRecipient.user_id == user.id)
        .order_by(Announcement.created_at.desc()).limit(50))
    return [MyAnnouncement(id=a.id, title=a.title, text=a.text, created_at=a.created_at, read_at=read_at)
            for a, read_at in rows]


@router.post("/announcements/{announcement_id}/read", status_code=204)
async def read_announcement(announcement_id: uuid.UUID, user: Partner, db: Db) -> None:
    mine = await db.get(AnnouncementRecipient, (announcement_id, user.id))
    if mine is None:
        raise HTTPException(404, "not_found")
    if mine.read_at is None:
        mine.read_at = utcnow()
        await db.commit()


@router.get("/cases")
async def list_cases(
    user: Partner, db: Db, view: Literal["mine", "unassigned", "all"] = "mine",
    status: Status | None = None, closed: bool = False,
) -> list[CaseRow]:
    """Work in progress, or with `closed` the finished cases for the History page."""
    query = (
        select(Report, Assignee.name).outerjoin(Assignee, Assignee.id == Report.assigned_to)
        .where(Report.organization_id == user.organization_id,
               Report.status == "Closed" if closed else Report.status != "Closed")
        .order_by((Report.updated_at if closed else Report.created_at).desc()).limit(500)
    )
    if view == "mine":
        query = query.where(Report.assigned_to == user.id)
    elif view == "unassigned":
        query = query.where(Report.assigned_to.is_(None))
    if status:
        query = query.where(Report.status == status)
    hours = (await system_settings.load(db)).waiting_hours
    return [CaseRow(**_row(r, name, hours)) for r, name in (await db.execute(query)).all()]


async def _detail(db: Db, report: Report) -> CaseDetail:
    name = await db.scalar(select(StaffUser.name).where(StaffUser.id == report.assigned_to))
    history = (await db.execute(
        select(CaseHistory, StaffUser.name).outerjoin(StaffUser, StaffUser.id == CaseHistory.actor_id)
        .where(CaseHistory.report_id == report.id).order_by(CaseHistory.created_at)
    )).all()
    hours = (await system_settings.load(db)).waiting_hours
    return CaseDetail(
        **_row(report, name, hours),
        details=decrypt(report.details_enc), name=decrypt(report.name_enc),
        address=decrypt(report.address_enc), phone=decrypt(report.phone_enc),
        contact_note=decrypt(report.contact_note_enc), language=report.language,
        latitude=report.latitude, longitude=report.longitude,
        location_accuracy_m=report.location_accuracy_m,
        location_is_last_known=report.location_is_last_known, acknowledged_at=report.acknowledged_at,
        history=[HistoryRow(id=h.id, action=h.action, actor_name=actor, from_status=h.from_status,
                            to_status=h.to_status, reason=decrypt(h.reason), created_at=h.created_at)
                 for h, actor in history],
    )


@router.get("/cases/{case_id}")
async def get_case(case_id: uuid.UUID, user: Partner, db: Db) -> CaseDetail:
    return await _detail(db, await _own_case(db, user, case_id))


@router.post("/cases/{case_id}/status")
async def set_status(case_id: uuid.UUID, body: StatusIn, user: Partner, db: Db) -> CaseDetail:
    report = await _own_case(db, user, case_id, lock=True)
    _answered_first(report)
    if report.status == body.status:
        raise HTTPException(409, "status_unchanged")
    cases.log_event(db, report, "status", actor=user, from_status=report.status,
                    to_status=body.status, reason=body.note)
    report.status = body.status
    await db.commit()
    await db.refresh(report)
    await hub.to_all({"type": "refresh"})
    return await _detail(db, report)


@router.post("/cases/{case_id}/claim")
async def claim(case_id: uuid.UUID, user: Partner, db: Db) -> CaseDetail:
    report = await _own_case(db, user, case_id, lock=True)
    _answered_first(report)
    if report.assigned_to is not None:
        raise HTTPException(409, "already_assigned")
    report.assigned_to = user.id
    cases.log_event(db, report, "claimed", actor=user, reason=f"Taken by {user.name}")
    await db.commit()
    await db.refresh(report)
    await hub.to_all({"type": "refresh"})
    return await _detail(db, report)


@router.get("/coworkers")
async def coworkers(user: Partner, db: Db) -> list[Coworker]:
    rows = await db.scalars(
        select(StaffUser).where(
            StaffUser.organization_id == user.organization_id, StaffUser.role == "partner",
            StaffUser.is_active, StaffUser.profile_completed, StaffUser.id != user.id,
        ).order_by(StaffUser.name))
    return [Coworker.model_validate(r) for r in rows]


@router.post("/cases/{case_id}/escalate")
async def escalate(case_id: uuid.UUID, body: EscalateIn, user: Partner, db: Db) -> CaseDetail:
    report = await _own_case(db, user, case_id, lock=True)
    _answered_first(report)
    target = await db.get(StaffUser, body.to_user_id)
    if (target is None or target.organization_id != user.organization_id
            or target.role != "partner" or not target.is_active or not target.profile_completed):
        raise HTTPException(422, "not_a_coworker")
    if target.id == report.assigned_to:
        raise HTTPException(409, "already_assigned")
    report.assigned_to = target.id
    cases.log_event(db, report, "escalated", actor=user, reason=f"To {target.name}: {body.reason}")
    await db.commit()
    await db.refresh(report)
    await hub.to_user(target.id, {
        "type": "case_assigned", "case_id": str(report.id), "case_code": report.case_code})
    return await _detail(db, report)


@router.get("/emergencies")
async def emergencies(user: Partner, db: Db) -> list[EmergencyOut]:
    """Open alarms go to every caseworker in every organization: place and time only."""
    rows = await db.scalars(
        select(Report).where(Report.is_emergency, Report.acknowledged_at.is_(None), Report.mistake_at.is_(None))
        .order_by(Report.created_at))
    return [emergency_out(r) for r in rows]


@router.post("/emergencies/{case_id}/acknowledge")
async def acknowledge(case_id: uuid.UUID, user: Partner, db: Db) -> CaseDetail:
    report = await cases.acknowledge(db, case_id, user)
    if report is None:
        raise HTTPException(409, "already_acknowledged")
    await hub.to_all({"type": "emergency_acknowledged", "id": str(report.id)})
    return await _detail(db, report)


@router.post("/cases/{case_id}/cancel-alert")
async def cancel_alert(case_id: uuid.UUID, user: Partner, db: Db) -> CaseDetail:
    """Only for an alert that she herself called a mistake."""
    report = await _own_case(db, user, case_id, lock=True)
    if report.mistake_at is None or report.status == "Closed":
        raise HTTPException(409, "not_a_mistake")
    await cases.cancel_alert(db, report, user)
    await db.refresh(report)
    await hub.to_all({"type": "refresh"})
    return await _detail(db, report)
