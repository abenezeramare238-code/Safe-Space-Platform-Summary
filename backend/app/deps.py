import uuid
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request
from limits import parse
from limits.storage import MemoryStorage
from limits.strategies import MovingWindowRateLimiter
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.ext.asyncio import AsyncSession

from .config import get_settings
from .db import get_db
from .models import StaffUser
from .security import read_token

Db = Annotated[AsyncSession, Depends(get_db)]

limiter = Limiter(key_func=get_remote_address, enabled=get_settings().rate_limit_enabled)
_account_window = MovingWindowRateLimiter(MemoryStorage())
_ACCOUNT_LIMIT = parse("8/15minutes")


def login_blocked(email: str) -> bool:
    return get_settings().rate_limit_enabled and not _account_window.test(_ACCOUNT_LIMIT, email)


def login_failed(email: str) -> None:
    _account_window.hit(_ACCOUNT_LIMIT, email)


async def user_from_token(db: AsyncSession, token: str | None, kind: str = "access") -> StaffUser | None:
    claims = read_token(token, kind) if token else None
    if not claims:
        return None
    user = await db.get(StaffUser, uuid.UUID(claims["sub"]))
    if user is None or not user.is_active or user.token_version != claims["ver"]:
        return None
    return user


def require_same_site(
    request: Request, x_requested_with: Annotated[str | None, Header()] = None
) -> None:
    """CSRF guard: a plain cross-site form cannot set this header."""
    if request.method not in ("GET", "HEAD", "OPTIONS") and x_requested_with != "dashboard":
        raise HTTPException(403, "missing_request_header")


async def signed_in(request: Request, db: Db, _: Annotated[None, Depends(require_same_site)]) -> StaffUser:
    user = await user_from_token(db, request.cookies.get("access_token"))
    if user is None:
        raise HTTPException(401, "not_signed_in")
    return user


async def _ready(user: Annotated[StaffUser, Depends(signed_in)]) -> StaffUser:
    if user.must_change_password:
        raise HTTPException(403, "password_change_required")
    return user


async def partner_only(user: Annotated[StaffUser, Depends(_ready)]) -> StaffUser:
    if user.role != "partner" or user.organization_id is None:
        raise HTTPException(403, "partners_only")
    if not user.profile_completed:
        raise HTTPException(403, "profile_required")
    return user


async def admin_only(user: Annotated[StaffUser, Depends(_ready)]) -> StaffUser:
    if user.role != "admin":
        raise HTTPException(403, "admins_only")
    return user


SignedIn = Annotated[StaffUser, Depends(signed_in)]
Admin = Annotated[StaffUser, Depends(admin_only)]
Partner = Annotated[StaffUser, Depends(partner_only)]
