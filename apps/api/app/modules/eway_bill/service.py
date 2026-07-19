from datetime import datetime, timedelta, UTC
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.db.models.customer import Customer
from app.modules.invoices.models import Invoice
from app.modules.eway_bill.repository import EwayBillRepository
from app.modules.eway_bill.schemas import (
    EwayBillInput,
    EwayBillCancelInput,
    EwayBillResponse,
    EwayBillListResponse,
    PaginationMeta,
)


class EwayBillService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = EwayBillRepository(db)

    def _compute_validity_hours(self, distance_km: float) -> int:
        """E-Way bill validity as per GST rules: 1 day per 200 km (or part thereof)."""
        if distance_km <= 0:
            return 24
        days = max(1, -(-int(distance_km) // 200))  # Ceiling division
        return days * 24

    def _generate_eway_number(self, company_id: UUID) -> str:
        """Generate a sequential E-Way bill number."""
        count = self.repository.count_by_company(company_id)
        return f"EWB-{count + 1:06d}"

    def _format_response(self, eway_bill) -> EwayBillResponse:
        invoice = self.db.get(Invoice, eway_bill.invoice_id)
        invoice_number = invoice.invoice_number if invoice else None
        customer_name = None
        if invoice:
            customer = self.db.get(Customer, invoice.customer_id)
            customer_name = customer.name if customer else None

        return EwayBillResponse(
            id=eway_bill.id,
            companyId=eway_bill.company_id,
            invoiceId=eway_bill.invoice_id,
            invoiceNumber=invoice_number,
            customerName=customer_name,
            ewayBillNumber=eway_bill.eway_bill_number,
            status=eway_bill.status,
            vehicleNumber=eway_bill.vehicle_number,
            transporterName=eway_bill.transporter_name,
            transporterId=eway_bill.transporter_id,
            distanceKm=float(eway_bill.distance_km),
            generatedAt=eway_bill.generated_at,
            validUntil=eway_bill.valid_until,
            cancelledAt=eway_bill.cancelled_at,
            cancelReason=eway_bill.cancel_reason,
            createdAt=eway_bill.created_at,
            updatedAt=eway_bill.updated_at,
        )

    def list_eway_bills(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        status_filter: str | None = None,
        search: str | None = None,
    ) -> EwayBillListResponse:
        results = self.repository.list_by_company(company_id, page, limit, status_filter, search)
        total = self.repository.count_by_company(company_id, status_filter, search)
        data = [self._format_response(r) for r in results]
        return EwayBillListResponse(
            data=data,
            meta=PaginationMeta(page=page, limit=limit, total=total),
        )

    def get_eway_bill(self, company_id: UUID, eway_bill_id: UUID) -> EwayBillResponse:
        eway_bill = self.repository.get_by_company_and_id(company_id, eway_bill_id)
        if not eway_bill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "E-Way Bill not found."},
            )
        return self._format_response(eway_bill)

    def create_eway_bill(self, company_id: UUID, payload: EwayBillInput) -> EwayBillResponse:
        # Validate invoice exists and is finalized
        invoice = self.db.query(Invoice).filter(
            Invoice.id == payload.invoice_id,
            Invoice.company_id == company_id,
            Invoice.deleted_at.is_(None),
        ).first()

        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."},
            )

        if invoice.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot generate E-Way Bill for a draft invoice."},
            )

        # Check if an active E-Way Bill already exists for this invoice
        existing = self.repository.get_by_invoice(company_id, invoice.id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "An active E-Way Bill already exists for this invoice."},
            )

        # E-Way Bill is only required when invoice total > ₹50,000
        if float(invoice.total_amount) <= 50000:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "VALIDATION_ERROR",
                    "message": "E-Way Bill is required only for invoices exceeding ₹50,000. "
                               f"Invoice total is ₹{float(invoice.total_amount):.2f}.",
                },
            )

        now = datetime.now(UTC)
        validity_hours = self._compute_validity_hours(payload.distance_km)
        valid_until = now + timedelta(hours=validity_hours)
        eway_number = self._generate_eway_number(company_id)

        eway_bill = self.repository.create(
            company_id=company_id,
            invoice_id=payload.invoice_id,
            eway_bill_number=eway_number,
            status="generated",
            vehicle_number=payload.vehicle_number.upper().strip(),
            transporter_name=payload.transporter_name,
            transporter_id=payload.transporter_id,
            distance_km=payload.distance_km,
            generated_at=now,
            valid_until=valid_until,
        )
        self.db.commit()
        return self._format_response(eway_bill)

    def cancel_eway_bill(
        self, company_id: UUID, eway_bill_id: UUID, payload: EwayBillCancelInput
    ) -> EwayBillResponse:
        eway_bill = self.repository.get_by_company_and_id(company_id, eway_bill_id)
        if not eway_bill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "E-Way Bill not found."},
            )

        if eway_bill.status == "cancelled":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "E-Way Bill is already cancelled."},
            )

        # GST rule: can only cancel within 24 hours of generation
        hours_since = (datetime.now(UTC) - eway_bill.generated_at).total_seconds() / 3600
        if hours_since > 24:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "VALIDATION_ERROR",
                    "message": "E-Way Bill can only be cancelled within 24 hours of generation.",
                },
            )

        eway_bill.status = "cancelled"
        eway_bill.cancelled_at = datetime.now(UTC)
        eway_bill.cancel_reason = payload.reason
        self.db.commit()
        return self._format_response(eway_bill)

    def update_vehicle(
        self, company_id: UUID, eway_bill_id: UUID, vehicle_number: str
    ) -> EwayBillResponse:
        eway_bill = self.repository.get_by_company_and_id(company_id, eway_bill_id)
        if not eway_bill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "E-Way Bill not found."},
            )

        if eway_bill.status == "cancelled":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot update a cancelled E-Way Bill."},
            )

        eway_bill.vehicle_number = vehicle_number.upper().strip()
        self.db.commit()
        return self._format_response(eway_bill)
