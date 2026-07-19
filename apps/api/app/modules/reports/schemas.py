from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


# ── Filters ───────────────────────────────────────────────────────────

class ReportFilters(BaseModel):
    start_date: datetime | None = Field(default=None, alias="startDate")
    end_date: datetime | None = Field(default=None, alias="endDate")
    customer_id: UUID | None = Field(default=None, alias="customerId")
    vendor_id: UUID | None = Field(default=None, alias="vendorId")
    product_id: UUID | None = Field(default=None, alias="productId")
    status: str | None = None
    group_by: str | None = Field(default="day", alias="groupBy")  # day, week, month, year

    model_config = ConfigDict(populate_by_name=True)


# ── Sales Report ──────────────────────────────────────────────────────

class SalesReportRow(BaseModel):
    period: str
    invoice_count: int = Field(alias="invoiceCount")
    subtotal: float
    discount: float
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(alias="totalAmount")
    paid_amount: float = Field(alias="paidAmount")
    outstanding: float

    model_config = ConfigDict(populate_by_name=True)


class SalesReportResponse(BaseModel):
    data: list[SalesReportRow]
    summary: dict


# ── Purchase Report ───────────────────────────────────────────────────

class PurchaseReportRow(BaseModel):
    period: str
    po_count: int = Field(alias="poCount")
    total_amount: float = Field(alias="totalAmount")
    paid_amount: float = Field(alias="paidAmount")
    outstanding: float

    model_config = ConfigDict(populate_by_name=True)


class PurchaseReportResponse(BaseModel):
    data: list[PurchaseReportRow]
    summary: dict


# ── Inventory Report ──────────────────────────────────────────────────

class InventoryReportRow(BaseModel):
    product_id: str = Field(alias="productId")
    product_name: str = Field(alias="productName")
    sku: str
    opening_stock: float = Field(alias="openingStock")
    stock_in: float = Field(alias="stockIn")
    stock_out: float = Field(alias="stockOut")
    current_stock: float = Field(alias="currentStock")
    valuation: float

    model_config = ConfigDict(populate_by_name=True)


class InventoryReportResponse(BaseModel):
    data: list[InventoryReportRow]
    summary: dict


# ── Financial Report (Outstanding + Payments) ─────────────────────────

class OutstandingRow(BaseModel):
    customer_id: str = Field(alias="customerId")
    customer_name: str = Field(alias="customerName")
    total_invoiced: float = Field(alias="totalInvoiced")
    total_paid: float = Field(alias="totalPaid")
    outstanding: float
    overdue_count: int = Field(alias="overdueCount")

    model_config = ConfigDict(populate_by_name=True)


class FinancialReportResponse(BaseModel):
    data: list[OutstandingRow]
    summary: dict
