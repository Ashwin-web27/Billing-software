import uuid
from datetime import date
from typing import Optional, Sequence

from sqlalchemy import func, select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models.invoicing import Quotation, QuotationItem
from app.shared.utils.base_repository import BaseRepository


class QuotationRepository(BaseRepository[Quotation]):
    """
    Repository for Quotation entity operations.
    Handles quotation number generation (QT-YYYY-XXXXXX) and paginated queries
    with eager-loading of items.
    """

    def __init__(self):
        super().__init__(Quotation)

    async def get_by_id(self, db: AsyncSession, id: uuid.UUID) -> Optional[Quotation]:
        """Retrieve a quotation by ID with items eagerly loaded."""
        result = await db.execute(
            select(self.model)
            .options(selectinload(self.model.items))
            .filter(self.model.id == id)
        )
        return result.scalars().first()

    async def get_by_quotation_number(
        self, db: AsyncSession, quotation_number: str
    ) -> Optional[Quotation]:
        """Retrieve a quotation by its unique quotation number."""
        result = await db.execute(
            select(self.model)
            .options(selectinload(self.model.items))
            .filter(self.model.quotation_number == quotation_number)
        )
        return result.scalars().first()

    async def generate_quotation_number(
        self, db: AsyncSession, quotation_date: date, company_id: Optional[uuid.UUID] = None
    ) -> str:
        """
        Generate a sequential quotation number in the format QT-YYYY-XXXXXX.
        Uses the year from the quotation date and auto-increments the sequence.
        """
        year_str = quotation_date.strftime("%Y")
        prefix = f"QT-{year_str}-"

        result = await db.execute(
            select(self.model.quotation_number)
            .filter(self.model.quotation_number.like(f"{prefix}%"))
            .order_by(self.model.quotation_number.desc())
            .limit(1)
        )
        last = result.scalar()

        if last:
            try:
                seq_str = last.split("-")[-1]
                next_seq = int(seq_str) + 1
            except (ValueError, IndexError):
                next_seq = 1
        else:
            next_seq = 1

        return f"{prefix}{next_seq:06d}"

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        company_id: Optional[uuid.UUID] = None,
        customer_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "desc",
    ) -> Sequence[Quotation]:
        """Get paginated quotations with optional filters, search, and sorting."""
        query = select(self.model).options(selectinload(self.model.items))

        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if customer_id:
            query = query.filter(self.model.customer_id == customer_id)

        if status:
            query = query.filter(self.model.status == status)

        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.quotation_number.ilike(search_pattern),
                    self.model.reference_number.ilike(search_pattern),
                    self.model.sales_person.ilike(search_pattern),
                )
            )

        # Sorting
        allowed_sort_fields = {
            "quotation_number", "quotation_date", "grand_total",
            "status", "created_at", "valid_until",
        }
        if sort_by and sort_by in allowed_sort_fields and hasattr(self.model, sort_by):
            sort_field = getattr(self.model, sort_by)
            if sort_order == "asc":
                query = query.order_by(sort_field.asc())
            else:
                query = query.order_by(sort_field.desc())
        else:
            query = query.order_by(
                self.model.created_at.desc(),
                self.model.quotation_number.desc(),
            )

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().unique().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: Optional[uuid.UUID] = None,
        customer_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
    ) -> int:
        """Count total quotation records matching the filter criteria."""
        query = select(func.count(self.model.id))

        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if customer_id:
            query = query.filter(self.model.customer_id == customer_id)

        if status:
            query = query.filter(self.model.status == status)

        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.quotation_number.ilike(search_pattern),
                    self.model.reference_number.ilike(search_pattern),
                    self.model.sales_person.ilike(search_pattern),
                )
            )

        result = await db.execute(query)
        return result.scalar() or 0
