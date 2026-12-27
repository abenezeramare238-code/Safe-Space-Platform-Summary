"""the admin chooses the alarm sound

Revision ID: 0008
Revises: 0007
"""

import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("system_settings", sa.Column(
        "alarm_sound", sa.String(length=20), server_default="siren", nullable=False))


def downgrade() -> None:
    op.drop_column("system_settings", "alarm_sound")
