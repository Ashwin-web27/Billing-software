from pydantic import BaseModel


class TransactionResponse(BaseModel):
    id: str
    date: str
    type: str  # "sale", "payment", "expense"
    name: str  # Customer or Vendor name
    amount: float
    status: str  # "paid", "pending", "finalized", etc.


class GraphDataPoint(BaseModel):
    label: str  # e.g., "2026-07-15"
    value: float


class TopCustomerResponse(BaseModel):
    name: str
    total: float


class TopProductResponse(BaseModel):
    name: str
    quantity: float
    revenue: float


class InvoiceStatusCounts(BaseModel):
    draft: int = 0
    finalized: int = 0
    partially_paid: int = 0
    paid: int = 0
    overdue: int = 0


class DashboardSummaryResponse(BaseModel):
    total_customers: int
    total_vendors: int
    total_products: int
    low_stock_count: int
    total_revenue: float
    total_expenses: float
    net_profit: float
    total_receivables: float = 0.0
    total_payments: float = 0.0
    invoice_status_counts: InvoiceStatusCounts = InvoiceStatusCounts()
    top_customers: list[TopCustomerResponse] = []
    top_products: list[TopProductResponse] = []
    recent_transactions: list[TransactionResponse] = []
    sales_graph_data: list[GraphDataPoint] = []
