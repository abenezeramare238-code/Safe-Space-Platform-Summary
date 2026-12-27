"""Addis AI is replaced by a stand-in that follows its published request and reply shapes."""

import json

import httpx
import pytest

from app.main import app
from app.models import KnowledgeBaseEntry
from app.db import SessionLocal
from app.services.addis import AddisClient, split_text
from app.services.advisor import EXPLAIN_FALLBACK, NOT_FOUND, OFF_TOPIC


class FakeAddis:
    def __init__(self):
        self.calls: list[tuple[str, str, dict]] = []
        self.reply = "ይህ ጥቃት ሊሆን ይችላል። [[SOURCES 1]] [[REPORT]]"
        self.fail: dict[str, int] = {}
        self.busy = 0
        self.slow = 0
        self.heard = " ሰላም "
        self.judge = "A"
        self.clip = {"audio_url": "https://files.test/a.mp3"}

    def __call__(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if request.url.host == "files.test":
            assert "x-api-key" not in request.headers
            return httpx.Response(200, content=b"ID3-audio")
        assert request.headers["x-api-key"] == "test-key"
        is_json = request.headers.get("content-type") == "application/json"
        body = json.loads(request.content) if is_json else {"raw": request.content, "q": dict(request.url.params)}
        self.calls.append((request.method, path, body))
        if self.busy:
            self.busy -= 1
            return httpx.Response(429, headers={"retry-after": "0"}, json={"error": {"code": "BUSY"}})
        if path in self.fail:
            if self.fail[path] == 0:
                raise httpx.ReadTimeout("slow")
            return httpx.Response(self.fail[path], json={"status": "error", "error": {"code": "x"}})
        if path.endswith("chat_generate"):
            judging = "raw" in body or "written down three times" in body["prompt"]
            return httpx.Response(200, json={
                "response_text": self.judge if judging else self.reply, "finish_reason": "stop"})
        if path.endswith("translate"):
            return httpx.Response(200, json={"status": "success", "data": {
                "translation": f"<{body['target_language']}>{body['text']}"}})
        if path.endswith("transcribe"):
            # As strict as the official SDK's contract.
            if not {"backend", "chunk", "request_id", "stream"} <= set(body["q"]):
                return httpx.Response(422, json={"status": "error", "error": {"code": "INVALID_REQUEST"}})
            if self.slow:
                return httpx.Response(202, json={"data": {"status": "processing", "request_id": body["q"]["request_id"]}})
            heard = self.heard if isinstance(self.heard, str) else self.heard[body["q"]["language"]]
            return httpx.Response(200, json={"status": "success", "data": {"text": heard, "usage": {"settled": True}}})
        if "/scribe/requests/" in path:
            self.slow -= 1
            if self.slow > 0:
                return httpx.Response(409, json={"error": {"code": "IN_PROGRESS"}})
            return httpx.Response(200, json={"data": {"text": self.heard, "usage": {"settled": True}}})
        if path.endswith("generations"):
            return httpx.Response(200, json={"status": "success", "data": {"id": "c1", **self.clip}})
        return httpx.Response(204)


@pytest.fixture
async def addis(world, monkeypatch):
    monkeypatch.setattr("app.services.addis.POLL_SECONDS", 0)
    async with SessionLocal() as db:
        db.add(KnowledgeBaseEntry(language="am", category="safety", title="Safety", content="Go to people. 72 hours."))
        await db.commit()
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
        "code": "ai_unavailable", "reason": "timeout", "show_emergency": danger, "show_centers": False}


async def test_report_draft(world, anon, addis):
    addis.reply = "ማጠቃለያ [[SOURCES 1]]"
    data = (await anon.post("/ai/report-draft", json={
        "language": "am", "history": [{"role": "user", "content": "መታኝ"}]})).json()
    assert data == {"explanation": "ማጠቃለያ", "summary": "ማጠቃለያ", "reply_language": "am"}


async def test_transcription_keeps_nothing(world, anon, addis, tmp_path, monkeypatch):
    monkeypatch.setenv("TMPDIR", str(tmp_path))
    audio = b"\x00" * 3_000_000
    response = await anon.post("/ai/transcribe", params={"language": "sid"}, content=audio,
                               headers={"Content-Type": "audio/m4a"})
    assert response.json()["text"] == "ሰላም"
    query = next(c[2]["q"] for c in addis.calls if c[2].get("q", {}).get("language") == "sid")
    assert query.pop("request_id")
    assert query == {"backend": "turbo", "chunk": "1120ms", "language": "sid", "stream": "false"}
    assert b"audio/mp4" in addis.calls[0][2]["raw"], "the type name that Addis AI lists for m4a"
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


