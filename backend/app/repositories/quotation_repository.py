import uuid
from datetime import date
from typing import Optional, Sequence

from sqlalchemy import func, select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoicing import Quotation
from app.repositories.base import BaseRepository


class QuotationRepository(BaseRepository[Quotation]):
    """
    Repository for Quotation entity operations.
    Handles quote number generation and paginated queries.
    """

    def __init__(self):
        super().__init__(Quotation)

    async def get_by_quote_number(
        self, db: AsyncSession, quote_number: str
    ) -> Optional[Quotation]:
        """Retrieve a quotation by its unique quote number."""
        result = await db.execute(
            select(self.model).filter(self.model.quote_number == quote_number)
        )
        return result.scalars().first()

    async def generate_quote_number(
        self, db: AsyncSession, quote_date: date, company_id: Optional[uuid.UUID] = None
    ) -> str:
        """
        Generate chronological quote number using company settings: [Prefix]-YYYYMMDD-XXXX.
        """
        quotation_prefix = "QT-"
        if company_id:
            from app.models.company import Company
            company_res = await db.execute(select(Company).filter(Company.id == company_id))
            company = company_res.scalars().first()
            if company and company.quotation_prefix:
                quotation_prefix = company.quotation_prefix

        date_str = quote_date.strftime("%Y%m%d")
        prefix = f"{quotation_prefix}{date_str}-"

        result = await db.execute(
            select(self.model.quote_number)
            .filter(self.model.quote_number.like(f"{prefix}%"))
            .order_by(self.model.quote_number.desc())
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

        return f"{prefix}{next_seq:04d}"

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        company_id: Optional[uuid.UUID] = None,
        customer_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[Quotation]:
        """Get paginated quotations with optional search and sorting."""
        query = select(self.model)

        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if customer_id:
            query = query.filter(self.model.customer_id == customer_id)

        if search:
            query = query.filter(self.model.quote_number.ilike(f"%{search}%"))

        if sort_by and hasattr(self.model, sort_by):
            sort_field = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_field.desc())
            else:
                query = query.order_by(sort_field.asc())
        else:
            query = query.order_by(
                self.model.quote_date.desc(),
                self.model.quote_number.desc(),
            )

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: Optional[uuid.UUID] = None,
        customer_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
    ) -> int:
        """Count total quotation records matching the criteria."""
        query = select(func.count(self.model.id))

        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if customer_id:
            query = query.filter(self.model.customer_id == customer_id)

        if search:
            query = query.filter(self.model.quote_number.ilike(f"%{search}%"))

        result = await db.execute(query)
        return result.scalar() or 0
