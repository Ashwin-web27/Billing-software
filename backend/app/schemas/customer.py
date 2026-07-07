import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.schemas.company import _validate_gstin, _validate_pan, _validate_pincode, _validate_phone


class CustomerCreate(BaseModel):
    """Schema for creating a new customer."""

    company_id: uuid.UUID
    customer_name: str = Field(..., min_length=1, max_length=255)
    gstin: Optional[str] = None
    pan: Optional[str] = None
    contact_person: Optional[str] = Field(None, max_length=255)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    billing_address: str
    shipping_address: Optional[str] = None
    city: Optional[str] = Field(None, max_length=100)
    state: str = Field(..., min_length=1, max_length=100)
    pincode: Optional[str] = None
    credit_limit: Optional[Decimal] = Field(default=Decimal("0.00"), ge=0)

    @field_validator("gstin")
    @classmethod
    def validate_gstin(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_gstin(v)
        return v

    @field_validator("pan")
    @classmethod
    def validate_pan(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pan(v)
        return v

    @field_validator("pincode")
    @classmethod
    def validate_pincode(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pincode(v)
        return v

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v


class CustomerUpdate(BaseModel):
    """Schema for updating an existing customer."""

    customer_name: Optional[str] = Field(None, min_length=1, max_length=255)
    gstin: Optional[str] = None
    pan: Optional[str] = None
    contact_person: Optional[str] = Field(None, max_length=255)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    billing_address: Optional[str] = None
    shipping_address: Optional[str] = None
    city: Optional[str] = Field(None, max_length=100)
    state: Optional[str] = Field(None, min_length=1, max_length=100)
    pincode: Optional[str] = None
    credit_limit: Optional[Decimal] = Field(None, ge=0)

    @field_validator("gstin")
    @classmethod
    def validate_gstin(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_gstin(v)
        return v

    @field_validator("pan")
    @classmethod
    def validate_pan(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pan(v)
        return v

    @field_validator("pincode")
    @classmethod
    def validate_pincode(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pincode(v)
        return v

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v


class CustomerResponse(BaseModel):
    """Schema for returning customer details."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    customer_name: str
    gstin: Optional[str] = None
    pan: Optional[str] = None
    contact_person: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    billing_address: str
    shipping_address: Optional[str] = None
    city: Optional[str] = None
    state: str
    pincode: Optional[str] = None
    credit_limit: Decimal
    created_at: datetime
    updated_at: datetime
