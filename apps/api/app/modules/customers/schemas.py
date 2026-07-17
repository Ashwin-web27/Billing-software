from uuid import UUID
from pydantic import BaseModel, Field


class CustomerInput(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    gstin: str | None = Field(default=None, max_length=15)
    state: str = Field(min_length=2, max_length=100)
    contact: str | None = Field(default=None, max_length=100)
    billing_address: str = Field(min_length=2, max_length=500, serialization_alias="billingAddress")
    shipping_address: str | None = Field(default=None, max_length=500, serialization_alias="shippingAddress")
    credit_terms: str | None = Field(default="Due on Receipt", max_length=100, serialization_alias="creditTerms")
    credit_limit: float = Field(default=0.0, ge=0.0, serialization_alias="creditLimit")
    opening_balance: float = Field(default=0.0, serialization_alias="openingBalance")

    model_config = {
        "populate_by_name": True,
    }


class CustomerResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    name: str
    gstin: str | None = None
    state: str
    contact: str | None = None
    billing_address: str = Field(serialization_alias="billingAddress")
    shipping_address: str | None = Field(default=None, serialization_alias="shippingAddress")
    credit_terms: str | None = Field(default="Due on Receipt", serialization_alias="creditTerms")
    credit_limit: float = Field(serialization_alias="creditLimit")
    opening_balance: float = Field(serialization_alias="openingBalance")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int


class CustomerListResponse(BaseModel):
    data: list[CustomerResponse]
    meta: PaginationMeta
