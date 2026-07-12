import uuid
from datetime import date
from typing import Optional, Sequence

from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.inventory import PurchaseOrder
from app.shared.utils.base_repository import BaseRepository


class PurchaseOrderRepository(BaseRepository[PurchaseOrder]):
    """
    Repository for PurchaseOrder operations.
    Handles dynamic generation of PO sequence numbers.
    """

    def __init__(self):
        super().__init__(PurchaseOrder)

    async def get_by_po_number(self, db: AsyncSession, po_number: str) -> Optional[PurchaseOrder]:
        """
        Look up a PO by unique number.
        """
        result = await db.execute(
            select(self.model).filter(self.model.po_number == po_number)
        )
        return result.scalars().first()

    async def generate_po_number(
        self, db: AsyncSession, po_date: date, company_id: Optional[uuid.UUID] = None
    ) -> str:
        """
        Generate chronological PO number using company settings: [Prefix]-YYYYMMDD-XXXX.
        """
        po_prefix = "PO-"
        if company_id:
            from app.db.models.company import Company
            company_res = await db.execute(select(Company).filter(Company.id == company_id))
            company = company_res.scalars().first()
            if company and company.purchase_order_prefix:
                po_prefix = company.purchase_order_prefix

        date_str = po_date.strftime("%Y%m%d")
        prefix = f"{po_prefix}{date_str}-"

        # Find the highest sequence number for the given date
        result = await db.execute(
            select(self.model.po_number)
            .filter(self.model.po_number.like(f"{prefix}%"))
            .order_by(self.model.po_number.desc())
            .limit(1)
        )
        last_po = result.scalar()

        if last_po:
            try:
                # Extract the 4-digit sequence from the end
                seq_str = last_po.split("-")[-1]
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
        search: Optional[str] = None,
        vendor_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[PurchaseOrder]:
        """
        Get paginated purchase orders with searching, filtering and sorting.
        """
        query = select(self.model)

        if vendor_id:
            query = query.filter(self.model.vendor_id == vendor_id)

        if status:
            query = query.filter(self.model.status == status)

        if search:
            query = query.filter(self.model.po_number.ilike(f"%{search}%"))

        if sort_by and hasattr(self.model, sort_by):
            sort_field = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_field.desc())
            else:
                query = query.order_by(sort_field.asc())
        else:
            query = query.order_by(self.model.po_date.desc(), self.model.po_number.desc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        search: Optional[str] = None,
        vendor_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
    ) -> int:
        """
        Count total PO records matching the search criteria.
        """
        query = select(func.count(self.model.id))

        if vendor_id:
            query = query.filter(self.model.vendor_id == vendor_id)

        if status:
            query = query.filter(self.model.status == status)

        if search:
            query = query.filter(self.model.po_number.ilike(f"%{search}%"))

        result = await db.execute(query)
        return result.scalar() or 0
