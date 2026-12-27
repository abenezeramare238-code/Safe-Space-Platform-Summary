from datetime import timedelta

from sqlalchemy import update

from app.db import SessionLocal
from app.main import app
from app.models import Report
from app.security import utcnow


async def test_defaults_and_changes_reach_the_app(world, anon, login):
    public = (await anon.get("/reports/app-settings")).json()
    assert public["platform_name"] == "Safe Space" and public["tutorial_url"] is None
    admin = await login(world.admin)
    settings = (await admin.get("/admin/settings")).json()
    assert settings["invite_days"] == 7 and settings["email_ready"] is False
    changed = settings | {"tutorial_url": "https://youtu.be/demo12345", "police_phone": "911",
                          "platform_name": "New name", "invite_days": None}
    assert (await admin.put("/admin/settings", json=changed)).status_code == 200
    public = (await anon.get("/reports/app-settings")).json()
    assert (public["tutorial_url"], public["police_phone"]) == ("https://youtu.be/demo12345", "911")
    assert set(public) == {"platform_name", "tagline", "tutorial_url", "police_phone",
                           "advisor_enabled", "voice_enabled"}


async def test_bad_settings_are_refused(world, login):
    admin = await login(world.admin)
    settings = (await admin.get("/admin/settings")).json()
    for bad in ({"tutorial_url": "https://evil.example/x"}, {"tutorial_url": "javascript:alert(1)"},
                {"tutorial_url": "http://youtu.be/x"}, {"waiting_hours": 0}, {"platform_name": " "}, {"invite_days": 3}):
        assert (await admin.put("/admin/settings", json=settings | bad)).status_code == 422, bad


async def test_there_is_no_organization_management_or_direct_account_creation():
    paths = app.openapi()["paths"]
    assert not [p for p in paths if "organization" in p]
    assert "post" not in paths["/admin/partners"]


async def test_success_metrics(world, anon, login, report_body):
    admin = await login(world.admin)
    empty = (await admin.get("/admin/analytics")).json()
    assert empty["median_emergency_response_minutes"] is None and empty["closed_or_referred_percent"] is None

    for _ in range(3):
        await anon.post("/reports/emergency", json={})
    client = await login(world.a1)
    alerts = (await client.get("/partner/emergencies")).json()
    for minutes, alert in zip((2, 10, 60), alerts):
        async with SessionLocal() as db:
            await db.execute(update(Report).where(Report.id == alert["id"])
                             .values(created_at=utcnow() - timedelta(minutes=minutes)))
            await db.commit()
        if minutes < 60:
            await client.post(f"/partner/emergencies/{alert['id']}/acknowledge")
    await anon.post("/reports", json=report_body)
    async with SessionLocal() as db:
        await db.execute(update(Report).where(Report.is_emergency.is_(False))
                         .values(created_at=utcnow() - timedelta(hours=30)))
        await db.commit()
    data = (await admin.get("/admin/analytics")).json()
    assert data["waiting_too_long"] == 1
    case = [c for u in (world.a1, world.a2) for c in (await (await login(u)).get("/partner/cases")).json()
            if not c["is_emergency"]][0]
    assert case["waiting_too_long"]
    for user in (world.a1,):
        await (await login(user)).post(f"/partner/cases/{case['id']}/status", json={"status": "Referred"})
    data = (await admin.get("/admin/analytics")).json()
    assert 5.9 <= data["median_emergency_response_minutes"] <= 6.1
    assert data["emergencies_answered_in_5_minutes_percent"] == 33.3
    assert 29.9 <= data["median_first_action_hours"] <= 30.1
    assert data["closed_or_referred_percent"] == 25.0
    assert data["waiting_too_long"] == 0


async def test_success_metrics_follow_the_chosen_period(world, anon, login, report_body):
    code = (await anon.post("/reports", json=report_body)).json()["case_code"]
    async with SessionLocal() as db:
        await db.execute(update(Report).where(Report.case_code == code)
                         .values(created_at=utcnow() - timedelta(days=20), status="Closed"))
        await db.commit()
    admin = await login(world.admin)
    found = {d: (await admin.get("/admin/analytics", params={"days": d})).json() for d in (7, 30, 90)}
    assert [found[d]["closed_or_referred_percent"] for d in (7, 30, 90)] == [None, 100, 100]
    assert {found[d]["created_last_30_days"] for d in found} == {1}
    assert (await admin.get("/admin/analytics", params={"days": 5})).status_code == 422


async def test_the_alarm_sound_reaches_caseworkers_but_not_the_public(world, anon, login):
    admin, partner = await login(world.admin), await login(world.a1)
    settings = (await admin.get("/admin/settings")).json()
    assert settings["alarm_sound"] == "siren"
    assert (await partner.get("/partner/summary")).json()["alarm_sound"] == "siren"
    assert (await admin.put("/admin/settings", json=settings | {"alarm_sound": "bell"})).status_code == 200
    assert (await partner.get("/partner/summary")).json()["alarm_sound"] == "bell"
    assert "alarm_sound" not in (await anon.get("/reports/app-settings")).json()
    for bad in ("", "silence", None):
        assert (await admin.put("/admin/settings", json=settings | {"alarm_sound": bad})).status_code == 422


async def test_the_admin_can_upload_an_alarm(world, anon, login):
    admin, partner = await login(world.admin), await login(world.a1)
    settings, path = (await admin.get("/admin/settings")).json(), "/admin/settings/alarm-audio"
    custom = settings | {"alarm_sound": "custom"}
    assert settings["alarm_audio_name"] is None and (await partner.get("/partner/alarm-audio")).status_code == 404
    assert (await admin.put("/admin/settings", json=custom)).status_code == 409
    for client in (partner, anon):
        assert (await client.put(path, content=b"ID3 demo")).status_code in (401, 403)
        assert (await client.get(path)).status_code in (401, 403)
    assert (await anon.get("/partner/alarm-audio")).status_code == 401
    for data, code in ((b"<html>hello</html>", 415), (b"", 415), (b"ID3" + b"0" * (3 * 1024 * 1024), 413)):
        assert (await admin.put(path, content=data)).status_code == code

    sent = await admin.put(path, content=b"ID3 first", params={"name": "ድምፅ & 1.mp3"})
    assert sent.json() == {"name": "ድምፅ & 1.mp3"}
    assert (await partner.get("/partner/summary")).json()["alarm_version"] is None, "not chosen yet"
    assert (await admin.put("/admin/settings", json=custom)).json()["alarm_audio_name"] == "ድምፅ & 1.mp3"
    first = (await partner.get("/partner/summary")).json()
    assert first["alarm_sound"] == "custom" and first["alarm_version"]
    await admin.put(path, content=b"ID3 second")
    assert (await partner.get("/partner/summary")).json()["alarm_version"] != first["alarm_version"]
    file = await partner.get("/partner/alarm-audio")
    assert file.content == b"ID3 second" and file.headers["content-type"] == "application/octet-stream"
