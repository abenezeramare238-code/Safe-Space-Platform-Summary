import asyncio

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..config import get_settings
from ..db import SessionLocal
from ..deps import user_from_token
from ..realtime import hub

router = APIRouter()


@router.websocket("/ws")
async def alerts(socket: WebSocket) -> None:
    # Cookies are sent on any WebSocket, so the Origin must be the dashboard's own.
    if (socket.headers.get("origin") or "").rstrip("/") not in get_settings().origins:
        await socket.close(code=4403)
        return
    async with SessionLocal() as db:
        user = await user_from_token(db, socket.cookies.get("access_token"))
    if user is None or user.role != "partner" or user.must_change_password or not user.profile_completed:
        await socket.close(code=4401)
        return
    await socket.accept()
    hub.add(user.id, socket)
    try:
        # Closed after one access-token lifetime; the dashboard refreshes and reconnects.
        async with asyncio.timeout(get_settings().access_token_minutes * 60):
            while True:
                if await socket.receive_text() == "ping":
                    await socket.send_text('{"type":"pong"}')
    except (WebSocketDisconnect, RuntimeError):
        pass
    except TimeoutError:
        await socket.close(code=4408)
    finally:
        hub.remove(user.id, socket)
