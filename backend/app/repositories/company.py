import uuid
from typing import Optional, Sequence

from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.company import Company, Vendor
from app.repositories.base import BaseRepository


class CompanyRepository(BaseRepository[Company]):
    """
    Repository for Company entity operations.
    """

    def __init__(self):
        super().__init__(Company)

    async def get_by_gstin(self, db: AsyncSession, gstin: str) -> Optional[Company]:
        """
        Retrieve a company by its unique GSTIN.
        """
        result = await db.execute(
            select(self.model).filter(self.model.gstin == gstin)
        )
        return result.scalars().first()

    async def get_by_pan(self, db: AsyncSession, pan: str) -> Optional[Company]:
        """
        Retrieve a company by its unique PAN.
        """
        result = await db.execute(
            select(self.model).filter(self.model.pan == pan)
        )
        return result.scalars().first()

    async def get_by_email(self, db: AsyncSession, email: str) -> Optional[Company]:
        """
        Retrieve a company by its unique email address.
        """
        result = await db.execute(
            select(self.model).filter(self.model.email == email)
        )
        return result.scalars().first()

    async def count(self, db: AsyncSession) -> int:
        """
        Get the total number of companies in the database.
        """
        result = await db.execute(select(func.count(self.model.id)))
        return result.scalar() or 0


class VendorRepository(BaseRepository[Vendor]):
    """
    Repository for Vendor entity operations.
    """

    def __init__(self):
        super().__init__(Vendor)

    async def get_by_gstin(self, db: AsyncSession, gstin: str) -> Optional[Vendor]:
        """
        Retrieve a vendor by GSTIN.
        """
        result = await db.execute(
            select(self.model).filter(self.model.gstin == gstin)
        )
        return result.scalars().first()

    async def get_by_gstin_and_company(
        self, db: AsyncSession, gstin: str, company_id: uuid.UUID
    ) -> Optional[Vendor]:
        """
        Retrieve a vendor by GSTIN under a specific company.
        """
        result = await db.execute(
            select(self.model).filter(
                self.model.gstin == gstin,
                self.model.company_id == company_id
            )
        )
        return result.scalars().first()

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[Vendor]:
        """
        Get paginated vendors with search, filtering, and sorting.
        """
        query = select(self.model).filter(self.model.company_id == company_id)

        # Apply search filter
        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.vendor_name.ilike(search_pattern),
                    self.model.gstin.ilike(search_pattern),
                    self.model.phone.ilike(search_pattern),
                )
            )

        # Apply sorting
        if sort_by and hasattr(self.model, sort_by):
            sort_col = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_col.desc())
            else:
                query = query.order_by(sort_col.asc())
        else:
            query = query.order_by(self.model.vendor_name.asc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        search: Optional[str] = None,
    ) -> int:
        """
        Count total vendors under a company matching the search query.
        """
        query = select(func.count(self.model.id)).filter(
            self.model.company_id == company_id
        )

        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.vendor_name.ilike(search_pattern),
                    self.model.gstin.ilike(search_pattern),
                    self.model.phone.ilike(search_pattern),
                )
            )

        result = await db.execute(query)
        return result.scalar() or 0

    async def has_purchase_orders(self, db: AsyncSession, id: uuid.UUID) -> bool:
        """
        Check if a vendor has any purchase orders associated with it.
        """
        # We check by querying purchase_orders table.
        # Since we may not want to import PurchaseOrder model here to avoid circular imports,
        # we can query using table/relationship names or standard checks.
        # Let's import PurchaseOrder inside the method.
        from app.models.inventory import PurchaseOrder
        result = await db.execute(
            select(func.count(PurchaseOrder.id)).filter(
                PurchaseOrder.vendor_id == id
            )
        )
        count = result.scalar() or 0
        return count > 0

    async def has_expenses(self, db: AsyncSession, id: uuid.UUID) -> bool:
        """
        Check if a vendor has any expenses associated with it.
        """
        from app.models.company import Expense
        result = await db.execute(
            select(func.count(Expense.id)).filter(Expense.vendor_id == id)
        )
        count = result.scalar() or 0
        return count > 0
