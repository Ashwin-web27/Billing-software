from decimal import Decimal
from pydantic import BaseModel, ConfigDict


class DashboardMetricsResponse(BaseModel):
    """Schema for dashboard summary metrics."""

    model_config = ConfigDict(from_attributes=True)

    today_sales: Decimal
    today_purchases: Decimal
    today_expenses: Decimal
    today_payments_received: Decimal
    current_stock_value: Decimal
    total_products: int
    total_customers: int
    total_vendors: int
    total_purchase_orders: int
    total_invoices: int
    pending_payments: Decimal
    low_stock_products_count: int
    monthly_revenue: Decimal
    monthly_profit: Decimal
    total_quotations: int
    accepted_quotations: int
    converted_quotations: int
    conversion_rate: Decimal
    revenue_from_quotations: Decimal
    pending_quotations: int
