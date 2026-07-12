"""add quotation conversion columns

Revision ID: f77cb1d560c8
Revises: 08e00a8348f2
Create Date: 2026-07-09 18:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'f77cb1d560c8'
down_revision: Union[str, None] = '08e00a8348f2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add columns to quotations table
    op.add_column('quotations', sa.Column('invoice_id', postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column('quotations', sa.Column('converted_at', sa.TIMESTAMP(timezone=True), nullable=True))
    op.add_column('quotations', sa.Column('converted_by', postgresql.UUID(as_uuid=True), nullable=True))

    # 2. Add foreign key constraints
    op.create_foreign_key(
        'fk_quotations_invoice_id_invoices',
        'quotations',
        'invoices',
        ['invoice_id'],
        ['id'],
        onupdate='CASCADE',
        ondelete='SET NULL'
    )
    op.create_foreign_key(
        'fk_quotations_converted_by_users',
        'quotations',
        'users',
        ['converted_by'],
        ['id'],
        onupdate='CASCADE',
        ondelete='SET NULL'
    )


def downgrade() -> None:
    # 1. Drop foreign key constraints
    op.drop_constraint('fk_quotations_invoice_id_invoices', 'quotations', type_='foreignkey')
    op.drop_constraint('fk_quotations_converted_by_users', 'quotations', type_='foreignkey')

    # 2. Drop columns
    op.drop_column('quotations', 'invoice_id')
    op.drop_column('quotations', 'converted_at')
    op.drop_column('quotations', 'converted_by')
