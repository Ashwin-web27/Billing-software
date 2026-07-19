from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict

class CreditNoteInput(BaseModel):
    customerId: UUID
    invoiceId: UUID | None = None
    creditNoteDate: datetime
    totalAmount: float = Field(gt=0, description="Amount must be positive")
    notes: str | None = None

class ApplyCreditNoteInput(BaseModel):
    invoiceId: UUID
    amount: float = Field(gt=0, description="Applied amount must be positive")

class CreditNoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    customer_id: UUID = Field(serialization_alias="customerId")
    invoice_id: UUID | None = Field(default=None, serialization_alias="invoiceId")
    invoice_return_id: UUID | None = Field(default=None, serialization_alias="invoiceReturnId")
    credit_note_number: str = Field(serialization_alias="creditNoteNumber")
    credit_note_date: datetime = Field(serialization_alias="creditNoteDate")
    type: str  # return, overpayment, manual
    status: str  # open, partially_applied, fully_applied
    total_amount: float = Field(serialization_alias="totalAmount")
    applied_amount: float = Field(serialization_alias="appliedAmount")
    balance_amount: float = Field(serialization_alias="balanceAmount")
    notes: str | None = None
    created_at: datetime = Field(serialization_alias="createdAt")
