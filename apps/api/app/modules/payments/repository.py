import uuid
from typing import Optional, Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.invoicing import Payment
from app.shared.utils.base_repository import BaseRepository


class PaymentRepository(BaseRepository[Payment]):
    """
    Repository for Payment entity operations.
    """

    def __init__(self):
        super().__init__(Payment)

    async def get_by_invoice_id(
        self, db: AsyncSession, invoice_id: uuid.UUID
    ) -> Sequence[Payment]:
        """Retrieve all payments for a specific invoice."""
        result = await db.execute(
            select(self.model)
            .filter(self.model.invoice_id == invoice_id)
            .order_by(self.model.payment_date.desc())
        )
        return result.scalars().all()

    async def sum_by_invoice_id(
        self, db: AsyncSession, invoice_id: uuid.UUID
    ) -> "Decimal":
        """Sum total amount paid against an invoice."""
        from decimal import Decimal

        result = await db.execute(
            select(func.coalesce(func.sum(self.model.amount), 0)).filter(
                self.model.invoice_id == invoice_id
            )
        )
        return Decimal(str(result.scalar() or 0))

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        invoice_id: Optional[uuid.UUID] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[Payment]:
        """Get paginated payments."""
        query = select(self.model)

        if invoice_id:
            query = query.filter(self.model.invoice_id == invoice_id)

        if sort_by and hasattr(self.model, sort_by):
            sort_field = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_field.desc())
            else:
                query = query.order_by(sort_field.asc())
        else:
            query = query.order_by(self.model.payment_date.desc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        invoice_id: Optional[uuid.UUID] = None,
    ) -> int:
        """Count total payment records."""
        query = select(func.count(self.model.id))

        if invoice_id:
            query = query.filter(self.model.invoice_id == invoice_id)

        result = await db.execute(query)
        return result.scalar() or 0
