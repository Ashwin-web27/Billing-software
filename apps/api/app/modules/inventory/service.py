import uuid
from typing import Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ValidationException
from app.db.base import StockReferenceType, StockTransactionType
from app.db.models.inventory import StockLedger
from app.modules.products.repository import ProductRepository
from app.modules.inventory.repository import StockLedgerRepository
from app.modules.inventory.schemas import StockAdjustmentCreate
from app.shared.utils.base_service import BaseService
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


class StockLedgerService(BaseService[StockLedger, StockLedgerRepository]):
    """
    Service class managing StockLedger movements.
    Maintains append-only structure and calculates product stock levels.
    """

    def __init__(self, repository: StockLedgerRepository) -> None:
        super().__init__(repository)
        self.product_repo = ProductRepository()

    async def get_current_stock(self, db: AsyncSession, product_id: uuid.UUID) -> int:
        """
        Compute the dynamic current stock level for a product.
        """
        # Validate product exists
        if not await self.product_repo.exists(db, product_id):
            from app.shared.errors.app_error import NotFoundException
            raise NotFoundException("Product not found.")
        return await self.repository.get_current_stock(db, product_id)

    async def get_history(
        self, db: AsyncSession, product_id: uuid.UUID
    ) -> Sequence[StockLedger]:
        """
        Get the complete chronological history of stock movements for a product.
        """
        if not await self.product_repo.exists(db, product_id):
            from app.shared.errors.app_error import NotFoundException
            raise NotFoundException("Product not found.")
        return await self.repository.get_history_by_product(db, product_id)

    async def create_adjustment(
        self, db: AsyncSession, *, obj_in: StockAdjustmentCreate
    ) -> StockLedger:
        """
        Record a manual stock adjustment. Prevents zero change entries.
        """
        if obj_in.quantity_change == 0:
            raise ValidationException("Quantity change cannot be zero.")

        # Ensure product exists
        if not await self.product_repo.exists(db, obj_in.product_id):
            from app.shared.errors.app_error import NotFoundException
            raise NotFoundException("Product not found.")

        # Verify we don't adjust stock below zero
        current = await self.repository.get_current_stock(db, obj_in.product_id)
        if current + obj_in.quantity_change < 0:
            raise ValidationException(
                f"Invalid adjustment: stock level cannot fall below 0. Current stock: {current}."
            )

        entry = StockLedger(
            product_id=obj_in.product_id,
            transaction_type=obj_in.transaction_type,
            reference_type=obj_in.reference_type,
            reference_id=obj_in.reference_id,
            quantity_change=obj_in.quantity_change,
        )

        logger.info(
            "stock_adjusted",
            product_id=str(entry.product_id),
            change=entry.quantity_change,
            type=entry.transaction_type.value,
        )
        return await self.repository.create(db, obj_in=entry)

    async def get_ledger_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        product_id: Optional[uuid.UUID] = None,
    ) -> tuple[Sequence[StockLedger], int]:
        """
        Retrieve paginated stock movement entries.
        """
        items = await self.repository.get_paginated(db, skip=skip, limit=limit, product_id=product_id)
        total = await self.repository.count_paginated(db, product_id=product_id)
        return items, total
