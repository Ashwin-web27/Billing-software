from datetime import datetime
from uuid import UUID
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from app.modules.khata.models import KhataEntry

class KhataRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_balance_before(self, company_id: UUID, customer_id: UUID, before_date: datetime) -> float:
        stmt = select(func.sum(KhataEntry.amount)).where(
            KhataEntry.company_id == company_id,
            KhataEntry.customer_id == customer_id,
            KhataEntry.entry_date < before_date
        )
        val = self.db.scalar(stmt)
        return float(val) if val is not None else 0.0

    def get_total_balance(self, company_id: UUID, customer_id: UUID) -> float:
        stmt = select(func.sum(KhataEntry.amount)).where(
            KhataEntry.company_id == company_id,
            KhataEntry.customer_id == customer_id
        )
        val = self.db.scalar(stmt)
        return float(val) if val is not None else 0.0

    def list_entries(
        self,
        company_id: UUID,
        customer_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> list[KhataEntry]:
        stmt = select(KhataEntry).where(
            KhataEntry.company_id == company_id,
            KhataEntry.customer_id == customer_id
        )
        if start_date:
            stmt = stmt.where(KhataEntry.entry_date >= start_date)
        if end_date:
            stmt = stmt.where(KhataEntry.entry_date <= end_date)
        
        stmt = stmt.order_by(KhataEntry.entry_date.asc(), KhataEntry.created_at.asc())
        return list(self.db.scalars(stmt).all())

    def create_entry(
        self,
        company_id: UUID,
        customer_id: UUID,
        entry_type: str,
        amount: float,
        entry_date: datetime,
        reference_type: str | None = None,
        reference_id: UUID | None = None,
        notes: str | None = None
    ) -> KhataEntry:
        entry = KhataEntry(
            company_id=company_id,
            customer_id=customer_id,
            entry_type=entry_type,
            amount=amount,
            entry_date=entry_date,
            reference_type=reference_type,
            reference_id=reference_id,
            notes=notes
        )
        self.db.add(entry)
        self.db.flush()
        return entry
