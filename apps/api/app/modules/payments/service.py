from datetime import datetime, UTC
from uuid import UUID, uuid4
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.db.models.customer import Customer
from app.modules.invoices.models import Invoice
from app.modules.payments.repository import PaymentRepository
from app.modules.payments.schemas import PaymentInput, PaymentResponse
from app.modules.payments.models import Payment
from app.modules.khata.repository import KhataRepository
from app.modules.credit_notes.models import CreditNote

class PaymentService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = PaymentRepository(db)
        self.khata_repository = KhataRepository(db)

    def get_invoice_outstanding(self, company_id: UUID, invoice_id: UUID) -> float:
        invoice = self.db.query(Invoice).filter(
            Invoice.id == invoice_id,
            Invoice.company_id == company_id,
            Invoice.deleted_at.is_(None)
        ).first()
        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."}
            )
        
        total_amount = float(invoice.total_amount)
        # Sum payments
        total_payments = self.repository.get_total_by_invoice(company_id, invoice_id)
        
        # Sum credit notes applied to this invoice
        # Wait, we need to query the sum of applied amounts from credit_notes or khata_entries
        # Let's sum khata_entries of type 'credit_note_applied' for this invoice
        from app.modules.khata.models import KhataEntry
        stmt = self.db.query(KhataEntry.amount).filter(
            KhataEntry.company_id == company_id,
            KhataEntry.reference_type == "invoice",
            KhataEntry.reference_id == invoice_id,
            KhataEntry.entry_type == "credit_note_applied"
        )
        applied_credits = sum(float(row[0]) for row in stmt.all())  # Positive for debit adjustment
        
        # Outstanding is invoice_total - payments - applied_credits
        # Note: credit_note_applied is a debit (+) on Khata, reducing the customer's credit balance.
        # But for the invoice, it acts as a payment, so it reduces the outstanding balance.
        outstanding = total_amount - total_payments - applied_credits
        return max(0.0, outstanding)

    def create_payment(self, company_id: UUID, payload: PaymentInput) -> PaymentResponse:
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
                detail={"code": "VALIDATION_ERROR", "message": "Cannot pay a draft invoice."}
            )

        outstanding = self.get_invoice_outstanding(company_id, invoice.id)
        
        if outstanding <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Invoice is already fully paid."}
            )

        payment_amount = payload.amount
        excess_amount = 0.0

        if payment_amount > outstanding:
            # Overpayment flow
            invoice_payment = outstanding
            excess_amount = payment_amount - outstanding
        else:
            invoice_payment = payment_amount

        # 1. Create Payment Record
        payment = self.repository.create(
            company_id=company_id,
            invoice_id=invoice.id,
            amount=invoice_payment,
            payment_date=payload.paymentDate,
            payment_method=payload.paymentMethod,
            reference_no=payload.referenceNo
        )

        # 2. Update Invoice Status
        new_total_payments = self.repository.get_total_by_invoice(company_id, invoice.id)
        # Check if fully paid (or close due to float precision)
        from app.modules.khata.models import KhataEntry
        stmt = self.db.query(KhataEntry.amount).filter(
            KhataEntry.company_id == company_id,
            KhataEntry.reference_type == "invoice",
            KhataEntry.reference_id == invoice.id,
            KhataEntry.entry_type == "credit_note_applied"
        )
        applied_credits = sum(float(row[0]) for row in stmt.all())

        if abs((float(invoice.total_amount) - new_total_payments - applied_credits)) < 0.01:
            invoice.status = "paid"
        else:
            invoice.status = "partially_paid"

        # 3. Create Khata Entry for Invoice Payment
        self.khata_repository.create_entry(
            company_id=company_id,
            customer_id=invoice.customer_id,
            entry_type="payment",
            amount=-invoice_payment,  # Credit
            entry_date=payload.paymentDate,
            reference_type="payment",
            reference_id=payment.id,
            notes=f"Payment for invoice {invoice.invoice_number or 'N/A'}"
        )

        # 4. Handle Overpayment Credit Note
        if excess_amount > 0:
            # Get next credit note number
            from app.modules.credit_notes.repository import CreditNoteRepository
            cn_repo = CreditNoteRepository(self.db)
            cn_number = cn_repo.get_next_number(company_id)

            credit_note = CreditNote(
                company_id=company_id,
                customer_id=invoice.customer_id,
                invoice_id=invoice.id,
                credit_note_number=cn_number,
                credit_note_date=payload.paymentDate,
                type="overpayment",
                status="open",
                total_amount=excess_amount,
                applied_amount=0.00,
                balance_amount=excess_amount,
                notes=f"Overpayment on invoice {invoice.invoice_number or 'N/A'}"
            )
            self.db.add(credit_note)
            self.db.flush()

            # Create Khata entry for Overpayment Credit Note
            self.khata_repository.create_entry(
                company_id=company_id,
                customer_id=invoice.customer_id,
                entry_type="credit_note",
                amount=-excess_amount,  # Credit
                entry_date=payload.paymentDate,
                reference_type="credit_note",
                reference_id=credit_note.id,
                notes=f"Overpayment Credit Note {cn_number}"
            )

        self.db.commit()
        return PaymentResponse.model_validate(payment)
