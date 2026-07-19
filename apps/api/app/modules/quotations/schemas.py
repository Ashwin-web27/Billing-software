from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field


class QuotationItemInput(BaseModel):
    product_id: UUID = Field(alias="productId")
    quantity: float = Field(gt=0)
    unit_price: float = Field(alias="unitPrice", gt=0)
    discount: float = Field(default=0.0, ge=0)

    model_config = {
        "populate_by_name": True,
    }


class QuotationInput(BaseModel):
    customer_id: UUID = Field(alias="customerId")
    quotation_date: datetime = Field(alias="quotationDate")
    expiry_date: datetime | None = Field(alias="expiryDate", default=None)
    place_of_supply: str = Field(alias="placeOfSupply")
    notes: str | None = Field(default=None, max_length=500)
    items: list[QuotationItemInput]

    model_config = {
        "populate_by_name": True,
    }


class QuotationItemResponse(BaseModel):
    id: UUID
    product_id: UUID = Field(serialization_alias="productId")
    product_name: str = Field(serialization_alias="productName")
    product_sku: str = Field(serialization_alias="productSku")
    product_uom: str = Field(serialization_alias="productUom")
    hsn_sac_code: str = Field(serialization_alias="hsnSacCode")
    quantity: float
    unit_price: float = Field(serialization_alias="unitPrice")
    discount: float
    gst_rate: float = Field(serialization_alias="gstRate")
    tax_amount: float = Field(serialization_alias="taxAmount")
    total: float

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class QuotationResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    customer_id: UUID = Field(serialization_alias="customerId")
    customer_name: str = Field(serialization_alias="customerName")
    quotation_number: str = Field(serialization_alias="quotationNumber")
    quotation_date: datetime = Field(serialization_alias="quotationDate")
    expiry_date: datetime | None = Field(serialization_alias="expiryDate")
    subtotal: float
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(serialization_alias="totalAmount")
    place_of_supply: str = Field(serialization_alias="placeOfSupply")
    status: str
    notes: str | None = None
    items: list[QuotationItemResponse]
    created_at: datetime = Field(serialization_alias="createdAt")
    updated_at: datetime = Field(serialization_alias="updatedAt")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int


class QuotationListResponse(BaseModel):
    data: list[QuotationResponse]
    meta: PaginationMeta


class QuotationSendInput(BaseModel):
    channel: str = Field(pattern="^(email|whatsapp)$")


class InvoiceItemResponse(BaseModel):
    product_id: UUID = Field(serialization_alias="productId")
    product_name: str = Field(serialization_alias="productName")
    product_sku: str = Field(serialization_alias="productSku")
    hsn_sac_code: str = Field(serialization_alias="hsnSacCode")
    quantity: float
    unit_price: float = Field(serialization_alias="unitPrice")
    gst_rate: float = Field(serialization_alias="gstRate")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class InvoiceResponse(BaseModel):
    id: UUID | None = None
    customer_id: UUID = Field(serialization_alias="customerId")
    quotation_id: UUID | None = Field(serialization_alias="quotationId", default=None)
    invoice_number: str = Field(serialization_alias="invoiceNumber")
    invoice_date: datetime = Field(serialization_alias="invoiceDate")
    status: str
    subtotal: float
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(serialization_alias="totalAmount")
    place_of_supply: str = Field(serialization_alias="placeOfSupply")
    items: list[InvoiceItemResponse]

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }
