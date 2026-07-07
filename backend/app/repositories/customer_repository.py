import uuid
from typing import Optional, Sequence

from sqlalchemy import func, select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoicing import Customer
from app.repositories.base import BaseRepository


class CustomerRepository(BaseRepository[Customer]):
    """
    Repository for Customer entity operations.
    """

    def __init__(self):
        super().__init__(Customer)

    async def get_by_gstin(
        self, db: AsyncSession, gstin: str
    ) -> Optional[Customer]:
        """Retrieve a customer by their unique GSTIN."""
        result = await db.execute(
            select(self.model).filter(self.model.gstin == gstin)
        )
        return result.scalars().first()

    async def get_by_email(
        self, db: AsyncSession, email: str
    ) -> Optional[Customer]:
        """Retrieve a customer by email."""
        result = await db.execute(
            select(self.model).filter(self.model.email == email)
        )
        return result.scalars().first()

    async def get_by_phone(
        self, db: AsyncSession, phone: str
    ) -> Optional[Customer]:
        """Retrieve a customer by phone number."""
        result = await db.execute(
            select(self.model).filter(self.model.phone == phone)
        )
        return result.scalars().first()

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        company_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> Sequence[Customer]:
        """Get paginated customers with optional search and sorting."""
        query = select(self.model)

        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if search:
            pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.customer_name.ilike(pattern),
                    self.model.gstin.ilike(pattern),
                    self.model.email.ilike(pattern),
                    self.model.phone.ilike(pattern),
                    self.model.city.ilike(pattern),
                )
            )

        if sort_by and hasattr(self.model, sort_by):
            sort_field = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_field.desc())
            else:
                query = query.order_by(sort_field.asc())
        else:
            query = query.order_by(self.model.customer_name.asc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
    ) -> int:
        """Count total customer records matching the search criteria."""
        query = select(func.count(self.model.id))

        if company_id:
            query = query.filter(self.model.company_id == company_id)

        if search:
            pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.customer_name.ilike(pattern),
                    self.model.gstin.ilike(pattern),
                    self.model.email.ilike(pattern),
                    self.model.phone.ilike(pattern),
                    self.model.city.ilike(pattern),
                )
            )

        result = await db.execute(query)
        return result.scalar() or 0