async def _ask(anon, message="ጥያቄ", language="am"):
    response = await anon.post("/ai/chat", json={"message": message, "language": language})
    assert response.status_code == 200, response.text
    return response.json()


async def test_grounded_answer_names_its_source(world, anon, addis):
    addis.reply = "በ72 ሰዓታት ውስጥ ሂጂ። [[SOURCES 1]]"
    data = await _ask(anon)
    assert data["reply"] == "በ72 ሰዓታት ውስጥ ሂጂ።"
    assert data["sources"] == ["Safety"] and data["from_knowledge_base"]


@pytest.mark.parametrize("reply", [
    "ፓሪስ የፈረንሳይ ዋና ከተማ ናት።",                      # no source named
    "ወደ ሰዎች ሂጂ። [[SOURCES 9]]",                    # a passage that does not exist
    "በ48 ሰዓታት ውስጥ ሂጂ። [[SOURCES 1]]",              # a number that the passage does not hold
    "በ 0911223344 ደውይ። [[SOURCES 1]]",             # an invented phone number
    "በአንቀጽ 999 መሠረት ወንጀል ነው። [[LISTEN]]",           # law hidden in a comforting reply
    "ሕጉ በአንቀጽ ያዛል። [[LISTEN]]",
    "ምንም [[NOT_FOUND]]", "[[SOURCES 1]]",
])
async def test_anything_outside_the_knowledge_base_is_replaced(world, anon, addis, reply):
    addis.reply = reply
    data = await _ask(anon)
    assert data["reply"] == NOT_FOUND["am"] == data["model_reply_text"]
    assert data["sources"] == [] and not data["from_knowledge_base"]


async def test_off_topic_questions_are_declined_in_her_language(world, anon, addis):
    addis.reply = "ዶሮ ወጥ እንዲህ ይሠራል... [[OFF_TOPIC]] [[REPORT]]"
    assert (await _ask(anon))["reply"] == OFF_TOPIC["am"]
    english = await _ask(anon, "How do I cook doro wat?", "en")
    assert english["reply"] == OFF_TOPIC["en"] and not english["offer_report"]
    assert (await _ask(anon, "hi", "sid"))["reply"] == "<sid>" + OFF_TOPIC["am"]


async def test_comfort_needs_no_source_and_her_own_numbers_are_allowed(world, anon, addis):
    addis.reply = "ለ3 ዓመት ይህን መሸከም ከባድ ነው። [[LISTEN]]"
    assert (await _ask(anon, "ለ3 ዓመት መታኝ"))["reply"].startswith("ለ3 ዓመት")
    assert (await _ask(anon, "መታኝ"))["reply"] == NOT_FOUND["am"]


async def test_danger_still_shows_when_the_answer_is_replaced(world, anon, addis):
    addis.reply = "ያልተረጋገጠ። [[DANGER]]"
    data = await _ask(anon)
    assert data["reply"] == NOT_FOUND["am"] and data["show_emergency"]


async def test_report_explanation_must_rest_on_the_knowledge_base(world, anon, addis):
    addis.reply = "አንቀጽ 999 ነው።"
    data = (await anon.post("/ai/report-draft", json={
        "language": "en", "history": [{"role": "user", "content": "he hit me"}]})).json()
    assert data["explanation"] == EXPLAIN_FALLBACK["en"]


async def test_admin_can_turn_the_advisor_or_voice_off(world, anon, addis, login):
    admin = await login(world.admin)
    settings = (await admin.get("/admin/settings")).json()
    await admin.put("/admin/settings", json=settings | {"voice_enabled": False})
    assert (await anon.post("/ai/speech", json={"text": "ሰላም", "language": "am"})).status_code == 503
    assert (await anon.post("/ai/transcribe", params={"language": "am"}, content=b"x",
                            headers={"Content-Type": "audio/m4a"})).status_code == 503
    assert (await _ask(anon))["reply"]
    await admin.put("/admin/settings", json=settings | {"advisor_enabled": False})
    refused = await anon.post("/ai/chat", json={"message": "ይገድለኛል", "language": "am"})
    assert refused.status_code == 503 and refused.json()["detail"]["show_emergency"]
    assert addis.calls and (await anon.get("/reports/app-settings")).json()["advisor_enabled"] is False


async def _hear(anon):
    return await anon.post("/ai/transcribe", params={"language": "am"}, content=b"x",
                           headers={"Content-Type": "audio/m4a"})


HEARD = {"am": "ባለቤቴ መታኝ", "sid": "sidama words", "en": "my husband"}


@pytest.mark.parametrize("answer, language", [("A", "am"), ("B", "sid"), ("The answer is C.", "en"),
                                              ("I cannot tell", "am"), ("D", "am")])
async def test_the_spoken_language_is_found(world, anon, addis, answer, language):
    addis.heard, addis.judge = HEARD, answer
    result = (await _hear(anon)).json()
    assert (result["language"], result["text"]) == (language, HEARD[language])
    assert result["others"] == {k: v for k, v in HEARD.items() if k != language}


async def test_language_check_can_fail_and_silence_in_two_languages_needs_none(world, anon, addis):
    addis.heard, addis.fail["/api/v1/chat_generate"] = HEARD, 500
    assert (await _hear(anon)).json()["language"] == "am"
    addis.calls.clear()
    addis.heard = {"am": "", "sid": "sidama words", "en": " "}
    result = (await _hear(anon)).json()
    assert (result["language"], result["others"]) == ("sid", {})
    assert not [c for c in addis.calls if c[1].endswith("chat_generate")]


async def test_browser_recordings_are_judged_from_the_text_alone(world, anon, addis):
    addis.heard, addis.judge = HEARD, "C"
    response = await anon.post("/ai/transcribe", params={"language": "am"}, content=b"x",
                               headers={"Content-Type": "audio/webm"})
    assert response.json()["language"] == "en"
    judged = [c[2] for c in addis.calls if c[1].endswith("chat_generate")]
    assert len(judged) == 1 and "raw" not in judged[0] and all(t in judged[0]["prompt"] for t in HEARD.values())


async def test_slow_transcription_is_waited_for(world, anon, addis):
    addis.slow = 3
    assert (await _hear(anon)).json()["text"] == "ሰላም"
    asked = {c[1].split("/")[-1] for c in addis.calls if "/requests/" in c[1]}
    sent = {c[2]["q"]["request_id"] for c in addis.calls if c[1].endswith("transcribe")}
    assert asked == sent and len(sent) == 3


async def test_silence_is_not_an_outage(world, anon, addis):
    addis.heard = " "
    response = await _hear(anon)
    assert (response.status_code, response.json()["detail"]) == (422, "nothing_heard")


async def test_busy_is_tried_again_with_the_same_id(world, anon, addis):
    addis.busy = 2
    assert (await anon.post("/ai/speech", json={"text": "ሰላም", "language": "am"})).status_code == 200
    ids = [c[2]["client_request_id"] for c in addis.calls if c[1].endswith("generations")]
    assert len(ids) == 3 and len(set(ids)) == 1


@pytest.mark.parametrize("clip", [
    {"playback": {"url": "https://files.test/a.mp3"}}, {"audio_url": "data:audio/mpeg;base64,SUQzLWF1ZGlv"},
    {"audio_data": "data:audio/mpeg;base64,SUQzLWF1ZGlv", "audio_url": "https://files.test/a.mp3"}])
async def test_every_place_the_audio_can_be(world, anon, addis, clip):
    addis.clip = clip
    assert (await anon.post("/ai/speech", json={"text": "ሰላም", "language": "am"})).content == b"ID3-audio"


async def test_admin_check_names_the_reason(world, anon, addis, login):
    admin = await login(world.admin)
    assert all(r["ok"] for r in (await admin.post("/admin/settings/test-ai")).json())
    addis.fail["/api/v1/voice/generations"] = 402
    results = {r["name"]: r for r in (await admin.post("/admin/settings/test-ai")).json()}
    assert results["chat"]["ok"] and results["read_aloud"]["code"] == "http_402"
    assert results["speech_to_text"]["code"] == "needs_read_aloud"
    partner = await login(world.a1)
    assert (await partner.post("/admin/settings/test-ai")).status_code == 403


def test_split_text_loses_nothing():
    text = "\n".join(["a" * 30, "", "b" * 250, "c"])
    parts = split_text(text, 100)
    assert all(len(p) <= 100 for p in parts)
    assert "".join(parts).replace("\n", "") == text.replace("\n", "")
