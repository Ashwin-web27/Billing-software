import logging
from datetime import datetime, UTC
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.db.models.vendor import Vendor
from app.modules.purchase_orders.models import PurchaseOrder
from app.modules.vendor_payments.repository import VendorPaymentRepository
from app.modules.vendor_ledger.repository import VendorLedgerRepository

logger = logging.getLogger(__name__)


class VendorPaymentService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = VendorPaymentRepository(db)
        self.ledger_repository = VendorLedgerRepository(db)

    def get_po_outstanding(self, company_id: UUID, purchase_order_id: UUID) -> float:
        po = self.db.query(PurchaseOrder).filter(
            PurchaseOrder.id == purchase_order_id,
            PurchaseOrder.company_id == company_id,
            PurchaseOrder.deleted_at.is_(None)
        ).first()
        if not po:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Purchase order not found."}
            )

        return float(po.remaining_amount)

    def create_payment(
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
    ) -> dict:
        # 1. Validate Purchase Order
        po = self.db.query(PurchaseOrder).filter(
            PurchaseOrder.id == purchase_order_id,
            PurchaseOrder.company_id == company_id,
            PurchaseOrder.deleted_at.is_(None)
        ).first()

        if not po:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Purchase order not found."}
            )

        if po.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot pay a draft purchase order."}
            )

        # 2. Validate Vendor
        vendor = self.db.query(Vendor).filter(
            Vendor.id == vendor_id,
            Vendor.company_id == company_id,
            Vendor.deleted_at.is_(None)
        ).first()

        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found."}
            )

        if po.vendor_id != vendor_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Vendor does not match the purchase order vendor."}
            )

        # 3. Validate Payment Amount
        if amount <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Payment amount must be greater than zero."}
            )

        outstanding = float(po.remaining_amount)

        if outstanding <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Purchase order is already fully paid."}
            )

        if amount > outstanding:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": f"Payment amount ₹{amount:.2f} exceeds outstanding balance ₹{outstanding:.2f}."}
            )

        # 4. Create Vendor Payment Record
        payment = self.repository.create(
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

        # 5. Update Purchase Order Payables
        po.paid_amount = float(po.paid_amount) + amount
        po.remaining_amount = float(po.outstanding_amount) - float(po.paid_amount)

        # 6. Create Vendor Ledger CREDIT entry (reduces payable)
        self.ledger_repository.create_entry(
            company_id=company_id,
            vendor_id=vendor_id,
            entry_type="payment",
            amount=-amount,  # Credit (negative) — reduces payable
            running_balance=self.ledger_repository.get_latest_running_balance(company_id, vendor_id) + (-amount),
            entry_date=payment_date,
            reference_type="payment",
            reference_id=payment.id,
            reference_number=reference_number,
            created_by=created_by
        )

        logger.info(
            f"[VENDOR PAYMENT RECORDED] Company: {company_id}, Vendor: {vendor_id}, "
            f"PO: {po.po_number}, Amount: ₹{amount:.2f}, "
            f"Remaining: ₹{float(po.remaining_amount):.2f}"
        )

        self.db.commit()
        return payment
