import uuid
from typing import Sequence

from fastapi import APIRouter, Depends, status, File, UploadFile, Path as PathParam
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException, ForbiddenException, ValidationException
from app.db.session import get_db
from app.db.models.company import Company, User
from app.modules.company.repository import CompanyRepository
from app.modules.company.schemas import CompanyCreate, CompanyResponse, CompanyUpdate
from app.modules.company.service import CompanyService
from app.shared.utils.file_upload_service import FileUploadService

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


@router.post(
    "/{id}/upload/{category}",
    response_model=CompanyResponse,
    summary="Upload company media asset",
)
async def upload_company_asset(
    id: uuid.UUID,
    category: str = PathParam(..., description="Asset category: logo, dark_logo, light_logo, favicon, signature, seal, qr_code"),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> Company:
    """
    Upload a company media asset (logo, signature, seal, etc.) and associate it with the company profile.
    """
    upload_map = {
        "logo": ("company_logo", "logo_url"),
        "dark_logo": ("dark_logo", "dark_logo_url"),
        "light_logo": ("light_logo", "light_logo_url"),
        "favicon": ("favicon", "favicon_url"),
        "signature": ("signature", "signature_url"),
        "seal": ("company_seal", "company_seal_url"),
        "qr_code": ("qr_code", "bank_qr_code_url"),
    }

    if category not in upload_map:
        raise ValidationException(f"Invalid asset category. Supported: {list(upload_map.keys())}")

    # Enforce company isolation
    if current_user.company_id != id:
        raise ForbiddenException("Access denied.")

    repo = CompanyRepository()
    service = CompanyService(repo)
    company = await service.get_by_id(db, id)
    if not company:
        raise NotFoundException("Company not found.")

    # Save file using FileUploadService
    upload_category, db_column = upload_map[category]
    svc = FileUploadService()
    content = await file.read()
    
    try:
        result = await svc.save_file(
            filename=file.filename or "unknown",
            content=content,
            content_type=file.content_type or "application/octet-stream",
            category=upload_category,
        )
    except ValueError as e:
        raise ValidationException(detail=str(e))

    # Construct file path/url (serve via standard uploads GET endpoint)
    # The uploads GET endpoint is at: /api/v1/uploads/{category}/{filename}
    file_url = f"/api/v1/uploads/{upload_category}/{result['filename']}"

    # Update company field in DB
    update_data = {db_column: file_url}
    updated_company = await service.update_company(db, db_obj=company, obj_in=CompanyUpdate(**update_data))

    return updated_company
