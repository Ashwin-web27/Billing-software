from uuid import UUID
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.db.models.tax_rate import TaxRate


class TaxRateRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_by_company(self, company_id: UUID) -> list[TaxRate]:
        stmt = (
            select(TaxRate)
            .where(TaxRate.company_id == company_id, TaxRate.deleted_at.is_(None))
            .order_by(TaxRate.rate.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_by_id(self, rate_id: UUID) -> TaxRate | None:
        stmt = select(TaxRate).where(TaxRate.id == rate_id, TaxRate.deleted_at.is_(None))
        return self.db.scalar(stmt)

    def create(self, company_id: UUID, name: str, rate: float) -> TaxRate:
        tax_rate = TaxRate(
            company_id=company_id,
            name=name,
            rate=rate,
            is_active=True,
        )
        self.db.add(tax_rate)
        self.db.flush()
        return tax_rate

    def update(self, tax_rate: TaxRate, name: str, rate: float, is_active: bool) -> TaxRate:
        tax_rate.name = name
        tax_rate.rate = rate
        tax_rate.is_active = is_active
        self.db.flush()
        return tax_rate
