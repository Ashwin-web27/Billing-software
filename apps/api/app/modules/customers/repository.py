import uuid
from typing import Optional, Sequence

from sqlalchemy import func, select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.invoicing import Customer
from app.shared.utils.base_repository import BaseRepository


class CustomerRepository(BaseRepository[Customer]):
    """
    Repository for Customer entity operations.
    """

    def __init__(self):
        super().__init__(Customer)

    async def get_by_customer_code(
        self, db: AsyncSession, company_id: uuid.UUID, customer_code: str
    ) -> Optional[Customer]:
        """Retrieve a customer by their code, scoped by company."""
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.customer_code == customer_code
            )
        )
        return result.scalars().first()

    async def get_by_gstin(
        self, db: AsyncSession, company_id: uuid.UUID, gstin: str
    ) -> Optional[Customer]:
        """Retrieve a customer by their unique GSTIN, scoped by company."""
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.gstin == gstin
            )
        )
        return result.scalars().first()

    async def get_by_email(
        self, db: AsyncSession, company_id: uuid.UUID, email: str
    ) -> Optional[Customer]:
        """Retrieve a customer by email, scoped by company."""
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.email == email
            )
        )
        return result.scalars().first()

    async def get_by_phone(
        self, db: AsyncSession, company_id: uuid.UUID, phone: str
    ) -> Optional[Customer]:
        """Retrieve a customer by phone number, scoped by company."""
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
        customer_type: Optional[str] = None,
        customer_category: Optional[str] = None,
        billing_state: Optional[str] = None,
    ):
        """Build filter and search query helper."""
        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if status:
            query = query.filter(self.model.status == status)

        if customer_type:
            query = query.filter(self.model.customer_type == customer_type)

        if customer_category:
            query = query.filter(self.model.customer_category == customer_category)

        if billing_state:
            query = query.filter(self.model.billing_state.ilike(billing_state))

        if search:
            pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.customer_name.ilike(pattern),
                    self.model.business_name.ilike(pattern),
                    self.model.customer_code.ilike(pattern),
                    self.model.gstin.ilike(pattern),
                    self.model.email.ilike(pattern),
                    self.model.phone.ilike(pattern),
                    self.model.billing_city.ilike(pattern),
                    self.model.billing_state.ilike(pattern),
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
        customer_type: Optional[str] = None,
        customer_category: Optional[str] = None,
        billing_state: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[Customer]:
        """Get paginated customers with filtering, search, and sorting."""
        query = select(self.model)
        query = self._build_filter_query(
            query,
            company_id=company_id,
            search=search,
            status=status,
            customer_type=customer_type,
            customer_category=customer_category,
            billing_state=billing_state,
        )

        # Apply sorting logic
        if sort_by == "newest":
            query = query.order_by(self.model.created_at.desc())
        elif sort_by == "oldest":
            query = query.order_by(self.model.created_at.asc())
        elif sort_by == "alphabetical":
            query = query.order_by(self.model.customer_name.asc())
        elif sort_by and hasattr(self.model, sort_by):
            sort_field = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_field.desc())
            else:
                query = query.order_by(sort_field.asc())
        else:
            # Default sort order: alphabetical by name
            query = query.order_by(self.model.customer_name.asc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        status: Optional[str] = None,
        customer_type: Optional[str] = None,
        customer_category: Optional[str] = None,
        billing_state: Optional[str] = None,
    ) -> int:
        """Count total customer records matching filtering and search criteria."""
        query = select(func.count(self.model.id))
        query = self._build_filter_query(
            query,
            company_id=company_id,
            search=search,
            status=status,
            customer_type=customer_type,
            customer_category=customer_category,
            billing_state=billing_state,
        )
        result = await db.execute(query)
        return result.scalar() or 0
