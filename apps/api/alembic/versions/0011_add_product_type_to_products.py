"""add product type to products

Revision ID: 0011
Revises: 0010
Create Date: 2026-07-18 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0011'
down_revision: Union[str, Sequence[str], None] = 'd4e8f1a2b3c4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'products',
        sa.Column(
            'product_type',
            sa.String(length=30),
            nullable=False,
            server_default='trading_good',
        ),
    )


def downgrade() -> None:
    op.drop_column('products', 'product_type')
