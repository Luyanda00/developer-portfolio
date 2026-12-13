"""Store published case-study content, independent drafts, and project images."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("details", JSONB()))
    op.add_column("projects", sa.Column("draft_content", JSONB()))
    op.add_column("projects", sa.Column("revision", sa.Integer(), server_default="1", nullable=False))
    op.create_table(
        "project_images",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("content_type", sa.String(32), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("project_images")
    op.drop_column("projects", "revision")
    op.drop_column("projects", "draft_content")
    op.drop_column("projects", "details")
