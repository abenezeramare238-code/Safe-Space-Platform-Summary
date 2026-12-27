"""One Stop Centers, and emergency alerts pressed by mistake

Revision ID: 0010
Revises: 0009
"""

import uuid

import sqlalchemy as sa
from alembic import op

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None

# Public information, collected in December 2026. The admin must call and confirm it.
#   Adare: the hospital's own website, adaregeneralhospital.com (its main number).
#   Hawassa University: a study of its One Stop Center (etd.hu.edu.et) and the map code 2FG8+W6X (bvgh.org).
#   No reliable public number was found for it, so the phone stays empty.
CENTERS = [
    dict(name="Adare General Hospital", name_am="አዳሬ አጠቃላይ ሆስፒታል",
         address="Piassa, Hawassa", address_am="ፒያሳ፣ ሐዋሳ", phone="+251 46 221 1661",
         note="This is the hospital's main number. Ask for the One Stop Center.",
         note_am="ይህ የሆስፒታሉ ዋና ቁጥር ነው። አንድ ማዕከል (One Stop Center) ብለሽ ጠይቂ።",
         latitude=None, longitude=None),
    dict(name="Hawassa University Comprehensive Specialized Hospital",
         name_am="ሐዋሳ ዩኒቨርሲቲ ኮምፕሬሄንሲቭ ስፔሻላይዝድ ሆስፒታል",
         address="Referral Hospital, Hawassa", address_am="ሪፈራል ሆስፒታል፣ ሐዋሳ", phone=None,
         note="Ask for the One Stop Center.", note_am="አንድ ማዕከል (One Stop Center) ብለሽ ጠይቂ።",
         latitude=7.02736, longitude=38.46561),
]
TEXTS = [
    ("Without internet the app sends an SMS. If you allowed automatic SMS it goes by itself; otherwise you must press Send in your messages.",
     "The app also sends an SMS, with or without internet. If you allowed automatic SMS it goes by itself; otherwise you must press Send in your messages. If you pressed Emergency by mistake, press I pressed it by mistake: the alarm stops, and caseworkers can see it."),
    ("ኢንተርኔት ከሌለ መተግበሪያው SMS ይልካል። በራሱ እንዲልክ ፈቅደሽ ከሆነ ራሱ ይልካል፤ ካልሆነ በመልእክትሽ ላይ ላክ የሚለውን መጫን አለብሽ።",
     "ኢንተርኔት ቢኖርም ባይኖርም መተግበሪያው SMS ጭምር ይልካል። በራሱ እንዲልክ ፈቅደሽ ከሆነ ራሱ ይልካል፤ ካልሆነ በመልእክትሽ ላይ ላክ የሚለውን መጫን አለብሽ። በስህተት ተጭነሽው ከሆነ በስህተት ነው የተጫንኩት የሚለውን ተጫኚ፤ ጥሪው ይቆማል፣ የጉዳይ ሠራተኞችም ያዩታል።"),
    ("A caseworker can tell you where the nearest working centre in or near Hawassa is and can go with you.",
     "Press Nearest help on the home page to see the centres in Hawassa. A caseworker can go with you."),
    ("የጉዳይ ሠራተኛ በሐዋሳ አቅራቢያ የሚገኘውን ማዕከል ሊነግርዎትና አብሮዎት ሊሄድ ይችላል።",
     "በሐዋሳ ያሉትን ማዕከላት ለማየት በመነሻ ገጹ ላይ በአቅራቢያ ያለ እርዳታ የሚለውን ይጫኑ። የጉዳይ ሠራተኛ አብሮዎት ሊሄድ ይችላል።"),
]
# The Amharic behind these app texts changed. Without a row, the server translates them again.
CHANGED = ("autoSmsBody", "tourOnlineResult")
OPEN = "is_emergency AND acknowledged_at IS NULL"


def _replace(pairs: list[tuple[str, str]]) -> None:
    for old, new in pairs:
        op.get_bind().execute(
            sa.text("UPDATE knowledge_base_entries SET content = replace(content, :old, :new)"), {"old": old, "new": new})


def _index(condition: str) -> None:
    op.drop_index("ix_reports_open_emergency", table_name="reports")
    op.create_index("ix_reports_open_emergency", "reports", ["created_at"], postgresql_where=sa.text(condition))


def upgrade() -> None:
    centers = op.create_table(
        "help_centers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("name_am", sa.String(length=160)),
        sa.Column("address", sa.String(length=300), nullable=False),
        sa.Column("address_am", sa.String(length=300)),
        sa.Column("phone", sa.String(length=32)),
        sa.Column("note", sa.String(length=300)),
        sa.Column("note_am", sa.String(length=300)),
        sa.Column("latitude", sa.Float()),
        sa.Column("longitude", sa.Float()),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.bulk_insert(centers, [{"id": uuid.uuid4(), "is_active": True, **c} for c in CENTERS])
    op.add_column("reports", sa.Column("mistake_at", sa.DateTime(timezone=True)))
    _index(OPEN + " AND mistake_at IS NULL")
    _replace(TEXTS)
    op.get_bind().execute(
        sa.text("DELETE FROM ui_texts WHERE key IN :keys").bindparams(sa.bindparam("keys", expanding=True)),
        {"keys": CHANGED})


def downgrade() -> None:
    _replace([(new, old) for old, new in TEXTS])
    _index(OPEN)
    op.drop_column("reports", "mistake_at")
    op.drop_table("help_centers")
