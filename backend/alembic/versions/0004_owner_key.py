"""she can open and edit her own report

Revision ID: 0004
Revises: 0003
"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("reports", sa.Column("owner_key_hash", sa.String(length=64), nullable=True))


def downgrade() -> None:
    op.drop_column("reports", "owner_key_hash")
