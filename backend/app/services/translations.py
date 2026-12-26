"""Sidama for the app's buttons, messages and Help questions.

No Sidama speaker wrote the app, so the texts are translated from Amharic by Addis AI,
once, in the background. The admin sees each one under Settings and can correct it.
A corrected text is never overwritten.
"""

import asyncio
import json
import logging
import re
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from ..config import get_settings
from ..db import SessionLocal
from ..models import Faq, UiText
from .addis import AddisClient, AddisError

log = logging.getLogger("translations")

# Made from mobile/lib/strings.ts with `npm run texts`.
SOURCES: list[dict] = json.loads(
    (Path(__file__).parents[1] / "data" / "app_texts.json").read_text("utf-8"))
KEYS = {s["key"] for s in SOURCES}
_task: asyncio.Task | None = None


def working() -> bool:
    return _task is not None and not _task.done()


def start(client: AddisClient) -> None:
    global _task
    if get_settings().addis_api_key and not working():
        _task = asyncio.create_task(_run(client))


def stop() -> None:
    if _task:
        _task.cancel()


async def _run(client: AddisClient) -> None:
    try:
        done, left = await fill(client)
        if done or left:
            log.info("Sidama texts: %s translated, %s still missing", done, left)
    except Exception:
        log.exception("Sidama translation stopped")


def _numbers(text: str) -> list[str]:
    return sorted(re.findall(r"\d+", text))


async def _translate(client: AddisClient, text: str) -> str | None:
    """None when the result cannot be trusted: a PIN or phone number must come through unchanged."""
    result = (await client.translate(text, "am", "sid")).strip()
    return result if result and _numbers(result) == _numbers(text) else None


async def fill(client: AddisClient) -> tuple[int, int]:
    """Translate what is missing. Returns (translated now, still missing)."""
    async with SessionLocal() as db:
        have = set(await db.scalars(select(UiText.key).where(UiText.language == "sid")))
        has_faqs = await db.scalar(select(Faq.id).where(Faq.language == "sid").limit(1))
        amharic = [] if has_faqs else [
            (f.question, f.answer)
            for f in await db.scalars(select(Faq).where(Faq.language == "am", Faq.is_active))]
    missing = [s for s in SOURCES if s["key"] not in have]
    gate = asyncio.Semaphore(4)
    done, failures = 0, 0

    async def one(source: dict) -> None:
        nonlocal done, failures
        async with gate:
            # Without credit or a valid key every call would fail, so stop after a few.
            if failures >= 5:
                return
            try:
                text = await _translate(client, source["am"])
            except AddisError:
                failures += 1
                return
        if text is None:
            return
        async with SessionLocal() as db:
            await db.execute(insert(UiText).values(language="sid", key=source["key"], text=text, checked=False)
                             .on_conflict_do_nothing())
            await db.commit()
        done += 1

    await asyncio.gather(*(one(s) for s in missing))

    if amharic and failures < 5:
        pairs = []
        for question, answer in amharic:
            try:
                pair = (await _translate(client, question), await _translate(client, answer))
            except AddisError:
                pairs = []
                break
            if all(pair):
                pairs.append(pair)
        async with SessionLocal() as db:
            db.add_all(Faq(language="sid", question=q, answer=a) for q, a in pairs)
            await db.commit()
    return done, len(missing) - done
