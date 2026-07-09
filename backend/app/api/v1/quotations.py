import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import RequireAdmin, RequireStaff
from app.core.exceptions import NotFoundException
from app.dependencies.db import get_db
from app.models.company import User
from app.repositories.quotation_repository import QuotationRepository
from app.schemas.pagination import PaginatedResponse, PaginationParams
from app.schemas.quotation import (
    QuotationCreate,
    QuotationResponse,
    QuotationStatusUpdate,
    QuotationUpdate,
)
from app.services.quotation_service import QuotationService

router = APIRouter()


def _get_service() -> QuotationService:
    return QuotationService(QuotationRepository())


@router.get(
    "/",
    response_model=PaginatedResponse[QuotationResponse],
    summary="List, search and filter quotations",
)
async def list_quotations(
    params: PaginationParams = Depends(),
    company_id: Optional[uuid.UUID] = Query(None, description="Filter by company ID"),
    customer_id: Optional[uuid.UUID] = Query(None, description="Filter by customer ID"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[QuotationResponse]:
    """List quotations with pagination, search, sorting, and optional filters."""
    service = _get_service()
    items, total = await service.get_quotations_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        company_id=company_id,
        customer_id=customer_id,
        status=status_filter,
        search=params.search,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    return PaginatedResponse.create(
        items=[QuotationResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{id}",
    response_model=QuotationResponse,
    summary="Get quotation details by ID",
)
async def get_quotation_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationResponse:
    """Retrieve specific quotation details by ID."""
    service = _get_service()
    quotation = await service.get_by_id(db, id)
    if not quotation:
        raise NotFoundException("Quotation not found.")
    return QuotationResponse.model_validate(quotation)


@router.post(
    "/",
    response_model=QuotationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create quotation",
)
async def create_quotation(
    obj_in: QuotationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationResponse:
    """
    Create a new quotation. Quotation number is auto-generated (QT-YYYY-XXXXXX).
    GST splits are calculated based on customer vs company state.
    """
    service = _get_service()
    quotation = await service.create_quotation(
        db, obj_in=obj_in, user_id=current_user.id
    )
    return QuotationResponse.model_validate(quotation)


@router.put(
    "/{id}",
    response_model=QuotationResponse,
    summary="Update quotation",
)
async def update_quotation(
    id: uuid.UUID,
    obj_in: QuotationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationResponse:
    """
    Update quotation details, items, or status.
    Cannot update quotations that have been converted to invoices.
    """
    service = _get_service()
    quotation = await service.get_by_id(db, id)
    if not quotation:
        raise NotFoundException("Quotation not found.")
    updated = await service.update_quotation(
        db, db_obj=quotation, obj_in=obj_in, user_id=current_user.id
    )
    return QuotationResponse.model_validate(updated)


@router.patch(
    "/{id}/status",
    response_model=QuotationResponse,
    summary="Update quotation status",
)
async def update_quotation_status(
    id: uuid.UUID,
    status_in: QuotationStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationResponse:
    """Transition quotation status (e.g. DRAFT → SENT → ACCEPTED)."""
    service = _get_service()
    quotation = await service.get_by_id(db, id)
    if not quotation:
        raise NotFoundException("Quotation not found.")
    updated = await service.update_status(
        db, db_obj=quotation, status_in=status_in, user_id=current_user.id
    )
    return QuotationResponse.model_validate(updated)


@router.delete(
    "/{id}",
    response_model=QuotationResponse,
    summary="Delete quotation",
)
async def delete_quotation(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> QuotationResponse:
    """Delete a quotation. Only admins can delete. Cannot delete CONVERTED quotations."""
    service = _get_service()
    deleted = await service.delete_quotation(db, id=id)
    return QuotationResponse.model_validate(deleted)
