"""add customer contact shipping address and credit terms

Revision ID: 0009
Revises: 0008
Create Date: 2026-07-16 23:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0009'
down_revision: Union[str, Sequence[str], None] = '0008'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('customers', sa.Column('contact', sa.String(length=100), nullable=True))
    op.add_column('customers', sa.Column('shipping_address', sa.String(length=500), nullable=True))
    op.add_column('customers', sa.Column('credit_terms', sa.String(length=100), nullable=True, server_default='Due on Receipt'))


def downgrade() -> None:
    op.drop_column('customers', 'credit_terms')
    op.drop_column('customers', 'shipping_address')
    op.drop_column('customers', 'contact')
