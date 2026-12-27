"""The alarm sound that the admin uploads."""

from fastapi import HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import undefer

from ..models import AlarmAudio

MAX_BYTES = 3 * 1024 * 1024


def looks_like_audio(data: bytes) -> bool:
    """Judged by the first bytes, because a file name or type can say anything."""
    return (data[:3] == b"ID3" or (len(data) > 1 and data[0] == 0xFF and data[1] & 0xE0 == 0xE0)  # MP3, AAC
            or (data[:4] == b"RIFF" and data[8:12] == b"WAVE") or data[:4] in (b"OggS", b"fLaC")
            or data[4:8] == b"ftyp" or data[:4] == b"\x1a\x45\xdf\xa3")  # M4A, WebM


async def read_body(request: Request) -> bytes:
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > MAX_BYTES:
            raise HTTPException(413, "audio_too_large")
    if not looks_like_audio(bytes(data[:16])):
        raise HTTPException(415, "not_an_audio_file")
    return bytes(data)


async def info(db: AsyncSession) -> AlarmAudio | None:
    return await db.get(AlarmAudio, 1)


async def download(db: AsyncSession) -> Response:
    row = await db.scalar(select(AlarmAudio).options(undefer(AlarmAudio.data)))
    if row is None:
        raise HTTPException(404, "not_found")
    # Never shown as a page of its own, whatever the bytes are.
    return Response(row.data, media_type="application/octet-stream", headers={
        "Content-Disposition": "attachment", "X-Content-Type-Options": "nosniff"})
