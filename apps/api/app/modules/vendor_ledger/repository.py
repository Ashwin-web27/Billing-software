from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from app.modules.vendor_ledger.models import VendorLedger

class VendorLedgerRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_balance_before(self, company_id: UUID, vendor_id: UUID, before_date: datetime) -> float:
        stmt = select(func.sum(VendorLedger.amount)).where(
            VendorLedger.company_id == company_id,
            VendorLedger.vendor_id == vendor_id,
            VendorLedger.entry_date < before_date
        )
        val = self.db.scalar(stmt)
        return float(val) if val is not None else 0.0

    def get_total_balance(self, company_id: UUID, vendor_id: UUID) -> float:
        stmt = select(func.sum(VendorLedger.amount)).where(
            VendorLedger.company_id == company_id,
            VendorLedger.vendor_id == vendor_id
        )
        val = self.db.scalar(stmt)
        return float(val) if val is not None else 0.0

    def get_latest_running_balance(self, company_id: UUID, vendor_id: UUID) -> float:
        stmt = select(VendorLedger.running_balance).where(
            VendorLedger.company_id == company_id,
            VendorLedger.vendor_id == vendor_id
        ).order_by(VendorLedger.entry_date.desc(), VendorLedger.created_at.desc()).limit(1)
        val = self.db.scalar(stmt)
        return float(val) if val is not None else 0.0

    def list_entries(
        self,
        company_id: UUID,
        vendor_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> list[VendorLedger]:
        stmt = select(VendorLedger).where(
            VendorLedger.company_id == company_id,
            VendorLedger.vendor_id == vendor_id
        )
        if start_date:
            stmt = stmt.where(VendorLedger.entry_date >= start_date)
        if end_date:
            stmt = stmt.where(VendorLedger.entry_date <= end_date)
        
        stmt = stmt.order_by(VendorLedger.created_at.asc())
        return list(self.db.scalars(stmt).all())

    def create_entry(
        self,
        company_id: UUID,
        vendor_id: UUID,
        entry_type: str,
        amount: float,
        running_balance: float,
        entry_date: datetime,
        reference_type: str | None = None,
        reference_id: UUID | None = None,
        reference_number: str | None = None,
        created_by: UUID | None = None
    ) -> VendorLedger:
        entry = VendorLedger(
            company_id=company_id,
            vendor_id=vendor_id,
            entry_type=entry_type,
            amount=amount,
            running_balance=running_balance,
            entry_date=entry_date,
            reference_type=reference_type,
            reference_id=reference_id,
            reference_number=reference_number,
            created_by=created_by
        )
        self.db.add(entry)
        self.db.flush()
        return entry
