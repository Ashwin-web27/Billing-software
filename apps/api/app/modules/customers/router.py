import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.modules.customers.repository import CustomerRepository
from app.modules.customers.schemas import (
    CustomerCreate,
    CustomerResponse,
    CustomerUpdate,
    CustomerListResponse,
)
from app.shared.utils.pagination import PaginationParams
from app.modules.customers.service import CustomerService

router = APIRouter()


@router.get(
    "/",
    response_model=CustomerListResponse,
    summary="List, search and filter customers",
)
async def list_customers(
    params: PaginationParams = Depends(),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status (ACTIVE/INACTIVE)"),
    customer_type: Optional[str] = Query(None, description="Filter by type (Business/Individual)"),
    customer_category: Optional[str] = Query(None, description="Filter by category (B2B/B2C/Export/SEZ)"),
    billing_state: Optional[str] = Query(None, description="Filter by billing state"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> CustomerListResponse:
    """
    List customers with pagination, search, and sorting.
    """
    repo = CustomerRepository()
    service = CustomerService(repo)
    items, total = await service.get_customers_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        company_id=current_user.company_id,
        search=params.search,
        status=status_filter,
        customer_type=customer_type,
        customer_category=customer_category,
        billing_state=billing_state,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    
    import math
    total_pages = math.ceil(total / params.page_size) if params.page_size > 0 else 0

    return CustomerListResponse(
        items=[CustomerResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
        total_pages=total_pages
    )


@router.get(
    "/{id}",
    response_model=CustomerResponse,
    summary="Get customer details by ID",
)
async def get_customer_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> CustomerResponse:
    """Retrieve specific customer details by ID."""
    repo = CustomerRepository()
    service = CustomerService(repo)
    customer = await service.get_by_id(db, id)
    if not customer or customer.company_id != current_user.company_id:
        raise NotFoundException("Customer not found.")
    return CustomerResponse.model_validate(customer)


@router.post(
    "/",
    response_model=CustomerResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create customer",
)
async def create_customer(
    obj_in: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> CustomerResponse:
    """Create a new customer."""
    # Force the company_id to the user's company
    obj_in.company_id = current_user.company_id
    
    repo = CustomerRepository()
    service = CustomerService(repo)
    customer = await service.create_customer(db, obj_in=obj_in, created_by=current_user.id)
    return CustomerResponse.model_validate(customer)


@router.put(
    "/{id}",
    response_model=CustomerResponse,
    summary="Update customer",
)
async def update_customer(
    id: uuid.UUID,
    obj_in: CustomerUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> CustomerResponse:
    """Update customer details."""
    repo = CustomerRepository()
    service = CustomerService(repo)
    customer = await service.get_by_id(db, id)
    if not customer or customer.company_id != current_user.company_id:
        raise NotFoundException("Customer not found.")
    updated = await service.update_customer(db, db_obj=customer, obj_in=obj_in, updated_by=current_user.id)
    return CustomerResponse.model_validate(updated)


@router.delete(
    "/{id}",
    response_model=CustomerResponse,
    summary="Delete customer",
)
async def delete_customer(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> CustomerResponse:
    """Delete a customer. Only admins can delete."""
    repo = CustomerRepository()
    service = CustomerService(repo)
    customer = await service.get_by_id(db, id)
    if not customer or customer.company_id != current_user.company_id:
        raise NotFoundException("Customer not found.")
    deleted = await service.delete_customer(db, id=id)
    return CustomerResponse.model_validate(deleted)
