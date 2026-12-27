import asyncio
import re
import uuid
from collections import Counter

from cryptography.fernet import Fernet
from sqlalchemy import select, text, update

from app.db import SessionLocal
from app.deps import limiter
from app.models import Report, StaffUser
from app.security import decrypt, encrypt
from app.services.cases import create_report


async def _reports() -> list[Report]:
    async with SessionLocal() as db:
        return list(await db.scalars(select(Report).order_by(Report.created_at)))


async def test_round_robin_takes_turns(world, anon, report_body):
    for _ in range(6):
        assert (await anon.post("/reports", json=report_body)).status_code == 201
    order = [r.assigned_to for r in await _reports()]
    assert Counter(order) == {world.a1.id: 3, world.a2.id: 3}
    assert all(first != second for first, second in zip(order, order[1:]))


async def test_round_robin_is_fair_when_reports_arrive_together(world, anon, report_body):
    replies = await asyncio.gather(*(anon.post("/reports", json=report_body) for _ in range(10)))
    assert {r.status_code for r in replies} == {201}
    assert Counter(r.assigned_to for r in await _reports()) == {world.a1.id: 5, world.a2.id: 5}


async def test_no_active_caseworker_puts_the_report_in_the_queue(world, anon, login, report_body):
    async with SessionLocal() as db:
        await db.execute(update(StaffUser).where(StaffUser.organization_id == world.a.id)
                         .values(is_active=False))
        await db.commit()
    assert (await anon.post("/reports", json=report_body)).status_code == 201
    case = (await _reports())[0]
    assert case.assigned_to is None and case.organization_id == world.a.id

    async with SessionLocal() as db:
        await db.execute(update(StaffUser).where(StaffUser.id == world.a1.id).values(is_active=True))
        await db.commit()
    worker, outsider = await login(world.a1), await login(world.b1)
    params = {"view": "unassigned"}
    assert len((await worker.get("/partner/cases", params=params)).json()) == 1
    assert (await outsider.get("/partner/cases", params=params)).json() == []
    claimed = await worker.post(f"/partner/cases/{case.id}/claim")
    assert claimed.json()["assigned_name"] == "a1"
    assert [h["action"] for h in claimed.json()["history"]] == ["created", "unassigned", "claimed"]


def test_encryption_round_trip():
    for value in ("Demo", "ሰላም ነው", "", "a" * 8000):
        sealed = encrypt(value)
        assert sealed != value and decrypt(sealed) == value
    assert encrypt("same") != encrypt("same")
    assert encrypt(None) is None and decrypt(None) is None


async def test_database_holds_only_ciphertext(world, anon, login, report_body):
    code = (await anon.post("/reports", json=report_body)).json()["case_code"]
    async with SessionLocal() as db:
        raw = (await db.execute(text("SELECT row_to_json(r)::text FROM reports r"))).scalar_one()
        case = await db.scalar(select(Report).where(Report.case_code == code))
    for key in ("details", "name", "address", "phone", "contact_note", "pin"):
        assert report_body[key] not in raw
    worker = await login(world.a1)
    detail = (await worker.get(f"/partner/cases/{case.id}")).json()
    assert all(detail[k] == report_body[k] for k in ("details", "name", "address", "phone", "contact_note"))
    await worker.post(f"/partner/cases/{case.id}/status",
                      json={"status": "Accepted", "note": "Private note 123"})
    async with SessionLocal() as db:
        history = (await db.execute(text("SELECT string_agg(reason, ' ') FROM case_history"))).scalar_one()
    assert "Private note 123" not in history


def test_key_rotation(monkeypatch):
    from app import security
    from app.config import get_settings
    old, new = Fernet.generate_key().decode(), Fernet.generate_key().decode()
    monkeypatch.setattr(get_settings(), "fernet_key", old)
    security._fernet.cache_clear()
    sealed = encrypt("kept")
    monkeypatch.setattr(get_settings(), "fernet_key", f"{new},{old}")
    security._fernet.cache_clear()
    assert decrypt(sealed) == "kept"
    monkeypatch.undo()
    security._fernet.cache_clear()


async def test_case_lookup(world, anon, login, report_body):
    code = (await anon.post("/reports", json=report_body)).json()["case_code"]
    assert re.fullmatch(r"HW-[2-9A-HJKMNP-Z]{4}", code)
    case = (await _reports())[0]

    async def look(c=code, pin=report_body["pin"]):
        return await anon.post("/reports/lookup", json={"case_code": c, "pin": pin})

    found = await look(code.lower())
    assert found.status_code == 200
    assert set(found.json()) == {"case_code", "status", "created_at", "updated_at"}
    wrong = await look(pin="000001")
    missing = await look("HW-0000")
    assert (wrong.status_code, wrong.json()) == (missing.status_code, missing.json()) == (
        404, {"detail": "case_not_found"})
    worker = await login(world.a1)
    await worker.post(f"/partner/cases/{case.id}/status", json={"status": "In progress"})
    before = (await look()).json()
    assert before["status"] == "In progress"
    for _ in range(5):
        await look(pin="000001")
    assert (await look()).status_code == 404, "locked after five wrong PINs"
    after = (await _reports())[0]
    assert after.updated_at.isoformat()[:19] == before["updated_at"][:19], "failed tries are not activity"


