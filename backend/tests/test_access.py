"""Who may see what: organizations, roles, and the admin's blindness to survivor data."""

import uuid

import pytest
from sqlalchemy import select

from app.db import SessionLocal
from app.main import app
from app.models import Report, StaffUser

from .conftest import PASSWORD

SECRETS = ("Demo details of what happened", "Demo Name", "Demo Address 12", "+251900000055",
           "mornings only")

PROFILE = {"name": "Demo Worker", "phone": "+251900000044", "job_title": "Social worker",
           "languages": ["Amharic", "Sidama"]}


async def _case(anon, body) -> Report:
    response = await anon.post("/reports", json=body)
    assert response.status_code == 201, response.text
    async with SessionLocal() as db:
        return await db.scalar(select(Report).where(Report.case_code == response.json()["case_code"]))


async def test_partner_cannot_read_or_change_another_organizations_case(world, anon, login, report_body):
    case = await _case(anon, report_body)
    owner, outsider = await login(world.a1), await login(world.b1)
    assert (await owner.get(f"/partner/cases/{case.id}")).json()["details"] == report_body["details"]

    url = f"/partner/cases/{case.id}"
    replies = [
        await outsider.get(url),
        await outsider.post(f"{url}/status", json={"status": "Closed"}),
        await outsider.post(f"{url}/claim"),
        await outsider.post(f"{url}/escalate", json={"to_user_id": str(world.b1.id), "reason": "mine now"}),
    ]
    assert [r.status_code for r in replies] == [404] * 4
    assert (await outsider.get("/partner/cases", params={"view": "all"})).json() == []
    assert (await outsider.get("/partner/summary")).json()["organization_open"] == 0
    assert (await owner.get(url)).json()["status"] == "New"


async def test_cannot_escalate_to_another_organization(world, anon, login, report_body):
    case = await _case(anon, report_body)
    client = await login(world.a1)
    url = f"/partner/cases/{case.id}/escalate"
    for target in (world.b1.id, world.admin.id, uuid.uuid4()):
        response = await client.post(url, json={"to_user_id": str(target), "reason": "needs help"})
        assert response.status_code == 422
    assert [c["name"] for c in (await client.get("/partner/coworkers")).json()] == ["a2"]


async def test_admin_is_refused_by_every_partner_route(world, anon, login, report_body):
    case = await _case(anon, report_body)
    admin = await login(world.admin)
    tried = 0
    for path, operations in app.openapi()["paths"].items():
        if not path.startswith("/partner"):
            continue
        for method in operations:
            response = await admin.request(
                method, path.replace("{case_id}", str(case.id)),
                json={"status": "Closed", "to_user_id": str(world.a1.id), "reason": "because"}
                if method == "post" else None)
            assert response.status_code == 403, (method, path)
            tried += 1
    assert tried >= 9


async def test_no_admin_reply_contains_survivor_data(world, anon, login, report_body):
    case = await _case(anon, report_body)
    await anon.post("/reports/emergency", json={"latitude": 7.0512345, "longitude": 38.4712345})
    admin = await login(world.admin)
    await admin.put("/admin/settings/alarm-audio", content=b"ID3 demo")
    for path, operations in app.openapi()["paths"].items():
        if path.startswith("/admin") and "get" in operations and "{" not in path:
            response = await admin.get(path)
            assert response.status_code == 200, path
            for secret in (*SECRETS, case.case_code, str(case.id), "7.0512345", "38.4712345"):
                assert secret not in response.text, path
    counts = (await admin.get("/admin/analytics")).json()
    assert counts["total"] == 2 and counts["by_status"]["New"] == 2
    assert counts["emergencies_unacknowledged"] == 1


async def test_partner_is_refused_by_every_admin_route(world, login):
    partner = await login(world.a1)
    for path, operations in app.openapi()["paths"].items():
        if path.startswith("/admin"):
            for method in operations:
                response = await partner.request(method, path.replace("{item_id}", str(world.a.id))
                                                 .replace("{user_id}", str(world.a1.id)))
                assert response.status_code == 403, (method, path)


async def test_staff_routes_need_a_sign_in(world, anon):
    for path in ("/partner/cases", "/partner/emergencies", "/admin/analytics", "/admin/partners", "/auth/me"):
        assert (await anon.get(path)).status_code == 401


