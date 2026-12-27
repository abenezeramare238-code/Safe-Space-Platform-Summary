"""One Stop Centers, and an emergency button pressed by mistake."""

import uuid

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Report
from app.services import advisor
from app.services.knowledge import CuratedRetriever, Passage

CENTER = {"name": "Demo Hospital", "name_am": "ማሳያ ሆስፒታል", "address": "Demo street", "phone": "+251 46 000 0001",
          "note": "Open day and night", "coordinates": "7.0273, 38.4656"}


async def test_the_admin_keeps_the_centers_and_the_app_reads_them(world, anon, login):
    admin, partner = await login(world.admin), await login(world.a1)
    assert (await anon.get("/reports/centers")).json() == []
    assert (await partner.post("/admin/centers", json=CENTER)).status_code == 403
    for wrong in ({"coordinates": "Piassa"}, {"coordinates": "97.1, 38.4"}, {"coordinates": "7.0"}, {"phone": "call us"}, {"name": ""}):
        assert (await admin.post("/admin/centers", json=CENTER | wrong)).status_code == 422, wrong
    made = (await admin.post("/admin/centers", json=CENTER)).json()
    assert made["coordinates"] == "7.0273, 38.4656"
    shown = (await anon.get("/reports/centers")).json()
    assert shown[0]["phone"] == CENTER["phone"] and shown[0]["latitude"] == 7.0273 and "is_active" not in shown[0]
    path = f"/admin/centers/{made['id']}"
    edited = (await admin.put(path, json=CENTER | {"phone": None, "coordinates": None, "is_active": False})).json()
    assert edited["phone"] is None and edited["latitude"] is None
    assert (await anon.get("/reports/centers")).json() == []
    assert (await admin.delete(path)).status_code == 204 and (await admin.get("/admin/centers")).json() == []


async def test_the_model_reads_the_centers(world, login):
    admin = await login(world.admin)
    await admin.post("/admin/centers", json=CENTER)
    await admin.post("/admin/centers", json=CENTER | {"name": "Hidden place", "is_active": False})
    async with SessionLocal() as db:
        found = [p for p in await CuratedRetriever().retrieve(db, "hello", "am") if p.category == "one_stop_center"]
    assert len(found) == 1 and "ማሳያ" in found[0].title and "+251 46 000 0001" in found[0].content


def test_a_known_phone_number_may_be_written_another_way():
    center = [Passage("one_stop_center", "One Stop Center", "Phone: +251 46 221 1661")]
    for number in ("046 221 1661", "0462211661", "+251462211661", "046-221-1661"):
        assert advisor.check(f"Call {number}. [[SOURCES 1]]", center, "")[0] == "ok", number
    for number in ("046 221 1662", "0911 22 33 44", "046 221 1661 or 991"):
        assert advisor.check(f"Call {number}. [[SOURCES 1]]", center, "")[0] == "not_found", number


def test_wounds_and_counselling_bring_up_the_centers():
    for text in ("he raped me", "I need counselling", "my arm hurts", "ሕክምና እፈልጋለሁ", "ደፈረኝ", "የምክር አገልግሎት የት አለ?"):
        assert advisor.needs_center(text), text
    for text in ("How do I change my PIN?", "ከዚህ ቀደም ሪፖርት ጽፌ ነበር", "ፒኔን ረሳሁ", "Is hitting a wife a crime?"):
        assert not advisor.needs_center(text), text


async def _alert(anon) -> tuple[str, str]:
    ref = str(uuid.uuid4())
    code = (await anon.post("/reports/emergency", json={"latitude": 7.05, "longitude": 38.47, "client_ref": ref})).json()["case_code"]
    async with SessionLocal() as db:
        return ref, str((await db.scalar(select(Report).where(Report.case_code == code))).id)


async def test_pressed_by_mistake(world, anon, login):
    worker, coworker, admin = await login(world.a1), await login(world.a2), await login(world.admin)
    ref, case = await _alert(anon)
    path = f"/partner/cases/{case}"
    assert (await worker.post(f"{path}/cancel-alert")).status_code == 409, "she has not said so"
    assert (await anon.post("/reports/emergency/mistake", json={"client_ref": str(uuid.uuid4())})).status_code == 404
    for _ in range(2):  # pressing it twice is the same as once
        assert (await anon.post("/reports/emergency/mistake", json={"client_ref": ref})).status_code == 204
    assert (await worker.get("/partner/emergencies")).json() == [], "the alarm stops"
    row = (await worker.get("/partner/cases?view=unassigned")).json()[0]
    assert row["by_mistake"] and row["status"] == "New", "the case stays until a caseworker looks at it"
    assert (await admin.get("/admin/analytics")).json()["emergencies_unacknowledged"] == 0

    done = (await worker.post(f"{path}/cancel-alert")).json()
    assert done["status"] == "Closed" and done["assigned_to"] == str(world.a1.id)
    assert [h["action"] for h in done["history"]] == ["emergency", "mistake", "alert_cancelled"]
    assert (await coworker.post(f"{path}/cancel-alert")).status_code == 409
    data = (await admin.get("/admin/analytics")).json()
    assert data["emergencies_answered_in_5_minutes_percent"] is None, "a mistake is not a measure of speed"


async def test_a_caseworker_can_still_follow_up_a_mistake(world, anon, login):
    worker = await login(world.a1)
    ref, case = await _alert(anon)
    await anon.post("/reports/emergency/mistake", json={"client_ref": ref})
    assert (await worker.post(f"/partner/cases/{case}/claim")).status_code == 200
    # Someone who is already responding hears about it too, and the case keeps its status.
    ref, case = await _alert(anon)
    await worker.post(f"/partner/emergencies/{case}/acknowledge")
    await anon.post("/reports/emergency/mistake", json={"client_ref": ref})
    detail = (await worker.get(f"/partner/cases/{case}")).json()
    assert detail["by_mistake"] and detail["status"] == "Accepted"


async def test_help_is_offered_even_when_the_ai_is_down(world, anon, monkeypatch):
    from app.services.addis import AddisError

    async def broken(*args, **kwargs):
        raise AddisError("down")
    monkeypatch.setattr(advisor, "chat", broken)
    reply = await anon.post("/ai/chat", json={"message": "I need counselling", "language": "en"})
    assert reply.status_code == 503 and reply.json()["detail"]["show_centers"] is True
