from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func, extract
from sqlalchemy.orm import Session
from app.modules.invoice_returns.models import InvoiceReturn, InvoiceReturnItem

class InvoiceReturnRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_next_number(self, company_id: UUID) -> str:
        current_year = datetime.now().year
        stmt = select(func.count(InvoiceReturn.id)).where(
            InvoiceReturn.company_id == company_id,
            extract('year', InvoiceReturn.return_date) == current_year
        )
        count = self.db.scalar(stmt) or 0
        return f"RET-{current_year}-{count + 1:04d}"

    def create(
        self,
        company_id: UUID,
        invoice_id: UUID,
        return_number: str,
        return_date: datetime,
        return_type: str,
        subtotal: float,
        cgst: float,
        sgst: float,
        igst: float,
        total_amount: float,
        notes: str | None = None
    ) -> InvoiceReturn:
        ret = InvoiceReturn(
            company_id=company_id,
            invoice_id=invoice_id,
            return_number=return_number,
            return_date=return_date,
            return_type=return_type,
            subtotal=subtotal,
            cgst=cgst,
            sgst=sgst,
            igst=igst,
            total_amount=total_amount,
            notes=notes
        )
        self.db.add(ret)
        self.db.flush()
        return ret

    def get_by_id(self, company_id: UUID, return_id: UUID) -> InvoiceReturn | None:
        stmt = select(InvoiceReturn).where(
            InvoiceReturn.id == return_id,
            InvoiceReturn.company_id == company_id
        )
        return self.db.scalar(stmt)

    def list_by_company(self, company_id: UUID) -> list[InvoiceReturn]:
        stmt = select(InvoiceReturn).where(
            InvoiceReturn.company_id == company_id
        ).order_by(InvoiceReturn.created_at.desc())
        return list(self.db.scalars(stmt).all())

    def list_by_invoice(self, company_id: UUID, invoice_id: UUID) -> list[InvoiceReturn]:
        stmt = select(InvoiceReturn).where(
            InvoiceReturn.company_id == company_id,
            InvoiceReturn.invoice_id == invoice_id
        ).order_by(InvoiceReturn.created_at.desc())
        return list(self.db.scalars(stmt).all())
