"""Client for the Addis AI API (https://docs.addisassistant.com).

Endpoints used, as documented in December 2026:
  POST   /api/v1/chat_generate              chat; target_language am or om
  POST   /api/v1/translate                  text translation, 5,000 characters a call
  POST   /api/v1/scribe/transcribe          speech to text; am, sid, en
  POST   /api/v1/voice/generations          text to speech; am, sid (no English)
  DELETE /api/v1/voice/clips/{id}           remove the generated clip

The API key never leaves this process. Nothing here logs message content.
"""

import base64
import logging
from urllib.parse import urlparse

import httpx

from ..config import get_settings

log = logging.getLogger("addis")
TRANSLATE_LIMIT = 4500


class AddisError(Exception):
    """Addis AI could not answer. `code` is safe to log; it holds no user text."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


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
                method, path, headers={"x-api-key": self._key}, **kwargs
            )
        except httpx.TimeoutException as exc:
            raise AddisError("timeout") from exc
        except httpx.HTTPError as exc:
            raise AddisError("network") from exc
        if response.status_code >= 400:
            code = f"http_{response.status_code}"
            log.warning("Addis AI %s %s returned %s", method, path.split("?")[0], code)
            raise AddisError(code)
        if not response.content:
            return {}
        try:
            body = response.json()
        except ValueError as exc:
            raise AddisError("bad_response") from exc
        if not isinstance(body, dict):
            raise AddisError("bad_response")
        # Some endpoints wrap the result in {"status", "data"}; chat documents both shapes.
        return body["data"] if isinstance(body.get("data"), dict) else body

    async def chat(self, prompt: str, system: str, history: list[dict], *, max_tokens: int = 1024) -> str:
        data = await self._request("POST", "/api/v1/chat_generate", json={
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

    async def translate(self, text: str, source: str, target: str) -> str:
        out = []
        for part in split_text(text):
            if not part.strip():
                out.append(part)
                continue
            data = await self._request("POST", "/api/v1/translate", json={
                "text": part, "source_language": source, "target_language": target,
            })
            translated = data.get("translation")
            if not isinstance(translated, str) or not translated.strip():
                raise AddisError("empty_translation")
            out.append(translated)
        return "\n".join(out)

    async def transcribe(self, audio: bytes, language: str, content_type: str) -> str:
        data = await self._request(
            "POST", "/api/v1/scribe/transcribe",
            params={"backend": "turbo", "language": language},
            files={"audio": ("audio.m4a", audio, content_type)},
        )
        text = data.get("text")
        if not isinstance(text, str) or not text.strip():
            raise AddisError("empty_transcript")
        return text.strip()

    async def speak(self, text: str, language: str) -> bytes:
        data = await self._request("POST", "/api/v1/voice/generations", json={
            "text": text, "language": language, "voice_id": self._voices[language],
            "output_format": "mp3_44100",
        })
        clip_id = data.get("clip_id") or data.get("id")
        try:
            return await self._audio_bytes(data)
        finally:
            if clip_id:
                try:
                    await self._request("DELETE", f"/api/v1/voice/clips/{clip_id}")
                except AddisError as exc:
                    log.warning("Could not delete a voice clip at Addis AI: %s", exc.code)

    async def _audio_bytes(self, data: dict) -> bytes:
        url = data.get("audio_url") or ""
        inline = next(
            (v for v in data.values() if isinstance(v, str) and v.startswith("data:audio")), None
        )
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
        return response.content
