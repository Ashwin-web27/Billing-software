import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.db.base import PaymentMethod


class PaymentCreate(BaseModel):
    """Schema for registering a payment against an invoice."""

    invoice_id: uuid.UUID
    amount: Decimal = Field(..., gt=0)
    payment_date: date = Field(default_factory=date.today)
    method: PaymentMethod
    reference_number: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None


class PaymentUpdate(BaseModel):
    """Schema for updating an existing payment record."""

    amount: Optional[Decimal] = Field(None, gt=0)
    payment_date: Optional[date] = None
    method: Optional[PaymentMethod] = None
    reference_number: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None


class PaymentResponse(BaseModel):
    """Schema representing payment details returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    invoice_id: uuid.UUID
    amount: Decimal
    payment_date: date
    method: PaymentMethod
    reference_number: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
