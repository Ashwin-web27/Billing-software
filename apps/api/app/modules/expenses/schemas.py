import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.db.base import ExpenseCategory, ExpenseStatus


class ExpenseCreate(BaseModel):
    """Schema for creating a new expense."""

    company_id: uuid.UUID
    vendor_id: Optional[uuid.UUID] = None
    category: ExpenseCategory
    description: str
    amount: Decimal = Field(..., ge=0)
    gst_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    expense_date: date = Field(default_factory=date.today)
    status: ExpenseStatus = ExpenseStatus.DRAFT
    reference_number: Optional[str] = Field(None, max_length=100)
    receipt_url: Optional[str] = None

    @field_validator("amount", "gst_amount")
    @classmethod
    def validate_non_negative(cls, v: Decimal) -> Decimal:
        if v < 0:
            raise ValueError("Amount cannot be negative.")
        return v


class ExpenseUpdate(BaseModel):
    """Schema for updating an existing expense."""

    vendor_id: Optional[uuid.UUID] = None
    category: Optional[ExpenseCategory] = None
    description: Optional[str] = None
    amount: Optional[Decimal] = Field(None, ge=0)
    gst_amount: Optional[Decimal] = Field(None, ge=0)
    expense_date: Optional[date] = None
    status: Optional[ExpenseStatus] = None
    reference_number: Optional[str] = Field(None, max_length=100)
    receipt_url: Optional[str] = None

    @field_validator("amount", "gst_amount")
    @classmethod
    def validate_non_negative_opt(cls, v: Optional[Decimal]) -> Optional[Decimal]:
        if v is not None and v < 0:
            raise ValueError("Amount cannot be negative.")
        return v


class ExpenseResponse(BaseModel):
    """Schema for returning expense details."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    vendor_id: Optional[uuid.UUID] = None
    category: ExpenseCategory
    description: str
    amount: Decimal
    gst_amount: Decimal
    expense_date: date
    status: ExpenseStatus
    reference_number: Optional[str] = None
    receipt_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime
