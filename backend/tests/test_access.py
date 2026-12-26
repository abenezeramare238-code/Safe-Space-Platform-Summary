"""Who may see what: organizations, roles, and the admin's blindness to survivor data."""

import json
import uuid

import pytest
from sqlalchemy import select

from app.db import SessionLocal
from app.main import app
from app.models import Report, StaffUser

SECRETS = ("Demo details of what happened", "Demo Name", "Demo Address 12", "+251900000055",
           "mornings only")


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
    response = await admin.post("/admin/organizations", json={"name": "X"},
                                headers={"X-Requested-With": "evil"})
    assert response.status_code == 403


async def test_new_partner_must_change_password_first(world, login):
    admin = await login(world.admin)
    created = await admin.post("/admin/partners", json={
        "name": "New Worker", "email": "new@example.com", "temporary_password": "Temporary-Pass-1",
        "organization_id": str(world.a.id)})
    assert created.status_code == 201 and "password" not in json.dumps(created.json()).replace(
        "must_change_password", "")
    async with SessionLocal() as db:
        user = await db.scalar(select(StaffUser).where(StaffUser.email == "new@example.com"))
    client = await login(user, "Temporary-Pass-1")
    blocked = await client.get("/partner/cases")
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
