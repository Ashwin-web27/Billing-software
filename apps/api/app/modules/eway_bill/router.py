import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.modules.eway_bill.repository import EWayBillRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.eway_bill.schemas import (
    EWayBillCreate,
    EWayBillResponse,
    EWayBillUpdate,
)
from app.modules.eway_bill.service import EWayBillService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[EWayBillResponse],
    summary="List and filter E-Way Bills",
)
async def list_eway_bills(
    params: PaginationParams = Depends(),
    invoice_id: Optional[uuid.UUID] = Query(None, description="Filter by invoice ID"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[EWayBillResponse]:
    """
    List E-Way Bills with pagination and optional invoice filter.
    """
    repo = EWayBillRepository()
    service = EWayBillService(repo)
    items, total = await service.get_eway_bills_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        invoice_id=invoice_id,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    return PaginatedResponse.create(
        items=[EWayBillResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{id}",
    response_model=EWayBillResponse,
    summary="Get E-Way Bill details by ID",
)
async def get_eway_bill_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> EWayBillResponse:
    """
    Retrieve specific E-Way Bill details by ID.
    """
    repo = EWayBillRepository()
    service = EWayBillService(repo)
    ewb = await service.get_by_id(db, id)
    if not ewb:
        raise NotFoundException("E-Way Bill not found.")
    return EWayBillResponse.model_validate(ewb)


@router.post(
    "/",
    response_model=EWayBillResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate E-Way Bill (Mock)",
)
async def create_eway_bill(
    obj_in: EWayBillCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> EWayBillResponse:
    """
    Generate E-Way Bill for a finalized invoice.
    In this implementation, it uses a mock generation sequence.
    """
    repo = EWayBillRepository()
    service = EWayBillService(repo)
    ewb = await service.create_eway_bill(db, obj_in=obj_in)
    return EWayBillResponse.model_validate(ewb)


@router.put(
    "/{id}",
    response_model=EWayBillResponse,
    summary="Update E-Way Bill details",
)
async def update_eway_bill(
    id: uuid.UUID,
    obj_in: EWayBillUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> EWayBillResponse:
    """
    Update transporter, vehicle or tracking info on an E-Way Bill.
    """
    repo = EWayBillRepository()
    service = EWayBillService(repo)
    ewb = await service.get_by_id(db, id)
    if not ewb:
        raise NotFoundException("E-Way Bill not found.")
    updated_ewb = await service.update_eway_bill(db, db_obj=ewb, obj_in=obj_in)
    return EWayBillResponse.model_validate(updated_ewb)


@router.delete(
    "/{id}",
    response_model=EWayBillResponse,
    summary="Delete E-Way Bill",
)
async def delete_eway_bill(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> EWayBillResponse:
    """
    Delete an E-Way Bill record. Only admins can delete.
    """
    repo = EWayBillRepository()
    service = EWayBillService(repo)
    deleted_ewb = await service.delete_eway_bill(db, id=id)
    return EWayBillResponse.model_validate(deleted_ewb)
