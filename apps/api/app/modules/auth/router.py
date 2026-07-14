from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import get_current_user, RequireAdmin, RequireStaff
from app.db.session import get_db
from app.db.models.company import User
from app.modules.auth.repository import AuthRepository
from app.modules.auth.schemas import TokenResponse, UserResponse
from app.modules.auth.service import AuthService

router = APIRouter()


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate user and obtain JWT token",
)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """
    OAuth2 compatible token login.
    Accepts form parameters:
    - **username**: User email address
    - **password**: User password
    """
    repo = AuthRepository()
    service = AuthService(repo)

    # In OAuth2PasswordRequestForm, 'username' holds the identifier (email)
    user = await service.authenticate_user(
        db, email=form_data.username, password=form_data.password
    )
    return await service.login_user(db, user)


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current user profile",
)
async def get_me(
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    """
    Return profile details of the currently authenticated user.
    """
    return UserResponse.model_validate(current_user)


@router.get(
    "/admin-test",
    response_model=str,
    summary="Admin only endpoint test",
)
async def admin_test(
    current_user: User = Depends(RequireAdmin),
) -> str:
    """
    Verification endpoint only accessible by users with the ADMIN role.
    """
    return "admin check passed"


@router.get(
    "/staff-test",
    response_model=str,
    summary="Staff, Accountant, Manager, and Admin endpoint test",
)
async def staff_test(
    current_user: User = Depends(RequireStaff),
) -> str:
    """
    Verification endpoint accessible by any authenticated active staff member.
    """
    return "staff check passed"


# Register the registration route
from app.modules.auth.register_router import router as register_router
router.include_router(register_router)

# Register the enterprise routes
from app.modules.auth.enterprise_router import router as enterprise_router
router.include_router(enterprise_router)
