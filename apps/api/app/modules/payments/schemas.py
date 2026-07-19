from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict

class PaymentInput(BaseModel):
    invoiceId: UUID
    amount: float = Field(gt=0, description="Payment amount must be greater than zero")
    paymentDate: datetime
    paymentMethod: str = Field(description="Must be one of: cash, bank_transfer, upi, cheque, other")
    referenceNo: str | None = None

class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    invoice_id: UUID = Field(serialization_alias="invoiceId")
    amount: float
    payment_date: datetime = Field(serialization_alias="paymentDate")
    payment_method: str = Field(serialization_alias="paymentMethod")
    reference_no: str | None = Field(default=None, serialization_alias="referenceNo")
    created_at: datetime = Field(serialization_alias="createdAt")
