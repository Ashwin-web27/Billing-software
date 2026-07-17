from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.vendors.schemas import VendorInput, VendorResponse, VendorListResponse
from app.modules.vendors.service import VendorService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/vendors",
    tags=["Vendors"],
    dependencies=[require_permission("vendors")]
)


@router.get("", response_model=VendorListResponse)
def list_vendors(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> VendorListResponse:
    return VendorService(db).list_vendors(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        search=search,
    )


@router.post("", response_model=VendorResponse, status_code=status.HTTP_201_CREATED)
def create_vendor(
    payload: VendorInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> VendorResponse:
    return VendorService(db).create_vendor(current_user.company_id, payload)


@router.get("/{id}", response_model=VendorResponse)
def get_vendor(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> VendorResponse:
    return VendorService(db).get_vendor(current_user.company_id, id)


@router.put("/{id}", response_model=VendorResponse)
def update_vendor(
    id: UUID,
    payload: VendorInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> VendorResponse:
    return VendorService(db).update_vendor(current_user.company_id, id, payload)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vendor(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    VendorService(db).delete_vendor(current_user.company_id, id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{id}/outstanding", response_model=float)
def get_vendor_outstanding(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> float:
    return VendorService(db).get_outstanding(current_user.company_id, id)
