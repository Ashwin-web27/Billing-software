from uuid import UUID
from sqlalchemy.orm import Session

from app.modules.customers.repository import CustomerRepository
from app.modules.vendors.repository import VendorRepository
from app.modules.products.repository import ProductRepository
from app.modules.inventory.service import InventoryService
from app.modules.dashboard.repository import DashboardRepository
from app.modules.dashboard.schemas import (
    DashboardSummaryResponse,
    TransactionResponse,
    GraphDataPoint,
    TopCustomerResponse,
    TopProductResponse,
    InvoiceStatusCounts,
)


class DashboardService:
    def __init__(self, db: Session):
        self.db = db
        self.dashboard_repo = DashboardRepository(db)
        self.customer_repo = CustomerRepository(db)
        self.vendor_repo = VendorRepository(db)
        self.product_repo = ProductRepository(db)
        self.inventory_service = InventoryService(db)

    def get_summary(self, company_id: UUID) -> DashboardSummaryResponse:
        # Entity counts
        total_customers = self.customer_repo.count_by_company(company_id)
        total_vendors = self.vendor_repo.count_by_company(company_id)
        total_products = self.product_repo.count_by_company(company_id)
        low_stock_count = self.inventory_service.count_low_stock(company_id)

        # Financial aggregations
        total_revenue = self.dashboard_repo.get_total_revenue(company_id)
        total_purchases = self.dashboard_repo.get_total_purchases(company_id)
        net_profit = total_revenue - total_purchases
        total_receivables = self.dashboard_repo.get_total_receivables(company_id)
        total_payments = self.dashboard_repo.get_total_payments(company_id)

        # Invoice status breakdown
        status_counts = self.dashboard_repo.get_invoice_status_counts(company_id)

        # Sales trend (last 7 days)
        trend_raw = self.dashboard_repo.get_sales_trend(company_id, days=7)
        sales_graph_data = [GraphDataPoint(label=d["label"], value=d["value"]) for d in trend_raw]

        # Top customers & products
        top_customers_raw = self.dashboard_repo.get_top_customers(company_id, limit=5)
        top_customers = [TopCustomerResponse(name=c["name"], total=c["total"]) for c in top_customers_raw]

        top_products_raw = self.dashboard_repo.get_top_products(company_id, limit=5)
        top_products = [TopProductResponse(name=p["name"], quantity=p["quantity"], revenue=p["revenue"]) for p in top_products_raw]

        # Recent transactions (mix invoices + payments)
        recent_invoices = self.dashboard_repo.get_recent_invoices(company_id, limit=5)
        recent_payments = self.dashboard_repo.get_recent_payments(company_id, limit=5)
        combined = recent_invoices + recent_payments
        combined.sort(key=lambda x: x["date"], reverse=True)
        recent_transactions = [
            TransactionResponse(
                id=t["id"],
                date=t["date"],
                type=t["type"],
                name=t["name"],
                amount=t["amount"],
                status=t["status"],
            )
            for t in combined[:10]
        ]

        return DashboardSummaryResponse(
            total_customers=total_customers,
            total_vendors=total_vendors,
            total_products=total_products,
            low_stock_count=low_stock_count,
            total_revenue=total_revenue,
            total_expenses=total_purchases,
            net_profit=net_profit,
            total_receivables=total_receivables,
            total_payments=total_payments,
            invoice_status_counts=InvoiceStatusCounts(**status_counts),
            top_customers=top_customers,
            top_products=top_products,
            recent_transactions=recent_transactions,
            sales_graph_data=sales_graph_data,
        )
