from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoicing import Invoice
from app.repositories.invoicing import InvoiceRepository
from app.services.base import BaseService


class InvoiceService(BaseService[Invoice, InvoiceRepository]):
    """
    Service layer orchestrating Invoice queries and persistence.
    """

    def __init__(self, repository: InvoiceRepository):
        super().__init__(repository)

    async def get_by_invoice_number(
        self, db: AsyncSession, invoice_number: str
    ) -> Optional[Invoice]:
        """
        Look up invoice by invoice number.
        """
        return await self.repository.get_by_invoice_number(db, invoice_number)
