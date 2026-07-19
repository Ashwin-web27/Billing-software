from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field

class ProductionInputRequest(BaseModel):
    product_id: UUID = Field(alias="productId")
    quantity_consumed: float = Field(alias="quantityConsumed", gt=0)
    model_config = {"populate_by_name": True}

class ProductionBatchRequest(BaseModel):
    finished_product_id: UUID = Field(alias="finishedProductId")
    quantity_produced: float = Field(alias="quantityProduced", gt=0)
    inputs: list[ProductionInputRequest] = Field(min_length=1)
    notes: str | None = Field(default=None, max_length=500)
    model_config = {"populate_by_name": True}

class ProductionInputResponse(BaseModel):
    product_id: UUID = Field(serialization_alias="productId")
    product_name: str = Field(serialization_alias="productName")
    quantity_consumed: float = Field(serialization_alias="quantityConsumed")
    model_config = {"populate_by_name": True}

class ProductionBatchResponse(BaseModel):
    id: UUID
    finished_product_id: UUID = Field(serialization_alias="finishedProductId")
    finished_product_name: str = Field(serialization_alias="finishedProductName")
    quantity_produced: float = Field(serialization_alias="quantityProduced")
    notes: str | None
    created_at: datetime = Field(serialization_alias="createdAt")
    inputs: list[ProductionInputResponse]
    model_config = {"populate_by_name": True}
