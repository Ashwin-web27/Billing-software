from pydantic import BaseModel

class TransactionResponse(BaseModel):
    id: str
    date: str
    type: str  # "sale" or "expense"
    name: str  # Customer or Vendor name
    amount: float
    status: str  # "paid" or "pending"

class GraphDataPoint(BaseModel):
    label: str  # e.g., "Mon", "Tue"
    value: float

class DashboardSummaryResponse(BaseModel):
    total_customers: int
    total_vendors: int
    total_products: int
    low_stock_count: int
    total_revenue: float
    total_expenses: float
    net_profit: float
    recent_transactions: list[TransactionResponse]
    sales_graph_data: list[GraphDataPoint]
