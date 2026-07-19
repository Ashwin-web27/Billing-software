from datetime import datetime, timedelta, UTC
from uuid import UUID

from sqlalchemy import select, func, case, and_, desc, extract
from sqlalchemy.orm import Session

from app.db.models.customer import Customer
from app.db.models.product import Product
from app.db.models.vendor import Vendor
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.payments.models import Payment
from app.modules.purchase_orders.models import PurchaseOrder, POItem
from app.modules.inventory.models import StockLedger


class DashboardRepository:
    def __init__(self, db: Session):
        self.db = db

    # ── Revenue / Sales ───────────────────────────────────────────────
    def get_total_revenue(self, company_id: UUID) -> float:
        """Sum of total_amount for all non-draft, non-deleted invoices."""
        stmt = select(func.coalesce(func.sum(Invoice.total_amount), 0.0)).where(
            Invoice.company_id == company_id,
            Invoice.status != "draft",
            Invoice.deleted_at.is_(None),
        )
        return float(self.db.scalar(stmt) or 0.0)

    def get_total_revenue_period(self, company_id: UUID, start: datetime, end: datetime) -> float:
        stmt = select(func.coalesce(func.sum(Invoice.total_amount), 0.0)).where(
            Invoice.company_id == company_id,
            Invoice.status != "draft",
            Invoice.deleted_at.is_(None),
            Invoice.invoice_date >= start,
            Invoice.invoice_date <= end,
        )
        return float(self.db.scalar(stmt) or 0.0)

    # ── Purchases ─────────────────────────────────────────────────────
    def get_total_purchases(self, company_id: UUID) -> float:
        stmt = select(func.coalesce(func.sum(PurchaseOrder.outstanding_amount), 0.0)).where(
            PurchaseOrder.company_id == company_id,
            PurchaseOrder.status != "draft",
            PurchaseOrder.deleted_at.is_(None),
        )
        return float(self.db.scalar(stmt) or 0.0)

    # ── Receivables (unpaid invoices) ─────────────────────────────────
    def get_total_receivables(self, company_id: UUID) -> float:
        stmt = select(func.coalesce(func.sum(Invoice.total_amount), 0.0)).where(
            Invoice.company_id == company_id,
            Invoice.status.in_(["finalized", "partially_paid", "overdue"]),
            Invoice.deleted_at.is_(None),
        )
        total_invoiced = float(self.db.scalar(stmt) or 0.0)
        # Subtract payments
        pay_stmt = (
            select(func.coalesce(func.sum(Payment.amount), 0.0))
            .join(Invoice, Payment.invoice_id == Invoice.id)
            .where(
                Invoice.company_id == company_id,
                Invoice.status.in_(["finalized", "partially_paid", "overdue"]),
                Invoice.deleted_at.is_(None),
            )
        )
        total_paid = float(self.db.scalar(pay_stmt) or 0.0)
        return max(total_invoiced - total_paid, 0.0)

    # ── Payments collected ────────────────────────────────────────────
    def get_total_payments(self, company_id: UUID) -> float:
        stmt = (
            select(func.coalesce(func.sum(Payment.amount), 0.0))
            .where(Payment.company_id == company_id)
        )
        return float(self.db.scalar(stmt) or 0.0)

    # ── Invoice counts by status ──────────────────────────────────────
    def get_invoice_status_counts(self, company_id: UUID) -> dict:
        stmt = (
            select(Invoice.status, func.count(Invoice.id))
            .where(
                Invoice.company_id == company_id,
                Invoice.deleted_at.is_(None),
            )
            .group_by(Invoice.status)
        )
        rows = self.db.execute(stmt).all()
        result = {"draft": 0, "finalized": 0, "partially_paid": 0, "paid": 0, "overdue": 0}
        for status_val, count in rows:
            if status_val in result:
                result[status_val] = count
        return result

    # ── Sales trend (last 7/30 days) ──────────────────────────────────
    def get_sales_trend(self, company_id: UUID, days: int = 7) -> list[dict]:
        cutoff = datetime.now(UTC) - timedelta(days=days)
        stmt = (
            select(
                func.date(Invoice.invoice_date).label("day"),
                func.coalesce(func.sum(Invoice.total_amount), 0.0).label("total"),
            )
            .where(
                Invoice.company_id == company_id,
                Invoice.status != "draft",
                Invoice.deleted_at.is_(None),
                Invoice.invoice_date >= cutoff,
            )
            .group_by(func.date(Invoice.invoice_date))
            .order_by(func.date(Invoice.invoice_date))
        )
        rows = self.db.execute(stmt).all()
        return [{"label": str(r.day), "value": float(r.total)} for r in rows]

    # ── Top customers by revenue ──────────────────────────────────────
    def get_top_customers(self, company_id: UUID, limit: int = 5) -> list[dict]:
        stmt = (
            select(
                Customer.name,
                func.coalesce(func.sum(Invoice.total_amount), 0.0).label("total"),
            )
            .join(Invoice, and_(Invoice.customer_id == Customer.id, Invoice.deleted_at.is_(None), Invoice.status != "draft"))
            .where(Customer.company_id == company_id, Customer.deleted_at.is_(None))
            .group_by(Customer.id, Customer.name)
            .order_by(desc("total"))
            .limit(limit)
        )
        return [{"name": r.name, "total": float(r.total)} for r in self.db.execute(stmt).all()]

    # ── Top products by units sold ────────────────────────────────────
    def get_top_products(self, company_id: UUID, limit: int = 5) -> list[dict]:
        stmt = (
            select(
                Product.name,
                func.coalesce(func.sum(InvoiceItem.quantity), 0.0).label("qty"),
                func.coalesce(func.sum(InvoiceItem.total), 0.0).label("revenue"),
            )
            .join(InvoiceItem, InvoiceItem.product_id == Product.id)
            .join(Invoice, and_(Invoice.id == InvoiceItem.invoice_id, Invoice.deleted_at.is_(None), Invoice.status != "draft"))
            .where(Product.company_id == company_id, Product.deleted_at.is_(None))
            .group_by(Product.id, Product.name)
            .order_by(desc("revenue"))
            .limit(limit)
        )
        return [{"name": r.name, "quantity": float(r.qty), "revenue": float(r.revenue)} for r in self.db.execute(stmt).all()]

    # ── Recent invoices ───────────────────────────────────────────────
    def get_recent_invoices(self, company_id: UUID, limit: int = 5) -> list[dict]:
        stmt = (
            select(Invoice)
            .join(Customer, Invoice.customer_id == Customer.id)
            .where(Invoice.company_id == company_id, Invoice.deleted_at.is_(None))
            .order_by(Invoice.created_at.desc())
            .limit(limit)
        )
        rows = self.db.scalars(stmt).all()
        results = []
        for inv in rows:
            cust = self.db.get(Customer, inv.customer_id)
            results.append({
                "id": str(inv.id),
                "date": inv.invoice_date.isoformat() if inv.invoice_date else "",
                "type": "sale",
                "name": cust.name if cust else "Unknown",
                "amount": float(inv.total_amount),
                "status": inv.status,
            })
        return results

    # ── Recent payments ───────────────────────────────────────────────
    def get_recent_payments(self, company_id: UUID, limit: int = 5) -> list[dict]:
        stmt = (
            select(Payment)
            .where(Payment.company_id == company_id)
            .order_by(Payment.created_at.desc())
            .limit(limit)
        )
        rows = self.db.scalars(stmt).all()
        results = []
        for pay in rows:
            inv = self.db.get(Invoice, pay.invoice_id)
            cust_name = "Unknown"
            if inv:
                cust = self.db.get(Customer, inv.customer_id)
                cust_name = cust.name if cust else "Unknown"
            results.append({
                "id": str(pay.id),
                "date": pay.payment_date.isoformat() if pay.payment_date else "",
                "type": "payment",
                "name": cust_name,
                "amount": float(pay.amount),
                "status": "paid",
            })
        return results
