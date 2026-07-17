from uuid import UUID
from pydantic import BaseModel, Field


class TaxRateCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    rate: float = Field(ge=0.0, le=100.0)


class TaxRateUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    rate: float = Field(ge=0.0, le=100.0)
    is_active: bool = True


class TaxRateResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    name: str
    rate: float
    is_active: bool = Field(serialization_alias="isActive")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }
