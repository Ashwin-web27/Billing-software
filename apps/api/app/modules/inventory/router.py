import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireStaff
from app.db.session import get_db
from app.db.models.company import User
from app.modules.inventory.repository import StockLedgerRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.inventory.schemas import StockAdjustmentCreate, StockLedgerResponse
from app.modules.inventory.service import StockLedgerService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[StockLedgerResponse],
    summary="List stock ledger entries",
)
async def list_stock_entries(
    params: PaginationParams = Depends(),
    product_id: Optional[uuid.UUID] = Query(None, description="Filter by product ID"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[StockLedgerResponse]:
    """
    List all stock ledger entries with pagination.
    """
    repo = StockLedgerRepository()
    service = StockLedgerService(repo)
    items, total = await service.get_ledger_paginated(
        db, skip=params.skip, limit=params.page_size, product_id=product_id
    )
    return PaginatedResponse.create(
        items=[StockLedgerResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{product_id}",
    response_model=PaginatedResponse[StockLedgerResponse],
    summary="Get product stock movements chronological history",
)
async def get_product_stock_ledger_history(
    product_id: uuid.UUID,
    params: PaginationParams = Depends(),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[StockLedgerResponse]:
    """
    Retrieve all stock movements for a specific product in chronological order.
    """
    repo = StockLedgerRepository()
    service = StockLedgerService(repo)
    items = await service.get_history(db, product_id)

    total = len(items)
    sliced_items = items[params.skip : params.skip + params.page_size]

    return PaginatedResponse.create(
        items=[StockLedgerResponse.model_validate(i) for i in sliced_items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.post(
    "/adjust",
    response_model=StockLedgerResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record manual stock adjustment",
)
async def create_stock_adjustment(
    obj_in: StockAdjustmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> StockLedgerResponse:
    """
    Manually add or subtract stock for a product.
    Adjustments that would result in negative overall stock levels are rejected.
    """
    repo = StockLedgerRepository()
    service = StockLedgerService(repo)
    entry = await service.create_adjustment(db, obj_in=obj_in)
    return StockLedgerResponse.model_validate(entry)
