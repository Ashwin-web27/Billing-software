from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.modules.tax_rates.repository import TaxRateRepository
from app.modules.tax_rates.schemas import TaxRateCreate, TaxRateResponse, TaxRateUpdate


class TaxRateService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = TaxRateRepository(db)

    def list_tax_rates(self, company_id: UUID) -> list[TaxRateResponse]:
        rates = self.repository.list_by_company(company_id)
        if not rates:
            default_rates = [
                {"name": "GST Exempt", "rate": 0.0},
                {"name": "GST 0.25%", "rate": 0.25},
                {"name": "GST 3%", "rate": 3.0},
                {"name": "GST 5%", "rate": 5.0},
                {"name": "GST 18%", "rate": 18.0},
                {"name": "GST 40%", "rate": 40.0},
            ]
            for dr in default_rates:
                self.repository.create(
                    company_id=company_id,
                    name=dr["name"],
                    rate=dr["rate"],
                )
            self.db.commit()
            rates = self.repository.list_by_company(company_id)
        return [TaxRateResponse.model_validate(r) for r in rates]

    def create_tax_rate(self, company_id: UUID, payload: TaxRateCreate) -> TaxRateResponse:
        rate = self.repository.create(
            company_id=company_id,
            name=payload.name,
            rate=payload.rate,
        )
        self.db.commit()
        return TaxRateResponse.model_validate(rate)

    def update_tax_rate(self, company_id: UUID, rate_id: UUID, payload: TaxRateUpdate) -> TaxRateResponse:
        rate = self.repository.get_by_id(rate_id)
        if not rate or rate.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Tax rate not found"},
            )
        updated = self.repository.update(
            tax_rate=rate,
            name=payload.name,
            rate=payload.rate,
            is_active=payload.is_active,
        )
        self.db.commit()
        return TaxRateResponse.model_validate(updated)
