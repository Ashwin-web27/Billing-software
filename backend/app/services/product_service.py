import uuid
from decimal import Decimal
from typing import Any, Optional, Sequence, Tuple

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictException, ValidationException, NotFoundException
from app.models.inventory import Product
from app.repositories.product_repository import ProductRepository
from app.repositories.stock_ledger_repository import StockLedgerRepository
from app.schemas.product import ProductCreate, ProductUpdate
from app.services.base import BaseService
from app.core.logging import get_logger

logger = get_logger(__name__)


class ProductService(BaseService[Product, ProductRepository]):
    """
    Service class managing Product catalogue operations.
    Enforces SKU/barcode uniqueness and price checks, coordinating dynamic stock levels.
    """

    def __init__(self, repository: ProductRepository) -> None:
        super().__init__(repository)
        self.stock_repo = StockLedgerRepository()

    async def get_by_id(self, db: AsyncSession, id: uuid.UUID) -> Optional[Product]:
        """
        Fetch a product by primary key, populating its dynamic current stock.
        """
        product = await self.repository.get_by_id(db, id)
        if product:
            product.current_stock = await self.stock_repo.get_current_stock(db, id)
        return product

    async def get_by_sku(self, db: AsyncSession, sku: str) -> Optional[Product]:
        """
        Fetch product by SKU.
        """
        product = await self.repository.get_by_sku(db, sku)
        if product:
            product.current_stock = await self.stock_repo.get_current_stock(db, product.id)
        return product

    async def get_by_barcode(self, db: AsyncSession, barcode: str) -> Optional[Product]:
        """
        Fetch product by barcode.
        """
        product = await self.repository.get_by_barcode(db, barcode)
        if product:
            product.current_stock = await self.stock_repo.get_current_stock(db, product.id)
        return product

    async def create_product(
        self, db: AsyncSession, *, obj_in: ProductCreate
    ) -> Product:
        """
        Create a new product record. Ensures SKU/barcode are unique.
        """
        # Validate SKU
        existing_sku = await self.repository.get_by_sku(db, obj_in.sku)
        if existing_sku:
            raise ConflictException(f"Product with SKU '{obj_in.sku}' already exists.")

        # Validate Barcode
        if obj_in.barcode:
            existing_barcode = await self.repository.get_by_barcode(db, obj_in.barcode)
            if existing_barcode:
                raise ConflictException(f"Product with Barcode '{obj_in.barcode}' already exists.")

        # Check pricing
        if obj_in.selling_price < obj_in.cost_price:
            raise ValidationException("Selling price cannot be less than cost price.")

        product = Product(
            sku=obj_in.sku.upper(),
            barcode=obj_in.barcode.upper() if obj_in.barcode else None,
            product_name=obj_in.product_name,
            hsn_sac_code=obj_in.hsn_sac_code,
            gst_rate=obj_in.gst_rate,
            cost_price=obj_in.cost_price,
            selling_price=obj_in.selling_price,
            reorder_level=obj_in.reorder_level,
            unit_of_measure=obj_in.unit_of_measure,
        )

        logger.info("product_created", sku=product.sku, name=product.product_name)
        created_product = await self.repository.create(db, obj_in=product)
        created_product.current_stock = 0
        return created_product

    async def update_product(
        self, db: AsyncSession, *, db_obj: Product, obj_in: ProductUpdate
    ) -> Product:
        """
        Update an existing product. Ensures pricing and uniqueness constraints hold.
        """
        update_data = obj_in.model_dump(exclude_unset=True)

        if "sku" in update_data and update_data["sku"]:
            sku_val = update_data["sku"].upper()
            existing = await self.repository.get_by_sku(db, sku_val)
            if existing and existing.id != db_obj.id:
                raise ConflictException(f"SKU '{sku_val}' is already assigned to another product.")
            update_data["sku"] = sku_val

        if "barcode" in update_data and update_data["barcode"]:
            barcode_val = update_data["barcode"].upper()
            existing = await self.repository.get_by_barcode(db, barcode_val)
            if existing and existing.id != db_obj.id:
                raise ConflictException(f"Barcode '{barcode_val}' is already assigned to another product.")
            update_data["barcode"] = barcode_val

        # Verify price updates
        cost = update_data.get("cost_price", db_obj.cost_price)
        sell = update_data.get("selling_price", db_obj.selling_price)
        if sell < cost:
            raise ValidationException("Selling price cannot be less than cost price.")

        logger.info("product_updated", product_id=str(db_obj.id))
        updated_product = await self.repository.update(db, db_obj=db_obj, obj_in=update_data)
        updated_product.current_stock = await self.stock_repo.get_current_stock(db, db_obj.id)
        return updated_product

    async def delete_product(self, db: AsyncSession, *, id: uuid.UUID) -> Product:
        """
        Delete a product. Checks if referenced by stock ledger entries or items.
        """
        # If there are any stock entries, prevent hard delete
        stock_count = await self.stock_repo.get_current_stock(db, id)
        if stock_count > 0:
            raise ValidationException("Cannot delete product: stock entries exist in the ledger.")

        product = await self.repository.get_by_id(db, id)
        if not product:
            raise NotFoundException("Product not found.")

        logger.info("product_deleted", product_id=str(id))
        deleted_product = await self.repository.delete(db, id=id)
        if not deleted_product:
            raise NotFoundException("Product not found.")
        return deleted_product

    async def get_products_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        gst_rate: Optional[Decimal] = None,
        stock_availability: Optional[str] = None,
        low_stock_only: bool = False,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[Product], int]:
        """
        Fetch filtered, paginated products list with populated stock levels and total count.
        """
        rows = await self.repository.get_paginated_with_stock(
            db,
            skip=skip,
            limit=limit,
            search=search,
            gst_rate=gst_rate,
            stock_availability=stock_availability,
            low_stock_only=low_stock_only,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_filtered(
            db,
            search=search,
            gst_rate=gst_rate,
            stock_availability=stock_availability,
            low_stock_only=low_stock_only,
        )

        products = []
        for row in rows:
            product, current_stock = row
            product.current_stock = current_stock
            products.append(product)

        return products, total

    async def get_low_stock(self, db: AsyncSession) -> Sequence[Product]:
        """
        Retrieve a list of all products currently at or below their reorder thresholds.
        """
        rows = await self.repository.get_paginated_with_stock(
            db, limit=1000, low_stock_only=True
        )
        products = []
        for row in rows:
            product, current_stock = row
            product.current_stock = current_stock
            products.append(product)
        return products

    async def get_inventory_valuation_report(
        self, db: AsyncSession
    ) -> dict[str, Any]:
        """
        Calculate overall inventory valuation metrics.
        """
        rows = await self.repository.get_inventory_valuation(db)

        items_valuation = []
        total_quantity = 0
        total_valuation = Decimal("0.00")
        total_retail_value = Decimal("0.00")

        for row in rows:
            product, current_stock, valuation = row
            retail_value = current_stock * product.selling_price

            total_quantity += current_stock
            total_valuation += valuation
            total_retail_value += retail_value

            items_valuation.append({
                "product_id": product.id,
                "sku": product.sku,
                "product_name": product.product_name,
                "current_stock": current_stock,
                "cost_price": product.cost_price,
                "selling_price": product.selling_price,
                "inventory_valuation": valuation,
                "retail_valuation": retail_value,
            })

        return {
            "total_quantity": total_quantity,
            "total_cost_valuation": total_valuation,
            "total_retail_valuation": total_retail_value,
            "items": items_valuation,
        }
