from datetime import datetime
from uuid import UUID
from sqlalchemy import select, and_
from sqlalchemy.orm import Session, joinedload

from app.db.models.customer import Customer
from app.db.models.product import Product
from app.db.models.vendor import Vendor
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.purchase_orders.models import PurchaseOrder, POItem
from app.modules.gst.schemas import GSTFilters


class GSTRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_finalized_invoices(self, company_id: UUID, filters: GSTFilters) -> list[Invoice]:
        stmt = (
            select(Invoice)
            .options(joinedload(Invoice.items).joinedload(InvoiceItem.product))
            .where(
                Invoice.company_id == company_id,
                Invoice.status != "draft",
                Invoice.deleted_at.is_(None)
            )
        )
        if filters.start_date:
            stmt = stmt.where(Invoice.invoice_date >= filters.start_date)
        if filters.end_date:
            stmt = stmt.where(Invoice.invoice_date <= filters.end_date)
        
        stmt = stmt.order_by(Invoice.invoice_date.asc())
        return list(self.db.scalars(stmt).unique().all())

    def get_non_draft_purchase_orders(self, company_id: UUID, filters: GSTFilters) -> list[PurchaseOrder]:
        stmt = (
            select(PurchaseOrder)
            .options(joinedload(PurchaseOrder.items).joinedload(POItem.product))
            .where(
                PurchaseOrder.company_id == company_id,
                PurchaseOrder.status != "draft",
                PurchaseOrder.deleted_at.is_(None)
            )
        )
        if filters.start_date:
            stmt = stmt.where(PurchaseOrder.po_date >= filters.start_date)
        if filters.end_date:
            stmt = stmt.where(PurchaseOrder.po_date <= filters.end_date)

        stmt = stmt.order_by(PurchaseOrder.po_date.asc())
        return list(self.db.scalars(stmt).unique().all())
