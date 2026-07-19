from uuid import UUID
from pydantic import BaseModel, Field


class ProductInput(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    sku: str = Field(min_length=1, max_length=100)
    hsn_sac_code: str = Field(min_length=2, max_length=20, serialization_alias="hsnSacCode")
    gst_rate: float = Field(ge=0.0, le=100.0, serialization_alias="gstRate")
    cost_price: float | None = Field(default=None, ge=0.0, serialization_alias="costPrice")
    selling_price: float = Field(ge=0.0, serialization_alias="sellingPrice")
    barcode: str | None = Field(default=None, max_length=100)
    reorder_level: int = Field(default=0, ge=0, serialization_alias="reorderLevel")
    unit_of_measure: str = Field(default="pcs", min_length=1, max_length=50, serialization_alias="unitOfMeasure")
    opening_stock: float = Field(default=0.0, ge=0.0, serialization_alias="openingStock")
    product_type: str = Field(default="trading_good", serialization_alias="productType")

    model_config = {
        "populate_by_name": True,
    }


class ProductResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    name: str
    sku: str
    hsn_sac_code: str = Field(serialization_alias="hsnSacCode")
    gst_rate: float = Field(serialization_alias="gstRate")
    cost_price: float | None = Field(default=None, serialization_alias="costPrice")
    selling_price: float = Field(serialization_alias="sellingPrice")
    barcode: str | None = None
    reorder_level: int = Field(serialization_alias="reorderLevel")
    unit_of_measure: str = Field(serialization_alias="unitOfMeasure")
    opening_stock: float = Field(serialization_alias="openingStock")
    product_type: str = Field(serialization_alias="productType")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int


class ProductListResponse(BaseModel):
    data: list[ProductResponse]
    meta: PaginationMeta
