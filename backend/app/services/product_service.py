import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Optional, Sequence, Tuple

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictException, ValidationException, NotFoundException
from app.core.logging import get_logger
from app.db.base import StockReferenceType, StockTransactionType
from app.models.inventory import Product, StockLedger, PoItem
from app.models.invoicing import InvoiceItem, QuotationItem
from app.repositories.product_repository import ProductRepository
from app.repositories.stock_ledger_repository import StockLedgerRepository
from app.schemas.product import ProductCreate, ProductUpdate
from app.services.base import BaseService

logger = get_logger(__name__)


class ProductService(BaseService[Product, ProductRepository]):
    """
    Service class managing Product catalogue operations.
    Enforces company isolation, SKU/barcode uniqueness, sequential product code generation,
    pricing rules, soft deletes, and automatic opening stock ledger integration.
    """

    def __init__(self, repository: ProductRepository) -> None:
        super().__init__(repository)
        self.stock_repo = StockLedgerRepository()

    async def get_by_id(self, db: AsyncSession, id: uuid.UUID, company_id: Optional[uuid.UUID] = None) -> Optional[Product]:
        """
        Fetch a product by primary key within a company, populating its dynamic current stock.
        """
        product = await self.repository.get_by_id(db, id)
        if not product or (company_id is not None and product.company_id != company_id):
            return None
        product.current_stock = await self.stock_repo.get_current_stock(db, id)
        return product

    async def get_by_sku(self, db: AsyncSession, company_id: Optional[uuid.UUID], sku: Optional[str] = None) -> Optional[Product]:
        """
        Fetch product by SKU within a company.
        """
        if sku is None:
            sku = company_id
            company_id = None
        product = await self.repository.get_by_sku(db, company_id, sku)
        if product:
            product.current_stock = await self.stock_repo.get_current_stock(db, product.id)
        return product

    async def get_by_barcode(self, db: AsyncSession, company_id: Optional[uuid.UUID], barcode: Optional[str] = None) -> Optional[Product]:
        """
        Fetch product by barcode within a company.
        """
        if barcode is None:
            barcode = company_id
            company_id = None
        product = await self.repository.get_by_barcode(db, company_id, barcode)
        if product:
            product.current_stock = await self.stock_repo.get_current_stock(db, product.id)
        return product

    async def _generate_product_code(self, db: AsyncSession, company_id: uuid.UUID) -> str:
        """Generate a sequential product code for the company (e.g. PROD-00001)."""
        product_prefix = "PROD-"
        from app.models.company import Company
        company_res = await db.execute(select(Company).filter(Company.id == company_id))
        company = company_res.scalars().first()
        if company and company.product_prefix:
            product_prefix = company.product_prefix

        query = select(func.count(Product.id)).filter(Product.company_id == company_id)
        result = await db.execute(query)
        count = result.scalar() or 0
        return f"{product_prefix}{(count + 1):05d}"

    async def create_product(
        self, db: AsyncSession, company_id: uuid.UUID, *, obj_in: ProductCreate, created_by: Optional[uuid.UUID] = None
    ) -> Product:
        """
        Create a new product record. Ensures SKU/barcode are unique within the company.
        Automatically registers opening stock transaction if type is Product.
        """
        # Validate SKU
        sku_upper = obj_in.sku.upper()
        existing_sku = await self.repository.get_by_sku(db, company_id, sku_upper)
        if existing_sku:
            raise ConflictException(f"Product with SKU '{obj_in.sku}' already exists.")

        # Validate Barcode
        barcode_upper = obj_in.barcode.upper() if obj_in.barcode else None
        if barcode_upper:
            existing_barcode = await self.repository.get_by_barcode(db, company_id, barcode_upper)
            if existing_barcode:
                raise ConflictException(f"Product with Barcode '{obj_in.barcode}' already exists.")

        # Check pricing
        if obj_in.selling_price < obj_in.purchase_price:
            raise ValidationException("Selling price cannot be less than purchase price.")
        if obj_in.mrp < obj_in.selling_price:
            raise ValidationException("MRP cannot be less than selling price.")

        # Validate that the gst_rate matches an active tax configuration in the company
        from app.repositories.tax_configuration_repository import TaxConfigurationRepository
        from app.services.tax_configuration_service import TaxConfigurationService
        tax_service = TaxConfigurationService(TaxConfigurationRepository())
        active_taxes = await tax_service.get_active_taxes(db, company_id)
        if not active_taxes:
            await tax_service.seed_default_taxes(db, company_id)
            await db.flush()
            active_taxes = await tax_service.get_active_taxes(db, company_id)
        
        active_percentages = {t.tax_percentage for t in active_taxes}
        if obj_in.gst_rate not in active_percentages:
            raise ValidationException(
                f"Selected GST rate of {obj_in.gst_rate}% is not configured or is inactive."
            )

        # Generate sequential code
        product_code = await self._generate_product_code(db, company_id)

        product = Product(
            company_id=company_id,
            product_code=product_code,
            sku=sku_upper,
            barcode=barcode_upper,
            qr_code=obj_in.qr_code,
            product_name=obj_in.product_name,
            description=obj_in.description,
            product_type=obj_in.product_type,
            category=obj_in.category,
            sub_category=obj_in.sub_category,
            brand=obj_in.brand,
            hsn_sac_code=obj_in.hsn_sac_code,
            gst_rate=obj_in.gst_rate,
            purchase_price=obj_in.purchase_price,
            cost_price=obj_in.purchase_price,  # Keep cost_price in sync
            selling_price=obj_in.selling_price,
            mrp=obj_in.mrp,
            discount_percentage=obj_in.discount_percentage,
            unit_of_measure=obj_in.unit_of_measure,
            opening_stock=obj_in.opening_stock,
            reorder_level=obj_in.reorder_level,
            minimum_stock=obj_in.minimum_stock,
            maximum_stock=obj_in.maximum_stock,
            warehouse_name=obj_in.warehouse_name,
            rack_number=obj_in.rack_number,
            shelf_number=obj_in.shelf_number,
            preferred_vendor_id=obj_in.preferred_vendor_id,
            status=obj_in.status,
            created_by=created_by,
            updated_by=created_by,
        )

        logger.info("product_created", company_id=str(company_id), sku=product.sku, name=product.product_name)
        created_product = await self.repository.create(db, obj_in=product)
        
        # If Product Type is "Product" and opening stock is greater than 0, post to stock ledger
        if created_product.product_type == "Product" and created_product.opening_stock > 0:
            opening_entry = StockLedger(
                product_id=created_product.id,
                transaction_type=StockTransactionType.OPENING_STOCK,
                reference_type=StockReferenceType.STOCK_ADJUSTMENT,
                reference_id=None,
                quantity_change=created_product.opening_stock,
            )
            await self.stock_repo.create(db, obj_in=opening_entry)

        # Populate transient current stock
        created_product.current_stock = await self.stock_repo.get_current_stock(db, created_product.id)
        return created_product

    async def update_product(
        self, db: AsyncSession, company_id: uuid.UUID, *, db_obj: Product, obj_in: ProductUpdate, updated_by: Optional[uuid.UUID] = None
    ) -> Product:
        """
        Update an existing product. Ensures pricing and uniqueness constraints hold within the company.
        """
        if db_obj.company_id != company_id:
            raise NotFoundException("Product not found.")

        update_data = obj_in.model_dump(exclude_unset=True)

        if "sku" in update_data and update_data["sku"]:
            sku_val = update_data["sku"].upper()
            existing = await self.repository.get_by_sku(db, company_id, sku_val)
            if existing and existing.id != db_obj.id:
                raise ConflictException(f"SKU '{sku_val}' is already assigned to another product.")
            update_data["sku"] = sku_val

        if "barcode" in update_data and update_data["barcode"]:
            barcode_val = update_data["barcode"].upper()
            existing = await self.repository.get_by_barcode(db, company_id, barcode_val)
            if existing and existing.id != db_obj.id:
                raise ConflictException(f"Barcode '{barcode_val}' is already assigned to another product.")
            update_data["barcode"] = barcode_val

        # Verify price updates
        purchase = Decimal(str(update_data.get("purchase_price", db_obj.purchase_price)))
        sell = Decimal(str(update_data.get("selling_price", db_obj.selling_price)))
        mrp_val = Decimal(str(update_data.get("mrp", db_obj.mrp)))
        if mrp_val == 0:
            mrp_val = sell
            update_data["mrp"] = sell

        if sell < purchase:
            raise ValidationException("Selling price cannot be less than purchase price.")
        if mrp_val < sell:
            raise ValidationException("MRP cannot be less than selling price.")

        # Validate that the gst_rate matches an active tax configuration in the company
        if "gst_rate" in update_data:
            from app.repositories.tax_configuration_repository import TaxConfigurationRepository
            from app.services.tax_configuration_service import TaxConfigurationService
            tax_service = TaxConfigurationService(TaxConfigurationRepository())
            active_taxes = await tax_service.get_active_taxes(db, company_id)
            if not active_taxes:
                await tax_service.seed_default_taxes(db, company_id)
                await db.flush()
                active_taxes = await tax_service.get_active_taxes(db, company_id)
            
            active_percentages = {t.tax_percentage for t in active_taxes}
            if update_data["gst_rate"] not in active_percentages:
                raise ValidationException(
                    f"Selected GST rate of {update_data['gst_rate']}% is not configured or is inactive."
                )

        # Keep cost_price in sync with purchase_price
        if "purchase_price" in update_data:
            update_data["cost_price"] = update_data["purchase_price"]

        # Force opening stock to 0 for Service type
        prod_type = update_data.get("product_type", db_obj.product_type)
        if prod_type == "Service":
            update_data["opening_stock"] = 0

        # Synchronize opening stock with the stock ledger
        if "opening_stock" in update_data:
            new_opening_stock = update_data["opening_stock"]
            stmt = select(StockLedger).filter(
                StockLedger.product_id == db_obj.id,
                StockLedger.transaction_type == StockTransactionType.OPENING_STOCK
            )
            res = await db.execute(stmt)
            opening_entry = res.scalars().first()

            if opening_entry:
                opening_entry.quantity_change = new_opening_stock
                db.add(opening_entry)
            elif new_opening_stock > 0:
                opening_entry = StockLedger(
                    product_id=db_obj.id,
                    transaction_type=StockTransactionType.OPENING_STOCK,
                    reference_type=StockReferenceType.STOCK_ADJUSTMENT,
                    reference_id=None,
                    quantity_change=new_opening_stock,
                )
                await self.stock_repo.create(db, obj_in=opening_entry)

        # If updating status, ensure we track user
        if updated_by:
            update_data["updated_by"] = updated_by
            update_data["updated_at"] = datetime.now(timezone.utc)

        logger.info("product_updated", company_id=str(company_id), product_id=str(db_obj.id))
        updated_product = await self.repository.update(db, db_obj=db_obj, obj_in=update_data)
        updated_product.current_stock = await self.stock_repo.get_current_stock(db, db_obj.id)
        return updated_product


    async def delete_product(self, db: AsyncSession, company_id: uuid.UUID, *, id: uuid.UUID) -> Product:
        """
        Delete a product. Performs soft-delete if product has associated transactions or history.
        """
        product = await self.repository.get_by_id(db, id)
        if not product or product.company_id != company_id:
            raise NotFoundException("Product not found.")

        # Check references in database
        po_stmt = select(func.count(PoItem.id)).filter(PoItem.product_id == id)
        po_count = (await db.execute(po_stmt)).scalar() or 0

        ledger_stmt = select(func.count(StockLedger.id)).filter(StockLedger.product_id == id)
        ledger_count = (await db.execute(ledger_stmt)).scalar() or 0

        inv_stmt = select(func.count(InvoiceItem.id)).filter(InvoiceItem.product_id == id)
        inv_count = (await db.execute(inv_stmt)).scalar() or 0

        q_stmt = select(func.count(QuotationItem.id)).filter(QuotationItem.product_id == id)
        q_count = (await db.execute(q_stmt)).scalar() or 0

        has_references = (po_count + ledger_count + inv_count + q_count) > 0

        if has_references:
            # Soft Delete
            logger.info("product_soft_deleted", company_id=str(company_id), product_id=str(id))
            product.status = "INACTIVE"
            db.add(product)
            await db.commit()
            await db.refresh(product)
            product.current_stock = await self.stock_repo.get_current_stock(db, id)
            return product
        else:
            # Hard Delete
            logger.info("product_hard_deleted", company_id=str(company_id), product_id=str(id))
            deleted_product = await self.repository.delete(db, id=id)
            if not deleted_product:
                raise NotFoundException("Product not found.")
            deleted_product.current_stock = 0
            return deleted_product

    async def get_products_paginated(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        *,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        gst_rate: Optional[Decimal] = None,
        product_type: Optional[str] = None,
        category: Optional[str] = None,
        brand: Optional[str] = None,
        preferred_vendor_id: Optional[uuid.UUID] = None,
        status: Optional[str] = None,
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
            company_id,
            skip=skip,
            limit=limit,
            search=search,
            gst_rate=gst_rate,
            product_type=product_type,
            category=category,
            brand=brand,
            preferred_vendor_id=preferred_vendor_id,
            status=status,
            stock_availability=stock_availability,
            low_stock_only=low_stock_only,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_filtered(
            db,
            company_id,
            search=search,
            gst_rate=gst_rate,
            product_type=product_type,
            category=category,
            brand=brand,
            preferred_vendor_id=preferred_vendor_id,
            status=status,
            stock_availability=stock_availability,
            low_stock_only=low_stock_only,
        )

        products = []
        for row in rows:
            product, current_stock = row
            product.current_stock = current_stock
            products.append(product)

        return products, total

    async def get_low_stock(self, db: AsyncSession, company_id: uuid.UUID) -> Sequence[Product]:
        """
        Retrieve a list of all products currently at or below their reorder thresholds.
        """
        rows = await self.repository.get_paginated_with_stock(
            db, company_id, limit=1000, low_stock_only=True
        )
        products = []
        for row in rows:
            product, current_stock = row
            product.current_stock = current_stock
            products.append(product)
        return products

    async def get_inventory_valuation_report(
        self, db: AsyncSession, company_id: uuid.UUID
    ) -> dict[str, Any]:
        """
        Calculate overall inventory valuation metrics for the company.
        """
        rows = await self.repository.get_inventory_valuation(db, company_id)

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
                "purchase_price": product.purchase_price,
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
