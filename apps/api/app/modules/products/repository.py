import uuid
from decimal import Decimal
from typing import Any, Optional, Sequence, Tuple

from sqlalchemy import select, func, or_, case
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.inventory import Product, StockLedger
from app.shared.utils.base_repository import BaseRepository


class ProductRepository(BaseRepository[Product]):
    """
    Repository for Product catalogue operations.
    Integrates dynamic StockLedger queries for inventory valuation and level tracking.
    All operations are company-scoped.
    """

    def __init__(self):
        super().__init__(Product)

    async def get_by_sku(self, db: AsyncSession, company_id: Optional[uuid.UUID], sku: str) -> Optional[Product]:
        """
        Look up a product by unique SKU within a company.
        """
        stmt = select(self.model).filter(self.model.sku == sku)
        if company_id is not None:
            stmt = stmt.filter(self.model.company_id == company_id)
        result = await db.execute(stmt)
        return result.scalars().first()

    async def get_by_barcode(self, db: AsyncSession, company_id: Optional[uuid.UUID], barcode: str) -> Optional[Product]:
        """
        Look up a product by unique barcode within a company.
        """
        stmt = select(self.model).filter(self.model.barcode == barcode)
        if company_id is not None:
            stmt = stmt.filter(self.model.company_id == company_id)
        result = await db.execute(stmt)
        return result.scalars().first()

    async def get_by_product_code(self, db: AsyncSession, company_id: Optional[uuid.UUID], product_code: str) -> Optional[Product]:
        """
        Look up a product by unique product code within a company.
        """
        stmt = select(self.model).filter(self.model.product_code == product_code)
        if company_id is not None:
            stmt = stmt.filter(self.model.company_id == company_id)
        result = await db.execute(stmt)
        return result.scalars().first()

    def _build_filtered_query(
        self,
        company_id: uuid.UUID,
        search: Optional[str] = None,
        gst_rate: Optional[Decimal] = None,
        product_type: Optional[str] = None,
        category: Optional[str] = None,
        brand: Optional[str] = None,
        preferred_vendor_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
        stock_availability: Optional[str] = None,  # "in_stock", "out_of_stock"
        low_stock_only: bool = False,
    ):
        """
        Helper to construct SQLAlchemy select query with joins, filters and stock calculations.
        """
        # Subquery for dynamic current stock calculation
        stock_sub = (
            select(
                StockLedger.product_id,
                func.coalesce(func.sum(StockLedger.quantity_change), 0).label("current_stock")
            )
            .group_by(StockLedger.product_id)
            .subquery()
        )

        query = select(
            self.model,
            func.coalesce(stock_sub.c.current_stock, 0).label("current_stock")
        ).outerjoin(stock_sub, self.model.id == stock_sub.c.product_id)

        # 1. Company scope
        query = query.filter(self.model.company_id == company_id)

        # 2. Search filter (Product Name, SKU, Barcode, Product Code, HSN/SAC, Category)
        if search:
            pat = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.product_name.ilike(pat),
                    self.model.sku.ilike(pat),
                    self.model.barcode.ilike(pat),
                    self.model.product_code.ilike(pat),
                    self.model.hsn_sac_code.ilike(pat),
                    self.model.category.ilike(pat),
                )
            )

        # 3. Basic Field filters
        if gst_rate is not None:
            query = query.filter(self.model.gst_rate == gst_rate)
        if product_type is not None:
            query = query.filter(self.model.product_type == product_type)
        if category is not None:
            query = query.filter(self.model.category == category)
        if brand is not None:
            query = query.filter(self.model.brand == brand)
        if preferred_vendor_id is not None:
            query = query.filter(self.model.preferred_vendor_id == preferred_vendor_id)
        if status is not None:
            query = query.filter(self.model.status == status)

        # 4. Stock Availability filter
        if stock_availability == "in_stock":
            query = query.filter(
                self.model.product_type == "Product",
                func.coalesce(stock_sub.c.current_stock, 0) > 0
            )
        elif stock_availability == "out_of_stock":
            query = query.filter(
                self.model.product_type == "Product",
                func.coalesce(stock_sub.c.current_stock, 0) <= 0
            )

        # 5. Low stock filter (current_stock <= reorder_level)
        if low_stock_only:
            query = query.filter(
                self.model.product_type == "Product",
                func.coalesce(stock_sub.c.current_stock, 0) <= self.model.reorder_level
            )

        return query

    async def get_paginated_with_stock(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        *,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        gst_rate: Optional[Decimal] = None,
        product_type: Optional[str] = None,
        category: Optional[str] = None,
        brand: Optional[str] = None,
        preferred_vendor_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
        stock_availability: Optional[str] = None,
        low_stock_only: bool = False,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[Tuple[Product, int]]:
        """
        Get products list and computed current stock with full query parameters.
        """
        query = self._build_filtered_query(
            company_id=company_id,
            search=search,
            gst_rate=gst_rate,
            product_type=product_type,
            category=category,
            brand=brand,
            preferred_vendor_id=preferred_vendor_id,
            status=status,
            stock_availability=stock_availability,
            low_stock_only=low_stock_only,
        )

        # 6. Sorting
        if sort_by == "current_stock":
            sort_field = func.coalesce(
                select(func.sum(StockLedger.quantity_change))
                .filter(StockLedger.product_id == self.model.id)
                .scalar_subquery(),
                0
            )
        elif sort_by == "price":
            sort_field = self.model.selling_price
        elif sort_by == "sku":
            sort_field = self.model.sku
        elif sort_by == "created_date":
            sort_field = self.model.created_at
        else:
            sort_field = self.model.product_name

        if sort_order == "desc":
            query = query.order_by(sort_field.desc())
        else:
            query = query.order_by(sort_field.asc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.all()  # returns list of Row(Product, current_stock)

    async def count_filtered(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        *,
        search: Optional[str] = None,
        gst_rate: Optional[Decimal] = None,
        product_type: Optional[str] = None,
        category: Optional[str] = None,
        brand: Optional[str] = None,
        preferred_vendor_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
        stock_availability: Optional[str] = None,
        low_stock_only: bool = False,
    ) -> int:
        """
        Count total products matching the filters.
        """
        base_query = self._build_filtered_query(
            company_id=company_id,
            search=search,
            gst_rate=gst_rate,
            product_type=product_type,
            category=category,
            brand=brand,
            preferred_vendor_id=preferred_vendor_id,
            status=status,
            stock_availability=stock_availability,
            low_stock_only=low_stock_only,
        )
        count_query = select(func.count()).select_from(base_query.subquery())
        result = await db.execute(count_query)
        return result.scalar() or 0

    async def get_inventory_valuation(
        self, db: AsyncSession, company_id: uuid.UUID
    ) -> Sequence[Tuple[Product, int, Decimal]]:
        """
        Return valuation metrics for all products.
        Returns tuples of: (Product, current_stock, valuation)
        """
        stock_sub = (
            select(
                StockLedger.product_id,
                func.coalesce(func.sum(StockLedger.quantity_change), 0).label("current_stock")
            )
            .group_by(StockLedger.product_id)
            .subquery()
        )

        query = select(
            self.model,
            func.coalesce(stock_sub.c.current_stock, 0).label("current_stock"),
            (func.coalesce(stock_sub.c.current_stock, 0) * self.model.purchase_price).label("valuation")
        ).outerjoin(stock_sub, self.model.id == stock_sub.c.product_id).filter(self.model.company_id == company_id)

        result = await db.execute(query)
        return result.all()
