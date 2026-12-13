"""Add independently editable portfolio pages."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "site_sections",
        sa.Column("key", sa.String(24), primary_key=True),
        sa.Column("live_content", JSONB(), nullable=False),
        sa.Column("draft_content", JSONB()),
        sa.Column("revision", sa.Integer(), nullable=False),
    )


def downgrade():
    op.drop_table("site_sections")
