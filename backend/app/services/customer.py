from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoicing import Customer
from app.repositories.invoicing import CustomerRepository
from app.services.base import BaseService


class CustomerService(BaseService[Customer, CustomerRepository]):
    """
    Service layer orchestrating Customer queries and persistence.
    """

    def __init__(self, repository: CustomerRepository):
        super().__init__(repository)

    async def get_by_gstin(self, db: AsyncSession, gstin: str) -> Optional[Customer]:
        """
        Look up customer by GSTIN.
        """
        return await self.repository.get_by_gstin(db, gstin)

    async def get_by_email(self, db: AsyncSession, email: str) -> Optional[Customer]:
        """
        Look up customer by email address.
        """
        return await self.repository.get_by_email(db, email)
