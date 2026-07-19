from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.eway_bill.schemas import (
    EwayBillInput,
    EwayBillCancelInput,
    EwayBillResponse,
    EwayBillListResponse,
)
from app.modules.eway_bill.service import EwayBillService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/eway-bills",
    tags=["E-Way Bill"],
    dependencies=[require_permission("invoices")]  # Invoices permission covers E-Way Bill operations
)


@router.get("", response_model=EwayBillListResponse)
def list_eway_bills(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> EwayBillListResponse:
    return EwayBillService(db).list_eway_bills(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        status_filter=status,
        search=search,
    )


@router.get("/{id}", response_model=EwayBillResponse)
def get_eway_bill(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> EwayBillResponse:
    return EwayBillService(db).get_eway_bill(current_user.company_id, id)


@router.post("", response_model=EwayBillResponse, status_code=status.HTTP_201_CREATED)
def create_eway_bill(
    payload: EwayBillInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> EwayBillResponse:
    return EwayBillService(db).create_eway_bill(current_user.company_id, payload)


@router.post("/{id}/cancel", response_model=EwayBillResponse)
def cancel_eway_bill(
    id: UUID,
    payload: EwayBillCancelInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> EwayBillResponse:
    return EwayBillService(db).cancel_eway_bill(current_user.company_id, id, payload)


@router.put("/{id}/vehicle", response_model=EwayBillResponse)
def update_vehicle(
    id: UUID,
    vehicle_number: str = Query(..., alias="vehicleNumber", max_length=20),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> EwayBillResponse:
    return EwayBillService(db).update_vehicle(current_user.company_id, id, vehicle_number)
