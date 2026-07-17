"""add product uom and opening stock

Revision ID: 0007
Revises: 0006
Create Date: 2026-07-16 22:50:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0007'
down_revision: Union[str, Sequence[str], None] = '0006'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add columns as nullable first or with default value to avoid breaking existing data
    op.add_column('products', sa.Column('unit_of_measure', sa.String(length=50), nullable=False, server_default='pcs'))
    op.add_column('products', sa.Column('opening_stock', sa.Numeric(precision=15, scale=2), nullable=False, server_default='0.00'))


def downgrade() -> None:
    op.drop_column('products', 'opening_stock')
    op.drop_column('products', 'unit_of_measure')
