"""First set-up of a real installation (no demo data).

    python -m app.cli setup --name "Full name" --email admin@your-domain
"""

import argparse
import asyncio
import getpass
import json
import sys

from sqlalchemy import func, select

from .db import SessionLocal, engine
from .models import Faq, KnowledgeBaseEntry, Organization, StaffUser, SystemSettings
from .security import hash_password
from .seed import DATA, ORGANIZATION


async def setup(args: argparse.Namespace, password: str) -> None:
    async with SessionLocal() as db:
        if await db.scalar(select(func.count()).select_from(StaffUser)):
            sys.exit("Staff accounts already exist; nothing changed.")
        db.add(Organization(name=ORGANIZATION, is_default=True))
        db.add(SystemSettings())
        db.add(StaffUser(name=args.name, email=args.email.lower(), role="admin",
                         password_hash=hash_password(password), must_change_password=False))
        db.add_all(Faq(**r) for r in json.loads((DATA / "faqs.json").read_text("utf-8")))
        db.add_all(KnowledgeBaseEntry(**r)
                   for r in json.loads((DATA / "knowledge_base.json").read_text("utf-8"))
                   if r["category"] != "reference_case")
        await db.commit()
    await engine.dispose()
    print("Done. Sign in to the dashboard, then add contacts and invite caseworkers.")


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    command = sub.add_parser("setup")
    for option in ("--name", "--email"):
        command.add_argument(option, required=True)
    args = parser.parse_args()
    password = getpass.getpass("Admin password (at least 10 characters): ")
    if len(password) < 10 or password != getpass.getpass("Again: "):
        sys.exit("The passwords do not match or are too short.")
    asyncio.run(setup(args, password))


if __name__ == "__main__":
    main()
