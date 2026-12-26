"""Addis AI is replaced by a stand-in that follows its published request and reply shapes."""

import json

import httpx
import pytest

from app.main import app
from app.models import KnowledgeBaseEntry
from app.db import SessionLocal
from app.services.addis import AddisClient, split_text


class FakeAddis:
    def __init__(self):
        self.calls: list[tuple[str, str, dict]] = []
        self.reply = "ይህ ጥቃት ሊሆን ይችላል። [[REPORT]]"
        self.fail: dict[str, int] = {}

    def __call__(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if request.url.host == "files.test":
            assert "x-api-key" not in request.headers
            return httpx.Response(200, content=b"ID3-audio")
        assert request.headers["x-api-key"] == "test-key"
        is_json = request.headers.get("content-type") == "application/json"
        body = json.loads(request.content) if is_json else {"raw": request.content, "q": dict(request.url.params)}
        self.calls.append((request.method, path, body))
        if path in self.fail:
            if self.fail[path] == 0:
                raise httpx.ReadTimeout("slow")
            return httpx.Response(self.fail[path], json={"status": "error", "error": {"code": "x"}})
        if path.endswith("chat_generate"):
            return httpx.Response(200, json={"response_text": self.reply, "finish_reason": "stop"})
        if path.endswith("translate"):
            return httpx.Response(200, json={"status": "success", "data": {
                "translation": f"<{body['target_language']}>{body['text']}"}})
        if path.endswith("transcribe"):
            return httpx.Response(200, json={"status": "success", "data": {"text": " ሰላም "}})
        if path.endswith("generations"):
            return httpx.Response(200, json={"status": "success", "data": {
                "clip_id": "c1", "audio_url": "https://files.test/a.mp3"}})
        return httpx.Response(204)


@pytest.fixture
async def addis():
    fake = FakeAddis()
    app.state.addis = AddisClient(transport=httpx.MockTransport(fake))
    yield fake
    await app.state.addis.close()


async def test_amharic_chat_injects_knowledge_and_strips_markers(world, anon, addis):
    async with SessionLocal() as db:
        db.add_all([KnowledgeBaseEntry(language="am", category="law", title="T1", content="UNIQUE-LAW"),
                    KnowledgeBaseEntry(language="am", category="law", title="T2", content="HIDDEN", is_active=False)])
        await db.commit()
    data = (await anon.post("/ai/chat", json={"message": "ባለቤቴ መታኝ", "language": "am"})).json()
    assert data["reply"] == "ይህ ጥቃት ሊሆን ይችላል።" and data["offer_report"]
    assert not data["show_emergency"]
    (_, _, body), = addis.calls
    assert body["target_language"] == "am"
    assert "UNIQUE-LAW" in body["system"] and "HIDDEN" not in body["system"]


async def test_sidama_goes_through_amharic(world, anon, addis):
    data = (await anon.post("/ai/chat", json={"message": "hello", "language": "sid"})).json()
    assert data["model_user_text"] == "<am>hello" and data["reply"].startswith("<sid>")
    assert data["reply_language"] == "sid"


async def test_english_reply_is_translated_and_falls_back_to_amharic(world, anon, addis):
    body = {"message": "He hits me", "language": "en"}
    assert (await anon.post("/ai/chat", json=body)).json()["reply"].startswith("<en>")
    addis.fail["/api/v1/translate"] = 502
    data = (await anon.post("/ai/chat", json=body)).json()
    assert data["reply_language"] == "am" and data["reply"]


@pytest.mark.parametrize("message,danger", [
    ("He says he will kill me tonight", True), ("ይገድለኛል", True), ("I want to die", True),
    ("I have begun to read about my rights", False)])
async def test_danger_brings_up_emergency_help_even_if_the_ai_is_down(world, anon, addis, message, danger):
    body = {"message": message, "language": "en"}
    assert (await anon.post("/ai/chat", json=body)).json()["show_emergency"] is danger
    addis.fail["/api/v1/chat_generate"] = 0
    failed = await anon.post("/ai/chat", json=body)
    assert failed.status_code == 503
    assert failed.json()["detail"] == {
        "code": "ai_unavailable", "reason": "timeout", "show_emergency": danger}


async def test_report_draft(world, anon, addis):
    addis.reply = "ማጠቃለያ"
    data = (await anon.post("/ai/report-draft", json={
        "language": "am", "history": [{"role": "user", "content": "መታኝ"}]})).json()
    assert data == {"explanation": "ማጠቃለያ", "summary": "ማጠቃለያ", "reply_language": "am"}


async def test_transcription_keeps_nothing(world, anon, addis, tmp_path, monkeypatch):
    monkeypatch.setenv("TMPDIR", str(tmp_path))
    audio = b"\x00" * 3_000_000
    response = await anon.post("/ai/transcribe", params={"language": "sid"}, content=audio,
                               headers={"Content-Type": "audio/m4a"})
    assert response.json() == {"text": "ሰላም"}
    assert addis.calls[0][2]["q"] == {"backend": "turbo", "language": "sid"}
    assert b'name="audio"' in addis.calls[0][2]["raw"]
    assert list(tmp_path.iterdir()) == []


async def test_transcription_limits(world, anon, addis):
    async def send(content, kind="audio/m4a"):
        return (await anon.post("/ai/transcribe", params={"language": "am"}, content=content,
                                headers={"Content-Type": kind})).status_code
    assert await send(b"") == 422
    assert await send(b"x", "text/html") == 415
    assert await send(b"x" * (10 * 1024 * 1024 + 1)) == 413


async def test_speech_returns_audio_and_deletes_the_clip(world, anon, addis):
    response = await anon.post("/ai/speech", json={"text": "ሰላም", "language": "sid"})
    assert response.content == b"ID3-audio" and response.headers["content-type"] == "audio/mpeg"
    assert addis.calls[0][2]["voice_id"] == "sid-tigist"
    assert addis.calls[-1][:2] == ("DELETE", "/api/v1/voice/clips/c1")
    assert (await anon.post("/ai/speech", json={"text": "hi", "language": "en"})).status_code == 422


async def test_without_a_key_the_ai_is_calmly_unavailable(world, anon, addis):
    app.state.addis._key = ""
    response = await anon.post("/ai/chat", json={"message": "hi", "language": "am"})
    assert response.status_code == 503 and response.json()["detail"]["reason"] == "not_configured"


def test_split_text_loses_nothing():
    text = "\n".join(["a" * 30, "", "b" * 250, "c"])
    parts = split_text(text, 100)
    assert all(len(p) <= 100 for p in parts)
    assert "".join(parts).replace("\n", "") == text.replace("\n", "")
