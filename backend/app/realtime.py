"""WebSocket fan-out to caseworkers.

Connections live in this process, so the API runs as ONE worker. Nothing is lost if
a message is missed: the dashboard also polls, and open alarms live in PostgreSQL.
"""

import asyncio
import uuid
from collections import defaultdict

from fastapi import WebSocket


class Hub:
    def __init__(self) -> None:
        self._sockets: dict[uuid.UUID, set[WebSocket]] = defaultdict(set)

    def add(self, user_id: uuid.UUID, socket: WebSocket) -> None:
        self._sockets[user_id].add(socket)

    def remove(self, user_id: uuid.UUID, socket: WebSocket) -> None:
        self._sockets[user_id].discard(socket)
        if not self._sockets[user_id]:
            self._sockets.pop(user_id, None)

    async def _send(self, user_id: uuid.UUID, socket: WebSocket, message: dict) -> None:
        try:
            await asyncio.wait_for(socket.send_json(message), timeout=5)
        except Exception:
            self.remove(user_id, socket)

    async def to_user(self, user_id: uuid.UUID, message: dict) -> None:
        await asyncio.gather(*(self._send(user_id, s, message)
                               for s in list(self._sockets.get(user_id, ()))))

    async def to_all(self, message: dict) -> None:
        await asyncio.gather(*(self.to_user(uid, message) for uid in list(self._sockets)))

    async def drop(self, user_id: uuid.UUID) -> None:
        for socket in list(self._sockets.get(user_id, ())):
            try:
                await socket.close(code=4401)
            except Exception:
                pass
        self._sockets.pop(user_id, None)


hub = Hub()
