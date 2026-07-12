import uuid
from typing import Optional, Sequence

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.inventory import StockLedger
from app.shared.utils.base_repository import BaseRepository


class StockLedgerRepository(BaseRepository[StockLedger]):
    """
    Repository for StockLedger operations.
    Follows strictly append-only mechanics with SUM aggregates for inventory math.
    """

    def __init__(self):
        super().__init__(StockLedger)

    async def get_current_stock(self, db: AsyncSession, product_id: uuid.UUID) -> int:
        """
        Calculate overall stock quantity of a product from the sum of all changes.
        """
        result = await db.execute(
            select(func.coalesce(func.sum(self.model.quantity_change), 0))
            .filter(self.model.product_id == product_id)
        )
        return result.scalar() or 0

    async def get_history_by_product(
        self, db: AsyncSession, product_id: uuid.UUID
    ) -> Sequence[StockLedger]:
        """
        Get all stock movements for a specific product in chronological order.
        """
        result = await db.execute(
            select(self.model)
            .filter(self.model.product_id == product_id)
            .order_by(self.model.created_at.asc(), self.model.id.asc())
        )
        return result.scalars().all()

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        product_id: Optional[uuid.UUID] = None,
    ) -> Sequence[StockLedger]:
        """
        Retrieve paginated stock ledger movements.
        """
        query = select(self.model)
        if product_id:
            query = query.filter(self.model.product_id == product_id)

        query = query.order_by(self.model.created_at.desc(), self.model.id.desc())
        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self, db: AsyncSession, *, product_id: Optional[uuid.UUID] = None
    ) -> int:
        """
        Count total ledger entries.
        """
        query = select(func.count(self.model.id))
        if product_id:
            query = query.filter(self.model.product_id == product_id)

        result = await db.execute(query)
        return result.scalar() or 0
