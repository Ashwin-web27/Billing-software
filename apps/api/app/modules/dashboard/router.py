from uuid import UUID
import hashlib
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import select, func

from app.db.session import get_db
from app.db.models.product import Product
from app.modules.customers.repository import CustomerRepository
from app.modules.vendors.repository import VendorRepository
from app.modules.products.repository import ProductRepository
from app.modules.dashboard.schemas import DashboardSummaryResponse, TransactionResponse, GraphDataPoint
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"],
    dependencies=[require_permission("dashboard")]
)

def get_deterministic_mock_value(company_id: UUID, salt: str, min_val: int, max_val: int) -> int:
    h = hashlib.sha256(f"{company_id}-{salt}".encode("utf-8")).hexdigest()
    val = int(h[:8], 16)
    return min_val + (val % (max_val - min_val))

@router.get("", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    company_id = current_user.company_id
    
    # Query real DB counts
    total_customers = CustomerRepository(db).count_by_company(company_id)
    total_vendors = VendorRepository(db).count_by_company(company_id)
    total_products = ProductRepository(db).count_by_company(company_id)
    
    # Genuine count of products below reorder level (where reorder_level > 0 and deleted_at is null)
    from app.modules.inventory.service import InventoryService
    low_stock_count = InventoryService(db).count_low_stock(company_id)
    
    # Financial metrics are vacant (0) because sales/expenses transactions tables do not exist yet
    total_revenue = 0.0
    total_expenses = 0.0
    net_profit = 0.0
    
    # Empty lists for unbuilt features
    recent_transactions = []
    sales_graph_data = []
        
    return DashboardSummaryResponse(
        total_customers=total_customers,
        total_vendors=total_vendors,
        total_products=total_products,
        low_stock_count=low_stock_count,
        total_revenue=total_revenue,
        total_expenses=total_expenses,
        net_profit=net_profit,
        recent_transactions=recent_transactions,
        sales_graph_data=sales_graph_data
    )
