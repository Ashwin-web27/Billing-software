"""
Pydantic v2 schemas for the Company entity.

Provides create, update, and response schemas with Indian-specific
validation for GSTIN, PAN, pincode, email, phone, website, and bank IFSC.
"""

import re
import uuid
from datetime import datetime
from decimal import Decimal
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
_IFSC_REGEX = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")
_WEBSITE_REGEX = re.compile(r"^(https?://)?(www\.)?[a-zA-Z0-9-]+(\.[a-zA-Z]{2,})+([/?].*)?$")


def _validate_gstin(v: str) -> str:
    cleaned = v.strip().upper()
    if not _GSTIN_REGEX.match(cleaned):
        raise ValueError(
            "GSTIN must be a valid 15-character Indian GST number "
            "(e.g. 27AAAAA1111A1Z1)."
        )
    return cleaned


def _validate_pan(v: str) -> str:
    cleaned = v.strip().upper()
    if not _PAN_REGEX.match(cleaned):
        raise ValueError(
            "PAN must be a valid 10-character Indian PAN "
            "(e.g. AAAAA1111A)."
        )
    return cleaned


def _validate_pincode(v: str) -> str:
    cleaned = v.strip()
    if not _PINCODE_REGEX.match(cleaned):
        raise ValueError("Pincode must be exactly 6 digits.")
    return cleaned


def _validate_phone(v: str) -> str:
    cleaned = re.sub(r"[\s\-]", "", v)
    if not _PHONE_REGEX.match(cleaned):
        raise ValueError("Phone must be 10-15 digits.")
    return cleaned


def _validate_ifsc(v: str) -> str:
    cleaned = v.strip().upper()
    if not _IFSC_REGEX.match(cleaned):
        raise ValueError("IFSC code must be valid (e.g. SBIN0001234).")
    return cleaned


