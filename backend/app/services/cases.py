"""Creating, assigning and changing cases. Every change is written to case_history."""

import uuid

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import CaseHistory, Organization, Report, StaffUser
from ..security import decrypt, encrypt, new_case_code, utcnow


class NoDefaultOrganization(Exception):
    pass


def log_event(
    db: AsyncSession, report: Report, action: str, *, actor: StaffUser | None = None,
    from_status: str | None = None, to_status: str | None = None, reason: str | None = None,
) -> None:
    db.add(CaseHistory(
        report_id=report.id, actor_id=actor.id if actor else None, action=action,
        from_status=from_status, to_status=to_status, reason=encrypt(reason or None),
    ))


async def _default_organization(db: AsyncSession, *, lock: bool) -> Organization:
    query = select(Organization).where(Organization.is_default)
    organization = await db.scalar(query.with_for_update(key_share=True) if lock else query)
    if organization is None:
        raise NoDefaultOrganization
    return organization


async def next_caseworker(db: AsyncSession, organization_id: uuid.UUID) -> StaffUser | None:
    """Whoever was assigned longest ago. The caller must hold the organization row lock."""
    return await db.scalar(
        select(StaffUser)
        .where(StaffUser.organization_id == organization_id, StaffUser.role == "partner",
               StaffUser.is_active, StaffUser.profile_completed)
        .order_by(StaffUser.last_assigned_at.asc().nulls_first(), StaffUser.id)
        .limit(1)
    )


async def _add_with_code(db: AsyncSession, report: Report) -> Report | None:
    """Insert with a fresh code. Returns the earlier report if this was a retry."""
    for _ in range(12):
        report.case_code = new_case_code()
        try:
            async with db.begin_nested():
                db.add(report)
                await db.flush()
            return None
        except IntegrityError:
            if report.client_ref:
                earlier = await db.scalar(
                    select(Report).where(Report.client_ref == report.client_ref))
                if earlier:
                    return earlier
    raise RuntimeError("could not find a free case code")


async def create_report(db: AsyncSession, report: Report) -> tuple[Report, bool]:
    """Store a report and assign it round-robin. Returns (report, is_new)."""
    # The row lock makes simultaneous reports take turns, so the rotation stays fair.
    # It is the weak form (FOR NO KEY UPDATE), so it never holds up an emergency insert.
    organization = await _default_organization(db, lock=True)
    report.organization_id = organization.id
    earlier = await _add_with_code(db, report)
    if earlier:
        await db.commit()  # nothing was written; this releases the lock and keeps `earlier` loaded
        return earlier, False
    log_event(db, report, "created", to_status="New")
    worker = await next_caseworker(db, organization.id)
    if worker:
        report.assigned_to = worker.id
        worker.last_assigned_at = utcnow()
        log_event(db, report, "assigned", reason=f"Assigned in turn to {worker.name}")
    else:
        log_event(db, report, "unassigned", reason="No active caseworker; placed in the unassigned queue")
    await db.commit()
    return report, True


async def create_emergency(db: AsyncSession, report: Report) -> tuple[Report, bool]:
    """Emergencies stay unassigned: every caseworker is alarmed and the first to respond takes it."""
    report.is_emergency = True
    report.organization_id = (await _default_organization(db, lock=False)).id
    earlier = await _add_with_code(db, report)
    if earlier:
        await db.commit()  # nothing was written; this releases the lock and keeps `earlier` loaded
        return earlier, False
    log_event(db, report, "emergency", to_status="New")
    await db.commit()
    return report, True


# From here on another service or nobody works on the case, so she can no longer change the report.
FINISHED = ("Referred", "Closed")
EDITABLE = {"details": "What happened", "name": "Name", "address": "Address", "phone": "Phone",
            "contact_note": "Safe contact"}


async def edit_own_report(db: AsyncSession, report: Report, new: dict[str, str | None]) -> bool:
    """Changes the report and keeps the earlier words in the history. False if nothing changed."""
    before = []
    for field, label in EDITABLE.items():
        old, value = decrypt(getattr(report, f"{field}_enc")), new[field] or None
        if (old or None) != value:
            before.append(f"{label}: {old or '(empty)'}")
            setattr(report, f"{field}_enc", encrypt(value))
    if before:
        log_event(db, report, "edited", reason="Before the change\n" + "\n".join(before))
    await db.commit()
    return bool(before)


async def pressed_by_mistake(db: AsyncSession, client_ref: uuid.UUID) -> tuple[Report | None, bool]:
    """Returns (report, is_new). Pressing it twice, or after the case is closed, changes nothing more."""
    report = await db.scalar(select(Report).where(
        Report.client_ref == client_ref, Report.is_emergency).with_for_update())
    if report is None or report.mistake_at or report.status == "Closed":
        await db.commit()
        return report, False
    report.mistake_at = utcnow()
    log_event(db, report, "mistake")
    await db.commit()
    return report, True


async def cancel_alert(db: AsyncSession, report: Report, actor: StaffUser) -> None:
    """The caseworker agrees that it was a mistake and closes the case."""
    if report.acknowledged_at is None:
        report.acknowledged_at, report.acknowledged_by = utcnow(), actor.id
    report.assigned_to = report.assigned_to or actor.id
    log_event(db, report, "alert_cancelled", actor=actor, from_status=report.status, to_status="Closed")
    report.status = "Closed"
    await db.commit()


async def acknowledge(db: AsyncSession, report_id: uuid.UUID, actor: StaffUser) -> Report | None:
    """First caller wins and becomes responsible. Returns None if someone else was first."""
    report = await db.scalar(
        update(Report)
        .where(Report.id == report_id, Report.is_emergency, Report.acknowledged_at.is_(None))
        .values(acknowledged_at=func.now(), acknowledged_by=actor.id, assigned_to=actor.id,
                organization_id=actor.organization_id, status="Accepted")
        .returning(Report)
    )
    if report is None:
        await db.rollback()
        return None
    log_event(db, report, "acknowledged", actor=actor, from_status="New", to_status="Accepted")
    await db.commit()
    return report


async def release_cases(db: AsyncSession, user: StaffUser) -> int:
    """A deactivated caseworker's open cases go back to the queue, so none is forgotten."""
    # Wait for a report that is being assigned right now, or it could stay with someone who left.
    await _default_organization(db, lock=True)
    reports = (await db.scalars(
        select(Report).where(Report.assigned_to == user.id, Report.status != "Closed")
    )).all()
    for report in reports:
        report.assigned_to = None
        log_event(db, report, "unassigned", reason=f"{user.name} is no longer active")
    return len(reports)


async def delete_worker(db: AsyncSession, user: StaffUser) -> None:
    """Ends the account for good and removes everything about the person except the name."""
    user.is_active = False
    user.deleted_at = utcnow()
    user.token_version += 1
    await release_cases(db, user)
    # The address is free again, so the same person can be invited later.
    user.email = f"{user.id}@deleted.invalid"
    user.password_hash = "deleted"
    user.phone = user.job_title = user.languages = None
