from typing import Sequence

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.jwt import decode_access_token
from app.shared.utils.security import oauth2_scheme
from app.shared.errors.app_error import ForbiddenException, UnauthorizedException
from app.db.base import UserRole, UserStatus
from app.db.session import get_db
from app.db.models.company import User
from app.modules.auth.repository import AuthRepository


async def get_current_user(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(oauth2_scheme),
) -> User:
    """
    Dependency that validates the JWT access token and returns the current user.
    """
    payload = decode_access_token(token)
    if not payload:
        raise UnauthorizedException("Invalid or expired access token.")

    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedException("Invalid token payload claims.")

    repo = AuthRepository()
    user = await repo.get_by_id(db, user_id)
    if not user:
        raise UnauthorizedException("Authenticated user not found.")

    if user.status != UserStatus.ACTIVE:
        raise UnauthorizedException("User account is inactive.")

    return user


class RequireRole:
    """
    Dependency class to enforce Role-Based Access Control (RBAC).
    """

    def __init__(self, allowed_roles: Sequence[UserRole]) -> None:
        self.allowed_roles = allowed_roles

    def __call__(self, current_user: User = Depends(get_current_user)) -> User:
        allowed_str_roles = {getattr(r, "value", r).upper() for r in self.allowed_roles}
        user_role_str = current_user.role.upper() if current_user.role else ""

        # RequireStaff allows any active user since any registered user is staff of the company.
        is_require_staff = "STAFF" in allowed_str_roles and len(allowed_str_roles) >= 4

        if is_require_staff:
            if not user_role_str:
                raise ForbiddenException("User role is not specified.")
        else:
            if user_role_str not in allowed_str_roles:
                raise ForbiddenException(
                    f"Role '{current_user.role}' is not authorized to access this resource."
                )
        return current_user


# Pre-configured RBAC dependencies
RequireAdmin = RequireRole([UserRole.ADMIN])
RequireStaff = RequireRole(
    [UserRole.ADMIN, UserRole.MANAGER, UserRole.ACCOUNTANT, UserRole.STAFF]
)
