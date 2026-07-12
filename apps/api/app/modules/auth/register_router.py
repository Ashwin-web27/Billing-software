"""
Staff registration API route.
"""

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin
from app.db.session import get_db
from app.db.models.company import User
from app.modules.auth.register_schemas import RegisterRequest, RegisterResponse
from app.modules.users.schemas import UserResponse
from app.modules.auth.register_service import RegisterService

router = APIRouter()


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new staff member (Admin only)",
    description=(
        "Register a new staff user. The new user will be assigned the 'STAFF' role, "
        "marked as 'ACTIVE', and automatically linked to the administrator's company. "
        "Only accessible by users with the 'ADMIN' role."
    ),
    responses={
        201: {
            "description": "Staff registered successfully.",
            "model": RegisterResponse,
            "content": {
                "application/json": {
                    "example": {
                        "message": "Staff registered successfully.",
                        "user": {
                            "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
                            "company_id": "c3f85f64-5717-4562-b3fc-2c963f66afa6",
                            "full_name": "John Doe",
                            "email": "john.doe@example.com",
                            "phone": "9876543210",
                            "role": "STAFF",
                            "status": "ACTIVE",
                            "created_at": "2026-07-08T10:00:00Z",
                            "updated_at": "2026-07-08T10:00:00Z"
                        }
                    }
                }
            }
        },
        403: {
            "description": "Forbidden - Only admins can access this resource.",
            "content": {
                "application/json": {
                    "example": {
                        "error_code": "FORBIDDEN",
                        "detail": "Role 'STAFF' is not authorized to access this resource.",
                        "status_code": 403
                    }
                }
            }
        },
        409: {
            "description": "Conflict - Email or Phone number already exists.",
            "content": {
                "application/json": {
                    "example": {
                        "error_code": "RESOURCE_CONFLICT",
                        "detail": "Email address is already registered.",
                        "status_code": 409
                    }
                }
            }
        },
    },
)
async def register_staff_endpoint(
    obj_in: RegisterRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> RegisterResponse:
    """
    Endpoint for admins to register new staff users.
    """
    service = RegisterService()
    new_user = await service.register_staff(db, obj_in=obj_in, current_user=current_user)
    return RegisterResponse(
        message="Staff registered successfully.",
        user=UserResponse.model_validate(new_user),
    )
