import httpx
from fastapi.testclient import TestClient
from app.main import app, hits

c = TestClient(app)

def test_chat_with_fake_addis(monkeypatch):
    hits.clear(); monkeypatch.setenv("ADDIS_API_KEY", "fake")
    monkeypatch.setattr(httpx, "post", lambda url, **kw: httpx.Response(200, json={"response_text": "ok"}, request=httpx.Request("POST", url)))
    assert c.post("/reports/ai/chat", json={"text": "he has a knife", "language": "en"}).json() == {"reply": "ok", "danger": True}

def test_danger_still_flagged_without_ai(monkeypatch):
    hits.clear(); monkeypatch.delenv("ADDIS_API_KEY", raising=False)
    assert c.post("/reports/ai/chat", json={"text": "in danger", "language": "en"}).json()["danger"]
    assert c.post("/reports/ai/chat", json={"text": "hello", "language": "en"}).status_code == 503
