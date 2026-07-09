import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import RequireAdmin, RequireStaff
from app.dependencies.db import get_db
from app.models.company import User
from app.repositories.tax_configuration_repository import TaxConfigurationRepository
from app.schemas.pagination import PaginatedResponse, PaginationParams
from app.schemas.tax_configuration import (
    TaxConfigurationCreate,
    TaxConfigurationUpdate,
    TaxConfigurationResponse,
)
from app.services.tax_configuration_service import TaxConfigurationService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[TaxConfigurationResponse],
    summary="List, search, filter, and sort tax configurations",
)
async def list_taxes(
    params: PaginationParams = Depends(),
    status: Optional[str] = Query(None, description="Filter by status (Active, Inactive)"),
    is_default: Optional[bool] = Query(None, description="Filter by is_default"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[TaxConfigurationResponse]:
    """
    Get all tax configurations for the company.
    Accessible to all logged-in staff roles (ADMIN, MANAGER, ACCOUNTANT, STAFF).
    """
    repo = TaxConfigurationRepository()
    service = TaxConfigurationService(repo)
    
    items, total = await service.get_taxes_paginated(
        db,
        company_id=current_user.company_id,
        skip=params.skip,
        limit=params.page_size,
        search=params.search,
        status=status,
        is_default=is_default,
        sort_by=params.sort_by if params.sort_by else "display_order",
        sort_order=params.sort_order if params.sort_order else "asc",
    )

    return PaginatedResponse.create(
        items=[TaxConfigurationResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{id}",
    response_model=TaxConfigurationResponse,
    summary="Get tax configuration by ID",
)
async def get_tax_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> TaxConfigurationResponse:
    """
    Retrieve details of a single tax configuration.
    """
    repo = TaxConfigurationRepository()
    service = TaxConfigurationService(repo)
    tax = await service.get_by_id(db, id)
    if not tax or tax.company_id != current_user.company_id:
        from app.core.exceptions import NotFoundException
        raise NotFoundException("Tax configuration not found.")
    return TaxConfigurationResponse.model_validate(tax)


@router.post(
    "/",
    response_model=TaxConfigurationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create tax configuration",
)
async def create_tax(
    obj_in: TaxConfigurationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> TaxConfigurationResponse:
    """
    Create a new tax configuration. Only accessible to ADMIN.
    """
    repo = TaxConfigurationRepository()
    service = TaxConfigurationService(repo)
    tax = await service.create_tax(
        db, company_id=current_user.company_id, obj_in=obj_in, user_id=current_user.id
    )
    return TaxConfigurationResponse.model_validate(tax)


@router.put(
    "/{id}",
    response_model=TaxConfigurationResponse,
    summary="Update tax configuration",
)
async def update_tax(
    id: uuid.UUID,
    obj_in: TaxConfigurationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> TaxConfigurationResponse:
    """
    Update an existing tax configuration. Only accessible to ADMIN.
    """
    repo = TaxConfigurationRepository()
    service = TaxConfigurationService(repo)
    tax = await service.update_tax(
        db, company_id=current_user.company_id, id=id, obj_in=obj_in, user_id=current_user.id
    )
    return TaxConfigurationResponse.model_validate(tax)


@router.delete(
    "/{id}",
    response_model=TaxConfigurationResponse,
    summary="Soft delete tax configuration",
)
async def delete_tax(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> TaxConfigurationResponse:
    """
    Delete a tax configuration if not in use. Only accessible to ADMIN.
    """
    repo = TaxConfigurationRepository()
    service = TaxConfigurationService(repo)
    tax = await service.delete_tax(db, company_id=current_user.company_id, id=id)
    return TaxConfigurationResponse.model_validate(tax)
