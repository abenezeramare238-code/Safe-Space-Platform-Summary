"""She can open her own report with the key on her phone, and change it until it is accepted."""

from sqlalchemy import select, text

from app.db import SessionLocal
from app.models import Report

KEY = "ab" * 32


async def _send(anon, body):
    reply = await anon.post("/reports", json={**body, "owner_key": KEY})
    assert reply.status_code == 201, reply.text
    return reply.json()["case_code"]


def _text(body):
    return {k: body[k] for k in ("details", "name", "address", "phone", "contact_note")}


async def test_only_the_key_opens_the_text(world, anon, report_body):
    code = await _send(anon, report_body)
    mine = await anon.post("/reports/mine", json={"case_code": code, "owner_key": KEY})
    assert mine.status_code == 200
    assert mine.json()["can_edit"] is True
    assert _text(mine.json()) == _text(report_body)
    wrong = await anon.post("/reports/mine", json={"case_code": code, "owner_key": "cd" * 32})
    missing = await anon.post("/reports/mine", json={"case_code": "HW-0000", "owner_key": KEY})
    assert (wrong.status_code, wrong.json()) == (missing.status_code, missing.json()) == (
        404, {"detail": "case_not_found"})
    by_pin = await anon.post("/reports/lookup", json={"case_code": code, "pin": report_body["pin"]})
    assert "details" not in by_pin.json()
    async with SessionLocal() as db:
        raw = (await db.execute(text("SELECT row_to_json(r)::text FROM reports r"))).scalar_one()
    assert KEY not in raw


async def test_a_report_without_a_key_cannot_be_opened(world, anon, report_body):
    code = (await anon.post("/reports", json=report_body)).json()["case_code"]
    assert (await anon.post("/reports/mine", json={"case_code": code, "owner_key": KEY})).status_code == 404


async def test_edit_reaches_the_caseworker_and_keeps_the_old_words(world, anon, login, report_body):
    code = await _send(anon, report_body)
    change = {**_text(report_body), "details": "Corrected words", "name": None}
    edited = await anon.post("/reports/mine/edit", json={"case_code": code, "owner_key": KEY, **change})
    assert edited.status_code == 200 and edited.json()["details"] == "Corrected words"
    async with SessionLocal() as db:
        case = await db.scalar(select(Report).where(Report.case_code == code))
        stored = (await db.execute(text("SELECT string_agg(reason, ' ') FROM case_history"))).scalar_one()
    assert report_body["details"] not in stored, "old words are encrypted too"
    detail = (await (await login(world.a1)).get(f"/partner/cases/{case.id}")).json()
    assert detail["details"] == "Corrected words" and detail["name"] is None
    event = detail["history"][-1]
    assert event["action"] == "edited"
    assert report_body["details"] in event["reason"] and report_body["address"] not in event["reason"]
    again = await anon.post("/reports/mine/edit", json={"case_code": code, "owner_key": KEY, **change})
    assert again.status_code == 200
    after = (await (await login(world.a1)).get(f"/partner/cases/{case.id}")).json()
    assert len(after["history"]) == len(detail["history"]), "saving the same words is not a change"


async def test_no_edit_after_it_is_accepted_or_with_a_wrong_key(world, anon, login, report_body):
    code = await _send(anon, report_body)
    body = {"case_code": code, **_text(report_body), "details": "Too late"}
    assert (await anon.post("/reports/mine/edit", json={**body, "owner_key": "cd" * 32})).status_code == 404
    async with SessionLocal() as db:
        case = await db.scalar(select(Report).where(Report.case_code == code))
    await (await login(world.a1)).post(f"/partner/cases/{case.id}/status", json={"status": "Accepted"})
    assert (await anon.post("/reports/mine/edit", json={**body, "owner_key": KEY})).status_code == 409
    mine = (await anon.post("/reports/mine", json={"case_code": code, "owner_key": KEY})).json()
    assert mine["can_edit"] is False and mine["details"] == report_body["details"]
