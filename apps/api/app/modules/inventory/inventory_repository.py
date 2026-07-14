from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.inventory import Product, PurchaseOrder
from app.shared.utils.base_repository import BaseRepository


class ProductRepository(BaseRepository[Product]):
    """
    Repository for Product entity operations.
    """

    def __init__(self):
        super().__init__(Product)

    async def get_by_sku(self, db: AsyncSession, sku: str) -> Optional[Product]:
        """
        Retrieve a product by its unique SKU (case-insensitive due to CITEXT).
        """
        result = await db.execute(
            select(self.model).filter(self.model.sku == sku)
        )
        return result.scalars().first()

    async def get_by_barcode(
        self, db: AsyncSession, barcode: str
    ) -> Optional[Product]:
        """
        Retrieve a product by its unique barcode (case-insensitive CITEXT).
        """
        result = await db.execute(
            select(self.model).filter(self.model.barcode == barcode)
        )
        return result.scalars().first()


class PurchaseOrderRepository(BaseRepository[PurchaseOrder]):
    """
    Repository for PurchaseOrder entity operations.
    """

    def __init__(self):
        super().__init__(PurchaseOrder)

    async def get_by_po_number(
        self, db: AsyncSession, po_number: str
    ) -> Optional[PurchaseOrder]:
        """
        Retrieve a purchase order by its unique PO number.
        """
        result = await db.execute(
            select(self.model).filter(self.model.po_number == po_number)
        )
        return result.scalars().first()
