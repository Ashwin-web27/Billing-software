import uuid
from datetime import date
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.base import ExpenseCategory, ExpenseStatus
from app.db.session import get_db
from app.db.models.company import User, Expense
from app.modules.expenses.repository import ExpenseRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.expenses.schemas import ExpenseCreate, ExpenseResponse, ExpenseUpdate
from app.modules.expenses.service import ExpenseService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[ExpenseResponse],
    summary="List, search and filter expenses",
)
async def list_expenses(
    params: PaginationParams = Depends(),
    date_from: Optional[date] = Query(None, description="Filter from expense date"),
    date_to: Optional[date] = Query(None, description="Filter to expense date"),
    vendor_id: Optional[uuid.UUID] = Query(None, description="Filter by vendor ID"),
    category: Optional[ExpenseCategory] = Query(None, description="Filter by category"),
    status: Optional[ExpenseStatus] = Query(None, description="Filter by approval status"),
    min_amount: Optional[Decimal] = Query(None, description="Filter by minimum amount"),
    max_amount: Optional[Decimal] = Query(None, description="Filter by maximum amount"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[ExpenseResponse]:
    """
    Retrieve a paginated list of expenses.
    Supports filters for date range, vendor, category, status, and amount range.
    """
    repo = ExpenseRepository()
    service = ExpenseService(repo)
    items, total = await service.get_expenses_paginated(
        db,
        company_id=current_user.company_id,
        skip=params.skip,
        limit=params.page_size,
        search=params.search,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
        date_from=date_from,
        date_to=date_to,
        vendor_id=vendor_id,
        category=category,
        status=status,
        min_amount=min_amount,
        max_amount=max_amount,
    )
    return PaginatedResponse.create(
        items=[ExpenseResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{id}",
    response_model=ExpenseResponse,
    summary="Get expense by ID",
)
async def get_expense_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> ExpenseResponse:
    """
    Retrieve specific expense details by ID.
    """
    repo = ExpenseRepository()
    service = ExpenseService(repo)
    expense = await service.get_by_id(db, id)
    if not expense or expense.company_id != current_user.company_id:
        raise NotFoundException("Expense not found.")
    return ExpenseResponse.model_validate(expense)


@router.post(
    "/",
    response_model=ExpenseResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create expense",
)
async def create_expense(
    obj_in: ExpenseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> ExpenseResponse:
    """
    Create a new expense transaction.
    """
    obj_in.company_id = current_user.company_id
    repo = ExpenseRepository()
    service = ExpenseService(repo)
    expense = await service.create_expense(db, obj_in=obj_in)
    return ExpenseResponse.model_validate(expense)


@router.put(
    "/{id}",
    response_model=ExpenseResponse,
    summary="Update expense",
)
async def update_expense(
    id: uuid.UUID,
    obj_in: ExpenseUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> ExpenseResponse:
    """
    Update details of an existing expense transaction.
    """
    repo = ExpenseRepository()
    service = ExpenseService(repo)
    expense = await service.get_by_id(db, id)
    if not expense or expense.company_id != current_user.company_id:
        raise NotFoundException("Expense not found.")
    updated_expense = await service.update_expense(db, db_obj=expense, obj_in=obj_in)
    return ExpenseResponse.model_validate(updated_expense)


@router.delete(
    "/{id}",
    response_model=ExpenseResponse,
    summary="Delete expense",
)
async def delete_expense(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> ExpenseResponse:
    """
    Delete an expense record. Only Admins can delete.
    """
    repo = ExpenseRepository()
    service = ExpenseService(repo)
    expense = await service.get_by_id(db, id)
    if not expense or expense.company_id != current_user.company_id:
        raise NotFoundException("Expense not found.")
    deleted_expense = await service.delete(db, id=id)
    if not deleted_expense:
        raise NotFoundException("Expense not found.")
    return ExpenseResponse.model_validate(deleted_expense)
