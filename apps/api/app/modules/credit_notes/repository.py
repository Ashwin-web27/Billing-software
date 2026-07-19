from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func, extract
from sqlalchemy.orm import Session
from app.modules.credit_notes.models import CreditNote

class CreditNoteRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_next_number(self, company_id: UUID) -> str:
        current_year = datetime.now().year
        stmt = select(func.count(CreditNote.id)).where(
            CreditNote.company_id == company_id,
            extract('year', CreditNote.credit_note_date) == current_year
        )
        count = self.db.scalar(stmt) or 0
        return f"CN-{current_year}-{count + 1:04d}"

    def create(
        self,
        company_id: UUID,
        customer_id: UUID,
        invoice_id: UUID | None,
        invoice_return_id: UUID | None,
        credit_note_number: str,
        credit_note_date: datetime,
        type: str,
        total_amount: float,
        notes: str | None = None
    ) -> CreditNote:
        credit_note = CreditNote(
            company_id=company_id,
            customer_id=customer_id,
            invoice_id=invoice_id,
            invoice_return_id=invoice_return_id,
            credit_note_number=credit_note_number,
            credit_note_date=credit_note_date,
            type=type,
            status="open",
            total_amount=total_amount,
            applied_amount=0.00,
            balance_amount=total_amount,
            notes=notes
        )
        self.db.add(credit_note)
        self.db.flush()
        return credit_note

    def get_by_id(self, company_id: UUID, credit_note_id: UUID) -> CreditNote | None:
        stmt = select(CreditNote).where(
            CreditNote.id == credit_note_id,
            CreditNote.company_id == company_id
        )
        return self.db.scalar(stmt)

    def list_by_company(self, company_id: UUID) -> list[CreditNote]:
        stmt = select(CreditNote).where(
            CreditNote.company_id == company_id
        ).order_by(CreditNote.created_at.desc())
        return list(self.db.scalars(stmt).all())
