import os
from datetime import datetime, timezone
from cryptography.fernet import Fernet
from sqlalchemy import create_engine, ForeignKey, String, Text, TypeDecorator, DateTime
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column as col, sessionmaker

engine = create_engine(os.environ["DATABASE_URL"])
Session = sessionmaker(engine, expire_on_commit=False)
fernet = Fernet(os.environ["DATA_KEY"])
now = lambda: datetime.now(timezone.utc)

class Secret(TypeDecorator):
    """Text encrypted before it reaches the database."""
    impl = Text
    cache_ok = True
    def process_bind_param(self, v, d): return None if v is None else fernet.encrypt(v.encode()).decode()
    def process_result_value(self, v, d): return None if v is None else fernet.decrypt(v.encode()).decode()

class Base(DeclarativeBase): pass
def pk(): return col(primary_key=True)
def stamp(): return col(DateTime(timezone=True), default=now)

class Org(Base):
    __tablename__ = "organizations"
    id: Mapped[int] = pk()
    name: Mapped[str] = col(unique=True)
    is_default: Mapped[bool] = col(default=False)
    is_active: Mapped[bool] = col(default=True)

class Staff(Base):
    __tablename__ = "staff_users"
    id: Mapped[int] = pk()
    name: Mapped[str]
    email: Mapped[str] = col(unique=True)
    password_hash: Mapped[str]
    role: Mapped[str]
    organization_id: Mapped[int | None] = col(ForeignKey("organizations.id"))
    is_active: Mapped[bool] = col(default=True)
    must_change_password: Mapped[bool] = col(default=True)
    last_assigned_at: Mapped[datetime | None] = col(DateTime(timezone=True))

class Report(Base):
    __tablename__ = "reports"
    id: Mapped[int] = pk()
    case_code: Mapped[str] = col(String(8), unique=True)
    pin_hash: Mapped[str]
    details: Mapped[str] = col(Secret)
    name: Mapped[str] = col(Secret)
    address: Mapped[str] = col(Secret)
    phone: Mapped[str] = col(Secret)
    safe_contact: Mapped[str] = col(Secret)
    status: Mapped[str] = col(default="New")
    organization_id: Mapped[int] = col(ForeignKey("organizations.id"), index=True)
    assigned_to: Mapped[int | None] = col(ForeignKey("staff_users.id"))
    created_at: Mapped[datetime] = stamp()

class History(Base):
    __tablename__ = "case_history"
    id: Mapped[int] = pk()
    report_id: Mapped[int] = col(ForeignKey("reports.id"), index=True)
    actor_id: Mapped[int] = col(ForeignKey("staff_users.id"))
    action: Mapped[str]
    old: Mapped[str]
    new: Mapped[str]
    reason: Mapped[str | None] = col(Secret)
    created_at: Mapped[datetime] = stamp()

class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[int] = pk()
    location: Mapped[str | None] = col(Secret)
    created_at: Mapped[datetime] = stamp()

class Receipt(Base):
    __tablename__ = "alert_receipts"
    alert_id: Mapped[int] = col(ForeignKey("alerts.id"), primary_key=True)
    staff_id: Mapped[int] = col(ForeignKey("staff_users.id"), primary_key=True)
    seen_at: Mapped[datetime] = stamp()

class Contact(Base):
    __tablename__ = "contacts"
    id: Mapped[int] = pk()
    label: Mapped[str]
    phone: Mapped[str]
    telegram: Mapped[str] = col(default="")
    receives_sms: Mapped[bool] = col(default=False)

class Faq(Base):
    __tablename__ = "faqs"
    id: Mapped[int] = pk()
    language: Mapped[str]
    question: Mapped[str]
    answer: Mapped[str] = col(Text)
