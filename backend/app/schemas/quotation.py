import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.db.base import QuotationStatus


class QuotationItemCreate(BaseModel):
    """Schema for adding an item to a quotation."""

    product_id: uuid.UUID
    quantity: Decimal = Field(..., gt=0)
    unit_price: Decimal = Field(..., ge=0)


class QuotationItemResponse(BaseModel):
    """Schema representing line items in a quotation."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    quotation_id: uuid.UUID
    product_id: uuid.UUID
    quantity: Decimal
    unit_price: Decimal
    gst_rate_snapshot: Decimal
    tax_amount: Decimal
    line_total: Decimal


class QuotationCreate(BaseModel):
    """Schema for creating a new quotation."""

    company_id: uuid.UUID
    customer_id: uuid.UUID
    quote_date: date = Field(default_factory=date.today)
    valid_until: Optional[date] = None
    status: QuotationStatus = QuotationStatus.DRAFT
    discount: Decimal = Field(default=Decimal("0.00"), ge=0)
    notes: Optional[str] = None
    items: List[QuotationItemCreate] = []


class QuotationUpdate(BaseModel):
    """Schema for updating an existing quotation."""

    customer_id: Optional[uuid.UUID] = None
    quote_date: Optional[date] = None
    valid_until: Optional[date] = None
    status: Optional[QuotationStatus] = None
    discount: Optional[Decimal] = Field(None, ge=0)
    notes: Optional[str] = None
    items: Optional[List[QuotationItemCreate]] = None


class QuotationResponse(BaseModel):
    """Schema representing quotation details returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    customer_id: uuid.UUID
    quote_number: str
    quote_date: date
    valid_until: Optional[date] = None
    status: QuotationStatus
    subtotal: Decimal
    cgst: Decimal
    sgst: Decimal
    igst: Decimal
    discount: Decimal
    total_amount: Decimal
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    items: List[QuotationItemResponse] = []
