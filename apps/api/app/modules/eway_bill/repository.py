from uuid import UUID
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session

from app.modules.eway_bill.models import EwayBill


class EwayBillRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_by_company(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        status: str | None = None,
        search: str | None = None,
    ) -> list[EwayBill]:
        stmt = (
            select(EwayBill)
            .where(
                EwayBill.company_id == company_id,
                EwayBill.deleted_at.is_(None),
            )
        )
        if status:
            stmt = stmt.where(EwayBill.status == status.lower())
        if search:
            pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    EwayBill.eway_bill_number.ilike(pattern),
                    EwayBill.vehicle_number.ilike(pattern),
                    EwayBill.transporter_name.ilike(pattern),
                )
            )
        offset = (page - 1) * limit
        stmt = stmt.order_by(EwayBill.created_at.desc()).offset(offset).limit(limit)
        return list(self.db.scalars(stmt).all())

    def count_by_company(
        self,
        company_id: UUID,
        status: str | None = None,
        search: str | None = None,
    ) -> int:
        stmt = (
            select(func.count(EwayBill.id))
            .where(
                EwayBill.company_id == company_id,
                EwayBill.deleted_at.is_(None),
            )
        )
        if status:
            stmt = stmt.where(EwayBill.status == status.lower())
        if search:
            pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    EwayBill.eway_bill_number.ilike(pattern),
                    EwayBill.vehicle_number.ilike(pattern),
                    EwayBill.transporter_name.ilike(pattern),
                )
            )
        return self.db.scalar(stmt) or 0

    def get_by_company_and_id(self, company_id: UUID, eway_bill_id: UUID) -> EwayBill | None:
        stmt = (
            select(EwayBill)
            .where(
                EwayBill.id == eway_bill_id,
                EwayBill.company_id == company_id,
                EwayBill.deleted_at.is_(None),
            )
        )
        return self.db.scalar(stmt)

    def get_by_invoice(self, company_id: UUID, invoice_id: UUID) -> EwayBill | None:
        stmt = (
            select(EwayBill)
            .where(
                EwayBill.invoice_id == invoice_id,
                EwayBill.company_id == company_id,
                EwayBill.deleted_at.is_(None),
                EwayBill.status != "cancelled",
            )
        )
        return self.db.scalar(stmt)

    def create(self, **kwargs) -> EwayBill:
        eway_bill = EwayBill(**kwargs)
        self.db.add(eway_bill)
        self.db.flush()
        return eway_bill
