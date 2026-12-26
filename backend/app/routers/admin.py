"""Admin endpoints. Reports are only ever counted here; no query selects a survivor field."""

import uuid
from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError

from ..deps import Db, admin_only
from ..models import STATUSES, Contact, Faq, KnowledgeBaseEntry, Organization, Report, StaffUser
from ..realtime import hub
from ..schemas import (
    AnalyticsOut, ContactIn, ContactOut, FaqIn, FaqOut, KnowledgeImport, KnowledgeIn, KnowledgeOut,
    OrganizationIn, OrganizationOut, OrgCount, PartnerCreate, PartnerOut, PartnerUpdate,
)
from ..security import hash_password, utcnow
from ..services import cases

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(admin_only)])


async def _get(db: Db, model: type, item_id: uuid.UUID) -> Any:
    item = await db.get(model, item_id)
    if item is None:
        raise HTTPException(404, "not_found")
    return item


async def _commit(db: Db, conflict: str) -> None:
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409, conflict) from exc


def _apply(item: Any, body: Any) -> None:
    for key, value in body.model_dump().items():
        setattr(item, key, value)


# ---- analytics ----------------------------------------------------------
@router.get("/analytics")
async def analytics(db: Db) -> AnalyticsOut:
    now = utcnow()
    totals = (await db.execute(select(
        func.count(),
        func.count().filter(Report.is_emergency),
        func.count().filter(Report.is_emergency, Report.acknowledged_at.is_(None)),
        func.count().filter(Report.created_at >= now - timedelta(days=7)),
        func.count().filter(Report.created_at >= now - timedelta(days=30)),
    ).select_from(Report))).one()
    workers = await db.scalar(select(func.count()).select_from(StaffUser).where(
        StaffUser.role == "partner", StaffUser.is_active))
    organizations = {
        o.id: OrgCount(organization_id=o.id, organization_name=o.name, total=0,
                       by_status=dict.fromkeys(STATUSES, 0), unassigned=0)
        for o in await db.scalars(select(Organization).order_by(Organization.name))
    }
    by_status = dict.fromkeys(STATUSES, 0)
    grouped = await db.execute(
        select(Report.organization_id, Report.status, func.count(),
               func.count().filter(Report.assigned_to.is_(None), Report.status != "Closed"))
        .group_by(Report.organization_id, Report.status))
    for organization_id, status, count, unassigned in grouped:
        by_status[status] += count
        entry = organizations[organization_id]
        entry.by_status[status] = count
        entry.total += count
        entry.unassigned += unassigned
    return AnalyticsOut(
        total=totals[0], by_status=by_status, emergencies_total=totals[1],
        emergencies_unacknowledged=totals[2], created_last_7_days=totals[3],
        created_last_30_days=totals[4], active_caseworkers=workers,
        organizations=list(organizations.values()),
    )


# ---- partner accounts ---------------------------------------------------
@router.get("/partners")
async def list_partners(db: Db) -> list[PartnerOut]:
    rows = await db.scalars(select(StaffUser).where(StaffUser.role == "partner").order_by(StaffUser.name))
    return [PartnerOut.model_validate(r) for r in rows]


@router.post("/partners", status_code=201)
async def create_partner(body: PartnerCreate, db: Db) -> PartnerOut:
    await _get(db, Organization, body.organization_id)
    user = StaffUser(
        name=body.name, email=body.email.lower(), password_hash=hash_password(body.temporary_password),
        role="partner", organization_id=body.organization_id, must_change_password=True,
    )
    db.add(user)
    await _commit(db, "email_already_used")
    return PartnerOut.model_validate(user)


@router.patch("/partners/{user_id}")
async def update_partner(user_id: uuid.UUID, body: PartnerUpdate, db: Db) -> PartnerOut:
    user = await _get(db, StaffUser, user_id)
    if user.role != "partner":
        raise HTTPException(404, "not_found")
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


# ---- organizations ------------------------------------------------------
@router.get("/organizations")
async def list_organizations(db: Db) -> list[OrganizationOut]:
    return [OrganizationOut.model_validate(r)
            for r in await db.scalars(select(Organization).order_by(Organization.name))]


async def _make_default_unique(db: Db, body: OrganizationIn) -> None:
    if body.is_default:
        await db.execute(update(Organization).where(Organization.is_default).values(is_default=False))


@router.post("/organizations", status_code=201)
async def create_organization(body: OrganizationIn, db: Db) -> OrganizationOut:
    await _make_default_unique(db, body)
    item = Organization(**body.model_dump())
    db.add(item)
    await _commit(db, "name_already_used")
    return OrganizationOut.model_validate(item)


@router.put("/organizations/{item_id}")
async def update_organization(item_id: uuid.UUID, body: OrganizationIn, db: Db) -> OrganizationOut:
    item = await _get(db, Organization, item_id)
    if item.is_default and not body.is_default:
        raise HTTPException(409, "choose_another_default_first")
    if not item.is_default:
        await _make_default_unique(db, body)
    _apply(item, body)
    await _commit(db, "name_already_used")
    return OrganizationOut.model_validate(item)


@router.delete("/organizations/{item_id}", status_code=204)
async def delete_organization(item_id: uuid.UUID, db: Db) -> None:
    item = await _get(db, Organization, item_id)
    if item.is_default:
        raise HTTPException(409, "choose_another_default_first")
    await db.delete(item)
    await _commit(db, "organization_in_use")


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
    await _get(db, Organization, body.organization_id)
    item = Contact(**body.model_dump())
    db.add(item)
    await db.commit()
    return ContactOut.model_validate(item)


@router.put("/contacts/{item_id}")
async def update_contact(item_id: uuid.UUID, body: ContactIn, db: Db) -> ContactOut:
    _check_contact(body)
    item = await _get(db, Contact, item_id)
    await _get(db, Organization, body.organization_id)
    _apply(item, body)
    await db.commit()
    return ContactOut.model_validate(item)


@router.delete("/contacts/{item_id}", status_code=204)
async def delete_contact(item_id: uuid.UUID, db: Db) -> None:
    await db.delete(await _get(db, Contact, item_id))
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
