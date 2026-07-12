import uuid
from datetime import date, timedelta
from decimal import Decimal
from typing import Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import NotFoundException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.base import EwayBillStatus, InvoiceStatus
from app.db.models.invoicing import EWayBill
from app.modules.eway_bill.repository import EWayBillRepository
from app.modules.invoices.repository import InvoiceRepository
from app.modules.eway_bill.schemas import EWayBillCreate, EWayBillUpdate
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)

# E-Way Bill validity in days based on distance
_EWB_VALIDITY_DAYS = 1  # Default validity for mock generation


class EWayBillService(BaseService[EWayBill, EWayBillRepository]):
    """
    Service layer for E-Way Bill operations.

    Provides mock generation with auto-generated EWB numbers.
    In production, this would integrate with the NIC E-Way Bill API.
    """

    def __init__(self, repository: EWayBillRepository) -> None:
        super().__init__(repository)
        self.invoice_repo = InvoiceRepository()

    async def _generate_mock_ewb_number(self) -> str:
        """Generate a mock 12-digit E-Way Bill number."""
        import random
        return f"{random.randint(100000000000, 999999999999)}"

    async def create_eway_bill(
        self, db: AsyncSession, *, obj_in: EWayBillCreate
    ) -> EWayBill:
        """
        Create an E-Way Bill record linked to an invoice.
        Only FINALIZED invoices can have E-Way Bills generated.
        Mock generates an EWB number and sets validity.
        """
        invoice = await self.invoice_repo.get_by_id(db, obj_in.invoice_id)
        if not invoice:
            raise NotFoundException("Invoice not found.")

        if invoice.status == InvoiceStatus.DRAFT:
            raise ValidationException(
                "Cannot generate E-Way Bill for a DRAFT invoice. Finalize it first."
            )

        # Check if invoice total meets threshold (₹50,000 for E-Way Bill)
        threshold = Decimal("50000.00")
        if invoice.total_amount < threshold:
            logger.warning(
                "eway_bill_below_threshold",
                invoice_id=str(invoice.id),
                total=str(invoice.total_amount),
            )

        # Mock E-Way Bill generation
        ewb_number = await self._generate_mock_ewb_number()
        generated_date = date.today()
        valid_until = generated_date + timedelta(days=_EWB_VALIDITY_DAYS)

        ewb = EWayBill(
            invoice_id=obj_in.invoice_id,
            ewb_number=ewb_number,
            generated_date=generated_date,
            valid_until=valid_until,
            status=EwayBillStatus.GENERATED,
            transporter_id=obj_in.transporter_id,
            transporter_name=obj_in.transporter_name,
            vehicle_number=obj_in.vehicle_number,
            distance_km=obj_in.distance_km,
            from_state=obj_in.from_state,
            to_state=obj_in.to_state,
            from_pincode=obj_in.from_pincode,
            to_pincode=obj_in.to_pincode,
        )

        created = await self.repository.create(db, obj_in=ewb)
        logger.info(
            "eway_bill_generated",
            ewb_id=str(created.id),
            ewb_number=ewb_number,
            invoice_id=str(obj_in.invoice_id),
        )
        return created

    async def update_eway_bill(
        self, db: AsyncSession, *, db_obj: EWayBill, obj_in: EWayBillUpdate
    ) -> EWayBill:
        """
        Update E-Way Bill details (transporter, vehicle, status).
        """
        if db_obj.status == EwayBillStatus.CANCELLED:
            raise ValidationException(
                "Cannot update a cancelled E-Way Bill."
            )

        update_data = obj_in.model_dump(exclude_unset=True)
        updated = await self.repository.update(db, db_obj=db_obj, obj_in=update_data)

        logger.info(
            "eway_bill_updated",
            ewb_id=str(updated.id),
            status=updated.status.value,
        )
        return updated

    async def delete_eway_bill(
        self, db: AsyncSession, *, id: uuid.UUID
    ) -> EWayBill:
        """Delete an E-Way Bill record."""
        ewb = await self.repository.get_by_id(db, id)
        if not ewb:
            raise NotFoundException("E-Way Bill not found.")

        deleted = await self.repository.delete(db, id=id)
        logger.info("eway_bill_deleted", ewb_id=str(id))
        return deleted

    async def get_eway_bills_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        invoice_id: Optional[uuid.UUID] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[EWayBill], int]:
        """Get filtered, paginated E-Way Bill list."""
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