async def test_retry_does_not_create_a_second_case(world, anon, report_body):
    ref = str(uuid.uuid4())
    first = await anon.post("/reports", json={**report_body, "client_ref": ref})
    again = await anon.post("/reports", json={**report_body, "client_ref": ref})
    assert first.json() == again.json()
    ref = str(uuid.uuid4())
    one, two = [await anon.post("/reports/emergency", json={"client_ref": ref}) for _ in range(2)]
    assert one.json() == two.json()
    assert len(await _reports()) == 2


async def test_code_collision_is_retried(world, monkeypatch):
    from app.services import cases
    codes = iter(["HW-AAAA", "HW-AAAA", "HW-AAAA", "HW-BBBB"])
    monkeypatch.setattr(cases, "new_case_code", lambda: next(codes))
    for _ in range(2):
        async with SessionLocal() as db:
            await create_report(db, Report())
    assert [r.case_code for r in await _reports()] == ["HW-AAAA", "HW-BBBB"]


async def test_escalation_and_history(world, anon, login, report_body):
    await anon.post("/reports", json=report_body)
    case = (await _reports())[0]
    me, other = (world.a1, world.a2) if case.assigned_to == world.a1.id else (world.a2, world.a1)
    client = await login(me)
    url = f"/partner/cases/{case.id}"
    assert (await client.post(f"{url}/escalate", json={"to_user_id": str(other.id)})).status_code == 422
    assert (await client.post(f"{url}/escalate",
                              json={"to_user_id": str(other.id), "reason": "  "})).status_code == 422
    await client.post(f"{url}/status", json={"status": "Accepted"})
    moved = (await client.post(f"{url}/escalate", json={
        "to_user_id": str(other.id), "reason": "Needs a senior worker"})).json()
    assert moved["assigned_to"] == str(other.id)
    assert [h["action"] for h in moved["history"]] == ["created", "assigned", "status", "escalated"]
    assert moved["history"][2]["from_status"] == "New" and moved["history"][2]["to_status"] == "Accepted"
    assert "Needs a senior worker" in moved["history"][3]["reason"]
    assert moved["history"][3]["actor_name"] == me.name


async def test_emergency_reaches_every_caseworker_until_one_responds(world, anon, login):
    sent = await anon.post("/reports/emergency", json={
        "latitude": 7.05, "longitude": 38.47, "accuracy_m": 12, "is_last_known": True})
    assert sent.status_code == 201
    a1, b1 = await login(world.a1), await login(world.b1)
    for client in (a1, b1):
        alert = (await client.get("/partner/emergencies")).json()[0]
        assert alert["map_url"].endswith("7.05,38.47") and alert["is_last_known"]
        assert not {"name", "phone", "address", "details"} & set(alert)
    url = f"/partner/emergencies/{alert['id']}/acknowledge"
    replies = await asyncio.gather(a1.post(url), b1.post(url))
    assert sorted(r.status_code for r in replies) == [200, 409], "only one person takes it"
    winner, loser = (a1, b1) if replies[0].status_code == 200 else (b1, a1)
    for client in (a1, b1):
        assert (await client.get("/partner/emergencies")).json() == []
    assert (await winner.get(f"/partner/cases/{alert['id']}")).json()["status"] == "Accepted"
    assert (await loser.get(f"/partner/cases/{alert['id']}")).status_code == 404


async def test_emergency_needs_nothing_at_all(world, anon):
    assert (await anon.post("/reports/emergency", json={})).status_code == 201


async def test_invalid_input_is_not_echoed_back(world, anon, report_body):
    response = await anon.post("/reports", json={**report_body, "phone": "not a phone"})
    assert response.status_code == 422
    assert response.json() == {"detail": "invalid_input", "fields": ["phone"]}


async def test_lookup_is_rate_limited(world, anon):
    limiter.enabled = True
    try:
        codes = [(await anon.post("/reports/lookup", json={"case_code": "HW-ZZZZ", "pin": "111222"})).status_code
                 for _ in range(12)]
    finally:
        limiter.enabled = False
        limiter.reset()
    assert codes[:10] == [404] * 10 and codes[10:] == [429] * 2


async def test_her_name_is_optional(world, anon, login, report_body):
    body = {k: v for k, v in report_body.items() if k != "name"}
    for nameless in (body, body | {"name": None}, body | {"name": "  "}):
        assert (await anon.post("/reports", json=nameless)).status_code == 201
    partner = await login(world.a1)
    items = (await partner.get("/partner/cases?view=all")).json()
    for case in items:
        detail = (await partner.get(f"/partner/cases/{case['id']}")).json()
        assert detail["name"] is None and detail["phone"] == report_body["phone"]
    assert len(items) == 3
    assert (await anon.post("/reports", json=body | {"phone": ""})).status_code == 422


async def test_a_closed_case_moves_to_history_and_back(world, anon, login, report_body):
    for _ in range(2):
        await anon.post("/reports", json=report_body)
    worker = await login(world.a1)

    async def listed(**params):
        return {c["id"] for c in (await worker.get("/partner/cases", params={"view": "all", **params})).json()}

    everything = await listed()
    case = next(iter(everything))
    assert len(everything) == 2 and await listed(closed=True) == set()
    await worker.post(f"/partner/cases/{case}/status", json={"status": "Closed", "note": None})
    assert await listed() == everything - {case} and await listed(closed=True) == {case}
    assert (await worker.get(f"/partner/cases/{case}")).status_code == 200
    await worker.post(f"/partner/cases/{case}/status", json={"status": "In progress", "note": None})
    assert await listed() == everything and await listed(closed=True) == set()
    outsider = await login(world.b1)
    assert (await outsider.get("/partner/cases", params={"view": "all", "closed": True})).json() == []
