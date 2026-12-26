"""Sidama texts for the app: filled by machine, corrected by the admin."""

import httpx
from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import Faq, UiText
from app.services import translations
from app.services.addis import AddisClient


class Translator:
    def __init__(self, change=lambda text: f"<sid>{text}", status=200):
        self.change, self.status, self.calls = change, status, 0

    def client(self) -> AddisClient:
        return AddisClient(transport=httpx.MockTransport(self))

    def __call__(self, request: httpx.Request) -> httpx.Response:
        import json

        self.calls += 1
        body = json.loads(request.content)
        assert (body["source_language"], body["target_language"]) == ("am", "sid")
        if self.status != 200:
            return httpx.Response(self.status, json={"error": {"code": "x"}})
        return httpx.Response(200, json={"status": "success", "data": {"translation": self.change(body["text"])}})


async def _faq(language, question):
    async with SessionLocal() as db:
        db.add(Faq(language=language, question=question, answer="116"))
        await db.commit()


async def test_texts_are_filled_once_and_reach_the_app(world, anon, login):
    await _faq("am", "ጥያቄ")
    assert [f["question"] for f in (await anon.get("/reports/faqs?language=sid")).json()] == ["ጥያቄ"]
    assert (await anon.get("/reports/texts?language=sid")).json() == {}
    fake = Translator()
    assert await translations.fill(fake.client()) == (len(translations.SOURCES), 0)
    texts = (await anon.get("/reports/texts?language=sid")).json()
    assert texts["exit"].startswith("<sid>") and set(texts) == translations.KEYS
    assert [f["question"] for f in (await anon.get("/reports/faqs?language=sid")).json()] == ["<sid>ጥያቄ"]
    calls = fake.calls
    assert await translations.fill(fake.client()) == (0, 0) and fake.calls == calls


async def test_a_changed_number_is_not_accepted(world):
    numbered = [s for s in translations.SOURCES if any(c.isdigit() for c in s["am"])]
    assert numbered, "for example the length of the PIN"
    done, left = await translations.fill(
        Translator(lambda text: "".join("9" if c.isdigit() else c for c in text) + " 9").client())
    assert (done, left) == (0, len(translations.SOURCES))


async def test_no_credit_stops_early_and_the_next_start_goes_on(world):
    broke = Translator(status=402)
    assert (await translations.fill(broke.client()))[0] == 0
    assert broke.calls < 12
    assert (await translations.fill(Translator().client()))[1] == 0


async def test_admin_corrections_stay_and_only_admins_may_make_them(world, anon, login):
    admin, partner = await login(world.admin), await login(world.a1)
    assert (await admin.put("/admin/texts/exit", json={"text": "Better"})).status_code == 200
    assert (await admin.put("/admin/texts/unknown", json={"text": "x"})).status_code == 404
    await translations.fill(Translator().client())
    listed = (await admin.get("/admin/texts")).json()
    row = next(r for r in listed["rows"] if r["key"] == "exit")
    assert (row["text"], row["checked"]) == ("Better", True) and listed["working"] is False
    assert not next(r for r in listed["rows"] if r["key"] == "back")["checked"]
    for call in (partner.get("/admin/texts"), partner.put("/admin/texts/exit", json={"text": "x"}),
                 partner.post("/admin/texts/translate"), anon.get("/admin/texts")):
        assert (await call).status_code in (401, 403)
    async with SessionLocal() as db:
        assert await db.scalar(select(func.count()).select_from(UiText)) == len(translations.SOURCES)
