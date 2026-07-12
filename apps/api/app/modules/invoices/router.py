import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.modules.invoices.repository import InvoiceRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.invoices.schemas import (
    InvoiceCreate,
    InvoiceResponse,
    InvoiceUpdate,
)
from app.modules.invoices.service import InvoiceService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[InvoiceResponse],
    summary="List, search and filter invoices",
)
async def list_invoices(
    params: PaginationParams = Depends(),
    company_id: Optional[uuid.UUID] = Query(None, description="Filter by company ID"),
    customer_id: Optional[uuid.UUID] = Query(None, description="Filter by customer ID"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[InvoiceResponse]:
    """
    List invoices with pagination, search, and sorting.
    """
    repo = InvoiceRepository()
    service = InvoiceService(repo)
    items, total = await service.get_invoices_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        company_id=company_id,
        customer_id=customer_id,
        search=params.search,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )

    from sqlalchemy import select, func
    from app.db.models.invoicing import Invoice
    from decimal import Decimal

    comp_id = company_id or current_user.company_id
    total_val_q = select(func.coalesce(func.sum(Invoice.total_amount), 0)).filter(Invoice.company_id == comp_id)
    total_paid_q = select(func.coalesce(func.sum(Invoice.amount_paid), 0)).filter(Invoice.company_id == comp_id)
    total_due_q = select(func.coalesce(func.sum(Invoice.balance_due), 0)).filter(Invoice.company_id == comp_id)

    total_val = await db.scalar(total_val_q) or Decimal("0.00")
    total_paid = await db.scalar(total_paid_q) or Decimal("0.00")
    total_due = await db.scalar(total_due_q) or Decimal("0.00")

    summary = {
        "total_value": float(total_val),
        "total_paid": float(total_paid),
        "total_due": float(total_due),
    }

    return PaginatedResponse.create(
        items=[InvoiceResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
        summary=summary,
    )


@router.get(
    "/{id}",
    response_model=InvoiceResponse,
    summary="Get invoice details by ID",
)
async def get_invoice_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> InvoiceResponse:
    """
    Retrieve specific invoice details by ID.
    """
    repo = InvoiceRepository()
    service = InvoiceService(repo)
    invoice = await service.get_by_id(db, id)
    if not invoice:
        raise NotFoundException("Invoice not found.")
    return InvoiceResponse.model_validate(invoice)


@router.post(
    "/",
    response_model=InvoiceResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create invoice",
)
async def create_invoice(
    obj_in: InvoiceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> InvoiceResponse:
    """
    Create a new invoice. Invoice number is generated automatically.
    """
    repo = InvoiceRepository()
    service = InvoiceService(repo)
    invoice = await service.create_invoice(db, obj_in=obj_in, user_id=current_user.id)
    return InvoiceResponse.model_validate(invoice)


@router.put(
    "/{id}",
    response_model=InvoiceResponse,
    summary="Update invoice",
)
async def update_invoice(
    id: uuid.UUID,
    obj_in: InvoiceUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> InvoiceResponse:
    """
    Update invoice details or transition status.
    Transitioning to FINALIZED decreases stock levels.
    Transitioning to CANCELLED reverses the stock deductions.
    """
    repo = InvoiceRepository()
    service = InvoiceService(repo)
    invoice = await service.get_by_id(db, id)
    if not invoice:
        raise NotFoundException("Invoice not found.")
    updated_invoice = await service.update_invoice(db, db_obj=invoice, obj_in=obj_in)
    return InvoiceResponse.model_validate(updated_invoice)


@router.delete(
    "/{id}",
    response_model=InvoiceResponse,
    summary="Delete invoice",
)
async def delete_invoice(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> InvoiceResponse:
    """
    Delete an invoice. Only DRAFT status invoices can be deleted.
    """
    repo = InvoiceRepository()
    service = InvoiceService(repo)
    deleted_invoice = await service.delete_invoice(db, id=id)
    return InvoiceResponse.model_validate(deleted_invoice)
