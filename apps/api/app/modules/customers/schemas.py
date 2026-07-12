import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Optional, List
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.modules.company.schemas import _validate_gstin, _validate_pan, _validate_pincode, _validate_phone


class CustomerCreate(BaseModel):
    """Schema for creating a new customer."""

    company_id: Optional[uuid.UUID] = None
    customer_name: str = Field(..., min_length=1, max_length=255)
    business_name: Optional[str] = Field(None, max_length=255)
    contact_person: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = None
    alternate_phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[str] = Field(None, max_length=255)
    gstin: Optional[str] = None
    pan: Optional[str] = None
    customer_type: str = Field("Business", pattern="^(Business|Individual)$")
    customer_category: str = Field("B2B", pattern="^(B2B|B2C|Export|SEZ)$")
    gst_treatment: Optional[str] = Field(None, max_length=100)
    reverse_charge: bool = False

    # Billing Address (New fields - marked optional to fallback to legacy)
    billing_address_line1: Optional[str] = Field(None, max_length=255)
    billing_address_line2: Optional[str] = Field(None, max_length=255)
    billing_city: Optional[str] = Field(None, max_length=100)
    billing_district: Optional[str] = Field(None, max_length=100)
    billing_state: Optional[str] = Field(None, max_length=100)
    billing_pincode: Optional[str] = Field(None, min_length=6, max_length=6)
    billing_country: str = Field("India", max_length=100)

    # Legacy fields accepted for backward compatibility
    billing_address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None

    # Shipping Address
    same_as_billing: bool = True
    shipping_address_line1: Optional[str] = Field(None, max_length=255)
    shipping_address_line2: Optional[str] = Field(None, max_length=255)
    shipping_city: Optional[str] = Field(None, max_length=100)
    shipping_district: Optional[str] = Field(None, max_length=100)
    shipping_state: Optional[str] = Field(None, max_length=100)
    shipping_pincode: Optional[str] = None
    shipping_country: Optional[str] = Field("India", max_length=100)

    # Financial Info
    credit_limit: Optional[Decimal] = Field(default=Decimal("0.00"), ge=0)
    credit_days: int = Field(default=0, ge=0)
    opening_balance: Decimal = Field(default=Decimal("0.00"))
    outstanding_balance: Decimal = Field(default=Decimal("0.00"))
    payment_terms: Optional[str] = Field(None, max_length=100)

    # Other info
    notes: Optional[str] = None
    internal_notes: Optional[str] = None
    status: str = Field("ACTIVE", pattern="^(ACTIVE|INACTIVE)$")

    @model_validator(mode="before")
    @classmethod
    def map_legacy_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # ── Convert empty strings → None for optional fields ──────────────
            # Pydantic v2 EmailStr rejects "" as invalid; None is the correct
            # "no value" sentinel for all these optional fields.
            optional_str_fields = [
                "email", "phone", "alternate_phone", "website",
                "gstin", "pan", "gst_treatment", "contact_person",
                "business_name", "billing_address_line2", "billing_district",
                "shipping_address_line1", "shipping_address_line2",
                "shipping_city", "shipping_district", "shipping_state",
                "shipping_pincode", "shipping_country",
                "payment_terms", "notes", "internal_notes",
                "billing_address", "city", "state", "pincode",
            ]
            for field in optional_str_fields:
                if field in data and data[field] == "":
                    data[field] = None

            # Map contact_person to customer_name or store it
            if "contact_person" in data and not data.get("customer_name"):
                data["customer_name"] = data["contact_person"]
            
            # Map billing_address to billing_address_line1
            if "billing_address" in data and not data.get("billing_address_line1"):
                data["billing_address_line1"] = data["billing_address"]
                
            # Map state to billing_state
            if "state" in data and not data.get("billing_state"):
                data["billing_state"] = data["state"]
                
            # Map pincode to billing_pincode
            if "pincode" in data and not data.get("billing_pincode"):
                data["billing_pincode"] = data["pincode"]
                
            # Map city to billing_city
            if "city" in data and not data.get("billing_city"):
                data["billing_city"] = data["city"] or "Unknown"

            # Fill required new fields if missing
            if not data.get("billing_address_line1"):
                data["billing_address_line1"] = "Unknown Address"
            if not data.get("billing_city"):
                data["billing_city"] = "Unknown"
            if not data.get("billing_state"):
                data["billing_state"] = "Maharashtra"
            if not data.get("billing_pincode"):
                data["billing_pincode"] = "400001"
        return data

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

    @field_validator("billing_pincode")
    @classmethod
    def validate_billing_pincode(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pincode(v)
        return v

    @field_validator("shipping_pincode")
    @classmethod
    def validate_shipping_pincode(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pincode(v)
        return v

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v

    @field_validator("alternate_phone")
    @classmethod
    def validate_alternate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v


class CustomerUpdate(BaseModel):
    """Schema for updating an existing customer."""

    customer_name: Optional[str] = Field(None, min_length=1, max_length=255)
    business_name: Optional[str] = Field(None, max_length=255)
    contact_person: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = None
    alternate_phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[str] = Field(None, max_length=255)
    gstin: Optional[str] = None
    pan: Optional[str] = None
    customer_type: Optional[str] = Field(None, pattern="^(Business|Individual)$")
    customer_category: Optional[str] = Field(None, pattern="^(B2B|B2C|Export|SEZ)$")
    gst_treatment: Optional[str] = Field(None, max_length=100)
    reverse_charge: Optional[bool] = None

    # Billing Address
    billing_address_line1: Optional[str] = Field(None, min_length=1, max_length=255)
    billing_address_line2: Optional[str] = Field(None, max_length=255)
    billing_city: Optional[str] = Field(None, min_length=1, max_length=100)
    billing_district: Optional[str] = Field(None, max_length=100)
    billing_state: Optional[str] = Field(None, min_length=1, max_length=100)
    billing_pincode: Optional[str] = Field(None, min_length=6, max_length=6)
    billing_country: Optional[str] = Field(None, max_length=100)

    # Legacy fields
    billing_address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None

    # Shipping Address
    same_as_billing: Optional[bool] = None
    shipping_address_line1: Optional[str] = Field(None, max_length=255)
    shipping_address_line2: Optional[str] = Field(None, max_length=255)
    shipping_city: Optional[str] = Field(None, max_length=100)
    shipping_district: Optional[str] = Field(None, max_length=100)
    shipping_state: Optional[str] = Field(None, max_length=100)
    shipping_pincode: Optional[str] = None
    shipping_country: Optional[str] = Field(None, max_length=100)

    # Financial Info
    credit_limit: Optional[Decimal] = Field(None, ge=0)
    credit_days: Optional[int] = Field(None, ge=0)
    opening_balance: Optional[Decimal] = None
    outstanding_balance: Optional[Decimal] = None
    payment_terms: Optional[str] = Field(None, max_length=100)

    # Other info
    notes: Optional[str] = None
    internal_notes: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(ACTIVE|INACTIVE)$")

    @model_validator(mode="before")
    @classmethod
    def map_legacy_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Convert empty strings → None for optional fields
            optional_str_fields = [
                "email", "phone", "alternate_phone", "website",
                "gstin", "pan", "gst_treatment", "contact_person",
                "business_name", "billing_address_line2", "billing_district",
                "shipping_address_line1", "shipping_address_line2",
                "shipping_city", "shipping_district", "shipping_state",
                "shipping_pincode", "shipping_country",
                "payment_terms", "notes", "internal_notes",
                "billing_address", "city", "state", "pincode",
            ]
            for field in optional_str_fields:
                if field in data and data[field] == "":
                    data[field] = None

            if "contact_person" in data and not data.get("customer_name"):
                data["customer_name"] = data["contact_person"]
            if "billing_address" in data and not data.get("billing_address_line1"):
                data["billing_address_line1"] = data["billing_address"]
            if "state" in data and not data.get("billing_state"):
                data["billing_state"] = data["state"]
            if "pincode" in data and not data.get("billing_pincode"):
                data["billing_pincode"] = data["pincode"]
            if "city" in data and not data.get("billing_city"):
                data["billing_city"] = data["city"]
        return data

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

    @field_validator("billing_pincode")
    @classmethod
    def validate_billing_pincode(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pincode(v)
        return v

    @field_validator("shipping_pincode")
    @classmethod
    def validate_shipping_pincode(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pincode(v)
        return v

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v

    @field_validator("alternate_phone")
    @classmethod
    def validate_alternate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v


class CustomerResponse(BaseModel):
    """Schema for returning customer details."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    customer_code: str
    customer_name: str
    business_name: Optional[str] = None
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    alternate_phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[str] = None
    gstin: Optional[str] = None
    pan: Optional[str] = None
    customer_type: str
    customer_category: str
    gst_treatment: Optional[str] = None
    reverse_charge: bool
    billing_address_line1: str
    billing_address_line2: Optional[str] = None
    billing_city: str
    billing_district: Optional[str] = None
    billing_state: str
    billing_pincode: str
    billing_country: str
    same_as_billing: bool
    shipping_address_line1: Optional[str] = None
    shipping_address_line2: Optional[str] = None
    shipping_city: Optional[str] = None
    shipping_district: Optional[str] = None
    shipping_state: Optional[str] = None
    shipping_pincode: Optional[str] = None
    shipping_country: Optional[str] = None
    credit_limit: Decimal
    credit_days: int
    opening_balance: Decimal
    outstanding_balance: Decimal
    payment_terms: Optional[str] = None
    notes: Optional[str] = None
    internal_notes: Optional[str] = None
    status: str
    created_by: Optional[uuid.UUID] = None
    updated_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    # Legacy fields
    billing_address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None


class CustomerListResponse(BaseModel):
    """Schema for a paginated list of customers."""

    items: List[CustomerResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class CustomerFilter(BaseModel):
    """Schema for filtering customers."""

    status: Optional[str] = None
    customer_type: Optional[str] = None
    customer_category: Optional[str] = None
    billing_state: Optional[str] = None


class CustomerSearch(BaseModel):
    """Schema for customer searching."""

    query: Optional[str] = None


class CustomerPagination(BaseModel):
    """Schema for pagination params."""

    page: int = Field(1, ge=1)
    page_size: int = Field(20, ge=1, le=100)
