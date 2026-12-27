"""Proxy to Addis AI. The key stays here, and nothing sent through here is stored."""

from fastapi import APIRouter, HTTPException, Request, Response

from ..deps import Db, limiter
from ..schemas import ChatIn, ChatOut, DraftIn, DraftOut, Language, SpeechIn, TranscriptOut
from ..services import advisor, listening
from ..services.addis import AddisClient, AddisError
from ..services.knowledge import get_retriever
from ..services import settings as system_settings

router = APIRouter(prefix="/ai", tags=["ai"])

MAX_AUDIO_BYTES = 10 * 1024 * 1024
AUDIO_TYPES = {"audio/m4a", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/webm", "audio/wav", "audio/mpeg"}


def _client(request: Request) -> AddisClient:
    return request.app.state.addis


async def _require(db: Db, *, voice: bool = False) -> None:
    """The admin can turn the advisor, or only its voice features, off."""
    settings = await system_settings.load(db)
    if not settings.advisor_enabled or (voice and not settings.voice_enabled):
        raise AddisError("turned_off")


def _unavailable(exc: AddisError, show_emergency: bool = False, show_centers: bool = False) -> HTTPException:
    return HTTPException(503, {"code": "ai_unavailable", "reason": exc.code,
                               "show_emergency": show_emergency, "show_centers": show_centers})


@router.post("/chat")
@limiter.limit("20/minute;200/day")
async def chat(request: Request, body: ChatIn, db: Db) -> ChatOut:
    try:
        await _require(db)
        return ChatOut(**await advisor.chat(
            db, _client(request), get_retriever(), body.message, body.language,
            [t.model_dump() for t in body.history],
        ))
    except AddisError as exc:
        # Even with the AI down, a message that sounds urgent brings up emergency help.
        raise _unavailable(exc, advisor.looks_dangerous(body.message), advisor.needs_center(body.message)) from exc


@router.post("/report-draft")
@limiter.limit("10/minute;50/day")
async def report_draft(request: Request, body: DraftIn, db: Db) -> DraftOut:
    try:
        await _require(db)
        return DraftOut(**await advisor.draft_report(
            db, _client(request), get_retriever(), body.language, [t.model_dump() for t in body.history]))
    except AddisError as exc:
        raise _unavailable(exc) from exc


@router.post("/transcribe")
@limiter.limit("20/minute;200/day")
async def transcribe(request: Request, language: Language, db: Db) -> TranscriptOut:
    """Finds out by itself which language she speaks; `language` only settles a doubt.

    Raw audio in the request body. It is held in memory only, never written to disk."""
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type not in AUDIO_TYPES:
        raise HTTPException(415, "unsupported_audio_type")
    audio = bytearray()
    try:
        await _require(db, voice=True)
        await db.close()
        async for chunk in request.stream():
            audio += chunk
            if len(audio) > MAX_AUDIO_BYTES:
                raise HTTPException(413, "recording_too_long")
        if not audio:
            raise HTTPException(422, "empty_recording")
        return TranscriptOut(**await listening.listen(
            _client(request), bytes(audio), language, content_type))
    except AddisError as exc:
        if exc.code == "nothing_heard":
            raise HTTPException(422, "nothing_heard") from exc
        raise _unavailable(exc) from exc
    finally:
        audio.clear()


@router.post("/speech", response_class=Response)
@limiter.limit("20/minute;200/day")
async def speech(request: Request, body: SpeechIn, db: Db) -> Response:
    if body.language == "en":
        # Addis AI has no English voice. The app reads English with the phone's own voice.
        raise HTTPException(422, "use_device_voice")
    try:
        await _require(db, voice=True)
        await db.close()
        audio = await _client(request).speak(body.text, body.language)
    except AddisError as exc:
        raise _unavailable(exc) from exc
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})
