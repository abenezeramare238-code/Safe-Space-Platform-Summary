"""Chooses which verified knowledge goes into the AI's system prompt.

`CuratedRetriever` injects curated entries straight from PostgreSQL. To move to
pgvector later, add an embedding column, write another class with the same
`retrieve` method and return it from `get_retriever`. The chat API and
`advisor.py` do not change.
"""

import re
from dataclasses import dataclass
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Contact, Faq, HelpCenter, KnowledgeBaseEntry, Organization

# Always sent when there is room, whatever she asks about.
PRIORITY = {"hotline": 0, "safety": 1, "app_help": 2, "law": 3, "service": 4, "reference_case": 5}


@dataclass(frozen=True)
class Passage:
    category: str
    title: str
    content: str

    def render(self) -> str:
        return f"[{self.category}] {self.title}\n{self.content}"


class Retriever(Protocol):
    async def retrieve(self, db: AsyncSession, query: str, language: str) -> list[Passage]: ...


def _words(text: str) -> set[str]:
    return {w for w in re.findall(r"\w+", text.lower()) if len(w) > 2}


def _center(c: HelpCenter, language: str) -> Passage:
    """What the admin wrote about a One Stop Center. The model answers in Amharic, so both names help it."""
    lines = [f"Name: {c.name}" + (f" / {c.name_am}" if c.name_am else ""),
             f"Address: {c.address}" + (f" / {c.address_am}" if c.address_am else ""),
             f"Phone: {c.phone}" if c.phone else "Phone: not known. A caseworker can help her to reach it.",
             *(f"Note: {n}" for n in (c.note, c.note_am) if n),
             "One Stop Center for women who suffered violence: medical treatment, counselling, police and legal help in one place. "
             "In this app: press Nearest help on the home page to call or see the way.",
             "ጥቃት ለደረሰባቸው ሴቶች ሕክምና፣ የምክር አገልግሎት፣ የፖሊስና የሕግ እርዳታ በአንድ ቦታ። በመተግበሪያው መነሻ ገጽ ላይ በአቅራቢያ ያለ እርዳታ የሚለውን ተጫኚ።"]
    name = c.name if language == "en" else c.name_am or c.name
    return Passage("one_stop_center", f"One Stop Center: {name}", "\n".join(lines))


class CuratedRetriever:
    def __init__(self, max_chars: int = 24000):
        self.max_chars = max_chars

    async def retrieve(self, db: AsyncSession, query: str, language: str) -> list[Passage]:
        # The model reads Amharic and English, so both are useful for every chat.
        preferred = "en" if language == "en" else "am"
        rows = (await db.scalars(
            select(KnowledgeBaseEntry).where(KnowledgeBaseEntry.is_active)
        )).all()
        faqs = (await db.scalars(
            select(Faq).where(Faq.is_active, Faq.language == preferred)
        )).all()
        contacts = (await db.execute(
            select(Contact, Organization.name)
            .join(Organization, Organization.id == Contact.organization_id)
            .where(Contact.is_active)
        )).all()

        centers = (await db.scalars(
            select(HelpCenter).where(HelpCenter.is_active).order_by(HelpCenter.name))).all()

        wanted = _words(query)

        def rank(row: KnowledgeBaseEntry) -> tuple:
            overlap = len(wanted & _words(f"{row.title} {row.content}"))
            return (PRIORITY.get(row.category, 9) > 1, -overlap,
                    PRIORITY.get(row.category, 9), row.title)

        ranked = sorted(rows, key=rank)
        passages = [
            Passage("hotline", f"{c.label} ({org})",
                    ", ".join(filter(None, [c.phone, c.telegram and f"Telegram {c.telegram}"])))
            for c, org in contacts
        ]
        # Near the front, so there is always room for them.
        passages += [_center(c, preferred) for c in centers]
        # Her language first, then the FAQs, then the other language while there is room.
        passages += [Passage(r.category, r.title, r.content) for r in ranked if r.language == preferred]
        passages += [Passage("faq", f.question, f.answer) for f in faqs]
        passages += [Passage(r.category, r.title, r.content) for r in ranked if r.language != preferred]

        chosen, used = [], 0
        for passage in passages:
            size = len(passage.render()) + 2
            if used + size <= self.max_chars:
                chosen.append(passage)
                used += size
        return chosen


def get_retriever() -> Retriever:
    return CuratedRetriever()
