from datetime import datetime, timedelta, UTC
from uuid import UUID
from sqlalchemy import select, and_, or_
from sqlalchemy.orm import Session, joinedload

from app.db.models.customer import Customer
from app.db.models.product import Product
from app.db.models.vendor import Vendor
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.payments.models import Payment
from app.modules.purchase_orders.models import PurchaseOrder, POItem
from app.modules.inventory.models import StockLedger
from app.modules.khata.models import KhataEntry
from app.modules.reports.schemas import ReportFilters


class ReportsRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_sales_invoices(self, company_id: UUID, filters: ReportFilters) -> list[Invoice]:
        stmt = (
            select(Invoice)
            .options(joinedload(Invoice.items))
            .where(
                Invoice.company_id == company_id,
                Invoice.deleted_at.is_(None)
            )
        )

        if filters.start_date:
            stmt = stmt.where(Invoice.invoice_date >= filters.start_date)
        if filters.end_date:
            stmt = stmt.where(Invoice.invoice_date <= filters.end_date)
        if filters.customer_id:
            stmt = stmt.where(Invoice.customer_id == filters.customer_id)
        if filters.status:
            stmt = stmt.where(Invoice.status == filters.status.lower())
        else:
            stmt = stmt.where(Invoice.status != "draft")

        if filters.product_id:
            stmt = stmt.join(InvoiceItem, InvoiceItem.invoice_id == Invoice.id).where(
                InvoiceItem.product_id == filters.product_id
            )

        stmt = stmt.order_by(Invoice.invoice_date.asc())
        return list(self.db.scalars(stmt).unique().all())

    def get_purchase_orders(self, company_id: UUID, filters: ReportFilters) -> list[PurchaseOrder]:
        stmt = (
            select(PurchaseOrder)
            .options(joinedload(PurchaseOrder.items))
            .where(
                PurchaseOrder.company_id == company_id,
                PurchaseOrder.deleted_at.is_(None)
            )
        )

        if filters.start_date:
            stmt = stmt.where(PurchaseOrder.po_date >= filters.start_date)
        if filters.end_date:
            stmt = stmt.where(PurchaseOrder.po_date <= filters.end_date)
        if filters.vendor_id:
            stmt = stmt.where(PurchaseOrder.vendor_id == filters.vendor_id)
        if filters.status:
            stmt = stmt.where(PurchaseOrder.status == filters.status.lower())
        else:
            stmt = stmt.where(PurchaseOrder.status != "draft")

        if filters.product_id:
            stmt = stmt.join(POItem, POItem.purchase_order_id == PurchaseOrder.id).where(
                POItem.product_id == filters.product_id
            )

        stmt = stmt.order_by(PurchaseOrder.po_date.asc())
        return list(self.db.scalars(stmt).unique().all())

    def get_invoice_payments_sum(self, company_id: UUID, invoice_ids: list[UUID]) -> dict[UUID, float]:
        if not invoice_ids:
            return {}
        from sqlalchemy import func
        stmt = (
            select(Payment.invoice_id, func.coalesce(func.sum(Payment.amount), 0.0))
            .where(Payment.company_id == company_id, Payment.invoice_id.in_(invoice_ids))
            .group_by(Payment.invoice_id)
        )
        rows = self.db.execute(stmt).all()
        return {r[0]: float(r[1] or 0.0) for r in rows}

    def get_invoice_applied_credits_sum(self, company_id: UUID, invoice_ids: list[UUID]) -> dict[UUID, float]:
        if not invoice_ids:
            return {}
        from sqlalchemy import func
        stmt = (
            select(KhataEntry.reference_id, func.sum(KhataEntry.amount))
            .where(
                KhataEntry.company_id == company_id,
                KhataEntry.reference_type == "invoice",
                KhataEntry.reference_id.in_(invoice_ids),
                KhataEntry.entry_type == "credit_note_applied"
            )
            .group_by(KhataEntry.reference_id)
        )
        rows = self.db.execute(stmt).all()
        return {r[0]: float(r[1] or 0.0) for r in rows}

    def get_inventory_stock_ledgers(self, company_id: UUID, filters: ReportFilters) -> list[StockLedger]:
        stmt = select(StockLedger).where(StockLedger.company_id == company_id)
        if filters.start_date:
            stmt = stmt.where(StockLedger.created_at >= filters.start_date)
        if filters.end_date:
            stmt = stmt.where(StockLedger.created_at <= filters.end_date)
        if filters.product_id:
            stmt = stmt.where(StockLedger.product_id == filters.product_id)
        stmt = stmt.order_by(StockLedger.created_at.asc())
        return list(self.db.scalars(stmt).all())

    def get_products(self, company_id: UUID, product_id: UUID | None = None) -> list[Product]:
        stmt = select(Product).where(Product.company_id == company_id, Product.deleted_at.is_(None))
        if product_id:
            stmt = stmt.where(Product.id == product_id)
        return list(self.db.scalars(stmt).all())

    def get_customers(self, company_id: UUID) -> list[Customer]:
        stmt = select(Customer).where(Customer.company_id == company_id, Customer.deleted_at.is_(None))
        return list(self.db.scalars(stmt).all())
