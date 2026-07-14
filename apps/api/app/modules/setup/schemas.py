"""
Pydantic schemas for the first-time application setup system.
"""

from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator

from app.modules.company.schemas import _validate_gstin, _validate_pan, _validate_pincode, _validate_phone
from app.shared.utils.password import validate_password_strength


class SetupRequest(BaseModel):
    """
    Schema for the first-time setup request payload.
    """
    company_name: str = Field(..., min_length=1, max_length=255, description="Name of the company")
    gstin: str = Field(..., description="Indian GSTIN of the company")
    pan: str = Field(..., description="Indian PAN of the company")
    address: str = Field(..., description="Address of the company")
    city: str = Field(..., min_length=1, max_length=100, description="City where the company is located")
    state: str = Field(..., min_length=1, max_length=100, description="State where the company is located")
    pincode: str = Field(..., description="6-digit pincode")
    phone: str = Field(..., description="Contact phone number of the company")
    company_email: EmailStr = Field(..., description="Email address of the company")

    admin_name: str = Field(..., min_length=1, max_length=255, description="Full name of the administrator")
    admin_email: EmailStr = Field(..., description="Email address of the administrator")
    admin_phone: Optional[str] = Field(None, description="Contact phone of the administrator")
    password: str = Field(..., min_length=8, description="Administrator login password")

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

    @field_validator("admin_phone")
    @classmethod
    def validate_admin_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        ok, err = validate_password_strength(v)
        if not ok:
            raise ValueError(err)
        return v


class SetupResponse(BaseModel):
    """
    Schema for the setup response payload.
    """
    message: str = "Application initialized successfully."
