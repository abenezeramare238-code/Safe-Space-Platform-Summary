"""Demo data. All people, phone numbers and cases are invented. Safe to run twice."""

import asyncio
import json
import sys
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .config import get_settings
from .db import SessionLocal, engine
from .models import Contact, Faq, KnowledgeBaseEntry, Organization, Report, StaffUser
from .security import encrypt, hash_password, hash_pin
from .services import cases

DATA = Path(__file__).parent / "data"

ADMIN = ("Demo Admin", "admin@example.com", "Demo-Admin-2026")
PARTNERS = [
    ("Demo Caseworker Abeba", "abeba@example.com", "Demo-Dassc-2026", "EECMY-DASSC"),
    ("Demo Caseworker Chaltu", "chaltu@example.com", "Demo-Haven-2026", "Hawassa Safe Haven"),
]
DEMO_PIN = "482915"
DEMO_REPORT = {
    "details": "DEMO REPORT, invented. He hit me on Sunday and my arm still hurts. It has happened before.",
    "name": "Demo Person", "address": "Demo area, near the demo market", "phone": "+251900000099",
    "contact_note": "Call only on weekday mornings.",
}


async def seed(db: AsyncSession) -> bool:
    if await db.scalar(select(func.count()).select_from(StaffUser)):
        return False
    organizations = {
        name: Organization(name=name, is_default=name == "EECMY-DASSC")
        for name in ("EECMY-DASSC", "Hawassa Safe Haven")
    }
    db.add_all(organizations.values())
    await db.flush()

    name, email, password = ADMIN
    db.add(StaffUser(name=name, email=email, password_hash=hash_password(password),
                     role="admin", must_change_password=False))
    for name, email, password, organization in PARTNERS:
        db.add(StaffUser(name=name, email=email, password_hash=hash_password(password), role="partner",
                         organization_id=organizations[organization].id, must_change_password=False))

    dassc, haven = organizations["EECMY-DASSC"].id, organizations["Hawassa Safe Haven"].id
    db.add_all([
        Contact(organization_id=dassc, label="DEMO - DASSC emergency phone", phone="+251900000001",
                is_emergency_sms=True),
        Contact(organization_id=dassc, label="DEMO - DASSC caseworker on Telegram",
                telegram="demo_dassc_caseworker"),
        Contact(organization_id=haven, label="DEMO - Safe Haven office", phone="+251900000002"),
    ])
    for file, model in (("faqs.json", Faq), ("knowledge_base.json", KnowledgeBaseEntry)):
        db.add_all(model(**row) for row in json.loads((DATA / file).read_text("utf-8")))
    await db.commit()

    await cases.create_report(db, Report(
        pin_hash=hash_pin(DEMO_PIN), language="en",
        **{f"{key}_enc": encrypt(value) for key, value in DEMO_REPORT.items()}))
    return True


async def main() -> None:
    if get_settings().is_production:
        sys.exit("Refusing to add demo accounts with published passwords when ENVIRONMENT=production.")
    async with SessionLocal() as db:
        print("Demo data added." if await seed(db) else "Staff accounts already exist; nothing added.")
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
