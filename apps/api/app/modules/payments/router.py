import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.modules.payments.repository import PaymentRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.payments.schemas import (
    PaymentCreate,
    PaymentResponse,
    PaymentUpdate,
)
from app.modules.payments.service import PaymentService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[PaymentResponse],
    summary="List and filter payments",
)
async def list_payments(
    params: PaginationParams = Depends(),
    invoice_id: Optional[uuid.UUID] = Query(None, description="Filter by invoice ID"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[PaymentResponse]:
    """
    List payments with pagination and invoice filtering.
    """
    repo = PaymentRepository()
    service = PaymentService(repo)
    items, total = await service.get_payments_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        invoice_id=invoice_id,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    return PaginatedResponse.create(
        items=[PaymentResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{id}",
    response_model=PaymentResponse,
    summary="Get payment details by ID",
)
async def get_payment_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaymentResponse:
    """
    Retrieve specific payment details by ID.
    """
    repo = PaymentRepository()
    service = PaymentService(repo)
    payment = await service.get_by_id(db, id)
    if not payment:
        raise NotFoundException("Payment not found.")
    return PaymentResponse.model_validate(payment)


@router.post(
    "/",
    response_model=PaymentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create/Record a payment",
)
async def create_payment(
    obj_in: PaymentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaymentResponse:
    """
    Record a payment against an invoice. Validates remaining balance.
    Updates the parent invoice amount_paid, balance_due and payment status.
    """
    repo = PaymentRepository()
    service = PaymentService(repo)
    payment = await service.create_payment(db, obj_in=obj_in)
    return PaymentResponse.model_validate(payment)


@router.put(
    "/{id}",
    response_model=PaymentResponse,
    summary="Update payment details",
)
async def update_payment(
    id: uuid.UUID,
    obj_in: PaymentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaymentResponse:
    """
    Update details of a payment. Triggers invoice totals updates.
    """
    repo = PaymentRepository()
    service = PaymentService(repo)
    payment = await service.get_by_id(db, id)
    if not payment:
        raise NotFoundException("Payment not found.")
    updated_payment = await service.update_payment(db, db_obj=payment, obj_in=obj_in)
    return PaymentResponse.model_validate(updated_payment)


@router.delete(
    "/{id}",
    response_model=PaymentResponse,
    summary="Delete payment",
)
async def delete_payment(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> PaymentResponse:
    """
    Delete a payment. Re-calculates invoice payment status.
    Only admins can delete.
    """
    repo = PaymentRepository()
    service = PaymentService(repo)
    deleted_payment = await service.delete_payment(db, id=id)
    return PaymentResponse.model_validate(deleted_payment)
