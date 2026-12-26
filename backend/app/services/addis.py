"""Client for the Addis AI API (https://docs.addisassistant.com).

The requests match what the official SDK sends (addisai 0.19.0):
  POST   /api/v1/chat_generate              chat; target_language am or om
  POST   /api/v1/translate                  am, om, ti, sw, ha, sid, wal, en in any direction
  POST   /api/v1/scribe/transcribe          speech to text; am, sid, en and others
  GET    /api/v1/scribe/requests/{id}       the result of a transcription that took long
  POST   /api/v1/voice/generations          text to speech; am, sid (no English)
  DELETE /api/v1/voice/clips/{id}           remove the generated clip

The API key never leaves this process. Nothing here logs message content.
"""

import asyncio
import base64
import json
import logging
import re
import time
import uuid
from urllib.parse import urlparse

import httpx

from ..config import get_settings

log = logging.getLogger("addis")
TRANSLATE_LIMIT = 4500
VOICE_TIMEOUT = 150.0
TRANSCRIBE_TIMEOUT = 120.0
POLL_SECONDS = 2.0
# File name and type as Addis AI lists them. Phones call the same file audio/m4a.
AUDIO_FILES = {
    "audio/webm": ("audio.webm", "audio/webm"), "audio/wav": ("audio.wav", "audio/wav"),
    "audio/mpeg": ("audio.mp3", "audio/mpeg"),
}
M4A = ("audio.m4a", "audio/mp4")


class AddisError(Exception):
    """Addis AI could not answer. `code` is safe to log; it holds no user text."""

    def __init__(self, code: str, status: int = 0, detail: str = "", retry_after: float | None = None):
        super().__init__(code)
        self.code = code
        self.status = status
        # Addis AI's own error name, such as INSUFFICIENT_CREDITS.
        self.detail = detail
        self.retry_after = retry_after

    @property
    def temporary(self) -> bool:
        return self.status in (408, 425, 429) or self.status >= 500 or (
            self.status == 409 and self.retry_after is not None)


def split_text(text: str, limit: int = TRANSLATE_LIMIT) -> list[str]:
    """Split on line breaks, then on length, so each part fits one translate call."""
    parts: list[str] = []
    current = ""
    for line in text.split("\n"):
        while len(line) > limit:
            if current:
                parts.append(current)
                current = ""
            parts.append(line[:limit])
            line = line[limit:]
        if current and len(current) + len(line) + 1 > limit:
            parts.append(current)
            current = line
        else:
            current = f"{current}\n{line}" if current else line
    if current:
        parts.append(current)
    return parts


