from datetime import UTC, datetime
from uuid import UUID
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session, joinedload
from app.db.models.vendor import Vendor
from app.db.models.product import Product
from app.modules.purchase_orders.models import PurchaseOrder, POItem
from app.modules.inventory.models import StockLedger


class PurchaseOrderRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_by_company(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        status: str | None = None,
        search: str | None = None
    ) -> list[PurchaseOrder]:
        stmt = (
            select(PurchaseOrder)
            .join(Vendor, PurchaseOrder.vendor_id == Vendor.id)
            .options(joinedload(PurchaseOrder.items).joinedload(POItem.product))
            .where(
                PurchaseOrder.company_id == company_id,
                PurchaseOrder.deleted_at.is_(None)
            )
        )

        if status:
            stmt = stmt.where(PurchaseOrder.status == status.lower())

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    PurchaseOrder.po_number.ilike(search_pattern),
                    Vendor.name.ilike(search_pattern)
                )
            )

        offset = (page - 1) * limit
        stmt = stmt.order_by(PurchaseOrder.created_at.desc()).offset(offset).limit(limit)
        return list(self.db.scalars(stmt).unique().all())

    def count_by_company(
        self,
        company_id: UUID,
        status: str | None = None,
        search: str | None = None
    ) -> int:
        stmt = (
            select(func.count(PurchaseOrder.id))
            .join(Vendor, PurchaseOrder.vendor_id == Vendor.id)
            .where(
                PurchaseOrder.company_id == company_id,
                PurchaseOrder.deleted_at.is_(None)
            )
        )

        if status:
            stmt = stmt.where(PurchaseOrder.status == status.lower())

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    PurchaseOrder.po_number.ilike(search_pattern),
                    Vendor.name.ilike(search_pattern)
                )
            )

        return self.db.scalar(stmt) or 0

    def get_by_company_and_id(self, company_id: UUID, po_id: UUID) -> PurchaseOrder | None:
        stmt = (
            select(PurchaseOrder)
            .options(joinedload(PurchaseOrder.items).joinedload(POItem.product))
            .where(
                PurchaseOrder.id == po_id,
                PurchaseOrder.company_id == company_id,
                PurchaseOrder.deleted_at.is_(None)
            )
        )
        return self.db.scalar(stmt)

    def get_next_po_number(self, company_id: UUID) -> str:
        current_year = datetime.now().year
        stmt = select(func.count(PurchaseOrder.id)).where(
            PurchaseOrder.company_id == company_id,
            func.extract('year', PurchaseOrder.po_date) == current_year
        )
        count = self.db.scalar(stmt) or 0
        return f"PO-{current_year}-{count + 1:04d}"

    def create_po(
        self,
        company_id: UUID,
        vendor_id: UUID,
        notes: str | None,
        items: list[dict],
        po_date: datetime
    ) -> PurchaseOrder:
        po_number = self.get_next_po_number(company_id)
        po = PurchaseOrder(
            company_id=company_id,
            vendor_id=vendor_id,
            po_number=po_number,
            po_date=po_date,
            status="draft",
            notes=notes,
            outstanding_amount=0.0,
            paid_amount=0.0,
            remaining_amount=0.0
        )
        self.db.add(po)
        self.db.flush()

        for item in items:
            po_item = POItem(
                company_id=company_id,
                purchase_order_id=po.id,
                product_id=item["product_id"],
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                gst_rate=item["gst_rate"],
                hsn_sac_code=item["hsn_sac_code"],
                quantity_received=0.0
            )
            self.db.add(po_item)
        
        self.db.flush()
        return po

    def update_po(
        self,
        po: PurchaseOrder,
        notes: str | None,
        items: list[dict]
    ) -> PurchaseOrder:
        po.notes = notes
        po.updated_at = datetime.now(UTC)

        # Delete existing line items
        for existing_item in po.items:
            self.db.delete(existing_item)
        
        # Add new line items
        po.items.clear()
        for item in items:
            po_item = POItem(
                company_id=po.company_id,
                purchase_order_id=po.id,
                product_id=item["product_id"],
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                gst_rate=item["gst_rate"],
                hsn_sac_code=item["hsn_sac_code"],
                quantity_received=0.0
            )
            self.db.add(po_item)

        self.db.flush()
        return po

    def delete_po(self, po: PurchaseOrder) -> None:
        po.deleted_at = datetime.now(UTC)
        self.db.flush()

    def get_receipt_history(self, company_id: UUID, po_id: UUID) -> list[any]:
        from app.db.models.user import User
        from app.db.models.product import Product
        stmt = (
            select(
                StockLedger.id,
                Product.name.label("product_name"),
                Product.sku.label("product_sku"),
                StockLedger.quantity_change.label("quantity_received"),
                func.coalesce(User.full_name, "System").label("received_by"),
                StockLedger.created_at.label("received_at"),
                StockLedger.reason
            )
            .join(Product, StockLedger.product_id == Product.id)
            .join(User, StockLedger.created_by == User.id, isouter=True)
            .where(
                StockLedger.company_id == company_id,
                StockLedger.reference_id == po_id,
                StockLedger.transaction_type == "purchase"
            )
            .order_by(StockLedger.created_at.desc())
        )
        return self.db.execute(stmt).all()
