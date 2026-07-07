from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.inventory import Product
from app.repositories.inventory import ProductRepository
from app.services.base import BaseService


class ProductService(BaseService[Product, ProductRepository]):
    """
    Service layer orchestrating Product queries and persistence.
    """

    def __init__(self, repository: ProductRepository):
        super().__init__(repository)

    async def get_by_sku(self, db: AsyncSession, sku: str) -> Optional[Product]:
        """
        Look up product by SKU.
        """
        return await self.repository.get_by_sku(db, sku)

    async def get_by_barcode(
        self, db: AsyncSession, barcode: str
    ) -> Optional[Product]:
        """
        Look up product by barcode.
        """
        return await self.repository.get_by_barcode(db, barcode)
