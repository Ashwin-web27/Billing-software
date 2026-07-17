"""add logo and bank details to companies

Revision ID: 0006
Revises: 0005
Create Date: 2026-07-16 22:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0006'
down_revision: Union[str, Sequence[str], None] = '0005'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('companies', sa.Column('logo_url', sa.String(length=500), nullable=True))
    op.add_column('companies', sa.Column('bank_name', sa.String(length=255), nullable=True))
    op.add_column('companies', sa.Column('bank_account_no', sa.String(length=50), nullable=True))
    op.add_column('companies', sa.Column('bank_ifsc', sa.String(length=20), nullable=True))


def downgrade() -> None:
    op.drop_column('companies', 'bank_ifsc')
    op.drop_column('companies', 'bank_account_no')
    op.drop_column('companies', 'bank_name')
    op.drop_column('companies', 'logo_url')
