from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.company.schemas import CompanyResponse, CompanyUpdate
from app.modules.company.service import CompanyService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/company",
    tags=["Company & Tax Config"],
    dependencies=[require_permission("settings")]
)


@router.get("", response_model=CompanyResponse)
def get_company_profile(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> CompanyResponse:
    return CompanyService(db).get_company_profile(current_user.company_id)


@router.put("", response_model=CompanyResponse)
def update_company_profile(
    payload: CompanyUpdate,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> CompanyResponse:
    return CompanyService(db).update_company_profile(current_user.company_id, payload)
