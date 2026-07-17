from datetime import datetime
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.modules.inventory.schemas import (
    AdjustmentInput,
    LedgerListResponse,
    LedgerResponse,
    StockListResponse,
    StockSummaryResponse,
)
from app.modules.inventory.service import InventoryService
from app.shared.middleware.authenticate import CurrentUser, require_permission


router = APIRouter(
    prefix="/inventory",
    tags=["Inventory"],
    dependencies=[require_permission("products")]
)


@router.get("/stock", response_model=StockListResponse)
def list_stock(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    low_stock_only: bool = Query(default=False, alias="low_stock_only"),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> StockListResponse:
    return InventoryService(db).list_stock(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        search=search,
        low_stock_only=low_stock_only
    )


@router.get("/stock/{product_id}", response_model=StockSummaryResponse)
def get_stock_summary(
    product_id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> StockSummaryResponse:
    return InventoryService(db).get_stock_summary(
        company_id=current_user.company_id,
        product_id=product_id
    )


@router.get("/ledger", response_model=LedgerListResponse)
def list_ledger(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    product_id: UUID | None = Query(default=None, alias="product_id"),
    transaction_type: str | None = Query(default=None, alias="transaction_type"),
    start_date: datetime | None = Query(default=None, alias="start_date"),
    end_date: datetime | None = Query(default=None, alias="end_date"),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> LedgerListResponse:
    return InventoryService(db).list_ledger(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        search=search,
        product_id=product_id,
        transaction_type=transaction_type,
        start_date=start_date,
        end_date=end_date
    )


@router.get("/ledger/{product_id}", response_model=LedgerListResponse)
def get_product_ledger(
    product_id: UUID,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> LedgerListResponse:
    return InventoryService(db).list_ledger(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        product_id=product_id
    )


@router.post("/adjustments", response_model=LedgerResponse, status_code=status.HTTP_201_CREATED)
def create_adjustment(
    payload: AdjustmentInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> LedgerResponse:
    return InventoryService(db).create_adjustment(
        company_id=current_user.company_id,
        user_id=current_user.user_id,
        user_role=current_user.role,
        payload=payload
    )
