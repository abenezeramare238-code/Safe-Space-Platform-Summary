"""The live alert channel, over a real server and real WebSockets."""

import asyncio
import json
import socket

import uvicorn
import websockets
from websockets.exceptions import InvalidStatus

from app.main import app


async def test_alarm_reaches_all_organizations_over_websocket(world, anon, login, report_body):
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, port=port, log_level="error", lifespan="off"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    url = f"ws://127.0.0.1:{port}/ws"

    def connect(client, origin="http://dashboard.test"):
        cookie = "; ".join(f"{k}={v}" for k, v in client.cookies.items())
        return websockets.connect(url, additional_headers={"Cookie": cookie}, origin=origin)

    try:
        a1, a2, b1, admin = [await login(u) for u in (world.a1, world.a2, world.b1, world.admin)]
        for client, origin in ((anon, "http://dashboard.test"), (admin, "http://dashboard.test"),
                               (a1, "http://evil.test")):
            try:
                async with connect(client, origin):
                    raise AssertionError("should have been refused")
            except InvalidStatus as refused:
                assert refused.response.status_code == 403

        async with connect(a1) as wa1, connect(a2) as wa2, connect(b1) as wb1:
            async def read(ws):
                return json.loads(await asyncio.wait_for(ws.recv(), 3))

            await anon.post("/reports/emergency", json={"latitude": 7.05, "longitude": 38.47})
            alerts = [await read(ws) for ws in (wa1, wa2, wb1)]
            assert {a["type"] for a in alerts} == {"emergency"}
            alert_id = alerts[0]["alert"]["id"]
            await a1.post(f"/partner/emergencies/{alert_id}/acknowledge")
            for ws in (wa1, wa2, wb1):
                assert await read(ws) == {"type": "emergency_acknowledged", "id": alert_id}

            # A normal report is announced to its caseworker only.
            await anon.post("/reports", json=report_body)
            done, waiting = await asyncio.wait(
                [asyncio.create_task(ws.recv()) for ws in (wa1, wa2, wb1)], timeout=1)
            assert len(done) == 1
            message = json.loads(done.pop().result())
            assert set(message) == {"type", "case_id", "case_code"}
            for t in waiting:
                t.cancel()
    finally:
        server.should_exit = True
        await task
