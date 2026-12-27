import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

Language = Literal["am", "sid", "en"]
Status = Literal["New", "Accepted", "In progress", "Referred", "Closed"]
Pin = Annotated[str, StringConstraints(pattern=r"^[0-9]{6}$")]
Password = Annotated[str, StringConstraints(min_length=10, max_length=128)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9][0-9 ()-]{2,28}$")]
Telegram = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^@?[A-Za-z0-9_]{5,32}$")]


def Text_(maximum: int, minimum: int = 1):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=minimum, max_length=maximum)]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---- survivor -----------------------------------------------------------
OwnerKey = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]


class ReportText(BaseModel):
    details: Text_(8000)
    # She may stay unnamed. The caseworker still needs a way to reach her.
    name: Text_(160, 0) | None = None
    address: Text_(400)
    phone: Phone
    contact_note: Text_(500, 0) | None = None


class ReportIn(ReportText):
    pin: Pin
    # Made by her phone and kept there. Without it a report can be sent but not opened again.
    owner_key: OwnerKey | None = None
    language: Language = "am"
    client_ref: uuid.UUID | None = None


class EmergencyIn(BaseModel):
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    accuracy_m: float | None = Field(default=None, ge=0)
    is_last_known: bool = False
    pin: Pin | None = None
    client_ref: uuid.UUID | None = None


class MistakeIn(BaseModel):
    # Only the phone that sent the alert knows this random id.
    client_ref: uuid.UUID


class CaseCodeOut(BaseModel):
    case_code: str


class LookupIn(BaseModel):
    case_code: Text_(16)
    pin: Pin


class LookupOut(BaseModel):
    case_code: str
    status: Status
    created_at: datetime
    updated_at: datetime


class OwnReportIn(BaseModel):
    case_code: Text_(16)
    owner_key: OwnerKey


class OwnReportLink(OwnReportIn):
    pin: Pin


class OwnReportEdit(OwnReportIn, ReportText):
    pass


class OwnReport(LookupOut):
    details: str | None
    name: str | None
    address: str | None
    phone: str | None
    contact_note: str | None
    # Until the case is referred or closed.
    can_edit: bool


class PublicContact(Out):
    id: uuid.UUID
    label: str
    phone: str | None
    telegram: str | None
    is_emergency_sms: bool


class PublicFaq(Out):
    id: uuid.UUID
    language: Language
    question: str
    answer: str


class PublicCenter(Out):
    id: uuid.UUID
    name: str
    name_am: str | None
    address: str
    address_am: str | None
    phone: str | None
    note: str | None
    note_am: str | None
    latitude: float | None
    longitude: float | None


# ---- AI -----------------------------------------------------------------
class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    # Text as the model saw it (Amharic for Sidama chats); returned by /ai/chat.
    content: Text_(6000)


class ChatIn(BaseModel):
    message: Text_(2000)
    language: Language
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)


class ChatOut(BaseModel):
    reply: str
    reply_language: Language
    model_user_text: str
    model_reply_text: str
    # Titles of the knowledge base entries that the answer rests on.
    sources: list[str]
    from_knowledge_base: bool
    show_emergency: bool
    offer_report: bool
    # She may need treatment or counselling, so the app shows the One Stop Centers
    show_centers: bool = False


class DraftIn(BaseModel):
    language: Language
    history: list[ChatTurn] = Field(min_length=1, max_length=40)


class DraftOut(BaseModel):
    explanation: str
    summary: str
    reply_language: Language


class TranscriptOut(BaseModel):
    text: str
    language: Language
    # The same recording heard as each other language, in case the guess was wrong.
    others: dict[Language, str] = Field(default_factory=dict)


class SpeechIn(BaseModel):
    text: Text_(4000)
    language: Language


# ---- staff auth ---------------------------------------------------------
class LoginIn(BaseModel):
    email: EmailStr
    password: Annotated[str, StringConstraints(max_length=128)]


class PasswordChangeIn(BaseModel):
    current_password: Annotated[str, StringConstraints(max_length=128)]
    new_password: Password


