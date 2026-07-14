import uuid
from typing import Optional, Sequence

from sqlalchemy import func, select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.company import Vendor
from app.shared.utils.base_repository import BaseRepository


class VendorRepository(BaseRepository[Vendor]):
    """
    Repository for Vendor entity operations.
    """

    def __init__(self):
        super().__init__(Vendor)

    async def get_by_vendor_code(
        self, db: AsyncSession, company_id: uuid.UUID, vendor_code: str
    ) -> Optional[Vendor]:
        """Retrieve a vendor by their code, scoped by company."""
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.vendor_code == vendor_code
            )
        )
        return result.scalars().first()

    async def get_by_gstin(
        self, db: AsyncSession, company_id: uuid.UUID, gstin: str
    ) -> Optional[Vendor]:
        """Retrieve a vendor by their unique GSTIN, scoped by company."""
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.gstin == gstin
            )
        )
        return result.scalars().first()

    async def get_by_email(
        self, db: AsyncSession, company_id: uuid.UUID, email: str
    ) -> Optional[Vendor]:
        """Retrieve a vendor by email, scoped by company."""
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.email == email
            )
        )
        return result.scalars().first()

    async def get_by_phone(
        self, db: AsyncSession, company_id: uuid.UUID, phone: str
    ) -> Optional[Vendor]:
        """Retrieve a vendor by phone number, scoped by company."""
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.phone == phone
            )
        )
        return result.scalars().first()

    def _build_filter_query(
        self,
        query,
        *,
        company_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        status: Optional[str] = None,
        vendor_type: Optional[str] = None,
        preferred_vendor: Optional[bool] = None,
        state: Optional[str] = None,
    ):
        """Build filter and search query helper."""
        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if status:
            query = query.filter(self.model.status == status)

        if vendor_type:
            query = query.filter(self.model.vendor_type == vendor_type)

        if preferred_vendor is not None:
            query = query.filter(self.model.preferred_vendor == preferred_vendor)

        if state:
            query = query.filter(self.model.state.ilike(state))

        if search:
            pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.vendor_name.ilike(pattern),
                    self.model.business_name.ilike(pattern),
                    self.model.vendor_code.ilike(pattern),
                    self.model.gstin.ilike(pattern),
                    self.model.email.ilike(pattern),
                    self.model.phone.ilike(pattern),
                    self.model.city.ilike(pattern),
                    self.model.state.ilike(pattern),
                )
            )
        return query

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        company_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        status: Optional[str] = None,
        vendor_type: Optional[str] = None,
        preferred_vendor: Optional[bool] = None,
        state: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[Vendor]:
        """Get paginated vendors with filtering, search, and sorting."""
        query = select(self.model)
        query = self._build_filter_query(
            query,
            company_id=company_id,
            search=search,
            status=status,
            vendor_type=vendor_type,
            preferred_vendor=preferred_vendor,
            state=state,
        )

        # Apply sorting logic
        if sort_by == "newest":
            query = query.order_by(self.model.created_at.desc())
        elif sort_by == "oldest":
            query = query.order_by(self.model.created_at.asc())
        elif sort_by == "alphabetical":
            query = query.order_by(self.model.vendor_name.asc())
        elif sort_by and hasattr(self.model, sort_by):
            sort_field = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_field.desc())
            else:
                query = query.order_by(sort_field.asc())
        else:
            # Default sort order: alphabetical by name
            query = query.order_by(self.model.vendor_name.asc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        status: Optional[str] = None,
        vendor_type: Optional[str] = None,
        preferred_vendor: Optional[bool] = None,
        state: Optional[str] = None,
    ) -> int:
        """Count total vendor records matching filtering and search criteria."""
        query = select(func.count(self.model.id))
        query = self._build_filter_query(
            query,
            company_id=company_id,
            search=search,
            status=status,
            vendor_type=vendor_type,
            preferred_vendor=preferred_vendor,
            state=state,
        )
        result = await db.execute(query)
        return result.scalar() or 0

    async def has_purchase_orders(self, db: AsyncSession, id: uuid.UUID) -> bool:
        """
        Check if a vendor has any purchase orders associated with it.
        """
        from app.db.models.inventory import PurchaseOrder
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
        from app.db.models.company import Expense
        result = await db.execute(
            select(func.count(Expense.id)).filter(Expense.vendor_id == id)
        )
        count = result.scalar() or 0
        return count > 0
