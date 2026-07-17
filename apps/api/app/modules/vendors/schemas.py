from uuid import UUID
from pydantic import BaseModel, Field


class VendorInput(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    gstin: str | None = Field(default=None, max_length=15)
    state: str = Field(min_length=2, max_length=100)
    contact: str | None = Field(default=None, max_length=100)
    address: str | None = Field(default=None, max_length=500)
    bank_details: str | None = Field(default=None, max_length=500, serialization_alias="bankDetails")

    model_config = {
        "populate_by_name": True,
    }


class VendorResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    name: str
    gstin: str | None = None
    state: str
    contact: str | None = None
    address: str | None = None
    bank_details: str | None = Field(default=None, serialization_alias="bankDetails")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int


class VendorListResponse(BaseModel):
    data: list[VendorResponse]
    meta: PaginationMeta
