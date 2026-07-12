import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Optional, List
from pydantic import BaseModel, ConfigDict, Field, model_validator, field_validator


class ProductCreate(BaseModel):
    """Schema for creating a new product or service."""

    company_id: Optional[uuid.UUID] = None
    sku: str = Field(..., min_length=1, max_length=100)
    barcode: Optional[str] = Field(None, max_length=100)
    qr_code: Optional[str] = Field(None, max_length=255)
    
    # Information
    product_name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=500)
    product_type: str = Field("Product", pattern="^(Product|Service)$")
    category: Optional[str] = Field(None, max_length=100)
    sub_category: Optional[str] = Field(None, max_length=100)
    brand: Optional[str] = Field(None, max_length=100)

    # Taxes
    hsn_sac_code: str = Field(..., min_length=1, max_length=10)
    gst_rate: Decimal = Field(..., ge=0, le=100)

    # Pricing
    purchase_price: Decimal = Field(default=Decimal("0.00"), ge=0)
    cost_price: Optional[Decimal] = Field(default=None, ge=0)
    selling_price: Decimal = Field(default=Decimal("0.00"), ge=0)
    mrp: Decimal = Field(default=Decimal("0.00"), ge=0)
    discount_percentage: Decimal = Field(default=Decimal("0.00"), ge=0, le=100)

    # Stock Metrics
    unit_of_measure: str = Field(default="PCS", max_length=20)
    opening_stock: int = Field(default=0, ge=0)
    reorder_level: int = Field(default=0, ge=0)
    minimum_stock: int = Field(default=0, ge=0)
    maximum_stock: int = Field(default=0, ge=0)

    # Warehouse locations
    warehouse_name: Optional[str] = Field(None, max_length=255)
    rack_number: Optional[str] = Field(None, max_length=100)
    shelf_number: Optional[str] = Field(None, max_length=100)

    # Business
    preferred_vendor_id: Optional[uuid.UUID] = None
    status: str = Field("ACTIVE", pattern="^(ACTIVE|INACTIVE)$")

    @model_validator(mode="before")
    @classmethod
    def map_empty_strings(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Convert empty strings to None for optional fields
            optional_fields = [
                "barcode", "qr_code", "description", "category",
                "sub_category", "brand", "warehouse_name",
                "rack_number", "shelf_number", "preferred_vendor_id"
            ]
            for field in optional_fields:
                if field in data and data[field] == "":
                    data[field] = None
            
            # Map cost_price to purchase_price if provided
            if "cost_price" in data and ("purchase_price" not in data or not data["purchase_price"]):
                data["purchase_price"] = data["cost_price"]
        return data

    @model_validator(mode="after")
    def validate_prices(self) -> "ProductCreate":
        if not self.mrp or self.mrp == 0:
            self.mrp = self.selling_price

        if self.selling_price < self.purchase_price:
            raise ValueError("Selling price cannot be less than purchase price.")
        if self.mrp < self.selling_price:
            raise ValueError("MRP cannot be less than selling price.")
        
        # Services ignore stock and warehouse information
        if self.product_type == "Service":
            self.opening_stock = 0
            self.reorder_level = 0
            self.minimum_stock = 0
            self.maximum_stock = 0
            self.warehouse_name = None
            self.rack_number = None
            self.shelf_number = None
            
        return self


class ProductUpdate(BaseModel):
    """Schema for updating an existing product or service."""

    sku: Optional[str] = Field(None, min_length=1, max_length=100)
    barcode: Optional[str] = Field(None, max_length=100)
    qr_code: Optional[str] = Field(None, max_length=255)
    
    product_name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=500)
    product_type: Optional[str] = Field(None, pattern="^(Product|Service)$")
    category: Optional[str] = Field(None, max_length=100)
    sub_category: Optional[str] = Field(None, max_length=100)
    brand: Optional[str] = Field(None, max_length=100)

    hsn_sac_code: Optional[str] = Field(None, min_length=1, max_length=10)
    gst_rate: Optional[Decimal] = Field(None, ge=0, le=100)

    purchase_price: Optional[Decimal] = Field(None, ge=0)
    cost_price: Optional[Decimal] = Field(None, ge=0)
    selling_price: Optional[Decimal] = Field(None, ge=0)
    mrp: Optional[Decimal] = Field(None, ge=0)
    discount_percentage: Optional[Decimal] = Field(None, ge=0, le=100)

    unit_of_measure: Optional[str] = Field(None, max_length=20)
    opening_stock: Optional[int] = Field(None, ge=0)
    reorder_level: Optional[int] = Field(None, ge=0)
    minimum_stock: Optional[int] = Field(None, ge=0)
    maximum_stock: Optional[int] = Field(None, ge=0)

    warehouse_name: Optional[str] = Field(None, max_length=255)
    rack_number: Optional[str] = Field(None, max_length=100)
    shelf_number: Optional[str] = Field(None, max_length=100)

    preferred_vendor_id: Optional[uuid.UUID] = None
    status: Optional[str] = Field(None, pattern="^(ACTIVE|INACTIVE)$")

    @model_validator(mode="before")
    @classmethod
    def map_empty_strings(cls, data: Any) -> Any:
        if isinstance(data, dict):
            optional_fields = [
                "barcode", "qr_code", "description", "category",
                "sub_category", "brand", "warehouse_name",
                "rack_number", "shelf_number", "preferred_vendor_id"
            ]
            for field in optional_fields:
                if field in data and data[field] == "":
                    data[field] = None
            
            # Map cost_price to purchase_price if provided
            if "cost_price" in data and "purchase_price" not in data:
                data["purchase_price"] = data["cost_price"]
        return data


class ProductResponse(BaseModel):
    """Schema representing product details returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    product_code: str
    sku: str
    barcode: Optional[str] = None
    qr_code: Optional[str] = None
    
    product_name: str
    description: Optional[str] = None
    product_type: str
    category: Optional[str] = None
    sub_category: Optional[str] = None
    brand: Optional[str] = None

    hsn_sac_code: str
    gst_rate: Decimal

    purchase_price: Decimal
    cost_price: Decimal
    selling_price: Decimal
    mrp: Decimal
    discount_percentage: Decimal

    unit_of_measure: str
    opening_stock: int
    current_stock: int
    reserved_stock: int
    damaged_stock: int
    reorder_level: int
    minimum_stock: int
    maximum_stock: int

    warehouse_name: Optional[str] = None
    rack_number: Optional[str] = None
    shelf_number: Optional[str] = None

    preferred_vendor_id: Optional[uuid.UUID] = None
    status: str
    created_by: Optional[uuid.UUID] = None
    updated_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime
