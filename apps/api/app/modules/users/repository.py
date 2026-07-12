import uuid
from typing import Optional, Sequence

from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.company import User
from app.shared.utils.base_repository import BaseRepository


class UserRepository(BaseRepository[User]):
    """
    Repository for User entity operations.
    """

    def __init__(self):
        super().__init__(User)

    async def get_by_email(self, db: AsyncSession, email: str) -> Optional[User]:
        """
        Retrieve a user by their email address.
        """
        result = await db.execute(
            select(self.model).filter(self.model.email == email)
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
    ) -> Sequence[User]:
        """
        Get paginated users for a company with search and sorting.
        """
        query = select(self.model).filter(self.model.company_id == company_id)

        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.full_name.ilike(search_pattern),
                    self.model.email.ilike(search_pattern),
                    self.model.phone.ilike(search_pattern),
                )
            )

        if sort_by and hasattr(self.model, sort_by):
            sort_col = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_col.desc())
            else:
                query = query.order_by(sort_col.asc())
        else:
            query = query.order_by(self.model.full_name.asc())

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
        Count total users under a company matching search.
        """
        query = select(func.count(self.model.id)).filter(
            self.model.company_id == company_id
        )

        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.full_name.ilike(search_pattern),
                    self.model.email.ilike(search_pattern),
                    self.model.phone.ilike(search_pattern),
                )
            )

        result = await db.execute(query)
        return result.scalar() or 0

    async def count_admins(self, db: AsyncSession, company_id: uuid.UUID) -> int:
        """
        Count the number of active admin users in a company.
        """
        from app.db.base import UserRole, UserStatus
        result = await db.execute(
            select(func.count(self.model.id)).filter(
                self.model.company_id == company_id,
                self.model.role == "ADMIN",
                self.model.status == UserStatus.ACTIVE,
            )
        )
        return result.scalar() or 0

    async def get_by_phone(self, db: AsyncSession, phone: str) -> Optional[User]:
        """
        Retrieve a user by their phone number.
        """
        result = await db.execute(
            select(self.model).filter(self.model.phone == phone)
        )
        return result.scalars().first()

