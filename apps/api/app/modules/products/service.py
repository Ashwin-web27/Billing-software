import random
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.products.repository import ProductRepository
from app.modules.products.schemas import ProductInput, ProductResponse, ProductListResponse, PaginationMeta
from app.shared.utils.barcode_generator import generate_barcode_png


class ProductService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = ProductRepository(db)

    def _generate_unique_barcode(self, company_id: UUID) -> str:
        for _ in range(10): # try 10 times
            digits = [random.randint(0, 9) for _ in range(9)]
            barcode = "200" + "".join(map(str, digits))
            if not self.repository.get_by_barcode(company_id, barcode):
                return barcode
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "INTERNAL_ERROR", "message": "Failed to generate unique barcode"},
        )

    @staticmethod
    def _validate_product_type(payload: ProductInput) -> None:
        if payload.product_type not in {"raw_material", "finished_good", "trading_good", "service"}:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "VALIDATION_ERROR", "message": "Product type must be raw_material, finished_good, trading_good, or service."})
        if payload.product_type == "service" and payload.opening_stock > 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "VALIDATION_ERROR", "message": "Services cannot have opening stock."})

    def list_products(self, company_id: UUID, page: int, limit: int, search: str | None = None) -> ProductListResponse:
        products = self.repository.list_by_company(company_id, page, limit, search)
        total = self.repository.count_by_company(company_id, search)
        
        return ProductListResponse(
            data=[ProductResponse.model_validate(p) for p in products],
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def get_product(self, company_id: UUID, product_id: UUID) -> ProductResponse:
        product = self.repository.get_by_id(product_id)
        if not product or product.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Product not found"},
            )
        return ProductResponse.model_validate(product)

    def create_product(self, company_id: UUID, payload: ProductInput) -> ProductResponse:
        self._validate_product_type(payload)
        # Validate gst_rate against company's active tax rates
        from app.modules.tax_rates.service import TaxRateService
        tax_rates = TaxRateService(self.db).list_tax_rates(company_id)
        active_rates = [r.rate for r in tax_rates if r.is_active]
        if payload.gst_rate not in active_rates:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "VALIDATION_ERROR",
                    "message": f"GST rate {payload.gst_rate}% is not a currently active tax rate slab."
                },
            )

        # Check SKU uniqueness
        if self.repository.get_by_sku(company_id, payload.sku):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "DUPLICATE", "message": "Product with this SKU already exists"},
            )
        
        # Check custom barcode uniqueness if provided
        barcode = payload.barcode
        if barcode:
            if self.repository.get_by_barcode(company_id, barcode):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={"code": "DUPLICATE", "message": "Product with this barcode already exists"},
                )
        else:
            barcode = self._generate_unique_barcode(company_id)
            
        product = self.repository.create(
            company_id=company_id,
            name=payload.name,
            sku=payload.sku,
            hsn_sac_code=payload.hsn_sac_code,
            gst_rate=payload.gst_rate,
            cost_price=payload.cost_price,
            selling_price=payload.selling_price,
            barcode=barcode,
            reorder_level=payload.reorder_level,
            unit_of_measure=payload.unit_of_measure,
            opening_stock=payload.opening_stock,
            product_type=payload.product_type,
        )
        if payload.opening_stock > 0:
            from app.modules.inventory.models import StockLedger, TransactionType
            ledger_entry = StockLedger(
                company_id=company_id,
                product_id=product.id,
                transaction_type=TransactionType.OPENING_STOCK.value,
                quantity_change=payload.opening_stock,
                reference_id=None,
                reason="Opening stock recorded during product creation"
            )
            self.db.add(ledger_entry)
        self.db.commit()
        return ProductResponse.model_validate(product)

    def update_product(self, company_id: UUID, product_id: UUID, payload: ProductInput) -> ProductResponse:
        self._validate_product_type(payload)
        product = self.repository.get_by_id(product_id)
        if not product or product.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Product not found"},
            )
            
        # Validate gst_rate against company's active tax rates
        from app.modules.tax_rates.service import TaxRateService
        tax_rates = TaxRateService(self.db).list_tax_rates(company_id)
        active_rates = [r.rate for r in tax_rates if r.is_active]
        if payload.gst_rate not in active_rates:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "VALIDATION_ERROR",
                    "message": f"GST rate {payload.gst_rate}% is not a currently active tax rate slab."
                },
            )
            
        # Check SKU uniqueness (if updated)
        existing_sku = self.repository.get_by_sku(company_id, payload.sku)
        if existing_sku and existing_sku.id != product_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "DUPLICATE", "message": "Product with this SKU already exists"},
            )
            
        # Check Barcode uniqueness (if updated)
        barcode = payload.barcode
        if barcode:
            existing_barcode = self.repository.get_by_barcode(company_id, barcode)
            if existing_barcode and existing_barcode.id != product_id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={"code": "DUPLICATE", "message": "Product with this barcode already exists"},
                )
        else:
            barcode = product.barcode or self._generate_unique_barcode(company_id)
            
        updated = self.repository.update(
            product=product,
            name=payload.name,
            sku=payload.sku,
            hsn_sac_code=payload.hsn_sac_code,
            gst_rate=payload.gst_rate,
            cost_price=payload.cost_price,
            selling_price=payload.selling_price,
            barcode=barcode,
            reorder_level=payload.reorder_level,
            unit_of_measure=payload.unit_of_measure,
            opening_stock=payload.opening_stock,
            product_type=payload.product_type,
        )
        self.db.commit()
        return ProductResponse.model_validate(updated)

    def delete_product(self, company_id: UUID, product_id: UUID) -> None:
        product = self.repository.get_by_id(product_id)
        if not product or product.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Product not found"},
            )
        self.repository.delete(product)
        self.db.commit()

    def get_barcode_image(self, company_id: UUID, product_id: UUID) -> bytes:
        product = self.repository.get_by_id(product_id)
        if not product or product.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Product not found"},
            )
        barcode_text = product.barcode or product.sku
        return generate_barcode_png(barcode_text)

    def list_low_stock(self, company_id: UUID) -> list[ProductResponse]:
        products = self.repository.list_low_stock(company_id)
        return [ProductResponse.model_validate(p) for p in products]

    def search_products(self, company_id: UUID, barcode: str | None = None, q: str | None = None) -> list[ProductResponse]:
        products = self.repository.search_products(company_id, barcode, q)
        return [ProductResponse.model_validate(p) for p in products]
