"""update_product_model_fields

Revision ID: 84bb12cf75e3
Revises: 40aa728cb90b
Create Date: 2026-07-08 20:52:16.563324

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '84bb12cf75e3'
down_revision: Union[str, None] = '40aa728cb90b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add new columns as nullable initially to allow backfilling
    op.add_column('products', sa.Column('company_id', sa.UUID(), nullable=True))
    op.add_column('products', sa.Column('product_code', sa.String(length=100), nullable=True))
    op.add_column('products', sa.Column('qr_code', sa.String(length=255), nullable=True))
    op.add_column('products', sa.Column('description', sa.String(length=500), nullable=True))
    op.add_column('products', sa.Column('product_type', sa.String(length=50), server_default='Product', nullable=False))
    op.add_column('products', sa.Column('category', sa.String(length=100), nullable=True))
    op.add_column('products', sa.Column('sub_category', sa.String(length=100), nullable=True))
    op.add_column('products', sa.Column('brand', sa.String(length=100), nullable=True))
    op.add_column('products', sa.Column('purchase_price', sa.Numeric(precision=12, scale=2), server_default='0.00', nullable=False))
    op.add_column('products', sa.Column('mrp', sa.Numeric(precision=12, scale=2), server_default='0.00', nullable=False))
    op.add_column('products', sa.Column('discount_percentage', sa.Numeric(precision=5, scale=2), server_default='0.00', nullable=False))
    op.add_column('products', sa.Column('opening_stock', sa.Integer(), server_default='0', nullable=False))
    op.add_column('products', sa.Column('current_stock', sa.Integer(), server_default='0', nullable=False))
    op.add_column('products', sa.Column('reserved_stock', sa.Integer(), server_default='0', nullable=False))
    op.add_column('products', sa.Column('damaged_stock', sa.Integer(), server_default='0', nullable=False))
    op.add_column('products', sa.Column('minimum_stock', sa.Integer(), server_default='0', nullable=False))
    op.add_column('products', sa.Column('maximum_stock', sa.Integer(), server_default='0', nullable=False))
    op.add_column('products', sa.Column('warehouse_name', sa.String(length=255), nullable=True))
    op.add_column('products', sa.Column('rack_number', sa.String(length=100), nullable=True))
    op.add_column('products', sa.Column('shelf_number', sa.String(length=100), nullable=True))
    op.add_column('products', sa.Column('preferred_vendor_id', sa.UUID(), nullable=True))
    op.add_column('products', sa.Column('status', sa.String(length=20), server_default='ACTIVE', nullable=False))
    op.add_column('products', sa.Column('created_by', sa.UUID(), nullable=True))
    op.add_column('products', sa.Column('updated_by', sa.UUID(), nullable=True))

    # 2. Bind connection to perform backfills
    conn = op.get_bind()

    # Backfill company_id
    res_company = conn.execute(sa.text("SELECT id FROM company ORDER BY created_at ASC LIMIT 1"))
    row_company = res_company.fetchone()
    if row_company:
        company_id = row_company[0]
        conn.execute(sa.text(f"UPDATE products SET company_id = '{company_id}' WHERE company_id IS NULL"))
    else:
        # If no company exists, generate a mock UUID to satisfy constraints during migration
        import uuid
        company_id = uuid.uuid4()
        # Note: In real setup, company exists since setup happens first.

    # Backfill product_code with sequential format
    res_products = conn.execute(sa.text("SELECT id FROM products ORDER BY created_at ASC"))
    prod_rows = res_products.fetchall()
    for idx, r in enumerate(prod_rows):
        prod_id = r[0]
        code = f"PROD-{idx+1:05d}"
        conn.execute(sa.text(f"UPDATE products SET product_code = '{code}' WHERE id = '{prod_id}'"))

    # Backfill cost_price into purchase_price
    conn.execute(sa.text("UPDATE products SET purchase_price = cost_price"))

    # 3. Alter columns to non-nullable now that they are populated
    op.alter_column('products', 'company_id', nullable=False)
    op.alter_column('products', 'product_code', nullable=False)

    # 4. Drop old unique constraints
    op.drop_constraint('uq_products_sku', 'products', type_='unique')
    op.drop_constraint('uq_products_barcode', 'products', type_='unique')

    # 5. Create new unique constraints (scoped by company)
    op.create_unique_constraint('uq_products_company_sku', 'products', ['company_id', 'sku'])
    op.create_unique_constraint('uq_products_company_barcode', 'products', ['company_id', 'barcode'])
    op.create_unique_constraint('uq_products_company_code', 'products', ['company_id', 'product_code'])

    # 6. Create foreign keys
    op.create_foreign_key('fk_products_company', 'products', 'company', ['company_id'], ['id'], onupdate='CASCADE', ondelete='RESTRICT')
    op.create_foreign_key('fk_products_preferred_vendor', 'products', 'vendors', ['preferred_vendor_id'], ['id'], onupdate='CASCADE', ondelete='SET NULL')
    op.create_foreign_key('fk_products_created_by', 'products', 'users', ['created_by'], ['id'], onupdate='CASCADE', ondelete='SET NULL')
    op.create_foreign_key('fk_products_updated_by', 'products', 'users', ['updated_by'], ['id'], onupdate='CASCADE', ondelete='SET NULL')

    # 7. Create indexes
    op.create_index('idx_products_company_id', 'products', ['company_id'], unique=False)
    op.create_index('idx_products_product_code', 'products', ['product_code'], unique=False)
    op.create_index('idx_products_product_name', 'products', ['product_name'], unique=False)
    op.create_index('idx_products_status', 'products', ['status'], unique=False)


def downgrade() -> None:
    # 1. Drop indexes
    op.drop_index('idx_products_status', table_name='products')
    op.drop_index('idx_products_product_name', table_name='products')
    op.drop_index('idx_products_product_code', table_name='products')
    op.drop_index('idx_products_company_id', table_name='products')

    # 2. Drop foreign keys
    op.drop_constraint('fk_products_updated_by', 'products', type_='foreignkey')
    op.drop_constraint('fk_products_created_by', 'products', type_='foreignkey')
    op.drop_constraint('fk_products_preferred_vendor', 'products', type_='foreignkey')
    op.drop_constraint('fk_products_company', 'products', type_='foreignkey')

    # 3. Drop unique constraints
    op.drop_constraint('uq_products_company_code', 'products', type_='unique')
    op.drop_constraint('uq_products_company_barcode', 'products', type_='unique')
    op.drop_constraint('uq_products_company_sku', 'products', type_='unique')

    # 4. Re-create old unique constraints
    op.create_unique_constraint('uq_products_sku', 'products', ['sku'])
    op.create_unique_constraint('uq_products_barcode', 'products', ['barcode'])

    # 5. Drop new columns
    op.drop_column('products', 'updated_by')
    op.drop_column('products', 'created_by')
    op.drop_column('products', 'status')
    op.drop_column('products', 'preferred_vendor_id')
    op.drop_column('products', 'shelf_number')
    op.drop_column('products', 'rack_number')
    op.drop_column('products', 'warehouse_name')
    op.drop_column('products', 'maximum_stock')
    op.drop_column('products', 'minimum_stock')
    op.drop_column('products', 'damaged_stock')
    op.drop_column('products', 'reserved_stock')
    op.drop_column('products', 'current_stock')
    op.drop_column('products', 'opening_stock')
    op.drop_column('products', 'discount_percentage')
    op.drop_column('products', 'mrp')
    op.drop_column('products', 'purchase_price')
    op.drop_column('products', 'brand')
    op.drop_column('products', 'sub_category')
    op.drop_column('products', 'category')
    op.drop_column('products', 'product_type')
    op.drop_column('products', 'description')
    op.drop_column('products', 'qr_code')
    op.drop_column('products', 'product_code')
    op.drop_column('products', 'company_id')
