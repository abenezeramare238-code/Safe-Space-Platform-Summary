import smtplib
from datetime import timedelta

import pytest
from sqlalchemy import select, text, update

from app.config import get_settings
from app.db import SessionLocal
from app.models import Invitation
from app.security import utcnow

PROFILE = {"name": "Demo Third", "phone": "+251900000033", "job_title": "Social worker",
           "languages": ["Sidama", "Amharic"]}


async def _invite(admin, days=7, email="third@example.com"):
    response = await admin.post("/admin/invitations", json={"email": email, "expires_in_days": days})
    assert response.status_code == 201, response.text
    data = response.json()
    return data, data["link"].split("#")[1]


async def test_invite_accept_profile_then_work(world, anon, login, report_body):
    admin = await login(world.admin)
    data, token = await _invite(admin)
    assert data["link"].startswith("http://dashboard.test/invite#") and data["emailed"] is False
    async with SessionLocal() as db:
        assert token not in (await db.execute(text("SELECT row_to_json(i)::text FROM invitations i"))).scalar_one()
    assert "link" not in (await admin.get("/admin/invitations")).json()[0]

    assert (await anon.post("/auth/invitation", json={"token": token})).json()["email"] == "third@example.com"
    joined = await anon.post("/auth/invitation/accept", json={"token": token, "password": "Own-Password-11"})
    assert joined.status_code == 201
    me = joined.json()
    assert me["role"] == "partner" and me["organization_name"] == "Org A" and not me["profile_completed"]

    # No cases, and no new reports, before the profile is filled in.
    blocked = await anon.get("/partner/cases")
    assert (blocked.status_code, blocked.json()["detail"]) == (403, "profile_required")
    a1 = await login(world.a1)
    assert "third" not in {c["name"] for c in (await a1.get("/partner/coworkers")).json()}
    saved = await anon.put("/auth/profile", json=PROFILE)
    assert saved.json()["profile_completed"] and saved.json()["languages"] == "Sidama, Amharic"
    assert (await anon.get("/partner/cases")).status_code == 200
    for _ in range(3):
        await anon.post("/reports", json=report_body)
    assert len((await anon.get("/partner/cases")).json()) == 1, "takes a turn like everyone else"
    assert (await admin.get("/admin/invitations")).json() == []

    again = await anon.post("/auth/invitation/accept", json={"token": token, "password": "Own-Password-11"})
    assert again.status_code == 404, "a link works once"


@pytest.mark.parametrize("days", [1, 7, 15, None])
async def test_expiry_choices(world, anon, login, days):
    admin = await login(world.admin)
    data, token = await _invite(admin, days)
    assert (data["expires_at"] is None) == (days is None)
    async with SessionLocal() as db:
        invitation = await db.scalar(select(Invitation))
        if days:
            assert abs(invitation.expires_at - utcnow() - timedelta(days=days)) < timedelta(minutes=1)
            await db.execute(update(Invitation).values(expires_at=utcnow() - timedelta(seconds=1)))
        else:
            await db.execute(update(Invitation).values(created_at=utcnow() - timedelta(days=4000)))
        await db.commit()
    status = (await anon.post("/auth/invitation", json={"token": token})).status_code
    assert status == (404 if days else 200)
    accept = await anon.post("/auth/invitation/accept", json={"token": token, "password": "Own-Password-11"})
    assert accept.status_code == (404 if days else 201)


async def test_other_expiry_values_are_refused(world, login):
    admin = await login(world.admin)
    for body in ({"email": "x@example.com", "expires_in_days": 30}, {"email": "x@example.com"},
                 {"email": "not-an-email", "expires_in_days": 7}):
        assert (await admin.post("/admin/invitations", json=body)).status_code == 422


async def test_new_invitation_replaces_the_old_and_can_be_cancelled(world, anon, login):
    admin = await login(world.admin)
    _, old = await _invite(admin)
    data, new = await _invite(admin)
    assert (await anon.post("/auth/invitation", json={"token": old})).status_code == 404
    assert (await anon.post("/auth/invitation", json={"token": new})).status_code == 200
    assert (await admin.delete(f"/admin/invitations/{data['id']}")).status_code == 204
    assert (await anon.post("/auth/invitation", json={"token": new})).status_code == 404


async def test_only_the_admin_can_invite_and_only_new_people(world, anon, login):
    body = {"email": "A1@example.com", "expires_in_days": 7}
    assert (await anon.post("/admin/invitations", json=body)).status_code == 401
    assert (await (await login(world.a1)).post("/admin/invitations", json=body)).status_code == 403
    taken = await (await login(world.admin)).post("/admin/invitations", json=body)
    assert (taken.status_code, taken.json()["detail"]) == (409, "email_already_used")


async def test_email_is_sent_when_set_up_and_failure_is_reported(world, login, monkeypatch):
    sent = []

    class Server:
        def __init__(self, host, port, timeout):
            if host == "down.test":
                raise OSError
        def __enter__(self): return self
        def __exit__(self, *_): return None
        def starttls(self, context): sent.append("tls")
        def login(self, user, password): sent.append(user)
        def send_message(self, message): sent.append(message)

    monkeypatch.setattr(smtplib, "SMTP", Server)
    for key, value in {"smtp_host": "mail.test", "smtp_user": "app@example.com", "smtp_password": "x"}.items():
        monkeypatch.setattr(get_settings(), key, value)
    admin = await login(world.admin)
    data, token = await _invite(admin)
    assert data["emailed"] and sent[:2] == ["tls", "app@example.com"]
    assert sent[2]["To"] == "third@example.com" and token in sent[2].get_content()
    monkeypatch.setattr(get_settings(), "smtp_host", "down.test")
    data, _ = await _invite(admin)
    assert data["emailed"] is False and data["link"]