def _validate_website(v: str) -> str:
    cleaned = v.strip()
    if cleaned and not _WEBSITE_REGEX.match(cleaned):
        raise ValueError("Website must be a valid URL.")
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

    # Section 1: Company Info
    legal_business_name: Optional[str] = None
    business_type: Optional[str] = None
    alternate_phone: Optional[str] = None
    company_description: Optional[str] = None
    business_registration_number: Optional[str] = None
    msme_number: Optional[str] = None

    # Section 2: Address
    address_line2: Optional[str] = None
    district: Optional[str] = None
    country: str = "India"

    # Section 3: Bank Details
    bank_name: Optional[str] = None
    bank_account_holder: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc_code: Optional[str] = None
    bank_branch_name: Optional[str] = None
    bank_upi_id: Optional[str] = None
    bank_qr_code_url: Optional[str] = None

    # Section 4: Invoice Settings
    invoice_prefix: str = "INV-"
    quotation_prefix: str = "QTN-"
    purchase_order_prefix: str = "PO-"
    customer_prefix: str = "CUST-"
    vendor_prefix: str = "VND-"
    product_prefix: str = "PRD-"
    auto_increment_number: int = 1
    invoice_footer: Optional[str] = None
    terms_conditions: Optional[str] = None
    default_notes: Optional[str] = None
    signature_url: Optional[str] = None
    company_seal_url: Optional[str] = None

    # Section 5: GST Settings
    gst_registered: bool = True
    composition_scheme: bool = False
    gst_type: Optional[str] = None
    default_gst_rate: Decimal = Decimal("18.00")
    enable_reverse_charge: bool = False
    enable_eway_bill: bool = False
    enable_einvoice: bool = False

    # Section 6: Branding
    logo_url: Optional[str] = None
    dark_logo_url: Optional[str] = None
    light_logo_url: Optional[str] = None
    favicon_url: Optional[str] = None
    primary_color: str = "#2563EB"
    secondary_color: str = "#10B981"

    # Section 7: Preferences
    website: Optional[str] = None
    currency: str = "INR"
    timezone: str = "Asia/Kolkata"
    language: str = "en"
    financial_year: str = "2026-2027"
    date_format: str = "YYYY-MM-DD"
    number_format: str = "en-IN"

    # Section 8: Subscription details (Read only is handled frontend-side)
    license_key: Optional[str] = None

    # Section 9: Security
    allow_staff_registration: bool = True
    allow_staff_delete: bool = False
    allow_invoice_edit: bool = True
    allow_stock_negative: bool = False
    require_otp_login: bool = False
    password_expiry_days: int = 90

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

    @field_validator("alternate_phone")
    @classmethod
    def validate_alternate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_phone(v)
        return v

    @field_validator("bank_ifsc_code")
    @classmethod
    def validate_bank_ifsc(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_ifsc(v)
        return v

    @field_validator("website")
    @classmethod
    def validate_website(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_website(v)
        return v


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

    # Section 1: Company Info
    legal_business_name: Optional[str] = None
    business_type: Optional[str] = None
    alternate_phone: Optional[str] = None
    company_description: Optional[str] = None
    business_registration_number: Optional[str] = None
    msme_number: Optional[str] = None

    # Section 2: Address
    address_line2: Optional[str] = None
    district: Optional[str] = None
    country: Optional[str] = None

    # Section 3: Bank Details
    bank_name: Optional[str] = None
    bank_account_holder: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc_code: Optional[str] = None
    bank_branch_name: Optional[str] = None
    bank_upi_id: Optional[str] = None
    bank_qr_code_url: Optional[str] = None

    # Section 4: Invoice Settings
    invoice_prefix: Optional[str] = None
    quotation_prefix: Optional[str] = None
    purchase_order_prefix: Optional[str] = None
    customer_prefix: Optional[str] = None
    vendor_prefix: Optional[str] = None
    product_prefix: Optional[str] = None
    auto_increment_number: Optional[int] = None
    invoice_footer: Optional[str] = None
    terms_conditions: Optional[str] = None
    default_notes: Optional[str] = None
    signature_url: Optional[str] = None
    company_seal_url: Optional[str] = None

    # Section 5: GST Settings
    gst_registered: Optional[bool] = None
    composition_scheme: Optional[bool] = None
    gst_type: Optional[str] = None
    default_gst_rate: Optional[Decimal] = None
    enable_reverse_charge: Optional[bool] = None
    enable_eway_bill: Optional[bool] = None
    enable_einvoice: Optional[bool] = None

    # Section 6: Branding
    logo_url: Optional[str] = None
    dark_logo_url: Optional[str] = None
    light_logo_url: Optional[str] = None
    favicon_url: Optional[str] = None
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None

    # Section 7: Preferences
    website: Optional[str] = None
    currency: Optional[str] = None
    timezone: Optional[str] = None
    language: Optional[str] = None
    financial_year: Optional[str] = None
    date_format: Optional[str] = None
    number_format: Optional[str] = None

    # Section 8: Subscription details
    license_key: Optional[str] = None

    # Section 9: Security
    allow_staff_registration: Optional[bool] = None
    allow_staff_delete: Optional[bool] = None
    allow_invoice_edit: Optional[bool] = None
    allow_stock_negative: Optional[bool] = None
    require_otp_login: Optional[bool] = None
    password_expiry_days: Optional[int] = None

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

    @field_validator("alternate_phone")
    @classmethod
    def validate_alternate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _validate_phone(v)
        return v

    @field_validator("bank_ifsc_code")
    @classmethod
    def validate_bank_ifsc(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _validate_ifsc(v)
        return v

    @field_validator("website")
    @classmethod
    def validate_website(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _validate_website(v)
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

    # Section 1: Company Info
    legal_business_name: Optional[str]
    business_type: Optional[str]
    alternate_phone: Optional[str]
    company_description: Optional[str]
    business_registration_number: Optional[str]
    msme_number: Optional[str]

    # Section 2: Address
    address_line2: Optional[str]
    district: Optional[str]
    country: str

    # Section 3: Bank Details
    bank_name: Optional[str]
    bank_account_holder: Optional[str]
    bank_account_number: Optional[str]
    bank_ifsc_code: Optional[str]
    bank_branch_name: Optional[str]
    bank_upi_id: Optional[str]
    bank_qr_code_url: Optional[str]

    # Section 4: Invoice Settings
    invoice_prefix: str
    quotation_prefix: str
    purchase_order_prefix: str
    customer_prefix: str
    vendor_prefix: str
    product_prefix: str
    auto_increment_number: int
    invoice_footer: Optional[str]
    terms_conditions: Optional[str]
    default_notes: Optional[str]
    signature_url: Optional[str]
    company_seal_url: Optional[str]

    # Section 5: GST Settings
    gst_registered: bool
    composition_scheme: bool
    gst_type: Optional[str]
    default_gst_rate: Decimal
    enable_reverse_charge: bool
    enable_eway_bill: bool
    enable_einvoice: bool

    # Section 6: Branding
    logo_url: Optional[str]
    dark_logo_url: Optional[str]
    light_logo_url: Optional[str]
    favicon_url: Optional[str]
    primary_color: str
    secondary_color: str

    # Section 7: Preferences
    website: Optional[str]
    currency: str
    timezone: str
    language: str
    financial_year: str
    date_format: str
    number_format: str

    # Section 8: Subscription details
    subscription_plan: str
    subscription_status: str
    trial_ends_at: Optional[datetime]
    license_key: Optional[str]

    # Section 9: Security
    allow_staff_registration: bool
    allow_staff_delete: bool
    allow_invoice_edit: bool
    allow_stock_negative: bool
    require_otp_login: bool
    password_expiry_days: int

    # Section 10: Audit details
    created_by: Optional[uuid.UUID]
    updated_by: Optional[uuid.UUID]
