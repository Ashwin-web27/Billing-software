"""
Pydantic v2 schemas for the Company entity.

Provides create, update, and response schemas with Indian-specific
validation for GSTIN, PAN, pincode, email, and phone.
"""

import re
import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, field_validator


# ---------------------------------------------------------------------------
# Validators (reusable)
# ---------------------------------------------------------------------------

_GSTIN_REGEX = re.compile(
    r"^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z\d]$"
)
_PAN_REGEX = re.compile(r"^[A-Z]{5}\d{4}[A-Z]$")
_PINCODE_REGEX = re.compile(r"^\d{6}$")
_PHONE_REGEX = re.compile(r"^\d{10,15}$")


def _validate_gstin(v: str) -> str:
    if not _GSTIN_REGEX.match(v):
        raise ValueError(
            "GSTIN must be a valid 15-character Indian GST number "
            "(e.g. 27AAAAA1111A1Z1)."
        )
    return v


def _validate_pan(v: str) -> str:
    if not _PAN_REGEX.match(v):
        raise ValueError(
            "PAN must be a valid 10-character Indian PAN "
            "(e.g. AAAAA1111A)."
        )
    return v


def _validate_pincode(v: str) -> str:
    if not _PINCODE_REGEX.match(v):
        raise ValueError("Pincode must be exactly 6 digits.")
    return v


def _validate_phone(v: str) -> str:
    cleaned = re.sub(r"[\s\-]", "", v)
    if not _PHONE_REGEX.match(cleaned):
        raise ValueError("Phone must be 10-15 digits.")
    return cleaned


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------


class CompanyCreate(BaseModel):
    """Schema for creating a new company."""

    company_name: str
    gstin: str
    pan: str
    address: str
    city: str
    state: str
    pincode: str
    phone: str
    email: EmailStr

    @field_validator("gstin")
    @classmethod
    def validate_gstin(cls, v: str) -> str:
        return _validate_gstin(v)

    @field_validator("pan")
    @classmethod
    def validate_pan(cls, v: str) -> str:
        return _validate_pan(v)

    @field_validator("pincode")
    @classmethod
    def validate_pincode(cls, v: str) -> str:
        return _validate_pincode(v)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return _validate_phone(v)


class CompanyUpdate(BaseModel):
    """Schema for updating an existing company. All fields optional."""

    company_name: Optional[str] = None
    gstin: Optional[str] = None
    pan: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None

    @field_validator("gstin")
    @classmethod
    def validate_gstin(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _validate_gstin(v)
        return v

    @field_validator("pan")
    @classmethod
    def validate_pan(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _validate_pan(v)
        return v

    @field_validator("pincode")
    @classmethod
    def validate_pincode(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _validate_pincode(v)
        return v

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _validate_phone(v)
        return v


class CompanyResponse(BaseModel):
    """Schema for company API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_name: str
    gstin: str
    pan: str
    address: str
    city: str
    state: str
    pincode: str
    phone: str
    email: str
    created_at: datetime
    updated_at: datetime
