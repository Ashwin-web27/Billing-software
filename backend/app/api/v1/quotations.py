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
from app.schemas.quotation import QuotationCreate, QuotationResponse, QuotationUpdate
from app.services.quotation_service import QuotationService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[QuotationResponse],
    summary="List, search and filter quotations",
)
async def list_quotations(
    params: PaginationParams = Depends(),
    company_id: Optional[uuid.UUID] = Query(None, description="Filter by company ID"),
    customer_id: Optional[uuid.UUID] = Query(None, description="Filter by customer ID"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[QuotationResponse]:
    """List quotations with pagination, search, and sorting."""
    repo = QuotationRepository()
    service = QuotationService(repo)
    items, total = await service.get_quotations_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        company_id=company_id,
        customer_id=customer_id,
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
    repo = QuotationRepository()
    service = QuotationService(repo)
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
    Create a new quotation. Quote number is generated automatically.
    GST splits are calculated based on customer vs company state.
    """
    repo = QuotationRepository()
    service = QuotationService(repo)
    quotation = await service.create_quotation(db, obj_in=obj_in)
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
    Update quotation details or transition its status.
    Cannot update quotations that have been converted to invoices.
    """
    repo = QuotationRepository()
    service = QuotationService(repo)
    quotation = await service.get_by_id(db, id)
    if not quotation:
        raise NotFoundException("Quotation not found.")
    updated = await service.update_quotation(db, db_obj=quotation, obj_in=obj_in)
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
    repo = QuotationRepository()
    service = QuotationService(repo)
    deleted = await service.delete_quotation(db, id=id)
    return QuotationResponse.model_validate(deleted)
