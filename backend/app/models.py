import uuid
from datetime import datetime

from sqlalchemy import (
    LargeBinary,
    Boolean, CheckConstraint, DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func, text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

STATUSES = ("New", "Accepted", "In progress", "Referred", "Closed")
LANGUAGES = ("am", "sid", "en")


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


class Base(DeclarativeBase):
    pass


class IdMixin:
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)


class Organization(IdMixin, Base):
    __tablename__ = "organizations"
    __table_args__ = (
        # At most one organization can be the default receiver of new reports.
        Index("uq_organizations_one_default", "is_default", unique=True,
              postgresql_where=text("is_default")),
    )

    name: Mapped[str] = mapped_column(String(160), unique=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class StaffUser(IdMixin, Base):
    __tablename__ = "staff_users"
    __table_args__ = (
        CheckConstraint("role IN ('admin', 'partner')", name="ck_staff_role"),
        CheckConstraint("role = 'admin' OR organization_id IS NOT NULL", name="ck_partner_has_org"),
    )

    name: Mapped[str] = mapped_column(String(160))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(16))
    organization_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("organizations.id"), index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    must_change_password: Mapped[bool] = mapped_column(Boolean, default=True)
    last_assigned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Filled in by the caseworker after accepting an invitation.
    phone: Mapped[str | None] = mapped_column(String(32))
    job_title: Mapped[str | None] = mapped_column(String(120))
    languages: Mapped[str | None] = mapped_column(String(160))
    profile_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    # Raised on logout, password change and deactivation; older tokens stop working.
    token_version: Mapped[int] = mapped_column(Integer, default=0)
    # A deleted account keeps only the name, because the case history says who did what.
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Invitation(IdMixin, Base):
    __tablename__ = "invitations"

    email: Mapped[str] = mapped_column(String(254), index=True)
    # Only a hash is kept, so a copy of the database cannot be used to join.
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    invited_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("staff_users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # Empty means no time limit.
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Announcement(IdMixin, Base):
    """A message from the administrator to caseworkers. It must never hold case details."""

    __tablename__ = "announcements"

    title: Mapped[str] = mapped_column(String(120))
    text: Mapped[str] = mapped_column(Text)
    to_all: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)


