"""
First-time setup API endpoint.
"""

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies.db import get_db
from app.models.company import Company, User
from app.schemas.setup import SetupRequest, SetupResponse
from app.services.setup_service import SetupService

router = APIRouter()


@router.post(
    "/",
    response_model=SetupResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Initialize the application (first-time setup)",
    description=(
        "Create the first company profile and administrative user. "
        "This endpoint is public ONLY when the database is completely uninitialized "
        "(zero companies and zero users). Once initialized, it returns a 403 Forbidden error "
        "and is permanently disabled."
    ),
    responses={
        201: {
            "description": "Application initialized successfully.",
            "model": SetupResponse,
        },
        403: {
            "description": "Application has already been initialized.",
            "content": {
                "application/json": {
                    "example": {"detail": "Application has already been initialized."}
                }
            },
        },
    },
)
async def initialize_app(
    obj_in: SetupRequest,
    db: AsyncSession = Depends(get_db),
) -> SetupResponse | JSONResponse:
    """
    Perform first-time application setup by creating the initial company and admin user.
    """
    # 1. Enforce setup check: zero companies and zero users
    company_count_res = await db.execute(select(func.count(Company.id)))
    company_count = company_count_res.scalar() or 0

    user_count_res = await db.execute(select(func.count(User.id)))
    user_count = user_count_res.scalar() or 0

    if company_count > 0 or user_count > 0:
        return JSONResponse(
            status_code=status.HTTP_403_FORBIDDEN,
            content={"detail": "Application has already been initialized."},
        )

    # 2. Perform initialization logic
    service = SetupService()
    await service.initialize_application(db, obj_in=obj_in)

    return SetupResponse(message="Application initialized successfully.")
