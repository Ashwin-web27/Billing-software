from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field


class POItemInput(BaseModel):
    product_id: UUID = Field(alias="productId")
    quantity: float = Field(gt=0)
    unit_price: float = Field(alias="unitPrice", gt=0)

    model_config = {
        "populate_by_name": True,
    }


class PurchaseOrderInput(BaseModel):
    vendor_id: UUID = Field(alias="vendorId")
    notes: str | None = Field(default=None, max_length=500)
    items: list[POItemInput]

    model_config = {
        "populate_by_name": True,
    }


class POReceiveItemInput(BaseModel):
    product_id: UUID = Field(alias="productId")
    quantity_received: float = Field(alias="quantityReceived", gt=0)

    model_config = {
        "populate_by_name": True,
    }


class POReceiveInput(BaseModel):
    items: list[POReceiveItemInput]


class POCloseShortfallInput(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class POItemResponse(BaseModel):
    id: UUID
    product_id: UUID = Field(serialization_alias="productId")
    product_name: str = Field(serialization_alias="productName")
    product_sku: str = Field(serialization_alias="productSku")
    product_uom: str = Field(serialization_alias="productUom")
    hsn_sac_code: str = Field(serialization_alias="hsnSacCode")
    quantity: float
    unit_price: float = Field(serialization_alias="unitPrice")
    gst_rate: float = Field(serialization_alias="gstRate")
    quantity_received: float = Field(serialization_alias="quantityReceived")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class POReceiptHistoryResponse(BaseModel):
    id: UUID
    product_name: str = Field(serialization_alias="productName")
    product_sku: str = Field(serialization_alias="productSku")
    quantity_received: float = Field(serialization_alias="quantityReceived")
    received_by: str = Field(serialization_alias="receivedBy")
    received_at: datetime = Field(serialization_alias="receivedAt")
    reason: str | None = None

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class PurchaseOrderResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(serialization_alias="companyId")
    vendor_id: UUID = Field(serialization_alias="vendorId")
    vendor_name: str = Field(serialization_alias="vendorName")
    po_number: str = Field(serialization_alias="poNumber")
    po_date: datetime = Field(serialization_alias="poDate")
    status: str
    notes: str | None = None
    closed_at: datetime | None = Field(default=None, serialization_alias="closedAt")
    closed_by: UUID | None = Field(default=None, serialization_alias="closedBy")
    closure_reason: str | None = Field(default=None, serialization_alias="closureReason")
    outstanding_amount: float = Field(serialization_alias="outstandingAmount")
    paid_amount: float = Field(serialization_alias="paidAmount")
    remaining_amount: float = Field(serialization_alias="remainingAmount")
    items: list[POItemResponse]
    receipt_history: list[POReceiptHistoryResponse] = Field(serialization_alias="receiptHistory")
    created_at: datetime = Field(serialization_alias="createdAt")
    updated_at: datetime = Field(serialization_alias="updatedAt")
    subtotal: float
    gst_total: float = Field(serialization_alias="gstTotal")
    total_amount: float = Field(serialization_alias="totalAmount")

    model_config = {
        "populate_by_name": True,
        "from_attributes": True,
    }


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int


class PurchaseOrderListResponse(BaseModel):
    data: list[PurchaseOrderResponse]
    meta: PaginationMeta