class AddisClient:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        settings = get_settings()
        self._key = settings.addis_api_key
        self._voices = {"am": settings.addis_voice_am, "sid": settings.addis_voice_sid}
        self._http = httpx.AsyncClient(
            base_url=settings.addis_base_url,
            timeout=httpx.Timeout(settings.addis_timeout_seconds, connect=10),
            transport=transport,
        )

    async def close(self) -> None:
        await self._http.aclose()

    async def _request(self, method: str, path: str, **kwargs) -> dict:
        if not self._key:
            raise AddisError("not_configured")
        try:
            response = await self._http.request(
                method, path, headers={"x-api-key": self._key, "Accept": "application/json"}, **kwargs
            )
        except httpx.TimeoutException as exc:
            raise AddisError("timeout") from exc
        except httpx.HTTPError as exc:
            raise AddisError("network") from exc
        try:
            body = response.json() if response.content else {}
        except ValueError:
            body = None
        if response.status_code >= 400:
            raise self._error(method, path, response, body)
        if not isinstance(body, dict):
            raise AddisError("bad_response", response.status_code)
        # Some endpoints wrap the result in {"status", "data"}; chat documents both shapes.
        return body["data"] if isinstance(body.get("data"), dict) else body

    @staticmethod
    def _error(method: str, path: str, response: httpx.Response, body: object) -> AddisError:
        error = body.get("error") if isinstance(body, dict) else None
        name = str(error.get("code") or "") if isinstance(error, dict) else ""
        # Only a plain code is kept. A message could repeat what she wrote.
        detail = name if re.fullmatch(r"[A-Za-z0-9_.-]{1,64}", name) else ""
        try:
            retry_after = float(response.headers["retry-after"])
        except (KeyError, ValueError):
            retry_after = None
        log.warning("Addis AI %s %s: HTTP %s %s", method, re.sub(r"[0-9a-f-]{36}", "<id>", path),
                    response.status_code, detail)
        return AddisError(f"http_{response.status_code}", response.status_code, detail, retry_after)

    async def _patient(self, method: str, path: str, tries: int = 3, **kwargs) -> dict:
        """Try again when Addis AI is busy. Requests carry an id, so a retry is not charged twice."""
        for attempt in range(tries):
            try:
                return await self._request(method, path, **kwargs)
            except AddisError as exc:
                if attempt == tries - 1 or not exc.temporary:
                    raise
                await asyncio.sleep(min(exc.retry_after or 0.7 * 2 ** attempt, 10))
        raise AssertionError("unreachable")

    async def chat(self, prompt: str, system: str, history: list[dict], *, max_tokens: int = 1024) -> str:
        data = await self._patient("POST", "/api/v1/chat_generate", json={
            "prompt": prompt,
            "target_language": "am",
            "system": system,
            "conversation_history": history,
            "generation_config": {"temperature": 0.3, "maxOutputTokens": max_tokens},
        })
        text = data.get("response_text")
        if not isinstance(text, str) or not text.strip():
            raise AddisError("empty_reply")
        return text.strip()

    async def choose(self, prompt: str, audio: bytes, content_type: str) -> str:
        """Ask the chat model one question about a recording. It cannot open WebM, so then it only reads."""
        body = {"prompt": prompt, "target_language": "am",
                "generation_config": {"temperature": 0, "maxOutputTokens": 200}}
        if content_type != "audio/webm":
            name, kind = AUDIO_FILES.get(content_type, M4A)
            try:
                data = await self._request(
                    "POST", "/api/v1/chat_generate", data={"request_data": json.dumps(body)},
                    files={"chat_audio_input": (name, audio, kind)})
                return str(data.get("response_text") or "")
            except AddisError as exc:
                log.warning("Language check without the recording: %s", exc.code)
        data = await self._patient("POST", "/api/v1/chat_generate", json=body)
        return str(data.get("response_text") or "")

    async def translate(self, text: str, source: str, target: str) -> str:
        out = []
        for part in split_text(text):
            if not part.strip():
                out.append(part)
                continue
            data = await self._patient("POST", "/api/v1/translate", json={
                "text": part, "source_language": source, "target_language": target,
            })
            translated = data.get("translation")
            if not isinstance(translated, str) or not translated.strip():
                raise AddisError("empty_translation")
            out.append(translated)
        return "\n".join(out)

    async def transcribe(self, audio: bytes, language: str, content_type: str) -> str:
        request_id = str(uuid.uuid4())
        name, kind = AUDIO_FILES.get(content_type, M4A)
        try:
            data = await self._patient(
                "POST", "/api/v1/scribe/transcribe", timeout=TRANSCRIBE_TIMEOUT,
                params={"backend": "turbo", "chunk": "1120ms", "request_id": request_id,
                        "language": language, "stream": "false"},
                files={"audio": (name, audio, kind)},
            )
        except AddisError as exc:
            if exc.code not in ("timeout", "network"):
                raise
            # The recording may have arrived even though the answer did not.
            data = {"status": "processing"}
        if data.get("status") == "processing":
            data = await self._wait_for_transcript(request_id)
        text = data.get("text")
        if not isinstance(text, str):
            raise AddisError("bad_response")
        if not text.strip():
            raise AddisError("nothing_heard")
        return text.strip()

    async def _wait_for_transcript(self, request_id: str, limit: float = 60) -> dict:
        deadline = time.monotonic() + limit
        while True:
            await asyncio.sleep(POLL_SECONDS)
            try:
                data = await self._request("GET", f"/api/v1/scribe/requests/{request_id}")
                if data.get("status") not in ("processing", "queued"):
                    return data
            except AddisError as exc:
                # 409 IN_PROGRESS means that it is still working.
                if exc.detail.upper() != "IN_PROGRESS":
                    raise
            if time.monotonic() > deadline:
                raise AddisError("timeout")

    async def speak(self, text: str, language: str) -> bytes:
        data = await self._patient("POST", "/api/v1/voice/generations", timeout=VOICE_TIMEOUT, json={
            "text": text, "language": language, "voice_id": self._voices[language],
            "output_format": "mp3_44100", "stream": False, "client_request_id": str(uuid.uuid4()),
        })
        clip_id = data.get("id") or data.get("clip_id")
        try:
            return await self._audio_bytes(data)
        finally:
            if clip_id:
                try:
                    await self._request("DELETE", f"/api/v1/voice/clips/{clip_id}")
                except AddisError as exc:
                    log.warning("Could not delete a voice clip at Addis AI: %s", exc.code)

    async def _audio_bytes(self, data: dict) -> bytes:
        playback = data.get("playback") if isinstance(data.get("playback"), dict) else {}
        url = data.get("audio_url") or playback.get("url") or ""
        inline = next((v for v in (url, *data.values(), *playback.values())
                       if isinstance(v, str) and v.startswith("data:audio")), None)
        if inline:
            return base64.b64decode(inline.split(",", 1)[1])
        if urlparse(url).scheme != "https":
            raise AddisError("no_audio")
        try:
            # A signed URL: the API key is deliberately not sent to it.
            response = await self._http.get(url, follow_redirects=True)
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise AddisError("audio_download") from exc
        if not response.content:
            raise AddisError("no_audio")
        return response.content

    async def self_test(self) -> list[dict]:
        """Try each service once with a harmless word. Costs a few cents of credit."""
        audio: dict[str, bytes] = {}

        async def read_aloud() -> None:
            audio["mp3"] = await self.speak("ሰላም፣ ይህ የድምፅ ሙከራ ነው።", "am")

        async def listen() -> None:
            if "mp3" not in audio:
                raise AddisError("needs_read_aloud")
            await self.transcribe(audio["mp3"], "am", "audio/mpeg")

        async def translate() -> None:
            await self.translate("ሰላም", "am", "sid")

        async def chat() -> None:
            await self.chat("ሰላም", "Reply with one short greeting.", [], max_tokens=60)

        results = []
        for name, step in (("chat", chat), ("sidama", translate), ("read_aloud", read_aloud),
                           ("speech_to_text", listen)):
            try:
                await step()
                results.append({"name": name, "ok": True, "code": None, "detail": None})
            except AddisError as exc:
                results.append({"name": name, "ok": False, "code": exc.code, "detail": exc.detail or None})
        return results
