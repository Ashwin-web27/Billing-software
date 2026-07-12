import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


# --- Helper Schemas for Lists ---

class ChartDataPoint(BaseModel):
    label: str
    value: Decimal


class VendorPurchaseSummary(BaseModel):
    vendor_id: uuid.UUID
    vendor_name: str
    purchase_count: int
    total_amount: Decimal


class MonthlyPurchaseSummary(BaseModel):
    month: str  # YYYY-MM
    purchase_count: int
    total_amount: Decimal
    gst_paid: Decimal


class ProductStockInfo(BaseModel):
    product_id: uuid.UUID
    sku: str
    product_name: str
    current_stock: Decimal


class InventoryValueInfo(BaseModel):
    product_id: uuid.UUID
    sku: str
    product_name: str
    current_stock: Decimal
    cost_price: Decimal
    total_value: Decimal


class StockMovementInfo(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    product_name: str
    sku: str
    transaction_type: str
    quantity_change: Decimal
    reference_type: str
    reference_id: Optional[uuid.UUID] = None
    created_at: datetime


class ProductSalesSpeed(BaseModel):
    product_id: uuid.UUID
    sku: str
    product_name: str
    total_qty_sold: Decimal


# --- Main Report Responses ---

class SalesReportResponse(BaseModel):
    invoice_count: int
    total_sales: Decimal
    gst_collected: Decimal
    discount: Decimal
    net_revenue: Decimal


class PurchaseReportResponse(BaseModel):
    purchase_count: int
    total_purchase_value: Decimal
    gst_paid: Decimal
    vendor_wise_summary: List[VendorPurchaseSummary]
    monthly_summary: List[MonthlyPurchaseSummary]


class InventoryReportResponse(BaseModel):
    current_stock: List[ProductStockInfo]
    inventory_value: List[InventoryValueInfo]
    stock_movements: List[StockMovementInfo]
    low_stock_products: List[ProductStockInfo]
    out_of_stock_products: List[ProductStockInfo]
    fast_moving_products: List[ProductSalesSpeed]
    slow_moving_products: List[ProductSalesSpeed]


class CustomerReportItem(BaseModel):
    customer_id: uuid.UUID
    customer_name: str
    invoice_count: int
    total_sales: Decimal
    outstanding_balance: Decimal
    last_purchase_date: Optional[date] = None


class VendorReportItem(BaseModel):
    vendor_id: uuid.UUID
    vendor_name: str
    po_count: int
    total_purchases: Decimal
    pending_pos_count: int


class CategoryExpenseSummary(BaseModel):
    category: str
    total_amount: Decimal


class MonthlyExpenseSummary(BaseModel):
    month: str  # YYYY-MM
    total_amount: Decimal


class ExpenseReportResponse(BaseModel):
    category_wise_expenses: List[CategoryExpenseSummary]
    monthly_expenses: List[MonthlyExpenseSummary]
    expense_trends: List[ChartDataPoint]


class GstReportResponse(BaseModel):
    cgst_collected: Decimal
    sgst_collected: Decimal
    igst_collected: Decimal
    gst_paid: Decimal
    net_gst_liability: Decimal
    tax_summary: List[ChartDataPoint]


class PaymentMethodSummary(BaseModel):
    method: str
    total_amount: Decimal


class PaymentReportResponse(BaseModel):
    received_payments: Decimal
    pending_payments: Decimal
    overdue_payments: Decimal
    collection_trends: List[ChartDataPoint]
    payment_method_summary: List[PaymentMethodSummary]


class ProfitLossReportResponse(BaseModel):
    revenue: Decimal
    purchase_cost: Decimal
    expenses: Decimal
    gross_profit: Decimal
    net_profit: Decimal


class CustomerQuotationSummary(BaseModel):
    customer_id: uuid.UUID
    customer_name: str
    quotation_count: int
    total_amount: Decimal


class MonthlyQuotationSummary(BaseModel):
    month: str  # YYYY-MM
    quotation_count: int
    total_amount: Decimal


class QuotationReportResponse(BaseModel):
    total_quotations: int
    draft_quotations: int
    sent_quotations: int
    accepted_quotations: int
    rejected_quotations: int
    expired_quotations: int
    converted_quotations: int
    total_value: Decimal
    accepted_value: Decimal
    converted_value: Decimal
    monthly_summary: List[MonthlyQuotationSummary]
    customer_wise_summary: List[CustomerQuotationSummary]

