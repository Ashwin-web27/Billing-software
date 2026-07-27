from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict


class VendorPaymentInput(BaseModel):
    amount: float = Field(gt=0, description="Payment amount must be greater than zero")
    paymentDate: datetime
    paymentMethod: str = Field(description="Must be one of: cash, bank_transfer, upi, cheque, other")
    referenceNumber: str | None = None
    remarks: str | None = None

    model_config = {
        "populate_by_name": True,
    }


class VendorPaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    purchase_order_id: UUID = Field(serialization_alias="purchaseOrderId")
    vendor_id: UUID = Field(serialization_alias="vendorId")
    amount: float
    payment_date: datetime = Field(serialization_alias="paymentDate")
    payment_method: str = Field(serialization_alias="paymentMethod")
    reference_number: str | None = Field(default=None, serialization_alias="referenceNumber")
    remarks: str | None = None
    created_at: datetime = Field(serialization_alias="createdAt")
