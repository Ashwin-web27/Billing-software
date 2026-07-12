import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Optional, List
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.modules.company.schemas import _validate_gstin, _validate_pan, _validate_pincode, _validate_phone


class VendorCreate(BaseModel):
    """Schema for creating a new vendor."""

    company_id: Optional[uuid.UUID] = None
    vendor_name: str = Field(..., min_length=1, max_length=255)
    business_name: Optional[str] = Field(None, max_length=255)
    contact_person: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = None
    alternate_phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[str] = Field(None, max_length=255)
    gstin: Optional[str] = None
    pan: Optional[str] = None
    vendor_type: str = Field("Distributor", pattern="^(Manufacturer|Distributor|Wholesaler|Retailer|Service Provider|Individual)$")
    gst_treatment: Optional[str] = Field(None, max_length=100)
    msme_registered: bool = False
    reverse_charge: bool = False

    # Address
    address_line1: str = Field("Unknown Address", max_length=255)
    address_line2: Optional[str] = Field(None, max_length=255)
    city: str = Field("Unknown", max_length=100)
    district: Optional[str] = Field(None, max_length=100)
    state: str = Field("Maharashtra", max_length=100)
    pincode: str = Field("400001", min_length=6, max_length=6)
    country: str = Field("India", max_length=100)

    # Legacy address support (mapped to address_line1, city, state, pincode)
    address: Optional[str] = None

    # Bank Details
    account_holder_name: Optional[str] = Field(None, max_length=255)
    bank_name: Optional[str] = Field(None, max_length=255)
    account_number: Optional[str] = Field(None, max_length=100)
    ifsc_code: Optional[str] = Field(None, max_length=20)
    branch_name: Optional[str] = Field(None, max_length=255)
    upi_id: Optional[str] = Field(None, max_length=100)

    # Financial Details
    opening_balance: Decimal = Field(default=Decimal("0.00"))
    outstanding_balance: Decimal = Field(default=Decimal("0.00"))
    credit_days: int = Field(default=0, ge=0)
    payment_terms: Optional[str] = Field(None, max_length=100)

    # Business details
    preferred_vendor: bool = False
    supply_category: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None
    internal_notes: Optional[str] = None
    status: str = Field("ACTIVE", pattern="^(ACTIVE|INACTIVE)$")

    @model_validator(mode="before")
    @classmethod
    def map_legacy_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Convert empty strings to None for optional fields
            optional_str_fields = [
                "email", "phone", "alternate_phone", "website",
                "gstin", "pan", "gst_treatment", "contact_person",
                "business_name", "address_line2", "district",
                "account_holder_name", "bank_name", "account_number",
                "ifsc_code", "branch_name", "upi_id", "payment_terms",
                "supply_category", "notes", "internal_notes", "address",
                "city", "state", "pincode"
            ]
            for field in optional_str_fields:
                if field in data and data[field] == "":
                    data[field] = None

            # Map legacy address field to address_line1
            if "address" in data and not data.get("address_line1"):
                data["address_line1"] = data["address"]

            # Set defaults if missing/null
            if not data.get("address_line1"):
                data["address_line1"] = "Unknown Address"
            if not data.get("city"):
                data["city"] = "Unknown"
            if not data.get("state"):
                data["state"] = "Maharashtra"
            if not data.get("pincode"):
                data["pincode"] = "400001"
            if not data.get("country"):
                data["country"] = "India"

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

    @field_validator("alternate_phone")
    @classmethod
    def validate_alternate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v


