from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func, extract
from sqlalchemy.orm import Session
from app.modules.debit_notes.models import DebitNote

class DebitNoteRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_next_number(self, company_id: UUID) -> str:
        current_year = datetime.now().year
        stmt = select(func.count(DebitNote.id)).where(
            DebitNote.company_id == company_id,
            extract('year', DebitNote.debit_note_date) == current_year
        )
        count = self.db.scalar(stmt) or 0
        return f"DN-{current_year}-{count + 1:04d}"

    def create(
        self,
        company_id: UUID,
        customer_id: UUID,
        invoice_id: UUID | None,
        debit_note_number: str,
        debit_note_date: datetime,
        reason: str,
        subtotal: float,
        cgst: float,
        sgst: float,
        igst: float,
        total_amount: float,
        notes: str | None = None
    ) -> DebitNote:
        debit_note = DebitNote(
            company_id=company_id,
            customer_id=customer_id,
            invoice_id=invoice_id,
            debit_note_number=debit_note_number,
            debit_note_date=debit_note_date,
            reason=reason,
            subtotal=subtotal,
            cgst=cgst,
            sgst=sgst,
            igst=igst,
            total_amount=total_amount,
            notes=notes
        )
        self.db.add(debit_note)
        self.db.flush()
        return debit_note

    def get_by_id(self, company_id: UUID, debit_note_id: UUID) -> DebitNote | None:
        stmt = select(DebitNote).where(
            DebitNote.id == debit_note_id,
            DebitNote.company_id == company_id
        )
        return self.db.scalar(stmt)

    def list_by_company(self, company_id: UUID) -> list[DebitNote]:
        stmt = select(DebitNote).where(
            DebitNote.company_id == company_id
        ).order_by(DebitNote.created_at.desc())
        return list(self.db.scalars(stmt).all())
