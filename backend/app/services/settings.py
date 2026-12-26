from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import SystemSettings


async def load(db: AsyncSession) -> SystemSettings:
    row = await db.get(SystemSettings, 1)
    if row is None:
        # Two first requests may arrive together, so the second insert is ignored.
        await db.execute(insert(SystemSettings).values(id=1).on_conflict_do_nothing())
        await db.commit()
        row = await db.get(SystemSettings, 1)
    return row
