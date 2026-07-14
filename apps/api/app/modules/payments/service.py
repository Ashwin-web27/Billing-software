import uuid
from decimal import Decimal
from typing import Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import NotFoundException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.base import InvoiceStatus
from app.db.models.invoicing import Payment
from app.modules.invoices.repository import InvoiceRepository
from app.modules.payments.repository import PaymentRepository
from app.modules.payments.schemas import PaymentCreate, PaymentUpdate
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)


class PaymentService(BaseService[Payment, PaymentRepository]):
    """
    Service layer for Payment operations.

    Records payments against invoices, updates invoice amount_paid,
    balance_due, and payment status (PAID / PARTIALLY_PAID).
    """

    def __init__(self, repository: PaymentRepository) -> None:
        super().__init__(repository)
        self.invoice_repo = InvoiceRepository()

    async def _update_invoice_payment_status(
        self, db: AsyncSession, invoice_id: uuid.UUID
    ) -> None:
        """
        Recalculate amount_paid and balance_due on the invoice,
        then update its payment status accordingly.
        """
        invoice = await self.invoice_repo.get_by_id(db, invoice_id)
        if not invoice:
            return

        total_paid = await self.repository.sum_by_invoice_id(db, invoice_id)

        invoice.amount_paid = total_paid
        invoice.balance_due = invoice.total_amount - total_paid

        # Update status based on payment
        if invoice.balance_due <= Decimal("0.00"):
            invoice.status = InvoiceStatus.PAID
            invoice.balance_due = Decimal("0.00")
        elif total_paid > Decimal("0.00"):
            invoice.status = InvoiceStatus.PARTIALLY_PAID
        # Otherwise, keep the current status (FINALIZED, OVERDUE, etc.)

        db.add(invoice)
        await db.flush()

    async def create_payment(
        self, db: AsyncSession, *, obj_in: PaymentCreate
    ) -> Payment:
        """
        Record a payment against an invoice.
        Validates that the invoice exists, is not in DRAFT status,
        and that the payment doesn't exceed the balance_due.
        """
        invoice = await self.invoice_repo.get_by_id(db, obj_in.invoice_id)
        if not invoice:
            raise NotFoundException("Invoice not found.")

        if invoice.status == InvoiceStatus.DRAFT:
            raise ValidationException(
                "Cannot record payments against a DRAFT invoice. Finalize it first."
            )

        if invoice.status == InvoiceStatus.PAID:
            raise ValidationException(
                "Invoice is already fully paid."
            )

        # Validate payment amount against remaining balance
        if obj_in.amount > invoice.balance_due:
            raise ValidationException(
                f"Payment amount ({obj_in.amount}) exceeds the remaining "
                f"balance due ({invoice.balance_due})."
            )

        payment = Payment(
            invoice_id=obj_in.invoice_id,
            amount=obj_in.amount,
            payment_date=obj_in.payment_date,
            method=obj_in.method,
            reference_number=obj_in.reference_number,
            notes=obj_in.notes,
        )

        created = await self.repository.create(db, obj_in=payment)

        # Update invoice payment status
        await self._update_invoice_payment_status(db, obj_in.invoice_id)

        logger.info(
            "payment_created",
            payment_id=str(created.id),
            invoice_id=str(obj_in.invoice_id),
            amount=str(obj_in.amount),
        )
        return created

    async def update_payment(
        self, db: AsyncSession, *, db_obj: Payment, obj_in: PaymentUpdate
    ) -> Payment:
        """
        Update a payment record and recalculate invoice totals.
        """
        update_data = obj_in.model_dump(exclude_unset=True)
        updated = await self.repository.update(db, db_obj=db_obj, obj_in=update_data)

        # Recalculate invoice payment status
        await self._update_invoice_payment_status(db, db_obj.invoice_id)

        logger.info("payment_updated", payment_id=str(updated.id))
        return updated

    async def delete_payment(
        self, db: AsyncSession, *, id: uuid.UUID
    ) -> Payment:
        """
        Delete a payment record and recalculate invoice totals.
        """
        payment = await self.repository.get_by_id(db, id)
        if not payment:
            raise NotFoundException("Payment not found.")

        invoice_id = payment.invoice_id
        deleted = await self.repository.delete(db, id=id)

        # Recalculate invoice payment status
        await self._update_invoice_payment_status(db, invoice_id)

        logger.info("payment_deleted", payment_id=str(id))
        return deleted

    async def get_payments_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        invoice_id: Optional[uuid.UUID] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[Payment], int]:
        """Get filtered, paginated payment list."""
        items = await self.repository.get_paginated(
            db,
            skip=skip,
            limit=limit,
            invoice_id=invoice_id,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(
            db, invoice_id=invoice_id
        )
        return items, total
