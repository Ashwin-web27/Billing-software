import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status

from app.db.base import PoStatus
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.db.models.inventory import PurchaseOrder
from app.modules.purchase_orders.repository import PurchaseOrderRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.purchase_orders.schemas import (
    PurchaseOrderCreate,
    PurchaseOrderResponse,
    PurchaseOrderUpdate,
)
from app.modules.purchase_orders.service import PurchaseOrderService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[PurchaseOrderResponse],
    summary="List, search and filter purchase orders",
)
async def list_purchase_orders(
    params: PaginationParams = Depends(),
    vendor_id: Optional[uuid.UUID] = Query(None, description="Filter by vendor ID"),
    status_filter: Optional[PoStatus] = Query(None, alias="status", description="Filter by PO status"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[PurchaseOrderResponse]:
    """
    List purchase orders with pagination, search, and sorting.
    """
    repo = PurchaseOrderRepository()
    service = PurchaseOrderService(repo)
    items, total = await service.get_purchase_orders_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        search=params.search,
        vendor_id=vendor_id,
        status=status_filter,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    return PaginatedResponse.create(
        items=[PurchaseOrderResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{id}",
    response_model=PurchaseOrderResponse,
    summary="Get purchase order details by ID",
)
async def get_purchase_order_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PurchaseOrderResponse:
    """
    Retrieve specific purchase order details by ID.
    """
    repo = PurchaseOrderRepository()
    service = PurchaseOrderService(repo)
    po = await service.get_by_id(db, id)
    if not po:
        raise NotFoundException("Purchase Order not found.")
    return PurchaseOrderResponse.model_validate(po)


@router.post(
    "/",
    response_model=PurchaseOrderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create purchase order",
)
async def create_purchase_order(
    obj_in: PurchaseOrderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PurchaseOrderResponse:
    """
    Create a new purchase order. PO number sequence is generated automatically.
    """
    repo = PurchaseOrderRepository()
    service = PurchaseOrderService(repo)
    po = await service.create_purchase_order(db, obj_in=obj_in)
    return PurchaseOrderResponse.model_validate(po)


@router.put(
    "/{id}",
    response_model=PurchaseOrderResponse,
    summary="Update purchase order",
)
async def update_purchase_order(
    id: uuid.UUID,
    obj_in: PurchaseOrderUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PurchaseOrderResponse:
    """
    Update purchase order details or transition its status.
    If the status transitions to RECEIVED, the stock changes are automatically posted to the stock ledger.
    Once Received, updates are blocked.
    """
    repo = PurchaseOrderRepository()
    service = PurchaseOrderService(repo)
    po = await service.get_by_id(db, id)
    if not po:
        raise NotFoundException("Purchase Order not found.")
    updated_po = await service.update_purchase_order(db, db_obj=po, obj_in=obj_in)
    return PurchaseOrderResponse.model_validate(updated_po)


@router.delete(
    "/{id}",
    response_model=PurchaseOrderResponse,
    summary="Delete purchase order",
)
async def delete_purchase_order(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> PurchaseOrderResponse:
    """
    Delete a purchase order. Only admins can delete.
    Cannot delete a Received purchase order.
    """
    repo = PurchaseOrderRepository()
    service = PurchaseOrderService(repo)
    deleted_po = await service.delete_purchase_order(db, id=id)
    return PurchaseOrderResponse.model_validate(deleted_po)
