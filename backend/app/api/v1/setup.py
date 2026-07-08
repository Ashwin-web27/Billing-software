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
    summary="Register a new Company and Admin user",
    description=(
        "Register a new company profile and administrative user."
    ),
    responses={
        201: {
            "description": "Company registered successfully.",
            "model": SetupResponse,
        },
    },
)
async def initialize_app(
    obj_in: SetupRequest,
    db: AsyncSession = Depends(get_db),
) -> SetupResponse | JSONResponse:
    """
    Perform company registration by creating the company and admin user.
    """

    # 2. Perform initialization logic
    service = SetupService()
    await service.initialize_application(db, obj_in=obj_in)

    return SetupResponse(message="Application initialized successfully.")
