from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from app.modules.vendor_payments.models import VendorPayment

class VendorPaymentRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(
        self,
        company_id: UUID,
        purchase_order_id: UUID,
        vendor_id: UUID,
        amount: float,
        payment_date: datetime,
        payment_method: str,
        reference_number: str | None = None,
        remarks: str | None = None,
        created_by: UUID | None = None
    ) -> VendorPayment:
        payment = VendorPayment(
            company_id=company_id,
            purchase_order_id=purchase_order_id,
            vendor_id=vendor_id,
            amount=amount,
            payment_date=payment_date,
            payment_method=payment_method,
            reference_number=reference_number,
            remarks=remarks,
            created_by=created_by
        )
        self.db.add(payment)
        self.db.flush()
        return payment

    def list_by_purchase_order(self, company_id: UUID, purchase_order_id: UUID) -> list[VendorPayment]:
        stmt = select(VendorPayment).where(
            VendorPayment.company_id == company_id,
            VendorPayment.purchase_order_id == purchase_order_id
        ).order_by(VendorPayment.payment_date.asc())
        return list(self.db.scalars(stmt).all())

    def list_by_vendor(self, company_id: UUID, vendor_id: UUID) -> list[VendorPayment]:
        stmt = select(VendorPayment).where(
            VendorPayment.company_id == company_id,
            VendorPayment.vendor_id == vendor_id
        ).order_by(VendorPayment.payment_date.asc())
        return list(self.db.scalars(stmt).all())

    def get_total_by_purchase_order(self, company_id: UUID, purchase_order_id: UUID) -> float:
        stmt = select(func.sum(VendorPayment.amount)).where(
            VendorPayment.company_id == company_id,
            VendorPayment.purchase_order_id == purchase_order_id
        )
        val = self.db.scalar(stmt)
        return float(val) if val is not None else 0.0
