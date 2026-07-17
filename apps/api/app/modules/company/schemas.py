from uuid import UUID
from pydantic import BaseModel, Field


class CompanyUpdate(BaseModel):
    legal_name: str = Field(min_length=2, max_length=255)
    gstin: str | None = Field(default=None, max_length=15)
    state: str = Field(min_length=2, max_length=100)
    address: str | None = Field(default=None, max_length=500)
    logo_url: str | None = Field(default=None, max_length=500)
    bank_name: str | None = Field(default=None, max_length=255)
    bank_account_no: str | None = Field(default=None, max_length=50)
    bank_ifsc: str | None = Field(default=None, max_length=20)


class CompanyResponse(BaseModel):
    id: UUID
    legal_name: str = Field(serialization_alias="legalName")
    gstin: str | None
    state: str
    address: str | None
    logo_url: str | None = Field(default=None, serialization_alias="logoUrl")
    bank_name: str | None = Field(default=None, serialization_alias="bankName")
    bank_account_no: str | None = Field(default=None, serialization_alias="bankAccountNo")
    bank_ifsc: str | None = Field(default=None, serialization_alias="bankIfsc")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }
