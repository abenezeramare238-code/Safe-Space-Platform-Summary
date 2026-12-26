from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select

from ..config import get_settings
from ..deps import Db, SignedIn, limiter, login_blocked, login_failed, require_same_site, user_from_token
from ..models import Organization, StaffUser
from ..schemas import (
    InviteAccept, InviteInfo, InviteToken, LoginIn, MeOut, PasswordChangeIn, ProfileIn,
)
from ..security import create_token, dummy_hash, hash_password, utcnow, verify_password
from ..services import invitations

router = APIRouter(prefix="/auth", tags=["auth"], dependencies=[Depends(require_same_site)])


def _set_cookies(response: Response, user: StaffUser) -> None:
    settings = get_settings()
    for kind, seconds in (("access", settings.access_token_minutes * 60),
                          ("refresh", settings.refresh_token_days * 86400)):
        response.set_cookie(
            f"{kind}_token", create_token(user.id, user.token_version, kind), max_age=seconds,
            httponly=True, secure=settings.cookie_secure, samesite="strict", path="/",
        )


def _clear_cookies(response: Response) -> None:
    for kind in ("access", "refresh"):
        response.delete_cookie(f"{kind}_token", path="/", httponly=True, samesite="strict",
                               secure=get_settings().cookie_secure)


async def _me(db, user: StaffUser) -> MeOut:
    me = MeOut.model_validate(user)
    if user.organization_id:
        me.organization_name = await db.scalar(
            select(Organization.name).where(Organization.id == user.organization_id))
    return me


@router.post("/login")
@limiter.limit("30/minute")
async def login(request: Request, response: Response, body: LoginIn, db: Db) -> MeOut:
    email = body.email.lower()
    if login_blocked(email):
        raise HTTPException(429, "too_many_attempts")
    user = await db.scalar(select(StaffUser).where(StaffUser.email == email))
    ok = verify_password(body.password, user.password_hash if user else dummy_hash())
    if not user or not ok or not user.is_active:
        login_failed(email)
        raise HTTPException(401, "wrong_email_or_password")
    _set_cookies(response, user)
    return await _me(db, user)


@router.post("/refresh")
@limiter.limit("60/minute")
async def refresh(request: Request, response: Response, db: Db) -> MeOut:
    user = await user_from_token(db, request.cookies.get("refresh_token"), "refresh")
    if user is None:
        raise HTTPException(401, "not_signed_in")
    _set_cookies(response, user)
    return await _me(db, user)


@router.post("/logout", status_code=204)
async def logout(request: Request, response: Response, db: Db) -> None:
    user = await user_from_token(db, request.cookies.get("refresh_token"), "refresh")
    if user:
        user.token_version += 1
        await db.commit()
    _clear_cookies(response)


@router.get("/me")
async def me(user: SignedIn, db: Db) -> MeOut:
    return await _me(db, user)


@router.post("/change-password")
@limiter.limit("10/minute")
async def change_password(
    request: Request, response: Response, body: PasswordChangeIn, user: SignedIn, db: Db
) -> MeOut:
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "wrong_current_password")
    if body.new_password == body.current_password:
        raise HTTPException(400, "choose_a_different_password")
    user.password_hash = hash_password(body.new_password)
    user.must_change_password = False
    user.token_version += 1
    await db.commit()
    _set_cookies(response, user)
    return await _me(db, user)


@router.put("/profile")
async def save_profile(body: ProfileIn, user: SignedIn, db: Db) -> MeOut:
    if user.must_change_password:
        raise HTTPException(403, "password_change_required")
    user.name, user.phone, user.job_title = body.name, body.phone, body.job_title
    user.languages = ", ".join(dict.fromkeys(body.languages))
    user.profile_completed = True
    await db.commit()
    return await _me(db, user)


# ---- invitations --------------------------------------------------------
# The token travels in the body, never in an address that a proxy could log.
@router.post("/invitation")
@limiter.limit("20/minute")
async def read_invitation(request: Request, body: InviteToken, db: Db) -> InviteInfo:
    invitation = await invitations.find_open(db, body.token)
    if invitation is None:
        raise HTTPException(404, "invitation_not_valid")
    return InviteInfo(email=invitation.email, expires_at=invitation.expires_at)


@router.post("/invitation/accept", status_code=201)
@limiter.limit("10/minute")
async def accept_invitation(request: Request, response: Response, body: InviteAccept, db: Db) -> MeOut:
    invitation = await invitations.find_open(db, body.token, lock=True)
    if invitation is None:
        raise HTTPException(404, "invitation_not_valid")
    organization_id = await db.scalar(select(Organization.id).where(Organization.is_default))
    taken = await db.scalar(select(StaffUser.id).where(StaffUser.email == invitation.email))
    if taken or organization_id is None:
        raise HTTPException(409, "email_already_used")
    # The name is a stand-in until the caseworker fills in the profile, which comes next.
    user = StaffUser(
        name=invitation.email.split("@")[0], email=invitation.email, role="partner",
        password_hash=hash_password(body.password), organization_id=organization_id,
        must_change_password=False, profile_completed=False,
    )
    db.add(user)
    invitation.accepted_at = utcnow()
    await db.commit()
    _set_cookies(response, user)
    return await _me(db, user)
