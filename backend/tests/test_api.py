"""WARNING: drops all tables. Use a throwaway database."""
import os, pytest
from fastapi.testclient import TestClient
from app.db import Base, engine
from app.main import app, hits
from seed import seed

c = TestClient(app)

@pytest.fixture(autouse=True)
def fresh():
    Base.metadata.drop_all(engine); seed(); hits.clear()

def auth(who, pw=None):
    r = c.post("/auth/login", json={"email": f"{who}@example.com", "password": pw or os.environ["DEMO_PASSWORD"]})
    return {"Authorization": "Bearer " + r.json()["token"]}

def test_partners_cannot_cross_organizations():
    a, b = auth("partner.a"), auth("partner.b")
    other = c.get("/partner/cases", headers=b).json()[0]["id"]
    assert [x["case_code"] for x in c.get("/partner/cases", headers=a).json()] == ["00000001"]
    assert c.get(f"/partner/cases/{other}", headers=a).status_code == 404
    assert c.patch(f"/partner/cases/{other}/status", headers=a, json={"status": "Closed"}).status_code == 404
    assert c.post(f"/partner/cases/{other}/escalate", headers=a, json={"to_staff_id": 2, "reason": "x"}).status_code == 404

def test_roles_and_admin_privacy():
    adm = auth("admin")
    assert c.get("/partner/cases", headers=adm).status_code == 403
    assert c.get("/admin/stats", headers=auth("partner.a")).status_code == 403
    assert c.get("/partner/cases").status_code == 401
    assert set(c.get("/admin/stats", headers=adm).json()[0]) == {"organization_id", "status", "count"}

def test_report_status_encryption_and_limit():
    r = c.post("/reports", json={"details": "made up", "name": "Test Name", "address": "Demo", "phone": "0900000000", "pin": "4321"})
    code = r.json()["case_code"]
    assert c.post("/reports/status", json={"case_code": code, "pin": "4321"}).json() == {"status": "New"}
    with engine.connect() as k:
        assert "Test Name" not in str(k.exec_driver_sql("select * from reports").all())
    codes = [c.post("/reports/status", json={"case_code": code, "pin": "0000"}).status_code for _ in range(5)]
    assert codes[-1] == 429

def test_temporary_password_must_change():
    temp, new = "temporary-pass-1", "brand-new-pass-2"
    c.post("/admin/partners", headers=auth("admin"), json={"name": "N", "email": "n@example.com", "temporary_password": temp, "organization_id": 1})
    old = auth("n", temp)
    assert c.get("/partner/cases", headers=old).status_code == 403
    t = c.post("/auth/change-password", headers=old, json={"current": temp, "new": new}).json()["token"]
    assert c.get("/partner/cases", headers={"Authorization": "Bearer " + t}).status_code == 200
    assert c.get("/auth/me", headers=old).status_code == 401

def test_alert_reaches_both_organizations():
    assert c.post("/reports/alerts", json={}).status_code == 201
    for who in ("partner.a", "partner.b"):
        assert len(c.get("/partner/alerts", headers=auth(who)).json()) == 1