class MeOut(Out):
    id: uuid.UUID
    name: str
    email: str
    role: Literal["admin", "partner"]
    organization_id: uuid.UUID | None
    organization_name: str | None = None
    must_change_password: bool
    phone: str | None
    job_title: str | None
    languages: str | None
    profile_completed: bool


class ProfileIn(BaseModel):
    name: Text_(160, 2)
    phone: Phone
    job_title: Text_(120)
    languages: list[Literal["Amharic", "Sidama", "English", "Afaan Oromo", "Wolaytta", "Other"]] = Field(
        min_length=1, max_length=6)


class InviteToken(BaseModel):
    token: Annotated[str, StringConstraints(min_length=20, max_length=100)]


class InviteAccept(InviteToken):
    password: Password


class InviteInfo(BaseModel):
    email: str
    expires_at: datetime | None


# ---- partner ------------------------------------------------------------
class CaseRow(BaseModel):
    id: uuid.UUID
    case_code: str
    status: Status
    is_emergency: bool
    by_mistake: bool
    assigned_to: uuid.UUID | None
    assigned_name: str | None
    created_at: datetime
    updated_at: datetime
    waiting_too_long: bool


class HistoryRow(BaseModel):
    id: uuid.UUID
    action: str
    actor_name: str | None
    from_status: str | None
    to_status: str | None
    reason: str | None
    created_at: datetime


class CaseDetail(CaseRow):
    details: str | None
    name: str | None
    address: str | None
    phone: str | None
    contact_note: str | None
    language: Language
    latitude: float | None
    longitude: float | None
    location_accuracy_m: float | None
    location_is_last_known: bool
    acknowledged_at: datetime | None
    history: list[HistoryRow]


class PartnerSummary(BaseModel):
    my_new: int
    my_open: int
    unassigned: int
    organization_open: int
    alarm_sound: str
    # Set when the sound is the admin's own file
    alarm_version: uuid.UUID | None = None


class StatusIn(BaseModel):
    status: Status
    note: Text_(1000, 0) | None = None


class EscalateIn(BaseModel):
    to_user_id: uuid.UUID
    reason: Text_(1000, 3)


class Coworker(Out):
    id: uuid.UUID
    name: str


class EmergencyOut(BaseModel):
    id: uuid.UUID
    case_code: str
    latitude: float | None
    longitude: float | None
    accuracy_m: float | None
    is_last_known: bool
    map_url: str | None
    created_at: datetime


# ---- admin --------------------------------------------------------------
class InviteIn(BaseModel):
    email: EmailStr
    # None means no time limit.
    expires_in_days: Literal[1, 7, 15] | None


class InvitationOut(Out):
    id: uuid.UUID
    email: str
    created_at: datetime
    expires_at: datetime | None


class InvitationCreated(InvitationOut):
    # Shown once. The database keeps only a hash of it.
    link: str
    emailed: bool


class PartnerUpdate(BaseModel):
    is_active: bool | None = None
    temporary_password: Password | None = None


class PartnerOut(Out):
    id: uuid.UUID
    name: str
    email: str
    phone: str | None
    job_title: str | None
    languages: str | None
    profile_completed: bool
    is_active: bool
    must_change_password: bool


Url = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300,
                                       pattern=r"^https://(www\.|m\.)?(youtube\.com|youtu\.be)/\S+$")]


class PublicSettings(Out):
    platform_name: str
    tagline: str
    tutorial_url: str | None
    police_phone: str | None
    advisor_enabled: bool
    voice_enabled: bool


AlarmSound = Literal["siren", "beeps", "rising", "horn", "bell", "custom"]


class SettingsIn(BaseModel):
    platform_name: Text_(60)
    tagline: Text_(160)
    tutorial_url: Url | None = None
    police_phone: Annotated[str, StringConstraints(pattern=r"^\+?[0-9]{3,15}$")] | None = None
    advisor_enabled: bool
    voice_enabled: bool
    waiting_hours: int = Field(ge=1, le=720)
    invite_days: Literal[1, 7, 15] | None
    alarm_sound: AlarmSound = "siren"


