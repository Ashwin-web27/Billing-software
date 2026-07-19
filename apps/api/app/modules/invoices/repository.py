from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session, joinedload
from app.db.models.customer import Customer
from app.db.models.product import Product
from app.modules.invoices.models import Invoice, InvoiceItem


class InvoiceRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_by_company(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        status: str | None = None,
        search: str | None = None
    ) -> list[Invoice]:
        stmt = (
            select(Invoice)
            .join(Customer, Invoice.customer_id == Customer.id)
            .options(joinedload(Invoice.items).joinedload(InvoiceItem.product))
            .where(
                Invoice.company_id == company_id,
                Invoice.deleted_at.is_(None)
            )
        )

        if status:
            stmt = stmt.where(Invoice.status == status.lower())

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Invoice.invoice_number.ilike(search_pattern),
                    Customer.name.ilike(search_pattern)
                )
            )

        offset = (page - 1) * limit
        stmt = stmt.order_by(Invoice.created_at.desc()).offset(offset).limit(limit)
        return list(self.db.scalars(stmt).unique().all())

    def count_by_company(
        self,
        company_id: UUID,
        status: str | None = None,
        search: str | None = None
    ) -> int:
        stmt = (
            select(func.count(Invoice.id))
            .join(Customer, Invoice.customer_id == Customer.id)
            .where(
                Invoice.company_id == company_id,
                Invoice.deleted_at.is_(None)
            )
        )

        if status:
            stmt = stmt.where(Invoice.status == status.lower())

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Invoice.invoice_number.ilike(search_pattern),
                    Customer.name.ilike(search_pattern)
                )
            )

        return self.db.scalar(stmt) or 0

    def get_by_company_and_id(self, company_id: UUID, invoice_id: UUID) -> Invoice | None:
        stmt = (
            select(Invoice)
            .options(joinedload(Invoice.items).joinedload(InvoiceItem.product))
            .where(
                Invoice.id == invoice_id,
                Invoice.company_id == company_id,
                Invoice.deleted_at.is_(None)
            )
        )
        return self.db.scalar(stmt)

    def get_customer_finalized_total(self, company_id: UUID, customer_id: UUID) -> float:
        # Sum total_amount of all finalized/unpaid/paid invoices for the customer
        stmt = select(func.coalesce(func.sum(Invoice.total_amount), 0.0)).where(
            Invoice.company_id == company_id,
            Invoice.customer_id == customer_id,
            Invoice.status != "draft",
            Invoice.deleted_at.is_(None)
        )
        return float(self.db.scalar(stmt) or 0.0)

    def get_next_invoice_number(self, company_id: UUID, date_val: datetime) -> str:
        current_year = date_val.year
        stmt = select(func.count(Invoice.id)).where(
            Invoice.company_id == company_id,
            func.extract('year', Invoice.invoice_date) == current_year,
            Invoice.status != "draft",
            Invoice.deleted_at.is_(None)
        )
        count = self.db.scalar(stmt) or 0
        return f"INV-{current_year}-{count + 1:04d}"

    def create_invoice(
        self,
        company_id: UUID,
        customer_id: UUID,
        invoice_date: datetime,
        due_date: datetime,
        place_of_supply: str,
        notes: str | None,
        items: list[dict],
        subtotal: float,
        discount: float,
        cgst: float,
        sgst: float,
        igst: float,
        total_amount: float,
        quotation_id: UUID | None = None
    ) -> Invoice:
        invoice = Invoice(
            company_id=company_id,
            customer_id=customer_id,
            quotation_id=quotation_id,
            invoice_number=None,
            invoice_date=invoice_date,
            due_date=due_date,
            status="draft",
            place_of_supply=place_of_supply,
            notes=notes,
            subtotal=subtotal,
            discount=discount,
            cgst=cgst,
            sgst=sgst,
            igst=igst,
            total_amount=total_amount
        )
        self.db.add(invoice)
        self.db.flush()

        for item in items:
            inv_item = InvoiceItem(
                company_id=company_id,
                invoice_id=invoice.id,
                product_id=item["product_id"],
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                discount=item.get("discount", 0.0),
                gst_rate=item["gst_rate"],
                tax_amount=item["tax_amount"],
                total=item["total"]
            )
            self.db.add(inv_item)

        self.db.flush()
        return invoice

    def update_invoice(
        self,
        invoice: Invoice,
        customer_id: UUID,
        invoice_date: datetime,
        due_date: datetime,
        place_of_supply: str,
        notes: str | None,
        items: list[dict],
        subtotal: float,
        discount: float,
        cgst: float,
        sgst: float,
        igst: float,
        total_amount: float
    ) -> Invoice:
        invoice.customer_id = customer_id
        invoice.invoice_date = invoice_date
        invoice.due_date = due_date
        invoice.place_of_supply = place_of_supply
        invoice.notes = notes
        invoice.subtotal = subtotal
        invoice.discount = discount
        invoice.cgst = cgst
        invoice.sgst = sgst
        invoice.igst = igst
        invoice.total_amount = total_amount

        # Delete existing items
        for item in invoice.items:
            self.db.delete(item)
        self.db.flush()

        # Add new items
        for item in items:
            inv_item = InvoiceItem(
                company_id=invoice.company_id,
                invoice_id=invoice.id,
                product_id=item["product_id"],
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                discount=item.get("discount", 0.0),
                gst_rate=item["gst_rate"],
                tax_amount=item["tax_amount"],
                total=item["total"]
            )
            self.db.add(inv_item)

        self.db.flush()
        return invoice

    def list_outstanding_by_company(self, company_id: UUID, page: int, limit: int) -> list[Invoice]:
        stmt = (
            select(Invoice)
            .join(Customer, Invoice.customer_id == Customer.id)
            .options(joinedload(Invoice.items).joinedload(InvoiceItem.product))
            .where(
                Invoice.company_id == company_id,
                Invoice.status.in_(["finalized", "partially_paid", "overdue"]),
                Invoice.deleted_at.is_(None)
            )
        )
        offset = (page - 1) * limit
        stmt = stmt.order_by(Invoice.due_date.asc()).offset(offset).limit(limit)
        return list(self.db.scalars(stmt).unique().all())

    def count_outstanding_by_company(self, company_id: UUID) -> int:
        stmt = (
            select(func.count(Invoice.id))
            .where(
                Invoice.company_id == company_id,
                Invoice.status.in_(["finalized", "partially_paid", "overdue"]),
                Invoice.deleted_at.is_(None)
            )
        )
        return self.db.scalar(stmt) or 0
