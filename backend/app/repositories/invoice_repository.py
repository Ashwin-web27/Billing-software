import uuid
from datetime import date
from typing import Optional, Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoicing import Invoice
from app.repositories.base import BaseRepository


class InvoiceRepository(BaseRepository[Invoice]):
    """
    Repository for Invoice entity operations.
    Handles invoice number generation and paginated queries.
    """

    def __init__(self):
        super().__init__(Invoice)

    async def get_by_invoice_number(
        self, db: AsyncSession, invoice_number: str
    ) -> Optional[Invoice]:
        """Retrieve an invoice by its unique invoice number."""
        result = await db.execute(
            select(self.model).filter(
                self.model.invoice_number == invoice_number
            )
        )
        return result.scalars().first()

    async def generate_invoice_number(
        self, db: AsyncSession, invoice_date: date, company_id: Optional[uuid.UUID] = None
    ) -> str:
        """
        Generate chronological invoice number using company settings: [Prefix]-YYYYMMDD-XXXX.
        """
        invoice_prefix = "INV-"
        start_num = 1

        if company_id:
            from app.models.company import Company
            company_res = await db.execute(select(Company).filter(Company.id == company_id))
            company = company_res.scalars().first()
            if company:
                if company.invoice_prefix:
                    invoice_prefix = company.invoice_prefix
                if company.auto_increment_number:
                    start_num = company.auto_increment_number

        date_str = invoice_date.strftime("%Y%m%d")
        prefix = f"{invoice_prefix}{date_str}-"

        result = await db.execute(
            select(self.model.invoice_number)
            .filter(self.model.invoice_number.like(f"{prefix}%"))
            .order_by(self.model.invoice_number.desc())
            .limit(1)
        )
        last = result.scalar()

        if last:
            try:
                seq_str = last.split("-")[-1]
                next_seq = int(seq_str) + 1
            except (ValueError, IndexError):
                next_seq = start_num
        else:
            next_seq = start_num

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
    ) -> Sequence[Invoice]:
        """Get paginated invoices with optional search and sorting."""
        query = select(self.model)

        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if customer_id:
            query = query.filter(self.model.customer_id == customer_id)

        if search:
            query = query.filter(
                self.model.invoice_number.ilike(f"%{search}%")
            )

        if sort_by and hasattr(self.model, sort_by):
            sort_field = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_field.desc())
            else:
                query = query.order_by(sort_field.asc())
        else:
            query = query.order_by(
                self.model.invoice_date.desc(),
                self.model.invoice_number.desc(),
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
        """Count total invoice records matching the criteria."""
        query = select(func.count(self.model.id))

        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if customer_id:
            query = query.filter(self.model.customer_id == customer_id)

        if search:
            query = query.filter(
                self.model.invoice_number.ilike(f"%{search}%")
            )

        result = await db.execute(query)
        return result.scalar() or 0