class AnnouncementRecipient(Base):
    __tablename__ = "announcement_recipients"

    announcement_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("announcements.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("staff_users.id", ondelete="CASCADE"), primary_key=True, index=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class UiText(IdMixin, Base):
    """The app's own words in Sidama. The app carries Amharic and English itself."""

    __tablename__ = "ui_texts"
    __table_args__ = (UniqueConstraint("language", "key", name="uq_ui_text"),)

    language: Mapped[str] = mapped_column(String(8))
    key: Mapped[str] = mapped_column(String(80))
    text: Mapped[str] = mapped_column(Text)
    # False for a machine translation that no Sidama speaker has looked at yet.
    checked: Mapped[bool] = mapped_column(Boolean, default=False)


class SystemSettings(Base):
    """One row, changed by the admin on the Settings page. Secrets stay in .env."""

    __tablename__ = "system_settings"
    __table_args__ = (CheckConstraint("id = 1", name="ck_settings_one_row"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1, autoincrement=False)
    platform_name: Mapped[str] = mapped_column(String(60), default="Safe Space")
    tagline: Mapped[str] = mapped_column(
        String(160), default="Gender-based violence reporting platform for Hawassa")
    tutorial_url: Mapped[str | None] = mapped_column(String(300))
    police_phone: Mapped[str | None] = mapped_column(String(32), default="991")
    advisor_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    voice_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    # A case still "New" after this many hours is marked as waiting too long.
    waiting_hours: Mapped[int] = mapped_column(Integer, default=24)
    invite_days: Mapped[int | None] = mapped_column(Integer, default=7)
    # What a caseworker's dashboard plays for an emergency alert. The sounds are in dashboard/lib/siren.ts.
    alarm_sound: Mapped[str] = mapped_column(String(20), default="siren")


class AlarmAudio(Base):
    """The admin's own alarm sound. One row; a new upload replaces it."""

    __tablename__ = "alarm_audio"
    __table_args__ = (CheckConstraint("id = 1", name="ck_alarm_one_row"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1, autoincrement=False)
    name: Mapped[str] = mapped_column(String(120))
    data: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)
    # Changes with every upload, so that dashboards know to fetch the new one.
    version: Mapped[uuid.UUID] = mapped_column()


class Report(IdMixin, Base):
    __tablename__ = "reports"
    __table_args__ = (
        CheckConstraint(_in("status", STATUSES), name="ck_report_status"),
        Index("ix_reports_org_status", "organization_id", "status"),
        Index("ix_reports_open_emergency", "created_at",
              postgresql_where=text("is_emergency AND acknowledged_at IS NULL AND mistake_at IS NULL")),
    )

    case_code: Mapped[str] = mapped_column(String(16), unique=True)
    pin_hash: Mapped[str | None] = mapped_column(String(255))
    # Fernet ciphertext. Emergency alerts carry none of these.
    details_enc: Mapped[str | None] = mapped_column(Text)
    name_enc: Mapped[str | None] = mapped_column(Text)
    address_enc: Mapped[str | None] = mapped_column(Text)
    phone_enc: Mapped[str | None] = mapped_column(Text)
    contact_note_enc: Mapped[str | None] = mapped_column(Text)
    language: Mapped[str] = mapped_column(String(8), default="am")
    status: Mapped[str] = mapped_column(String(16), default="New")
    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organizations.id"))
    assigned_to: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("staff_users.id"), index=True)
    is_emergency: Mapped[bool] = mapped_column(Boolean, default=False)
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    location_accuracy_m: Mapped[float | None] = mapped_column(Float)
    location_is_last_known: Mapped[bool] = mapped_column(Boolean, default=False)
    acknowledged_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("staff_users.id"))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # She said in the app that she pressed the button by mistake. The alarm stops, the case stays.
    mistake_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Random id from the phone, so a retry after a dropped reply is not a second case.
    client_ref: Mapped[uuid.UUID | None] = mapped_column(unique=True)
    # SHA-256 of a random key that only her phone holds. It opens her own report for reading and editing.
    owner_key_hash: Mapped[str | None] = mapped_column(String(64))
    failed_lookups: Mapped[int] = mapped_column(Integer, default=0)
    lookup_locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class CaseHistory(IdMixin, Base):
    __tablename__ = "case_history"

    report_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("reports.id", ondelete="CASCADE"), index=True)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("staff_users.id"))
    action: Mapped[str] = mapped_column(String(32))
    from_status: Mapped[str | None] = mapped_column(String(16))
    to_status: Mapped[str | None] = mapped_column(String(16))
    # Free text written by a caseworker, so it is stored as Fernet ciphertext too.
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.clock_timestamp()
    )


class Contact(IdMixin, Base):
    __tablename__ = "contacts"

    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organizations.id"), index=True)
    label: Mapped[str] = mapped_column(String(160))
    phone: Mapped[str | None] = mapped_column(String(32))
    telegram: Mapped[str | None] = mapped_column(String(64))
    is_emergency_sms: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class HelpCenter(IdMixin, Base):
    """A One Stop Center: treatment, counselling, police and legal help in one place. Kept by the admin."""

    __tablename__ = "help_centers"

    name: Mapped[str] = mapped_column(String(160))
    name_am: Mapped[str | None] = mapped_column(String(160))
    address: Mapped[str] = mapped_column(String(300))
    address_am: Mapped[str | None] = mapped_column(String(300))
    phone: Mapped[str | None] = mapped_column(String(32))
    # Opening hours, which door, whom to ask for.
    note: Mapped[str | None] = mapped_column(String(300))
    note_am: Mapped[str | None] = mapped_column(String(300))
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    @property
    def coordinates(self) -> str | None:
        return None if self.latitude is None else f"{self.latitude}, {self.longitude}"


class Faq(IdMixin, Base):
    __tablename__ = "faqs"
    __table_args__ = (CheckConstraint(_in("language", LANGUAGES), name="ck_faq_language"),)

    language: Mapped[str] = mapped_column(String(8), index=True)
    question: Mapped[str] = mapped_column(Text)
    answer: Mapped[str] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class KnowledgeBaseEntry(IdMixin, Base):
    __tablename__ = "knowledge_base_entries"
    __table_args__ = (CheckConstraint(_in("language", LANGUAGES), name="ck_kb_language"),)

    language: Mapped[str] = mapped_column(String(8), index=True)
    category: Mapped[str] = mapped_column(String(32), index=True)
    title: Mapped[str] = mapped_column(String(240))
    content: Mapped[str] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
