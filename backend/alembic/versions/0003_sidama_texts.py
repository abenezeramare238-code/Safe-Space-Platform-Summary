"""texts of the app in Sidama

Revision ID: 0003
Revises: 0002
"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

# The app can now send the SMS by itself, so the advisor must not say otherwise.
SMS_TEXTS = [
    ("Without internet the app prepares an SMS, and you must press Send yourself.",
     "Without internet the app sends an SMS. If you allowed automatic SMS it goes by itself; otherwise you must press Send in your messages."),
    ("ኢንተርኔት ከሌለ መተግበሪያው SMS ያዘጋጃል፤ ላክ የሚለውን ራስሽ መጫን አለብሽ።",
     "ኢንተርኔት ከሌለ መተግበሪያው SMS ይልካል። በራሱ እንዲልክ ፈቅደሽ ከሆነ ራሱ ይልካል፤ ካልሆነ በመልእክትሽ ላይ ላክ የሚለውን መጫን አለብሽ።"),
]


def _replace(old: str, new: str) -> None:
    op.get_bind().execute(
        sa.text("UPDATE knowledge_base_entries SET content = replace(content, :old, :new)"),
        {"old": old, "new": new})


def upgrade() -> None:
    op.create_table(
        "ui_texts",
        sa.Column("language", sa.String(length=8), nullable=False),
        sa.Column("key", sa.String(length=80), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("checked", sa.Boolean(), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("language", "key", name="uq_ui_text"),
    )
    for old, new in SMS_TEXTS:
        _replace(old, new)


def downgrade() -> None:
    for old, new in SMS_TEXTS:
        _replace(new, old)
    op.drop_table("ui_texts")
