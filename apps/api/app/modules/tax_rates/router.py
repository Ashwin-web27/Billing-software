from uuid import UUID
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.tax_rates.schemas import TaxRateCreate, TaxRateResponse, TaxRateUpdate
from app.modules.tax_rates.service import TaxRateService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/tax-rates",
    tags=["Company & Tax Config"],
    dependencies=[require_permission("settings")]
)


@router.get("", response_model=list[TaxRateResponse])
def list_tax_rates(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> list[TaxRateResponse]:
    return TaxRateService(db).list_tax_rates(current_user.company_id)


@router.post("", response_model=TaxRateResponse, status_code=status.HTTP_201_CREATED)
def create_tax_rate(
    payload: TaxRateCreate,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> TaxRateResponse:
    return TaxRateService(db).create_tax_rate(current_user.company_id, payload)


@router.put("/{id}", response_model=TaxRateResponse)
def update_tax_rate(
    id: UUID,
    payload: TaxRateUpdate,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> TaxRateResponse:
    return TaxRateService(db).update_tax_rate(current_user.company_id, id, payload)
