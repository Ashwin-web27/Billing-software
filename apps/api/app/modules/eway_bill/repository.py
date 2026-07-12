import uuid
from typing import Optional, Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.invoicing import EWayBill
from app.shared.utils.base_repository import BaseRepository


class EWayBillRepository(BaseRepository[EWayBill]):
    """
    Repository for EWayBill entity operations.
    """

    def __init__(self):
        super().__init__(EWayBill)

    async def get_by_invoice_id(
        self, db: AsyncSession, invoice_id: uuid.UUID
    ) -> Sequence[EWayBill]:
        """Retrieve all E-Way Bills for a specific invoice."""
        result = await db.execute(
            select(self.model)
            .filter(self.model.invoice_id == invoice_id)
            .order_by(self.model.created_at.desc())
        )
        return result.scalars().all()

    async def get_by_ewb_number(
        self, db: AsyncSession, ewb_number: str
    ) -> Optional[EWayBill]:
        """Retrieve E-Way Bill by EWB number."""
        result = await db.execute(
            select(self.model).filter(self.model.ewb_number == ewb_number)
        )
        return result.scalars().first()

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        invoice_id: Optional[uuid.UUID] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[EWayBill]:
        """Get paginated E-Way Bills."""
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
            query = query.order_by(self.model.created_at.desc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        invoice_id: Optional[uuid.UUID] = None,
    ) -> int:
        """Count total E-Way Bill records."""
        query = select(func.count(self.model.id))

        if invoice_id:
            query = query.filter(self.model.invoice_id == invoice_id)

        result = await db.execute(query)
        return result.scalar() or 0