class VendorUpdate(BaseModel):
    """Schema for updating an existing vendor."""

    vendor_name: Optional[str] = Field(None, min_length=1, max_length=255)
    business_name: Optional[str] = Field(None, max_length=255)
    contact_person: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = None
    alternate_phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[str] = Field(None, max_length=255)
    gstin: Optional[str] = None
    pan: Optional[str] = None
    vendor_type: Optional[str] = Field(None, pattern="^(Manufacturer|Distributor|Wholesaler|Retailer|Service Provider|Individual)$")
    gst_treatment: Optional[str] = Field(None, max_length=100)
    msme_registered: Optional[bool] = None
    reverse_charge: Optional[bool] = None

    # Address
    address_line1: Optional[str] = Field(None, min_length=1, max_length=255)
    address_line2: Optional[str] = Field(None, max_length=255)
    city: Optional[str] = Field(None, min_length=1, max_length=100)
    district: Optional[str] = Field(None, max_length=100)
    state: Optional[str] = Field(None, min_length=1, max_length=100)
    pincode: Optional[str] = Field(None, min_length=6, max_length=6)
    country: Optional[str] = Field(None, max_length=100)

    # Legacy address support
    address: Optional[str] = None

    # Bank Details
    account_holder_name: Optional[str] = Field(None, max_length=255)
    bank_name: Optional[str] = Field(None, max_length=255)
    account_number: Optional[str] = Field(None, max_length=100)
    ifsc_code: Optional[str] = Field(None, max_length=20)
    branch_name: Optional[str] = Field(None, max_length=255)
    upi_id: Optional[str] = Field(None, max_length=100)

    # Financial Details
    opening_balance: Optional[Decimal] = None
    outstanding_balance: Optional[Decimal] = None
    credit_days: Optional[int] = Field(None, ge=0)
    payment_terms: Optional[str] = Field(None, max_length=100)

    # Business details
    preferred_vendor: Optional[bool] = None
    supply_category: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None
    internal_notes: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(ACTIVE|INACTIVE)$")

    @model_validator(mode="before")
    @classmethod
    def map_legacy_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Convert empty strings to None for optional fields
            optional_str_fields = [
                "email", "phone", "alternate_phone", "website",
                "gstin", "pan", "gst_treatment", "contact_person",
                "business_name", "address_line2", "district",
                "account_holder_name", "bank_name", "account_number",
                "ifsc_code", "branch_name", "upi_id", "payment_terms",
                "supply_category", "notes", "internal_notes", "address",
                "city", "state", "pincode"
            ]
            for field in optional_str_fields:
                if field in data and data[field] == "":
                    data[field] = None

            if "address" in data and not data.get("address_line1"):
                data["address_line1"] = data["address"]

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

    @field_validator("alternate_phone")
    @classmethod
    def validate_alternate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v


class VendorResponse(BaseModel):
    """Schema for returning vendor details."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    vendor_code: str
    vendor_name: str
    business_name: Optional[str] = None
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    alternate_phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[str] = None
    gstin: Optional[str] = None
    pan: Optional[str] = None
    vendor_type: str
    gst_treatment: Optional[str] = None
    msme_registered: bool
    reverse_charge: bool

    # Address
    address_line1: str
    address_line2: Optional[str] = None
    city: str
    district: Optional[str] = None
    state: str
    pincode: str
    country: str

    # Legacy field support
    address: Optional[str] = None

    # Bank Details
    account_holder_name: Optional[str] = None
    bank_name: Optional[str] = None
    account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    branch_name: Optional[str] = None
    upi_id: Optional[str] = None

    # Financial Details
    opening_balance: Decimal
    outstanding_balance: Decimal
    credit_days: int
    payment_terms: Optional[str] = None

    # Business Details
    preferred_vendor: bool
    supply_category: Optional[str] = None
    notes: Optional[str] = None
    internal_notes: Optional[str] = None
    status: str

    # Audit Trail
    created_by: Optional[uuid.UUID] = None
    updated_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime


class VendorListResponse(BaseModel):
    """Schema for a paginated list of vendors."""

    items: List[VendorResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class VendorFilter(BaseModel):
    """Schema for filtering vendors."""

    status: Optional[str] = None
    vendor_type: Optional[str] = None
    preferred_vendor: Optional[bool] = None
    state: Optional[str] = None


class VendorSearch(BaseModel):
    """Schema for vendor searching."""

    query: Optional[str] = None


class VendorPagination(BaseModel):
    """Schema for pagination params."""

    page: int = Field(1, ge=1)
    page_size: int = Field(20, ge=1, le=100)