class AlarmAudioOut(BaseModel):
    name: str


class SettingsOut(SettingsIn, Out):
    email_ready: bool = False
    advisor_ready: bool = False
    alarm_audio_name: str | None = None


class ContactIn(BaseModel):
    label: Text_(160)
    phone: Phone | None = None
    telegram: Telegram | None = None
    is_emergency_sms: bool = False
    is_active: bool = True


class ContactOut(PublicContact):
    is_active: bool


class CenterIn(BaseModel):
    name: Text_(160)
    name_am: Text_(160) | None = None
    address: Text_(300)
    address_am: Text_(300) | None = None
    phone: Phone | None = None
    note: Text_(300) | None = None
    note_am: Text_(300) | None = None
    # As Google Maps copies them: "7.0273, 38.4656"
    coordinates: str | None = Field(default=None, max_length=60)
    is_active: bool = True

    @field_validator("coordinates")
    @classmethod
    def a_place(cls, value: str | None) -> str | None:
        if value is None:
            return None
        parts = [p.strip() for p in value.strip(" ()").split(",")]
        try:
            latitude, longitude = (float(p) for p in parts)
        except ValueError as exc:
            raise ValueError("two numbers with a comma") from exc
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            raise ValueError("not a place on earth")
        return f"{latitude}, {longitude}"


class CenterOut(PublicCenter):
    coordinates: str | None
    is_active: bool


class FaqIn(BaseModel):
    language: Language
    question: Text_(500)
    answer: Text_(4000)
    is_active: bool = True


class FaqOut(PublicFaq):
    is_active: bool


class KnowledgeIn(BaseModel):
    language: Language
    category: Literal["hotline", "law", "service", "safety", "app_help", "reference_case"]
    title: Text_(240)
    content: Text_(6000)
    is_active: bool = True


class KnowledgeOut(KnowledgeIn, Out):
    id: uuid.UUID


class KnowledgeImport(BaseModel):
    replace: bool = False
    entries: list[KnowledgeIn] = Field(min_length=1, max_length=500)


class TextRow(BaseModel):
    key: str
    amharic: str
    english: str
    text: str | None
    checked: bool


class TextsOut(BaseModel):
    working: bool
    rows: list[TextRow]


class TextIn(BaseModel):
    text: Text_(2000)
    checked: bool = True


class AiCheck(BaseModel):
    name: Literal["chat", "sidama", "read_aloud", "speech_to_text"]
    ok: bool
    code: str | None
    detail: str | None


class AnalyticsOut(BaseModel):
    total: int
    by_status: dict[str, int]
    unassigned: int
    waiting_too_long: int
    created_last_7_days: int
    created_last_30_days: int
    active_caseworkers: int
    emergencies_total: int
    emergencies_unacknowledged: int
    # Success metrics, over the chosen period. None until there is something to measure.
    median_emergency_response_minutes: float | None
    emergencies_answered_in_5_minutes_percent: float | None
    median_first_action_hours: float | None
    closed_or_referred_percent: float | None
    # For the two graphs: counts only, over the chosen period and for all open work.
    timeline: list["TimeCount"] = Field(default_factory=list)
    caseworkers: list["WorkerCount"] = Field(default_factory=list)


class TimeCount(BaseModel):
    start: date
    written: int
    emergencies: int


class WorkerCount(BaseModel):
    name: str
    open: int
    finished: int


class AnnouncementIn(BaseModel):
    title: Text_(120)
    text: Text_(2000)
    # Leave out to reach every active caseworker.
    to: list[uuid.UUID] | None = Field(default=None, min_length=1, max_length=500)


class Reader(BaseModel):
    name: str
    read_at: datetime | None


class SentAnnouncement(BaseModel):
    id: uuid.UUID
    title: str
    text: str
    to_all: bool
    created_at: datetime
    readers: list[Reader]


class MyAnnouncement(BaseModel):
    id: uuid.UUID
    title: str
    text: str
    created_at: datetime
    read_at: datetime | None
