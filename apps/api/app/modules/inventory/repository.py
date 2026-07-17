from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session
from app.db.models.product import Product
from app.modules.inventory.models import StockLedger


class InventoryRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_product_stock(self, company_id: UUID, product_id: UUID) -> float:
        stmt = select(func.coalesce(func.sum(StockLedger.quantity_change), 0)).where(
            StockLedger.company_id == company_id,
            StockLedger.product_id == product_id
        )
        return float(self.db.scalar(stmt) or 0.0)

    def list_stock_status(self, company_id: UUID, page: int, limit: int, search: str | None = None, low_stock_only: bool = False) -> list[any]:
        stmt = select(
            Product.id.label("product_id"),
            Product.name,
            Product.sku,
            Product.reorder_level,
            Product.unit_of_measure,
            Product.selling_price,
            func.coalesce(func.sum(StockLedger.quantity_change), 0.0).label("current_stock")
        ).select_from(Product).join(
            StockLedger,
            (Product.id == StockLedger.product_id) & (StockLedger.company_id == company_id),
            isouter=True
        ).where(
            Product.company_id == company_id,
            Product.deleted_at.is_(None)
        ).group_by(
            Product.id,
            Product.name,
            Product.sku,
            Product.reorder_level,
            Product.unit_of_measure,
            Product.selling_price
        )

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Product.name.ilike(search_pattern),
                    Product.sku.ilike(search_pattern)
                )
            )

        if low_stock_only:
            stmt = stmt.where(Product.reorder_level > 0).having(
                func.coalesce(func.sum(StockLedger.quantity_change), 0.0) <= Product.reorder_level
            )

        stmt = stmt.order_by(Product.name.asc())
        offset = (page - 1) * limit
        stmt = stmt.offset(offset).limit(limit)
        return self.db.execute(stmt).all()

    def count_stock_status(self, company_id: UUID, search: str | None = None, low_stock_only: bool = False) -> int:
        subq = select(
            Product.id,
            Product.reorder_level,
            func.coalesce(func.sum(StockLedger.quantity_change), 0.0).label("current_stock")
        ).select_from(Product).join(
            StockLedger,
            (Product.id == StockLedger.product_id) & (StockLedger.company_id == company_id),
            isouter=True
        ).where(
            Product.company_id == company_id,
            Product.deleted_at.is_(None)
        ).group_by(
            Product.id,
            Product.reorder_level
        )

        if search:
            search_pattern = f"%{search}%"
            subq = subq.where(
                or_(
                    Product.name.ilike(search_pattern),
                    Product.sku.ilike(search_pattern)
                )
            )

        if low_stock_only:
            subq = subq.where(Product.reorder_level > 0).having(
                func.coalesce(func.sum(StockLedger.quantity_change), 0.0) <= Product.reorder_level
            )

        stmt = select(func.count()).select_from(subq.subquery())
        return self.db.scalar(stmt) or 0

    def get_stock_summary(self, company_id: UUID, product_id: UUID) -> dict | None:
        product = self.db.query(Product).filter(
            Product.id == product_id,
            Product.company_id == company_id,
            Product.deleted_at.is_(None)
        ).first()

        if not product:
            return None

        current_stock = self.get_product_stock(company_id, product_id)

        in_stmt = select(func.coalesce(func.sum(StockLedger.quantity_change), 0.0)).where(
            StockLedger.company_id == company_id,
            StockLedger.product_id == product_id,
            StockLedger.quantity_change > 0
        )
        total_in = float(self.db.scalar(in_stmt) or 0.0)

        out_stmt = select(func.coalesce(func.sum(StockLedger.quantity_change), 0.0)).where(
            StockLedger.company_id == company_id,
            StockLedger.product_id == product_id,
            StockLedger.quantity_change < 0
        )
        total_out = float(self.db.scalar(out_stmt) or 0.0)

        return {
            "product_id": product.id,
            "name": product.name,
            "sku": product.sku,
            "current_stock": current_stock,
            "reorder_level": product.reorder_level,
            "unit_of_measure": product.unit_of_measure,
            "opening_stock": float(product.opening_stock),
            "total_in": total_in,
            "total_out": total_out
        }

    def list_ledger_history(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        search: str | None = None,
        product_id: UUID | None = None,
        transaction_type: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> list[any]:
        stmt = select(
            StockLedger.id,
            StockLedger.company_id,
            StockLedger.product_id,
            Product.name.label("product_name"),
            Product.sku.label("product_sku"),
            StockLedger.transaction_type,
            StockLedger.reference_id,
            StockLedger.quantity_change,
            StockLedger.reason,
            StockLedger.created_at
        ).join(
            Product, StockLedger.product_id == Product.id
        ).where(
            StockLedger.company_id == company_id
        )

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Product.name.ilike(search_pattern),
                    Product.sku.ilike(search_pattern)
                )
            )

        if product_id:
            stmt = stmt.where(StockLedger.product_id == product_id)
        if transaction_type:
            stmt = stmt.where(StockLedger.transaction_type == transaction_type)
        if start_date:
            stmt = stmt.where(StockLedger.created_at >= start_date)
        if end_date:
            stmt = stmt.where(StockLedger.created_at <= end_date)

        stmt = stmt.order_by(StockLedger.created_at.desc())
        offset = (page - 1) * limit
        stmt = stmt.offset(offset).limit(limit)

        return self.db.execute(stmt).all()

    def count_ledger_history(
        self,
        company_id: UUID,
        search: str | None = None,
        product_id: UUID | None = None,
        transaction_type: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> int:
        stmt = select(func.count(StockLedger.id)).join(
            Product, StockLedger.product_id == Product.id
        ).where(
            StockLedger.company_id == company_id
        )

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Product.name.ilike(search_pattern),
                    Product.sku.ilike(search_pattern)
                )
            )

        if product_id:
            stmt = stmt.where(StockLedger.product_id == product_id)
        if transaction_type:
            stmt = stmt.where(StockLedger.transaction_type == transaction_type)
        if start_date:
            stmt = stmt.where(StockLedger.created_at >= start_date)
        if end_date:
            stmt = stmt.where(StockLedger.created_at <= end_date)

        return self.db.scalar(stmt) or 0

    def create_ledger_entry(
        self,
        company_id: UUID,
        product_id: UUID,
        transaction_type: str,
        quantity: float,
        reference_id: UUID | None = None,
        reason: str | None = None,
        user_id: UUID | None = None
    ) -> StockLedger:
        entry = StockLedger(
            company_id=company_id,
            product_id=product_id,
            transaction_type=transaction_type,
            quantity_change=quantity,
            reference_id=reference_id,
            reason=reason,
            created_by=user_id
        )
        self.db.add(entry)
        self.db.flush()
        return entry
