import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.db.base import QuotationStatus


class QuotationItemCreate(BaseModel):
    """Schema for adding an item to a quotation."""

    product_id: uuid.UUID
    description: Optional[str] = None
    quantity: Decimal = Field(..., gt=0, description="Quantity of the product")
    unit: Optional[str] = Field(None, max_length=20)
    unit_price: Decimal = Field(..., ge=0, description="Unit price of the product")
    discount_percentage: Decimal = Field(default=Decimal("0.00"), ge=0, le=100)
    gst_rate: Decimal = Field(default=Decimal("0.00"), ge=0, le=100)


class QuotationItemResponse(BaseModel):
    """Schema representing line items in a quotation."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    quotation_id: uuid.UUID
    product_id: uuid.UUID
    description: Optional[str] = None
    quantity: Decimal
    unit: Optional[str] = None
    unit_price: Decimal
    discount_percentage: Decimal
    discount_amount: Decimal
    gst_rate: Decimal
    tax_amount: Decimal
    line_total: Decimal


class QuotationCreate(BaseModel):
    """Schema for creating a new quotation."""

    company_id: uuid.UUID
    customer_id: uuid.UUID
    quotation_date: date = Field(default_factory=date.today)
    valid_until: Optional[date] = None
    reference_number: Optional[str] = Field(None, max_length=100)
    sales_person: Optional[str] = Field(None, max_length=100)
    discount_type: Optional[str] = Field(None, description="PERCENTAGE or FLAT")
    discount_value: Decimal = Field(default=Decimal("0.00"), ge=0)
    notes: Optional[str] = None
    terms_conditions: Optional[str] = None
    items: List[QuotationItemCreate] = Field(..., min_length=1, description="Quotation must contain at least one item")

    @field_validator("discount_type")
    @classmethod
    def validate_discount_type(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in ("PERCENTAGE", "FLAT"):
            raise ValueError("discount_type must be either PERCENTAGE or FLAT")
        return v


class QuotationUpdate(BaseModel):
    """Schema for updating an existing quotation."""

    customer_id: Optional[uuid.UUID] = None
    quotation_date: Optional[date] = None
    valid_until: Optional[date] = None
    reference_number: Optional[str] = Field(None, max_length=100)
    sales_person: Optional[str] = Field(None, max_length=100)
    discount_type: Optional[str] = None
    discount_value: Optional[Decimal] = Field(None, ge=0)
    status: Optional[QuotationStatus] = None
    notes: Optional[str] = None
    terms_conditions: Optional[str] = None
    items: Optional[List[QuotationItemCreate]] = None

    @field_validator("discount_type")
    @classmethod
    def validate_discount_type(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in ("PERCENTAGE", "FLAT"):
            raise ValueError("discount_type must be either PERCENTAGE or FLAT")
        return v


class QuotationStatusUpdate(BaseModel):
    """Schema for updating quotation status only."""

    status: QuotationStatus


class QuotationConvertRequest(BaseModel):
    """Schema for converting a quotation to an invoice."""

    due_date: Optional[date] = None
    notes: Optional[str] = None


class QuotationResponse(BaseModel):
    """Schema representing quotation details returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    customer_id: uuid.UUID
    quotation_number: str
    quotation_date: date
    valid_until: Optional[date] = None
    reference_number: Optional[str] = None
    sales_person: Optional[str] = None
    subtotal: Decimal
    discount_type: Optional[str] = None
    discount_value: Decimal
    discount_amount: Decimal
    tax_amount: Decimal
    cgst: Decimal
    sgst: Decimal
    igst: Decimal
    round_off: Decimal
    grand_total: Decimal
    status: QuotationStatus
    notes: Optional[str] = None
    terms_conditions: Optional[str] = None
    created_by: Optional[uuid.UUID] = None
    updated_by: Optional[uuid.UUID] = None
    invoice_id: Optional[uuid.UUID] = None
    invoice_number: Optional[str] = None
    invoice_status: Optional[str] = None
    converted_at: Optional[datetime] = None
    converted_by: Optional[uuid.UUID] = None
    converted_by_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    items: List[QuotationItemResponse] = []


class EmailShareRequest(BaseModel):
    """Schema for sharing a quotation via email."""
    recipient_email: str


class GeneralShareRequest(BaseModel):
    """Schema for sharing a quotation via general channels (email, whatsapp)."""
    channel: str  # "email" or "whatsapp"
    recipient: str  # recipient email address or WhatsApp phone number
    base_url: Optional[str] = None


class ShareResponse(BaseModel):
    """Schema for general sharing response."""
    status: str
    message: str
    whatsapp_url: Optional[str] = None

