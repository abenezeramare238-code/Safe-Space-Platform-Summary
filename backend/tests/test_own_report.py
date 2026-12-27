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


async def test_edit_is_open_until_the_case_is_referred_or_closed(world, anon, login, report_body):
    code = await _send(anon, report_body)
    body = {"case_code": code, **_text(report_body)}
    assert (await anon.post("/reports/mine/edit", json={**body, "owner_key": "cd" * 32})).status_code == 404
    async with SessionLocal() as db:
        case = await db.scalar(select(Report).where(Report.case_code == code))
    worker = await login(world.a1)
    for status, open_ in (("Accepted", True), ("In progress", True), ("Referred", False), ("Closed", False)):
        await worker.post(f"/partner/cases/{case.id}/status", json={"status": status})
        mine = (await anon.post("/reports/mine", json={"case_code": code, "owner_key": KEY})).json()
        assert (mine["status"], mine["can_edit"]) == (status, open_)
        edit = await anon.post("/reports/mine/edit", json={**body, "owner_key": KEY, "details": f"While {status}"})
        assert edit.status_code == (200 if open_ else 409)
    mine = (await anon.post("/reports/mine", json={"case_code": code, "owner_key": KEY})).json()
    assert mine["details"] == "While In progress", "a finished report can still be read"


async def test_an_older_report_gets_a_key_once_with_its_pin(world, anon, report_body):
    code = (await anon.post("/reports", json=report_body)).json()["case_code"]
    link = {"case_code": code, "owner_key": KEY, "pin": report_body["pin"]}
    before = (await anon.post("/reports/lookup", json={"case_code": code, "pin": report_body["pin"]})).json()
    assert (await anon.post("/reports/mine/link", json={**link, "pin": "000001"})).status_code == 404
    opened = await anon.post("/reports/mine/link", json=link)
    assert opened.status_code == 200 and _text(opened.json()) == _text(report_body)
    assert opened.json()["updated_at"] == before["updated_at"], "opening it is not case activity"
    assert (await anon.post("/reports/mine", json={"case_code": code, "owner_key": KEY})).status_code == 200
    other = await anon.post("/reports/mine/link", json={**link, "owner_key": "cd" * 32})
    assert other.status_code == 409 and report_body["details"] not in other.text


async def test_linking_locks_after_wrong_pins_like_the_lookup(world, anon, report_body):
    code = (await anon.post("/reports", json=report_body)).json()["case_code"]
    for _ in range(5):
        assert (await anon.post("/reports/mine/link", json={
            "case_code": code, "owner_key": KEY, "pin": "000001"})).status_code == 404
    assert (await anon.post("/reports/mine/link", json={
        "case_code": code, "owner_key": KEY, "pin": report_body["pin"]})).status_code == 404


async def test_an_emergency_alert_has_no_text_to_change(world, anon):
    code = (await anon.post("/reports/emergency", json={"pin": "482915"})).json()["case_code"]
    mine = (await anon.post("/reports/mine/link", json={"case_code": code, "owner_key": KEY, "pin": "482915"})).json()
    assert mine["details"] is None and mine["can_edit"] is False
    edit = {"case_code": code, "owner_key": KEY, "details": "x", "address": "x", "phone": "+251900000011"}
    assert (await anon.post("/reports/mine/edit", json=edit)).status_code == 409
