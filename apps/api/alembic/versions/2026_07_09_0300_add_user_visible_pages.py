"""add user visible pages

Revision ID: add_user_visible_pages
Revises: bb620631a90f
Create Date: 2026-07-09 03:00:00.000000
"""

from alembic import op
import json
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "add_user_visible_pages"
down_revision = "bb620631a90f"
branch_labels = None
depends_on = None


DEFAULT_VISIBLE_PAGES = [
    "/dashboard",
    "/products",
    "/customers",
    "/vendors",
    "/reports",
    "/company",
    "/taxes",
]


def upgrade() -> None:
    default_pages = json.dumps(DEFAULT_VISIBLE_PAGES)
    op.add_column(
        "users",
        sa.Column(
            "visible_pages",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text(f"'{default_pages}'::jsonb"),
        ),
    )
    op.alter_column("users", "visible_pages", server_default=sa.text("'[]'::jsonb"))


def downgrade() -> None:
    op.drop_column("users", "visible_pages")
