import uuid
import math
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.modules.vendors.repository import VendorRepository
from app.shared.utils.pagination import PaginationParams
from app.modules.vendors.schemas import (
    VendorCreate,
    VendorResponse,
    VendorUpdate,
    VendorListResponse,
)
from app.modules.vendors.service import VendorService

router = APIRouter()


@router.get(
    "/",
    response_model=VendorListResponse,
    summary="List, search and filter vendors",
)
async def list_vendors(
    params: PaginationParams = Depends(),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status (ACTIVE/INACTIVE)"),
    vendor_type: Optional[str] = Query(None, description="Filter by vendor type"),
    preferred_vendor: Optional[bool] = Query(None, description="Filter by preferred vendor status"),
    state: Optional[str] = Query(None, description="Filter by state"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> VendorListResponse:
    """
    List vendors with pagination, search, and sorting.
    """
    repo = VendorRepository()
    service = VendorService(repo)
    items, total = await service.get_vendors_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        company_id=current_user.company_id,
        search=params.search,
        status=status_filter,
        vendor_type=vendor_type,
        preferred_vendor=preferred_vendor,
        state=state,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    
    total_pages = math.ceil(total / params.page_size) if params.page_size > 0 else 0

    return VendorListResponse(
        items=[VendorResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
        total_pages=total_pages
    )


@router.get(
    "/{id}",
    response_model=VendorResponse,
    summary="Get vendor by ID",
)
async def get_vendor_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> VendorResponse:
    """
    Retrieve specific vendor details by ID.
    """
    repo = VendorRepository()
    service = VendorService(repo)
    vendor = await service.get_by_id(db, id)
    if not vendor or vendor.company_id != current_user.company_id:
        raise NotFoundException("Vendor not found.")
    return VendorResponse.model_validate(vendor)


@router.post(
    "/",
    response_model=VendorResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create vendor",
)
async def create_vendor(
    obj_in: VendorCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> VendorResponse:
    """
    Create a new vendor.
    """
    obj_in.company_id = current_user.company_id
    repo = VendorRepository()
    service = VendorService(repo)
    vendor = await service.create_vendor(db, obj_in=obj_in, created_by=current_user.id)
    return VendorResponse.model_validate(vendor)


@router.put(
    "/{id}",
    response_model=VendorResponse,
    summary="Update vendor",
)
async def update_vendor(
    id: uuid.UUID,
    obj_in: VendorUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> VendorResponse:
    """
    Update vendor details.
    """
    repo = VendorRepository()
    service = VendorService(repo)
    vendor = await service.get_by_id(db, id)
    if not vendor or vendor.company_id != current_user.company_id:
        raise NotFoundException("Vendor not found.")
    updated_vendor = await service.update_vendor(db, db_obj=vendor, obj_in=obj_in, updated_by=current_user.id)
    return VendorResponse.model_validate(updated_vendor)


@router.delete(
    "/{id}",
    response_model=VendorResponse,
    summary="Delete vendor",
)
async def delete_vendor(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> VendorResponse:
    """
    Delete a vendor. Only Admins can delete.
    Prevents deletion if referenced by Purchase Orders or Expenses.
    """
    repo = VendorRepository()
    service = VendorService(repo)
    vendor = await service.get_by_id(db, id)
    if not vendor or vendor.company_id != current_user.company_id:
        raise NotFoundException("Vendor not found.")
    deleted_vendor = await service.delete_vendor(db, id=id)
    return VendorResponse.model_validate(deleted_vendor)
