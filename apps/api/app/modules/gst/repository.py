import uuid
from typing import Optional, Sequence

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.tax_configuration import TaxConfiguration
from app.shared.utils.base_repository import BaseRepository


class TaxConfigurationRepository(BaseRepository[TaxConfiguration]):
    """
    Repository for TaxConfiguration operations.
    """

    def __init__(self):
        super().__init__(TaxConfiguration)

    async def get_by_name(self, db: AsyncSession, company_id: uuid.UUID, tax_name: str) -> Optional[TaxConfiguration]:
        """
        Retrieve a tax configuration by its name, scoped by company.
        """
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.tax_name == tax_name
            )
        )
        return result.scalars().first()

    async def get_default(self, db: AsyncSession, company_id: uuid.UUID) -> Optional[TaxConfiguration]:
        """
        Retrieve the default tax configuration for a company.
        """
        result = await db.execute(
            select(self.model).filter(
                self.model.company_id == company_id,
                self.model.is_default == True
            )
        )
        return result.scalars().first()

    async def reset_defaults(self, db: AsyncSession, company_id: uuid.UUID) -> None:
        """
        Reset is_default status to False for all tax configurations of the company.
        """
        await db.execute(
            update(self.model)
            .filter(self.model.company_id == company_id)
            .values(is_default=False)
        )
