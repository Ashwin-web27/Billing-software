"""add contact person to customers and seed default taxes

Revision ID: a2b3c4d5e6f7
Revises: f77cb1d560c8
Create Date: 2026-07-10 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a2b3c4d5e6f7'
down_revision: Union[str, None] = 'f77cb1d560c8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add contact_person column to customers table if it doesn't exist
    conn = op.get_bind()
    
    # Check if contact_person already exists
    res = conn.execute(sa.text(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_name='customers' AND column_name='contact_person'"
    )).fetchone()
    
    if not res:
        op.add_column('customers', sa.Column('contact_person', sa.String(length=255), nullable=True))

    # 2. Seed default tax configurations for any company that doesn't have them
    companies = conn.execute(sa.text("SELECT id FROM company")).fetchall()
    for company_row in companies:
        company_id = company_row[0]
        # Check if tax configurations exist
        existing = conn.execute(sa.text(
            f"SELECT 1 FROM tax_configurations WHERE company_id = '{company_id}'"
        )).fetchone()
        
        if not existing:
            # Seed default taxes
            default_rates = [
                ("GST Exempt", "GST", 0.00, True, "GST Exempt (0%)", 1),
                ("GST 5%", "GST", 5.00, False, "GST 5%", 2),
                ("GST 12%", "GST", 12.00, False, "GST 12%", 3),
                ("GST 18%", "GST", 18.00, False, "GST 18%", 4),
                ("GST 28%", "GST", 28.00, False, "GST 28%", 5),
            ]
            for name, t_type, pct, is_def, desc, order in default_rates:
                conn.execute(sa.text(
                    "INSERT INTO tax_configurations (id, company_id, tax_name, tax_type, tax_percentage, is_default, description, display_order, status, created_at, updated_at) "
                    "VALUES (uuid_generate_v4(), :company_id, :tax_name, :tax_type, :tax_percentage, :is_default, :description, :display_order, 'Active', NOW(), NOW())"
                ).bindparams(
                    company_id=company_id,
                    tax_name=name,
                    tax_type=t_type,
                    tax_percentage=pct,
                    is_default=is_def,
                    description=desc,
                    display_order=order
                ))


def downgrade() -> None:
    # Drop column contact_person
    op.drop_column('customers', 'contact_person')
