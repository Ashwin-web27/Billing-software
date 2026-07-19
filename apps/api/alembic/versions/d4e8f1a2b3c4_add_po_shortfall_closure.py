"""add purchase-order shortfall closure audit fields

Revision ID: d4e8f1a2b3c4
Revises: c9dfb744c0b7
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "d4e8f1a2b3c4"
down_revision: Union[str, Sequence[str], None] = "c9dfb744c0b7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("purchase_orders", sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("purchase_orders", sa.Column("closed_by", sa.UUID(), nullable=True))
    op.add_column("purchase_orders", sa.Column("closure_reason", sa.String(length=500), nullable=True))
    op.create_foreign_key("fk_purchase_orders_closed_by_users", "purchase_orders", "users", ["closed_by"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    op.drop_constraint("fk_purchase_orders_closed_by_users", "purchase_orders", type_="foreignkey")
    op.drop_column("purchase_orders", "closure_reason")
    op.drop_column("purchase_orders", "closed_by")
    op.drop_column("purchase_orders", "closed_at")
