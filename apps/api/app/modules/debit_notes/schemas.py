from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict

class DebitNoteInput(BaseModel):
    customerId: UUID
    invoiceId: UUID | None = None
    debitNoteDate: datetime
    reason: str = Field(description="Must be one of: freight, packing, penalty, correction, other")
    subtotal: float = Field(ge=0)
    cgst: float = Field(default=0.0, ge=0)
    sgst: float = Field(default=0.0, ge=0)
    igst: float = Field(default=0.0, ge=0)
    totalAmount: float = Field(gt=0)
    notes: str | None = None

class DebitNoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    customer_id: UUID = Field(serialization_alias="customerId")
    invoice_id: UUID | None = Field(default=None, serialization_alias="invoiceId")
    debit_note_number: str = Field(serialization_alias="debitNoteNumber")
    debit_note_date: datetime = Field(serialization_alias="debitNoteDate")
    reason: str
    subtotal: float
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(serialization_alias="totalAmount")
    notes: str | None = None
    created_at: datetime = Field(serialization_alias="createdAt")
