from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field, field_validator
from app.modules.inventory.models import TransactionType


class AdjustmentInput(BaseModel):
    product_id: UUID = Field(validation_alias="productId", serialization_alias="productId")
    quantity: float = Field()
    transaction_type: TransactionType = Field(validation_alias="transactionType", serialization_alias="transactionType")
    reason: str = Field(min_length=1, max_length=255)

    @field_validator("quantity")
    @classmethod
    def validate_quantity(cls, value: float) -> float:
        if value == 0:
            raise ValueError("Quantity change cannot be zero.")
        return value

    @field_validator("transaction_type")
    @classmethod
    def validate_transaction_type(cls, value: TransactionType) -> TransactionType:
        allowed = {
            TransactionType.MANUAL_ADJUSTMENT,
            TransactionType.STOCK_CORRECTION,
            TransactionType.DAMAGE,
            TransactionType.EXPIRED,
            TransactionType.LOST,
            TransactionType.PURCHASE,
            TransactionType.SALE,
            TransactionType.SALE_RETURN,
            TransactionType.PURCHASE_RETURN,
        }
        if value not in allowed:
            raise ValueError("Transaction type must be a valid manual adjustment type.")
        return value

    model_config = {
        "populate_by_name": True,
    }


class StockItemResponse(BaseModel):
    product_id: UUID = Field(serialization_alias="productId")
    name: str
    sku: str
    current_stock: float = Field(serialization_alias="currentStock")
    reorder_level: int = Field(serialization_alias="reorderLevel")
    unit_of_measure: str = Field(serialization_alias="unitOfMeasure")
    selling_price: float = Field(serialization_alias="sellingPrice")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class StockSummaryResponse(BaseModel):
    product_id: UUID = Field(serialization_alias="productId")
    name: str
    sku: str
    current_stock: float = Field(serialization_alias="currentStock")
    reorder_level: int = Field(serialization_alias="reorderLevel")
    unit_of_measure: str = Field(serialization_alias="unitOfMeasure")
    opening_stock: float = Field(serialization_alias="openingStock")
    total_in: float = Field(serialization_alias="totalIn")
    total_out: float = Field(serialization_alias="totalOut")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class LedgerResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    product_id: UUID = Field(serialization_alias="productId")
    product_name: str = Field(serialization_alias="productName")
    product_sku: str = Field(serialization_alias="productSku")
    transaction_type: str = Field(serialization_alias="transactionType")
    reference_id: UUID | None = Field(default=None, serialization_alias="referenceId")
    quantity_change: float = Field(serialization_alias="quantityChange")
    reason: str | None = None
    created_at: datetime = Field(serialization_alias="createdAt")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int


class StockListResponse(BaseModel):
    data: list[StockItemResponse]
    meta: PaginationMeta


class LedgerListResponse(BaseModel):
    data: list[LedgerResponse]
    meta: PaginationMeta
