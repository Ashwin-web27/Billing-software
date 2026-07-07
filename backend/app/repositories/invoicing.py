from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoicing import Customer, Invoice
from app.repositories.base import BaseRepository


class CustomerRepository(BaseRepository[Customer]):
    """
    Repository for Customer entity operations.
    """

    def __init__(self):
        super().__init__(Customer)

    async def get_by_gstin(self, db: AsyncSession, gstin: str) -> Optional[Customer]:
        """
        Retrieve a customer by their unique GSTIN.
        """
        result = await db.execute(
            select(self.model).filter(self.model.gstin == gstin)
        )
        return result.scalars().first()

    async def get_by_email(self, db: AsyncSession, email: str) -> Optional[Customer]:
        """
        Retrieve a customer by email.
        """
        result = await db.execute(
            select(self.model).filter(self.model.email == email)
        )
        return result.scalars().first()


class InvoiceRepository(BaseRepository[Invoice]):
    """
    Repository for Invoice entity operations.
    """

    def __init__(self):
        super().__init__(Invoice)

    async def get_by_invoice_number(
        self, db: AsyncSession, invoice_number: str
    ) -> Optional[Invoice]:
        """
        Retrieve an invoice by its unique invoice number.
        """
        result = await db.execute(
            select(self.model).filter(
                self.model.invoice_number == invoice_number
            )
        )
        return result.scalars().first()