async def test_writes_without_the_dashboard_header_are_refused(world, login):
    admin = await login(world.admin)
    response = await admin.put("/admin/settings", json={},
                                headers={"X-Requested-With": "evil"})
    assert response.status_code == 403


async def test_reset_password_must_be_changed_first(world, login):
    admin = await login(world.admin)
    await admin.patch(f"/admin/partners/{world.a1.id}", json={"temporary_password": "Temporary-Pass-1"})
    client = await login(world.a1, "Temporary-Pass-1")
    for blocked in (await client.get("/partner/cases"), await client.put("/auth/profile", json=PROFILE)):
        assert (blocked.status_code, blocked.json()["detail"]) == (403, "password_change_required")
    changed = await client.post("/auth/change-password", json={
        "current_password": "Temporary-Pass-1", "new_password": "My-Own-Password-2"})
    assert changed.json()["must_change_password"] is False
    assert (await client.get("/partner/cases")).status_code == 200


async def test_deactivation_ends_sessions_and_requeues_cases(world, anon, login, report_body):
    case = await _case(anon, report_body)
    holder = world.a1 if case.assigned_to == world.a1.id else world.a2
    other = world.a2 if holder is world.a1 else world.a1
    client, admin, coworker = await login(holder), await login(world.admin), await login(other)
    await admin.patch(f"/admin/partners/{holder.id}", json={"is_active": False})
    assert (await client.get("/partner/cases")).status_code == 401
    queue = (await coworker.get("/partner/cases", params={"view": "unassigned"})).json()
    assert [c["id"] for c in queue] == [str(case.id)]


async def test_deleted_account_is_gone_but_its_work_is_not(world, anon, login, report_body):
    first, second = await _case(anon, report_body), await _case(anon, report_body)
    holder = world.a1 if first.assigned_to == world.a1.id else world.a2
    other = world.a2 if holder is world.a1 else world.a1
    client, admin, coworker = await login(holder), await login(world.admin), await login(other)
    await client.post(f"/partner/cases/{first.id}/status", json={"status": "Closed", "note": None})
    third = await _case(anon, report_body)
    assert third.assigned_to == holder.id and second.assigned_to == other.id

    path = f"/admin/partners/{holder.id}"
    for refused in (await coworker.delete(path), await anon.delete(path)):
        assert refused.status_code in (401, 403)
    assert (await admin.delete(path)).status_code == 204
    assert (await client.get("/partner/cases")).status_code == 401
    assert (await anon.post("/auth/login", json={"email": holder.email, "password": PASSWORD})).status_code == 401
    assert holder.email not in (await admin.get("/admin/partners")).text
    for again in (await admin.delete(path), await admin.patch(path, json={"is_active": True})):
        assert again.status_code == 404
    assert (await admin.delete(f"/admin/partners/{world.admin.id}")).status_code == 404

    queue = (await coworker.get("/partner/cases", params={"view": "unassigned"})).json()
    assert [c["id"] for c in queue] == [str(third.id)]
    history = (await coworker.get(f"/partner/cases/{first.id}")).json()["history"]
    assert holder.name in [h["actor_name"] for h in history]
    assert (await _case(anon, report_body)).assigned_to == other.id
    async with SessionLocal() as db:
        row = await db.get(StaffUser, holder.id)
        assert row.phone is None and "example.com" not in row.email
    assert (await admin.post("/admin/invitations", json={"email": holder.email, "expires_in_days": 7})).status_code == 201


async def test_logout_ends_the_session_everywhere(world, login):
    first, second = await login(world.a1), await login(world.a1)
    await first.post("/auth/logout")
    assert (await second.get("/auth/me")).status_code == 401


async def test_refresh_token_is_not_an_access_token(world, login, anon):
    client = await login(world.a1)
    refresh = client.cookies["refresh_token"]
    assert (await anon.get("/auth/me", headers={"Cookie": f"access_token={refresh}"})).status_code == 401
    assert (await client.post("/auth/refresh")).status_code == 200


@pytest.mark.parametrize("body", [{"email": "a1@example.com", "password": "nope"},
                                  {"email": "nobody@example.com", "password": "nope"}])
async def test_failed_logins_look_the_same(world, anon, body):
    response = await anon.post("/auth/login", json=body)
    assert (response.status_code, response.json()["detail"]) == (401, "wrong_email_or_password")
