from datetime import UTC, datetime
from uuid import UUID
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session, joinedload
from app.db.models.customer import Customer
from app.db.models.product import Product
from app.modules.quotations.models import Quotation, QuotationItem


class QuotationRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_by_company(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        status: str | None = None,
        search: str | None = None
    ) -> list[Quotation]:
        stmt = (
            select(Quotation)
            .join(Customer, Quotation.customer_id == Customer.id)
            .options(joinedload(Quotation.items).joinedload(QuotationItem.product))
            .where(
                Quotation.company_id == company_id,
                Quotation.deleted_at.is_(None)
            )
        )

        if status:
            stmt = stmt.where(Quotation.status == status.lower())

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Quotation.quotation_number.ilike(search_pattern),
                    Customer.name.ilike(search_pattern)
                )
            )

        offset = (page - 1) * limit
        stmt = stmt.order_by(Quotation.created_at.desc()).offset(offset).limit(limit)
        return list(self.db.scalars(stmt).unique().all())

    def count_by_company(
        self,
        company_id: UUID,
        status: str | None = None,
        search: str | None = None
    ) -> int:
        stmt = (
            select(func.count(Quotation.id))
            .join(Customer, Quotation.customer_id == Customer.id)
            .where(
                Quotation.company_id == company_id,
                Quotation.deleted_at.is_(None)
            )
        )

        if status:
            stmt = stmt.where(Quotation.status == status.lower())

        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Quotation.quotation_number.ilike(search_pattern),
                    Customer.name.ilike(search_pattern)
                )
            )

        return self.db.scalar(stmt) or 0

    def get_by_company_and_id(self, company_id: UUID, quotation_id: UUID) -> Quotation | None:
        stmt = (
            select(Quotation)
            .options(joinedload(Quotation.items).joinedload(QuotationItem.product))
            .where(
                Quotation.id == quotation_id,
                Quotation.company_id == company_id,
                Quotation.deleted_at.is_(None)
            )
        )
        return self.db.scalar(stmt)

    def get_next_quotation_number(self, company_id: UUID) -> str:
        current_year = datetime.now().year
        stmt = select(func.count(Quotation.id)).where(
            Quotation.company_id == company_id,
            func.extract('year', Quotation.quotation_date) == current_year
        )
        count = self.db.scalar(stmt) or 0
        return f"QT-{current_year}-{count + 1:04d}"

    def create_quotation(
        self,
        company_id: UUID,
        customer_id: UUID,
        quotation_date: datetime,
        expiry_date: datetime | None,
        place_of_supply: str,
        notes: str | None,
        items: list[dict],
        subtotal: float,
        cgst: float,
        sgst: float,
        igst: float,
        total_amount: float
    ) -> Quotation:
        quotation_number = self.get_next_quotation_number(company_id)
        quotation = Quotation(
            company_id=company_id,
            customer_id=customer_id,
            quotation_number=quotation_number,
            quotation_date=quotation_date,
            expiry_date=expiry_date,
            subtotal=subtotal,
            cgst=cgst,
            sgst=sgst,
            igst=igst,
            total_amount=total_amount,
            place_of_supply=place_of_supply,
            status="draft",
            notes=notes
        )
        self.db.add(quotation)
        self.db.flush()

        for item in items:
            quotation_item = QuotationItem(
                company_id=company_id,
                quotation_id=quotation.id,
                product_id=item["product_id"],
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                discount=item["discount"],
                gst_rate=item["gst_rate"],
                tax_amount=item["tax_amount"],
                total=item["total"]
            )
            self.db.add(quotation_item)

        self.db.flush()
        return quotation

    def update_quotation(
        self,
        quotation: Quotation,
        customer_id: UUID,
        quotation_date: datetime,
        expiry_date: datetime | None,
        place_of_supply: str,
        notes: str | None,
        items: list[dict],
        subtotal: float,
        cgst: float,
        sgst: float,
        igst: float,
        total_amount: float
    ) -> Quotation:
        quotation.customer_id = customer_id
        quotation.quotation_date = quotation_date
        quotation.expiry_date = expiry_date
        quotation.place_of_supply = place_of_supply
        quotation.notes = notes
        quotation.subtotal = subtotal
        quotation.cgst = cgst
        quotation.sgst = sgst
        quotation.igst = igst
        quotation.total_amount = total_amount
        quotation.updated_at = datetime.now(UTC)

        # Delete existing line items
        for existing_item in quotation.items:
            self.db.delete(existing_item)

        # Add new line items
        quotation.items.clear()
        for item in items:
            quotation_item = QuotationItem(
                company_id=quotation.company_id,
                quotation_id=quotation.id,
                product_id=item["product_id"],
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                discount=item["discount"],
                gst_rate=item["gst_rate"],
                tax_amount=item["tax_amount"],
                total=item["total"]
            )
            self.db.add(quotation_item)

        self.db.flush()
        return quotation

    def delete_quotation(self, quotation: Quotation) -> None:
        quotation.deleted_at = datetime.now(UTC)
        self.db.flush()
