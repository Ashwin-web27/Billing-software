"""create production tables

Revision ID: 0012
Revises: 0011
Create Date: 2026-07-18 00:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0012'
down_revision: Union[str, Sequence[str], None] = '0011'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'production_batches',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('company_id', sa.UUID(), nullable=False),
        sa.Column('finished_product_id', sa.UUID(), nullable=False),
        sa.Column('quantity_produced', sa.Numeric(precision=15, scale=2), nullable=False),
        sa.Column('notes', sa.String(length=500), nullable=True),
        sa.Column('created_by', sa.UUID(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['company_id'], ['companies.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['finished_product_id'], ['products.id'], ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_production_batches_company_id'), 'production_batches', ['company_id'], unique=False)
    op.create_index(op.f('ix_production_batches_finished_product_id'), 'production_batches', ['finished_product_id'], unique=False)

    op.create_table(
        'production_inputs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('batch_id', sa.UUID(), nullable=False),
        sa.Column('product_id', sa.UUID(), nullable=False),
        sa.Column('quantity_consumed', sa.Numeric(precision=15, scale=2), nullable=False),
        sa.ForeignKeyConstraint(['batch_id'], ['production_batches.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['product_id'], ['products.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_production_inputs_batch_id'), 'production_inputs', ['batch_id'], unique=False)
    op.create_index(op.f('ix_production_inputs_product_id'), 'production_inputs', ['product_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_production_inputs_product_id'), table_name='production_inputs')
    op.drop_index(op.f('ix_production_inputs_batch_id'), table_name='production_inputs')
    op.drop_table('production_inputs')
    op.drop_index(op.f('ix_production_batches_finished_product_id'), table_name='production_batches')
    op.drop_index(op.f('ix_production_batches_company_id'), table_name='production_batches')
    op.drop_table('production_batches')
