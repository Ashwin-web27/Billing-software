import uuid
from typing import Sequence

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import RequireAdmin, RequireStaff
from app.core.exceptions import NotFoundException
from app.dependencies.db import get_db
from app.models.company import Company, User
from app.repositories.company import CompanyRepository
from app.schemas.company import CompanyCreate, CompanyResponse, CompanyUpdate
from app.services.company_service import CompanyService

router = APIRouter()


@router.post(
    "/",
    response_model=CompanyResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create company profile",
)
async def create_company(
    obj_in: CompanyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> Company:
    """
    Create a new company profile.
    Only one company profile can exist in the system.
    """
    repo = CompanyRepository()
    service = CompanyService(repo)
    return await service.create_company(db, obj_in=obj_in)


@router.get(
    "/",
    response_model=Sequence[CompanyResponse],
    summary="List company profile",
)
async def get_company_list(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> Sequence[Company]:
    """
    Retrieve the company profile list.
    """
    repo = CompanyRepository()
    service = CompanyService(repo)
    # Under standard SME operation, this lists all companies (typically 1 or 0)
    return await service.get_all(db)


@router.get(
    "/{id}",
    response_model=CompanyResponse,
    summary="Get company profile by ID",
)
async def get_company_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> Company:
    """
    Retrieve a specific company profile by its primary key.
    """
    repo = CompanyRepository()
    service = CompanyService(repo)
    company = await service.get_by_id(db, id)
    if not company:
        raise NotFoundException("Company not found.")
    return company


@router.put(
    "/{id}",
    response_model=CompanyResponse,
    summary="Update company details",
)
async def update_company(
    id: uuid.UUID,
    obj_in: CompanyUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> Company:
    """
    Update details of an existing company profile.
    """
    repo = CompanyRepository()
    service = CompanyService(repo)
    company = await service.get_by_id(db, id)
    if not company:
        raise NotFoundException("Company not found.")
    return await service.update_company(db, db_obj=company, obj_in=obj_in)


@router.delete(
    "/{id}",
    response_model=CompanyResponse,
    summary="Delete company profile",
)
async def delete_company(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> Company:
    """
    Remove a company profile by its primary key.
    """
    repo = CompanyRepository()
    service = CompanyService(repo)
    company = await service.get_by_id(db, id)
    if not company:
        raise NotFoundException("Company not found.")
    deleted = await service.delete(db, id=id)
    if not deleted:
        raise NotFoundException("Company not found.")
    return deleted
