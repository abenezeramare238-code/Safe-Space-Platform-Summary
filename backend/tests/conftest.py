"""Tests run against a real PostgreSQL. A separate "<database>_test" is created and emptied."""

import asyncio
import os
from types import SimpleNamespace

from cryptography.fernet import Fernet

_url = os.environ.get("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres")
_admin_url, _test_db = _url, _url.rsplit("/", 1)[1].split("?")[0] + "_test"
os.environ.update({
    "DATABASE_URL": f"{_url.rsplit('/', 1)[0]}/{_test_db}",
    "FERNET_KEY": Fernet.generate_key().decode(),
    "JWT_SECRET": "test-" * 10, "PIN_PEPPER": "pepper-" * 8,
    "ENVIRONMENT": "test", "COOKIE_SECURE": "false", "RATE_LIMIT_ENABLED": "false",
    "DASHBOARD_ORIGINS": "http://dashboard.test", "ADDIS_API_KEY": "test-key",
})

import asyncpg  # noqa: E402
import pytest  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402

from app.db import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base, Organization, StaffUser  # noqa: E402
from app.security import hash_password  # noqa: E402

PASSWORD = "Test-Password-1"
_HASH = hash_password(PASSWORD)


async def _create_database() -> None:
    connection = await asyncpg.connect(_admin_url.replace("+asyncpg", ""))
    try:
        await connection.execute(f'DROP DATABASE IF EXISTS "{_test_db}" WITH (FORCE)')
        await connection.execute(f'CREATE DATABASE "{_test_db}"')
    finally:
        await connection.close()


def pytest_sessionstart(session) -> None:
    asyncio.run(_create_database())


@pytest.fixture
async def world():
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)
        await connection.run_sync(Base.metadata.create_all)
    async with SessionLocal() as db:
        a = Organization(name="Org A", is_default=True)
        b = Organization(name="Org B")
        db.add_all([a, b])
        await db.flush()

        def staff(email, role="partner", org=None):
            return StaffUser(name=email.split("@")[0], email=email, password_hash=_HASH, role=role,
                             organization_id=org.id if org else None, must_change_password=False,
                             profile_completed=True)

        users = SimpleNamespace(
            admin=staff("admin@example.com", "admin"), a1=staff("a1@example.com", org=a),
            a2=staff("a2@example.com", org=a), b1=staff("b1@example.com", org=b))
        db.add_all(vars(users).values())
        await db.commit()
        return SimpleNamespace(a=a, b=b, **vars(users))


def _client() -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://api.test",
                       headers={"X-Requested-With": "dashboard"})


@pytest.fixture
async def anon(world):
    async with _client() as client:
        yield client


@pytest.fixture
async def login(world):
    clients = []

    async def _login(user, password=PASSWORD) -> AsyncClient:
        client = _client()
        clients.append(client)
        response = await client.post("/auth/login", json={"email": user.email, "password": password})
        assert response.status_code == 200, response.text
        return client

    yield _login
    for client in clients:
        await client.aclose()


@pytest.fixture
def report_body():
    return {"details": "Demo details of what happened", "name": "Demo Name",
            "address": "Demo Address 12", "phone": "+251900000055", "contact_note": "mornings only",
            "pin": "739104", "language": "en"}
