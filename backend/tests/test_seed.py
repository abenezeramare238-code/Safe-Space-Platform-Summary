from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import Base, Contact, KnowledgeBaseEntry, Organization, StaffUser
from app.seed import seed


async def test_seed_matches_the_brief_and_runs_once(world):
    from app.db import engine
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)
        await connection.run_sync(Base.metadata.create_all)
    async with SessionLocal() as db:
        assert await seed(db) is True
        assert await seed(db) is False
        users = (await db.scalars(select(StaffUser))).all()
        partners = [u for u in users if u.role == "partner"]
        assert len(users) == 3 and len({p.organization_id for p in partners}) == 1
        assert all(p.profile_completed for p in partners)
        assert set(await db.scalars(select(Organization.name))) == {"EECMY-DASSC"}
        assert all(label.startswith("DEMO") for label in await db.scalars(select(Contact.label)))
        assert await db.scalar(select(func.count()).select_from(KnowledgeBaseEntry).where(
            KnowledgeBaseEntry.category == "reference_case")) == 3
