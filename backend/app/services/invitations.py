"""Invitations: the only way to get a caseworker account."""

import asyncio
import hashlib
import logging
import secrets
import smtplib
import ssl
from datetime import timedelta
from email.message import EmailMessage

from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import get_settings
from ..models import Invitation, StaffUser
from ..security import utcnow

log = logging.getLogger("invitations")


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def create(db: AsyncSession, admin: StaffUser, email: str, days: int | None) -> tuple[Invitation, str]:
    """A new invitation replaces any earlier one for the same address."""
    await db.execute(delete(Invitation).where(Invitation.email == email, Invitation.accepted_at.is_(None)))
    token = secrets.token_urlsafe(32)
    invitation = Invitation(
        email=email, token_hash=_hash(token), invited_by=admin.id,
        expires_at=utcnow() + timedelta(days=days) if days else None,
    )
    db.add(invitation)
    await db.commit()
    await db.refresh(invitation)
    # The part after "#" is never sent to a server, so the token stays out of web logs.
    return invitation, f"{get_settings().origins[0]}/invite#{token}"


async def find_open(db: AsyncSession, token: str, *, lock: bool = False) -> Invitation | None:
    query = select(Invitation).where(
        Invitation.token_hash == _hash(token), Invitation.accepted_at.is_(None),
        or_(Invitation.expires_at.is_(None), Invitation.expires_at > func.now()),
    )
    return await db.scalar(query.with_for_update() if lock else query)


def _send(to: str, subject: str, body: str) -> None:
    settings = get_settings()
    message = EmailMessage()
    message["From"] = settings.smtp_from or settings.smtp_user
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)
    context = ssl.create_default_context()
    if settings.smtp_port == 465:
        server = smtplib.SMTP_SSL(settings.smtp_host, 465, timeout=15, context=context)
    else:
        server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15)
    with server:
        if settings.smtp_port != 465:
            server.starttls(context=context)
        if settings.smtp_user:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(message)


async def email_link(invitation: Invitation, link: str, platform: str) -> bool:
    """Returns False when email is not set up or fails; the admin can still copy the link."""
    if not get_settings().email_ready:
        return False
    until = (f"The link works once, until {invitation.expires_at:%d %B %Y, %H:%M} UTC."
             if invitation.expires_at else "The link works once and has no time limit.")
    body = (f"Hello,\n\nYou are invited to join {platform} as a caseworker.\n\n"
            f"Open this link to choose your password:\n{link}\n\n{until}\n"
            "If you did not expect this, you can ignore this email.\n")
    try:
        await asyncio.to_thread(_send, invitation.email, f"Your invitation to {platform}", body)
        return True
    except (OSError, smtplib.SMTPException) as exc:
        log.warning("Could not send an invitation email: %s", type(exc).__name__)
        return False
