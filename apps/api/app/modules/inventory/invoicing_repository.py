from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.invoicing import Invoice
from app.shared.utils.base_repository import BaseRepository
from app.modules.customers.repository import CustomerRepository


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
