from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from app.modules.payments.models import Payment

class PaymentRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(
        self,
        company_id: UUID,
        invoice_id: UUID,
        amount: float,
        payment_date: datetime,
        payment_method: str,
        reference_no: str | None = None
    ) -> Payment:
        payment = Payment(
            company_id=company_id,
            invoice_id=invoice_id,
            amount=amount,
            payment_date=payment_date,
            payment_method=payment_method,
            reference_no=reference_no
        )
        self.db.add(payment)
        self.db.flush()
        return payment

    def list_by_invoice(self, company_id: UUID, invoice_id: UUID) -> list[Payment]:
        stmt = select(Payment).where(
            Payment.company_id == company_id,
            Payment.invoice_id == invoice_id
        ).order_by(Payment.payment_date.asc())
        return list(self.db.scalars(stmt).all())

    def get_total_by_invoice(self, company_id: UUID, invoice_id: UUID) -> float:
        stmt = select(func.sum(Payment.amount)).where(
            Payment.company_id == company_id,
            Payment.invoice_id == invoice_id
        )
        val = self.db.scalar(stmt)
        return float(val) if val is not None else 0.0
