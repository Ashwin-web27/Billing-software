"""add_quotations_module

Revision ID: e324ef28cb7a
Revises: bb620631a90f
Create Date: 2026-07-09 11:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'e324ef28cb7a'
down_revision: Union[str, None] = 'bb620631a90f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add REJECTED to the quotation_status enum type if it does not exist
    op.execute("COMMIT")
    op.execute("ALTER TYPE quotation_status ADD VALUE IF NOT EXISTS 'REJECTED'")
    
    # 2. Alter quotations table
    # Rename columns
    op.alter_column('quotations', 'quote_number', new_column_name='quotation_number')
    op.alter_column('quotations', 'quote_date', new_column_name='quotation_date')
    op.alter_column('quotations', 'total_amount', new_column_name='grand_total')
    op.alter_column('quotations', 'discount', new_column_name='discount_amount')
    
    # Add new columns
    op.add_column('quotations', sa.Column('reference_number', sa.String(length=100), nullable=True))
    op.add_column('quotations', sa.Column('sales_person', sa.String(length=100), nullable=True))
    op.add_column('quotations', sa.Column('discount_type', sa.String(length=20), nullable=True))
    op.add_column('quotations', sa.Column('discount_value', sa.Numeric(precision=14, scale=2), server_default='0.00', nullable=False))
    op.add_column('quotations', sa.Column('tax_amount', sa.Numeric(precision=14, scale=2), server_default='0.00', nullable=False))
    op.add_column('quotations', sa.Column('round_off', sa.Numeric(precision=10, scale=2), server_default='0.00', nullable=False))
    op.add_column('quotations', sa.Column('terms_conditions', sa.Text(), nullable=True))
    op.add_column('quotations', sa.Column('created_by', sa.UUID(), nullable=True))
    op.add_column('quotations', sa.Column('updated_by', sa.UUID(), nullable=True))
    
    # Add foreign keys
    op.create_foreign_key('fk_quotations_created_by', 'quotations', 'users', ['created_by'], ['id'], onupdate='CASCADE', ondelete='SET NULL')
    op.create_foreign_key('fk_quotations_updated_by', 'quotations', 'users', ['updated_by'], ['id'], onupdate='CASCADE', ondelete='SET NULL')
    
    # Update constraints/indexes
    op.drop_constraint('uq_quote_number', 'quotations', type_='unique')
    op.create_unique_constraint('uq_quotation_number', 'quotations', ['quotation_number'])
    
    op.drop_index('idx_quotations_quote_number', table_name='quotations')
    op.create_index('idx_quotations_quotation_number', 'quotations', ['quotation_number'])
    
    op.drop_index('idx_quotations_quote_date', table_name='quotations')
    op.create_index('idx_quotations_quotation_date', 'quotations', ['quotation_date'])
    
    # 3. Alter quotation_items table
    # Rename columns
    op.alter_column('quotation_items', 'gst_rate_snapshot', new_column_name='gst_rate')
    
    # Add new columns
    op.add_column('quotation_items', sa.Column('description', sa.Text(), nullable=True))
    op.add_column('quotation_items', sa.Column('unit', sa.String(length=20), nullable=True))
    op.add_column('quotation_items', sa.Column('discount_percentage', sa.Numeric(precision=5, scale=2), server_default='0.00', nullable=False))
    op.add_column('quotation_items', sa.Column('discount_amount', sa.Numeric(precision=12, scale=2), server_default='0.00', nullable=False))
    op.add_column('quotation_items', sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()'), nullable=False))
    op.add_column('quotation_items', sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()'), nullable=False))


def downgrade() -> None:
    # 1. Revert quotation_items changes
    op.drop_column('quotation_items', 'updated_at')
    op.drop_column('quotation_items', 'created_at')
    op.drop_column('quotation_items', 'discount_amount')
    op.drop_column('quotation_items', 'discount_percentage')
    op.drop_column('quotation_items', 'unit')
    op.drop_column('quotation_items', 'description')
    
    op.alter_column('quotation_items', 'gst_rate', new_column_name='gst_rate_snapshot')
    
    # 2. Revert quotations changes
    op.drop_constraint('fk_quotations_updated_by', 'quotations', type_='foreignkey')
    op.drop_constraint('fk_quotations_created_by', 'quotations', type_='foreignkey')
    
    op.drop_column('quotations', 'updated_by')
    op.drop_column('quotations', 'created_by')
    op.drop_column('quotations', 'terms_conditions')
    op.drop_column('quotations', 'round_off')
    op.drop_column('quotations', 'tax_amount')
    op.drop_column('quotations', 'discount_value')
    op.drop_column('quotations', 'discount_type')
    op.drop_column('quotations', 'sales_person')
    op.drop_column('quotations', 'reference_number')
    
    op.drop_constraint('uq_quotation_number', 'quotations', type_='unique')
    op.create_unique_constraint('uq_quote_number', 'quotations', ['quote_number'])
    
    op.drop_index('idx_quotations_quotation_number', table_name='quotations')
    op.create_index('idx_quotations_quote_number', 'quotations', ['quote_number'])
    
    op.drop_index('idx_quotations_quotation_date', table_name='quotations')
    op.create_index('idx_quotations_quote_date', 'quotations', ['quote_date'])
    
    op.alter_column('quotations', 'quotation_number', new_column_name='quote_number')
    op.alter_column('quotations', 'quotation_date', new_column_name='quote_date')
    op.alter_column('quotations', 'grand_total', new_column_name='total_amount')
    op.alter_column('quotations', 'discount_amount', new_column_name='discount')
