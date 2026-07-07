import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ProductCreate(BaseModel):
    """Schema for creating a new product."""

    sku: str = Field(..., min_length=1, max_length=100)
    barcode: Optional[str] = Field(None, max_length=100)
    product_name: str = Field(..., min_length=1, max_length=255)
    hsn_sac_code: str = Field(..., min_length=1, max_length=10)
    gst_rate: Decimal = Field(..., ge=0, le=100)
    cost_price: Decimal = Field(default=Decimal("0.00"), ge=0)
    selling_price: Decimal = Field(default=Decimal("0.00"), ge=0)
    reorder_level: int = Field(default=0, ge=0)
    unit_of_measure: str = Field(default="PCS", max_length=20)

    @model_validator(mode="after")
    def validate_prices(self) -> "ProductCreate":
        if self.selling_price < self.cost_price:
            raise ValueError("Selling price cannot be less than cost price.")
        return self


class ProductUpdate(BaseModel):
    """Schema for updating an existing product."""

    sku: Optional[str] = Field(None, min_length=1, max_length=100)
    barcode: Optional[str] = Field(None, max_length=100)
    product_name: Optional[str] = Field(None, min_length=1, max_length=255)
    hsn_sac_code: Optional[str] = Field(None, min_length=1, max_length=10)
    gst_rate: Optional[Decimal] = Field(None, ge=0, le=100)
    cost_price: Optional[Decimal] = Field(None, ge=0)
    selling_price: Optional[Decimal] = Field(None, ge=0)
    reorder_level: Optional[int] = Field(None, ge=0)
    unit_of_measure: Optional[str] = Field(None, max_length=20)

    @model_validator(mode="after")
    def validate_prices(self) -> "ProductUpdate":
        cost = self.cost_price
        sell = self.selling_price
        if cost is not None and sell is not None and sell < cost:
            raise ValueError("Selling price cannot be less than cost price.")
        return self


class ProductResponse(BaseModel):
    """Schema representing product details returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    sku: str
    barcode: Optional[str] = None
    product_name: str
    hsn_sac_code: str
    gst_rate: Decimal
    cost_price: Decimal
    selling_price: Decimal
    reorder_level: int
    unit_of_measure: str
    current_stock: int = 0
    created_at: datetime

    updated_at: datetime
