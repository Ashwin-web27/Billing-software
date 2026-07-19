from uuid import UUID
from pydantic import BaseModel, Field


class BarcodeItemInput(BaseModel):
    product_id: UUID = Field(alias="productId")
    quantity: int = Field(default=1, ge=1, le=100)

    model_config = {
        "populate_by_name": True,
    }


class BarcodeGenerateInput(BaseModel):
    items: list[BarcodeItemInput]
    columns: int = Field(default=3, ge=1, le=5)  # 1 to 5 labels per row

    model_config = {
        "populate_by_name": True,
    }
