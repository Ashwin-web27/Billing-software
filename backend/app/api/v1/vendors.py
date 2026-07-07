import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import RequireAdmin, RequireStaff
from app.core.exceptions import NotFoundException
from app.dependencies.db import get_db
from app.models.company import User, Vendor
from app.repositories.company import VendorRepository
from app.schemas.pagination import PaginatedResponse, PaginationParams
from app.schemas.vendor import VendorCreate, VendorResponse, VendorUpdate
from app.services.vendor_service import VendorService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[VendorResponse],
    summary="List and search vendors",
)
async def list_vendors(
    params: PaginationParams = Depends(),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[VendorResponse]:
    """
    Retrieve a paginated list of vendors.
    Supports search by vendor_name, gstin, and phone.
    """
    repo = VendorRepository()
    service = VendorService(repo)
    items, total = await service.get_vendors_paginated(
        db,
        company_id=current_user.company_id,
        skip=params.skip,
        limit=params.page_size,
        search=params.search,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    return PaginatedResponse.create(
        items=[VendorResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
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
    vendor = await service.create_vendor(db, obj_in=obj_in)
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
    updated_vendor = await service.update_vendor(db, db_obj=vendor, obj_in=obj_in)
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
