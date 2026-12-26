import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from functools import lru_cache

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from cryptography.fernet import Fernet, MultiFernet

from .config import get_settings

_hasher = PasswordHasher()
# No 0/O, 1/I/L: the code may be copied by hand.
_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


# ---- passwords and PINs -------------------------------------------------
def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, password)
    except (VerificationError, InvalidHashError):
        return False


def _peppered(pin: str) -> str:
    return hmac.new(get_settings().pin_pepper.encode(), pin.encode(), hashlib.sha256).hexdigest()


def hash_pin(pin: str) -> str:
    return _hasher.hash(_peppered(pin))


def verify_pin(pin: str, hashed: str) -> bool:
    return verify_password(_peppered(pin), hashed)


def hash_owner_key(key: str) -> str:
    """The key is 256 random bits, so a plain hash is enough."""
    return hashlib.sha256(key.encode()).hexdigest()


@lru_cache
def dummy_hash() -> str:
    """Compared against when an account or case does not exist, to keep timing equal."""
    return _hasher.hash(secrets.token_hex(16))


# ---- field-level encryption ---------------------------------------------
@lru_cache
def _fernet() -> MultiFernet:
    return MultiFernet([Fernet(k.strip()) for k in get_settings().fernet_key.split(",") if k.strip()])


def encrypt(value: str | None) -> str | None:
    return None if value is None else _fernet().encrypt(value.encode()).decode()


def decrypt(value: str | None) -> str | None:
    return None if value is None else _fernet().decrypt(value.encode()).decode()


# ---- case codes ---------------------------------------------------------
def new_case_code() -> str:
    return "HW-" + "".join(secrets.choice(_CODE_ALPHABET) for _ in range(4))


# ---- JWT ----------------------------------------------------------------
def create_token(user_id: uuid.UUID, version: int, kind: str) -> str:
    settings = get_settings()
    life = (
        timedelta(minutes=settings.access_token_minutes)
        if kind == "access"
        else timedelta(days=settings.refresh_token_days)
    )
    now = utcnow()
    return jwt.encode(
        {"sub": str(user_id), "ver": version, "typ": kind, "iat": now, "exp": now + life},
        settings.jwt_secret,
        algorithm="HS256",
    )


def read_token(token: str, kind: str) -> dict | None:
    try:
        claims = jwt.decode(
            token, get_settings().jwt_secret, algorithms=["HS256"],
            options={"require": ["exp", "sub", "typ", "ver"]},
        )
    except jwt.PyJWTError:
        return None
    return claims if claims["typ"] == kind else None
