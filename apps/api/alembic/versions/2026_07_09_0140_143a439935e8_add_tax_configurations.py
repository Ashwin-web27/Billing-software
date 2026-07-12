"""add_tax_configurations

Revision ID: 143a439935e8
Revises: e645efc0357c
Create Date: 2026-07-09 01:40:22.998266

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '143a439935e8'
down_revision: Union[str, None] = 'e645efc0357c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'tax_configurations',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('company_id', sa.UUID(), nullable=False),
        sa.Column('tax_name', sa.String(length=100), nullable=False),
        sa.Column('tax_type', sa.String(length=50), nullable=False),
        sa.Column('tax_percentage', sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column('status', sa.String(length=20), server_default='Active', nullable=False),
        sa.Column('is_default', sa.Boolean(), server_default='false', nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('display_order', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()'), nullable=False),
        sa.Column('created_by', sa.UUID(), nullable=True),
        sa.Column('updated_by', sa.UUID(), nullable=True),
        sa.ForeignKeyConstraint(['company_id'], ['company.id'], name='fk_tax_configurations_company_id', onupdate='CASCADE', ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['created_by'], ['users.id'], name='fk_tax_configurations_created_by', onupdate='CASCADE', ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['updated_by'], ['users.id'], name='fk_tax_configurations_updated_by', onupdate='CASCADE', ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('company_id', 'tax_name', name='uq_tax_configurations_company_tax_name'),
        sa.CheckConstraint('tax_percentage >= 0 AND tax_percentage <= 100', name='chk_tax_configurations_percentage')
    )
    
    op.create_index('idx_tax_configurations_company_id', 'tax_configurations', ['company_id'])
    op.create_index('idx_tax_configurations_status', 'tax_configurations', ['status'])

    # Backfill default GST rates for existing companies
    connection = op.get_bind()
    companies = connection.execute(sa.text("SELECT id FROM company")).fetchall()
    
    import uuid
    for comp in companies:
        company_id = comp[0]
        default_rates = [
            ("GST Exempt", "GST", 0.00, True, "GST Exempt (0%)", 1),
            ("GST 5%", "GST", 5.00, False, "GST 5%", 2),
            ("GST 12%", "GST", 12.00, False, "GST 12%", 3),
            ("GST 18%", "GST", 18.00, False, "GST 18%", 4),
            ("GST 28%", "GST", 28.00, False, "GST 28%", 5),
        ]
        for name, t_type, pct, is_def, desc, order in default_rates:
            tax_id = uuid.uuid4()
            connection.execute(
                sa.text(
                    """
                    INSERT INTO tax_configurations 
                    (id, company_id, tax_name, tax_type, tax_percentage, status, is_default, description, display_order, created_at, updated_at)
                    VALUES 
                    (:id, :company_id, :tax_name, :tax_type, :tax_percentage, 'Active', :is_default, :description, :display_order, NOW(), NOW())
                    """
                ),
                {
                    "id": tax_id,
                    "company_id": company_id,
                    "tax_name": name,
                    "tax_type": t_type,
                    "tax_percentage": pct,
                    "is_default": is_def,
                    "description": desc,
                    "display_order": order
                }
            )


def downgrade() -> None:
    op.drop_table('tax_configurations')
