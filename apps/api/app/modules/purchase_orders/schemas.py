import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.db.base import PoStatus
from app.modules.vendors.schemas import VendorResponse


class PoItemCreate(BaseModel):
    """Schema for adding an item to a purchase order."""

    product_id: uuid.UUID
    quantity: int = Field(..., gt=0)
    unit_price: Decimal = Field(..., ge=0)


class PoItemUpdate(BaseModel):
    """Schema for updating a purchase order item."""

    product_id: Optional[uuid.UUID] = None
    quantity: Optional[int] = Field(None, gt=0)
    unit_price: Optional[Decimal] = Field(None, ge=0)


class PoItemResponse(BaseModel):
    """Schema representing line items in a purchase order."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    purchase_order_id: uuid.UUID
    product_id: uuid.UUID
    quantity: int
    unit_price: Decimal
    gst_rate_snapshot: Decimal
    tax_amount: Decimal
    line_total: Decimal


class PurchaseOrderCreate(BaseModel):
    """Schema for creating a new purchase order."""

    vendor_id: uuid.UUID
    po_date: date = Field(default_factory=date.today)
    status: PoStatus = PoStatus.DRAFT
    items: List[PoItemCreate] = []


class PurchaseOrderUpdate(BaseModel):
    """Schema for updating an existing purchase order."""

    vendor_id: Optional[uuid.UUID] = None
    po_date: Optional[date] = None
    status: Optional[PoStatus] = None
    items: Optional[List[PoItemCreate]] = None


class PurchaseOrderResponse(BaseModel):
    """Schema representing purchase order details returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    vendor_id: uuid.UUID
    po_number: str
    po_date: date
    status: PoStatus
    subtotal: Decimal
    cgst: Decimal
    sgst: Decimal
    igst: Decimal
    total_amount: Decimal
    created_at: datetime
    items: List[PoItemResponse] = []
