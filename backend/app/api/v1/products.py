import uuid
from decimal import Decimal
from typing import Any, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import RequireAdmin, RequireStaff
from app.core.exceptions import NotFoundException
from app.dependencies.db import get_db
from app.models.company import User
from app.models.inventory import Product
from app.repositories.product_repository import ProductRepository
from app.schemas.pagination import PaginatedResponse, PaginationParams
from app.schemas.product import ProductCreate, ProductResponse, ProductUpdate
from app.schemas.stock_ledger import StockLedgerResponse
from app.services.product_service import ProductService
from app.services.stock_ledger_service import StockLedgerService

# Standard products router
router = APIRouter()

# Inventory valuation router
inventory_router = APIRouter()


@router.get(
    "/low-stock",
    response_model=PaginatedResponse[ProductResponse],
    summary="Get low stock products",
)
async def get_low_stock_products(
    params: PaginationParams = Depends(),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[ProductResponse]:
    """
    Get a list of all products currently at or below their reorder levels.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    items = await service.get_low_stock(db)
    
    # Paginate manually or return all since it's a specific action list
    # Let's slice based on skip/limit for consistency
    total = len(items)
    sliced_items = items[params.skip : params.skip + params.page_size]

    return PaginatedResponse.create(
        items=[ProductResponse.model_validate(i) for i in sliced_items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@inventory_router.get(
    "/valuation",
    summary="Get inventory valuation summary",
)
async def get_inventory_valuation(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> Any:
    """
    Calculate and return the overall inventory valuation:
    - Current Quantity
    - Cost Value
    - Retail Value
    - Detailed list of product valuations
    """
    repo = ProductRepository()
    service = ProductService(repo)
    return await service.get_inventory_valuation_report(db)


@router.get(
    "/{id}/history",
    response_model=PaginatedResponse[StockLedgerResponse],
    summary="Get product stock movement history",
)
async def get_product_stock_history(
    id: uuid.UUID,
    params: PaginationParams = Depends(),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[StockLedgerResponse]:
    """
    Get chronological stock movement history for a specific product.
    """
    repo = ProductRepository()
    product_service = ProductService(repo)
    product = await product_service.get_by_id(db, id)
    if not product:
        raise NotFoundException("Product not found.")

    stock_service = StockLedgerService(product_service.stock_repo)
    items = await stock_service.get_history(db, id)

    total = len(items)
    sliced_items = items[params.skip : params.skip + params.page_size]

    return PaginatedResponse.create(
        items=[StockLedgerResponse.model_validate(i) for i in sliced_items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/",
    response_model=PaginatedResponse[ProductResponse],
    summary="List, search and filter products",
)
async def list_products(
    params: PaginationParams = Depends(),
    gst_rate: Optional[Decimal] = Query(None, description="Filter by GST rate percentage"),
    stock_availability: Optional[str] = Query(None, description="Filter: in_stock, out_of_stock, or all"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[ProductResponse]:
    """
    List products with pagination, search, sorting, and stock criteria.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    items, total = await service.get_products_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        search=params.search,
        gst_rate=gst_rate,
        stock_availability=stock_availability,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    return PaginatedResponse.create(
        items=[ProductResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{id}",
    response_model=ProductResponse,
    summary="Get product details by ID",
)
async def get_product_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> ProductResponse:
    """
    Fetch details of a single product.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    product = await service.get_by_id(db, id)
    if not product:
        raise NotFoundException("Product not found.")
    return ProductResponse.model_validate(product)


@router.post(
    "/",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create product",
)
async def create_product(
    obj_in: ProductCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> ProductResponse:
    """
    Add a new product to the catalogue.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    product = await service.create_product(db, obj_in=obj_in)
    return ProductResponse.model_validate(product)


@router.put(
    "/{id}",
    response_model=ProductResponse,
    summary="Update product details",
)
async def update_product(
    id: uuid.UUID,
    obj_in: ProductUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> ProductResponse:
    """
    Update details of a product.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    product = await service.get_by_id(db, id)
    if not product:
        raise NotFoundException("Product not found.")
    updated = await service.update_product(db, db_obj=product, obj_in=obj_in)
    return ProductResponse.model_validate(updated)


@router.delete(
    "/{id}",
    response_model=ProductResponse,
    summary="Delete product",
)
async def delete_product(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> ProductResponse:
    """
    Delete a product. Only admins can delete.
    Fails if the product has associated stock movements in the ledger.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    deleted = await service.delete_product(db, id=id)
    return ProductResponse.model_validate(deleted)
