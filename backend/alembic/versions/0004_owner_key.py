"""she can open and edit her own report

Revision ID: 0005
Revises: 0004

Two versions of the app both had a step called 0004: one added staff_users.deleted_at, the
other reports.owner_key_hash. This step adds whichever of the two is missing, so it is right
after either of them. The file keeps its old name so that a copy over an older folder replaces it.
"""

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE")
    op.execute("ALTER TABLE reports ADD COLUMN IF NOT EXISTS owner_key_hash VARCHAR(64)")


def downgrade() -> None:
    op.drop_column("reports", "owner_key_hash")
