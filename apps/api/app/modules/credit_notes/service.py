from datetime import datetime, UTC
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.credit_notes.repository import CreditNoteRepository
from app.modules.credit_notes.schemas import CreditNoteInput, ApplyCreditNoteInput, CreditNoteResponse
from app.modules.credit_notes.models import CreditNote
from app.modules.invoices.models import Invoice
from app.modules.khata.repository import KhataRepository
from app.modules.payments.service import PaymentService

class CreditNoteService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = CreditNoteRepository(db)
        self.khata_repository = KhataRepository(db)

    def create_manual(self, company_id: UUID, payload: CreditNoteInput) -> CreditNoteResponse:
        cn_number = self.repository.get_next_number(company_id)
        
        credit_note = self.repository.create(
            company_id=company_id,
            customer_id=payload.customerId,
            invoice_id=payload.invoiceId,
            invoice_return_id=None,
            credit_note_number=cn_number,
            credit_note_date=payload.creditNoteDate,
            type="manual",
            total_amount=payload.totalAmount,
            notes=payload.notes
        )

        # Create Khata ledger entry
        self.khata_repository.create_entry(
            company_id=company_id,
            customer_id=payload.customerId,
            entry_type="credit_note",
            amount=-payload.totalAmount,  # Credit (reduces customer's debt)
            entry_date=payload.creditNoteDate,
            reference_type="credit_note",
            reference_id=credit_note.id,
            notes=f"Manual Credit Note {cn_number}"
        )

        self.db.commit()
        return CreditNoteResponse.model_validate(credit_note)

    def apply_credit_note(
        self,
        company_id: UUID,
        credit_note_id: UUID,
        payload: ApplyCreditNoteInput
    ) -> CreditNoteResponse:
        credit_note = self.repository.get_by_id(company_id, credit_note_id)
        if not credit_note:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Credit note not found."}
            )

        if credit_note.status.lower() == "fully_applied":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Credit note is already fully applied."}
            )

        invoice = self.db.query(Invoice).filter(
            Invoice.id == payload.invoiceId,
            Invoice.company_id == company_id,
            Invoice.deleted_at.is_(None)
        ).first()

        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."}
            )

        if invoice.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot apply credit to a draft invoice."}
            )

        if invoice.customer_id != credit_note.customer_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Invoice customer does not match Credit Note customer."}
            )

        payment_service = PaymentService(self.db)
        outstanding = payment_service.get_invoice_outstanding(company_id, invoice.id)

        if outstanding <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Invoice is already fully paid."}
            )

        apply_amount = payload.amount
        if apply_amount > float(credit_note.balance_amount):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "VALIDATION_ERROR",
                    "message": f"Applied amount (₹{apply_amount:.2f}) cannot exceed Credit Note balance (₹{credit_note.balance_amount:.2f})."
                }
            )

        if apply_amount > outstanding:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "VALIDATION_ERROR",
                    "message": f"Applied amount (₹{apply_amount:.2f}) cannot exceed Invoice outstanding (₹{outstanding:.2f})."
                }
            )

        # 1. Update Credit Note Balances
        credit_note.applied_amount = float(credit_note.applied_amount) + apply_amount
        credit_note.balance_amount = float(credit_note.balance_amount) - apply_amount
        
        if abs(float(credit_note.balance_amount)) < 0.01:
            credit_note.status = "fully_applied"
        else:
            credit_note.status = "partially_applied"

        # 2. Update Invoice Status
        # Check if outstanding after applying this credit becomes 0
        new_outstanding = outstanding - apply_amount
        if new_outstanding < 0.01:
            invoice.status = "paid"
        else:
            invoice.status = "partially_paid"

        # 3. Create Khata Entries
        # Debit Khata for Credit Note Application (consumers the credit)
        self.khata_repository.create_entry(
            company_id=company_id,
            customer_id=credit_note.customer_id,
            entry_type="credit_note_applied",
            amount=apply_amount,  # Debit (increases ledger balance toward 0)
            entry_date=datetime.now(UTC),
            reference_type="credit_note",
            reference_id=credit_note.id,
            notes=f"Credit Note {credit_note.credit_note_number} applied to Invoice {invoice.invoice_number or 'N/A'}"
        )

        # Credit Khata for Invoice Payment (marks invoice as settled/reduced)
        self.khata_repository.create_entry(
            company_id=company_id,
            customer_id=invoice.customer_id,
            entry_type="payment",
            amount=-apply_amount,  # Credit
            entry_date=datetime.now(UTC),
            reference_type="invoice",
            reference_id=invoice.id,
            notes=f"Credit applied from Credit Note {credit_note.credit_note_number}"
        )

        self.db.commit()
        return CreditNoteResponse.model_validate(credit_note)
