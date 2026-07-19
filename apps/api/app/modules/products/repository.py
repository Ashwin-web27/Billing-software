from datetime import UTC, datetime
from uuid import UUID
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session
from app.db.models.product import Product


class ProductRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_by_company(self, company_id: UUID, page: int, limit: int, search: str | None = None) -> list[Product]:
        stmt = select(Product).where(
            Product.company_id == company_id,
            Product.deleted_at.is_(None)
        )
        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Product.name.ilike(search_pattern),
                    Product.sku.ilike(search_pattern),
                    Product.barcode.ilike(search_pattern),
                )
            )
        
        offset = (page - 1) * limit
        stmt = stmt.order_by(Product.name.asc()).offset(offset).limit(limit)
        return list(self.db.scalars(stmt).all())

    def count_by_company(self, company_id: UUID, search: str | None = None) -> int:
        stmt = select(func.count()).select_from(Product).where(
            Product.company_id == company_id,
            Product.deleted_at.is_(None)
        )
        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Product.name.ilike(search_pattern),
                    Product.sku.ilike(search_pattern),
                    Product.barcode.ilike(search_pattern),
                )
            )
        return self.db.scalar(stmt) or 0

    def get_by_id(self, product_id: UUID) -> Product | None:
        stmt = select(Product).where(
            Product.id == product_id,
            Product.deleted_at.is_(None)
        )
        return self.db.scalar(stmt)

    def get_by_sku(self, company_id: UUID, sku: str) -> Product | None:
        stmt = select(Product).where(
            Product.company_id == company_id,
            Product.sku == sku,
            Product.deleted_at.is_(None)
        )
        return self.db.scalar(stmt)

    def get_by_barcode(self, company_id: UUID, barcode: str) -> Product | None:
        stmt = select(Product).where(
            Product.company_id == company_id,
            Product.barcode == barcode,
            Product.deleted_at.is_(None)
        )
        return self.db.scalar(stmt)

    def search_products(self, company_id: UUID, barcode: str | None = None, q: str | None = None) -> list[Product]:
        stmt = select(Product).where(
            Product.company_id == company_id,
            Product.deleted_at.is_(None)
        )
        if barcode:
            stmt = stmt.where(Product.barcode == barcode)
        elif q:
            search_pattern = f"%{q}%"
            stmt = stmt.where(
                or_(
                    Product.name.ilike(search_pattern),
                    Product.sku.ilike(search_pattern),
                )
            )
        return list(self.db.scalars(stmt.limit(20)).all())

    def list_low_stock(self, company_id: UUID) -> list[Product]:
        # For Phase 1 (no stock ledger), stock is derived/assumed to be 0
        # Products with reorder_level > 0 and 0 stock are "low stock"
        stmt = (
            select(Product)
            .where(
                Product.company_id == company_id,
                Product.reorder_level > 0,
                Product.deleted_at.is_(None)
            )
            .order_by(Product.name.asc())
        )
        return list(self.db.scalars(stmt).all())

    def create(self, company_id: UUID, name: str, sku: str, hsn_sac_code: str, gst_rate: float, cost_price: float | None, selling_price: float, barcode: str | None, reorder_level: int, unit_of_measure: str, opening_stock: float, product_type: str) -> Product:
        product = Product(
            company_id=company_id,
            name=name,
            sku=sku,
            hsn_sac_code=hsn_sac_code,
            gst_rate=gst_rate,
            cost_price=cost_price,
            selling_price=selling_price,
            barcode=barcode,
            reorder_level=reorder_level,
            unit_of_measure=unit_of_measure,
            opening_stock=opening_stock,
            product_type=product_type,
        )
        self.db.add(product)
        self.db.flush()
        return product

    def update(self, product: Product, name: str, sku: str, hsn_sac_code: str, gst_rate: float, cost_price: float | None, selling_price: float, barcode: str | None, reorder_level: int, unit_of_measure: str, opening_stock: float, product_type: str) -> Product:
        product.name = name
        product.sku = sku
        product.hsn_sac_code = hsn_sac_code
        product.gst_rate = gst_rate
        product.cost_price = cost_price
        product.selling_price = selling_price
        product.barcode = barcode
        product.reorder_level = reorder_level
        product.unit_of_measure = unit_of_measure
        product.opening_stock = opening_stock
        product.product_type = product_type
        self.db.flush()
        return product

    def delete(self, product: Product) -> Product:
        product.deleted_at = datetime.now(UTC)
        self.db.flush()
        return product
