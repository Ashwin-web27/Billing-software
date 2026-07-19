from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict

class InvoiceReturnItemInput(BaseModel):
    productId: UUID
    quantity: float = Field(gt=0, description="Quantity returned must be positive")

class InvoiceReturnInput(BaseModel):
    invoiceId: UUID
    returnDate: datetime
    returnType: str = Field(description="Must be one of: saleable, defective")
    items: list[InvoiceReturnItemInput]
    notes: str | None = None

class InvoiceReturnItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    product_id: UUID = Field(serialization_alias="productId")
    quantity: float
    unit_price: float = Field(serialization_alias="unitPrice")
    discount: float
    gst_rate: float = Field(serialization_alias="gstRate")
    tax_amount: float = Field(serialization_alias="taxAmount")
    total: float

class InvoiceReturnResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    invoice_id: UUID = Field(serialization_alias="invoiceId")
    return_number: str = Field(serialization_alias="returnNumber")
    return_date: datetime = Field(serialization_alias="returnDate")
    return_type: str = Field(serialization_alias="returnType")
    subtotal: float
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(serialization_alias="totalAmount")
    notes: str | None = None
    items: list[InvoiceReturnItemResponse]
    created_at: datetime = Field(serialization_alias="createdAt")
base_model_config = ConfigDict(populate_by_name=True)
