from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field

# ── LINE ITEMS ──

class InvoiceItemInput(BaseModel):
    product_id: UUID = Field(alias="productId")
    quantity: float = Field(ge=0.01)
    unit_price: float = Field(ge=0.01, alias="unitPrice")
    discount: float = Field(default=0.00, ge=0.00)

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )


class InvoiceItemResponse(BaseModel):
    id: UUID
    product_id: UUID = Field(alias="productId")
    product_name: str = Field(alias="productName")
    product_sku: str = Field(alias="productSku")
    product_uom: str = Field(alias="productUom")
    hsn_sac_code: str = Field(alias="hsnSacCode")
    quantity: float
    unit_price: float = Field(alias="unitPrice")
    discount: float
    gst_rate: float = Field(alias="gstRate")
    tax_amount: float = Field(alias="taxAmount")
    total: float

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )


# ── INVOICES ──

class InvoiceInput(BaseModel):
    customer_id: UUID = Field(alias="customerId")
    invoice_date: datetime = Field(alias="invoiceDate")
    due_date: datetime = Field(alias="dueDate")
    place_of_supply: str = Field(alias="placeOfSupply")
    notes: str | None = None
    items: list[InvoiceItemInput]

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )


class InvoiceResponse(BaseModel):
    id: UUID
    customer_id: UUID = Field(alias="customerId")
    customer_name: str = Field(alias="customerName")
    quotation_id: UUID | None = Field(default=None, alias="quotationId")
    invoice_number: str | None = Field(default=None, alias="invoiceNumber")
    invoice_date: datetime = Field(alias="invoiceDate")
    due_date: datetime = Field(alias="dueDate")
    status: str
    place_of_supply: str = Field(alias="placeOfSupply")
    subtotal: float
    discount: float
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(alias="totalAmount")
    notes: str | None = None
    items: list[InvoiceItemResponse]
    created_at: datetime = Field(alias="createdAt")
    updated_at: datetime = Field(alias="updatedAt")

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int


class InvoiceListResponse(BaseModel):
    data: list[InvoiceResponse]
    meta: PaginationMeta


class InvoiceSendInput(BaseModel):
    channel: str = Field(pattern="^(email|whatsapp)$")
