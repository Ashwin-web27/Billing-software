from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.customers.schemas import CustomerInput, CustomerResponse, CustomerListResponse
from app.modules.customers.service import CustomerService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/customers",
    tags=["Customers"],
    dependencies=[require_permission("customers")]
)


@router.get("", response_model=CustomerListResponse)
def list_customers(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> CustomerListResponse:
    return CustomerService(db).list_customers(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        search=search,
    )


@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> CustomerResponse:
    return CustomerService(db).create_customer(current_user.company_id, payload)


@router.get("/{id}", response_model=CustomerResponse)
def get_customer(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> CustomerResponse:
    return CustomerService(db).get_customer(current_user.company_id, id)


@router.put("/{id}", response_model=CustomerResponse)
def update_customer(
    id: UUID,
    payload: CustomerInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> CustomerResponse:
    return CustomerService(db).update_customer(current_user.company_id, id, payload)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    CustomerService(db).delete_customer(current_user.company_id, id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{id}/outstanding", response_model=float)
def get_customer_outstanding(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> float:
    return CustomerService(db).get_outstanding(current_user.company_id, id)
