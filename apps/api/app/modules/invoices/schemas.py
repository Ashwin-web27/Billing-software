import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.db.base import InvoiceStatus


class InvoiceItemCreate(BaseModel):
    """Schema for adding an item to an invoice."""

    product_id: uuid.UUID
    quantity: Decimal = Field(..., gt=0)
    unit_price: Decimal = Field(..., ge=0)


class InvoiceItemResponse(BaseModel):
    """Schema representing line items in an invoice."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    invoice_id: uuid.UUID
    product_id: uuid.UUID
    quantity: Decimal
    unit_price: Decimal
    gst_rate_snapshot: Decimal
    tax_amount: Decimal
    line_total: Decimal


class InvoiceCreate(BaseModel):
    """Schema for creating a new invoice."""

    company_id: uuid.UUID
    customer_id: uuid.UUID
    quotation_id: Optional[uuid.UUID] = None
    invoice_date: date = Field(default_factory=date.today)
    due_date: Optional[date] = None
    status: InvoiceStatus = InvoiceStatus.DRAFT
    discount: Decimal = Field(default=Decimal("0.00"), ge=0)
    place_of_supply: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None
    items: List[InvoiceItemCreate] = []


class InvoiceUpdate(BaseModel):
    """Schema for updating an existing invoice."""

    customer_id: Optional[uuid.UUID] = None
    invoice_date: Optional[date] = None
    due_date: Optional[date] = None
    status: Optional[InvoiceStatus] = None
    discount: Optional[Decimal] = Field(None, ge=0)
    place_of_supply: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None
    items: Optional[List[InvoiceItemCreate]] = None


class InvoiceResponse(BaseModel):
    """Schema representing invoice details returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    customer_id: uuid.UUID
    quotation_id: Optional[uuid.UUID] = None
    invoice_number: str
    invoice_date: date
    due_date: Optional[date] = None
    status: InvoiceStatus
    subtotal: Decimal
    cgst: Decimal
    sgst: Decimal
    igst: Decimal
    discount: Decimal
    total_amount: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    place_of_supply: Optional[str] = None
    notes: Optional[str] = None
    quotation_number: Optional[str] = None
    quotation_date: Optional[date] = None
    sales_person: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    items: List[InvoiceItemResponse] = []
