import uuid
from decimal import Decimal
from typing import Any, Optional, Sequence, Tuple

from sqlalchemy import select, func, or_, case
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.inventory import Product, StockLedger
from app.repositories.base import BaseRepository


class ProductRepository(BaseRepository[Product]):
    """
    Repository for Product catalogue operations.
    Integrates dynamic StockLedger queries for inventory valuation and level tracking.
    """

    def __init__(self):
        super().__init__(Product)

    async def get_by_sku(self, db: AsyncSession, sku: str) -> Optional[Product]:
        """
        Look up a product by unique SKU.
        """
        result = await db.execute(select(self.model).filter(self.model.sku == sku))
        return result.scalars().first()

    async def get_by_barcode(self, db: AsyncSession, barcode: str) -> Optional[Product]:
        """
        Look up a product by unique barcode.
        """
        result = await db.execute(select(self.model).filter(self.model.barcode == barcode))
        return result.scalars().first()

    def _build_filtered_query(
        self,
        search: Optional[str] = None,
        gst_rate: Optional[Decimal] = None,
        stock_availability: Optional[str] = None,  # "in_stock", "out_of_stock", "all"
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

        # 1. Search filter
        if search:
            pat = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.product_name.ilike(pat),
                    self.model.sku.ilike(pat),
                    self.model.barcode.ilike(pat),
                    self.model.hsn_sac_code.ilike(pat),
                )
            )

        # 2. GST filter
        if gst_rate is not None:
            query = query.filter(self.model.gst_rate == gst_rate)

        # 3. Stock Availability filter
        if stock_availability == "in_stock":
            query = query.filter(func.coalesce(stock_sub.c.current_stock, 0) > 0)
        elif stock_availability == "out_of_stock":
            query = query.filter(func.coalesce(stock_sub.c.current_stock, 0) <= 0)

        # 4. Low stock filter (current_stock <= reorder_level)
        if low_stock_only:
            query = query.filter(
                func.coalesce(stock_sub.c.current_stock, 0) <= self.model.reorder_level
            )

        return query

    async def get_paginated_with_stock(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        gst_rate: Optional[Decimal] = None,
        stock_availability: Optional[str] = None,
        low_stock_only: bool = False,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[Tuple[Product, int]]:
        """
        Get products list and computed current stock with full query parameters.
        """
        query = self._build_filtered_query(
            search=search,
            gst_rate=gst_rate,
            stock_availability=stock_availability,
            low_stock_only=low_stock_only,
        )

        # 5. Sorting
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
        *,
        search: Optional[str] = None,
        gst_rate: Optional[Decimal] = None,
        stock_availability: Optional[str] = None,
        low_stock_only: bool = False,
    ) -> int:
        """
        Count total products matching the filters.
        """
        base_query = self._build_filtered_query(
            search=search,
            gst_rate=gst_rate,
            stock_availability=stock_availability,
            low_stock_only=low_stock_only,
        )
        count_query = select(func.count()).select_from(base_query.subquery())
        result = await db.execute(count_query)
        return result.scalar() or 0

    async def get_inventory_valuation(
        self, db: AsyncSession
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
            (func.coalesce(stock_sub.c.current_stock, 0) * self.model.cost_price).label("valuation")
        ).outerjoin(stock_sub, self.model.id == stock_sub.c.product_id)

        result = await db.execute(query)
        return result.all()
