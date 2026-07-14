import uuid
from typing import Optional, Sequence

from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.company import Company
from app.shared.utils.base_repository import BaseRepository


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

