import uuid
from decimal import Decimal
from typing import Any, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.db.models.inventory import Product
from app.modules.products.repository import ProductRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.products.schemas import ProductCreate, ProductResponse, ProductUpdate
from app.modules.inventory.schemas import StockLedgerResponse
from app.modules.products.service import ProductService
from app.modules.inventory.service import StockLedgerService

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
    Get a list of all products currently at or below their reorder levels for the company.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    items = await service.get_low_stock(db, current_user.company_id)
    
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
    Calculate and return the overall inventory valuation for the company:
    - Current Quantity
    - Cost Value
    - Retail Value
    - Detailed list of product valuations
    """
    repo = ProductRepository()
    service = ProductService(repo)
    return await service.get_inventory_valuation_report(db, current_user.company_id)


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
    Get chronological stock movement history for a specific product within the company.
    """
    repo = ProductRepository()
    product_service = ProductService(repo)
    product = await product_service.get_by_id(db, id, current_user.company_id)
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
    product_type: Optional[str] = Query(None, description="Filter by Product or Service"),
    category: Optional[str] = Query(None, description="Filter by Category"),
    brand: Optional[str] = Query(None, description="Filter by Brand"),
    preferred_vendor_id: Optional[uuid.UUID] = Query(None, description="Filter by Preferred Vendor"),
    status: Optional[str] = Query(None, description="Filter by status (ACTIVE, INACTIVE)"),
    stock_availability: Optional[str] = Query(None, description="Filter: in_stock, out_of_stock"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[ProductResponse]:
    """
    List products with pagination, search, sorting, and various filters for the company.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    items, total = await service.get_products_paginated(
        db,
        company_id=current_user.company_id,
        skip=params.skip,
        limit=params.page_size,
        search=params.search,
        gst_rate=gst_rate,
        product_type=product_type,
        category=category,
        brand=brand,
        preferred_vendor_id=preferred_vendor_id,
        status=status,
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
    product = await service.get_by_id(db, id, current_user.company_id)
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
    Add a new product or service to the catalogue.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    product = await service.create_product(db, company_id=current_user.company_id, obj_in=obj_in, created_by=current_user.id)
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
    Update details of a product or service.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    product = await service.get_by_id(db, id, current_user.company_id)
    if not product:
        raise NotFoundException("Product not found.")
    updated = await service.update_product(db, company_id=current_user.company_id, db_obj=product, obj_in=obj_in, updated_by=current_user.id)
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
    Performs soft-delete if product has associated transactions or history.
    """
    repo = ProductRepository()
    service = ProductService(repo)
    deleted = await service.delete_product(db, company_id=current_user.company_id, id=id)
    return ProductResponse.model_validate(deleted)
