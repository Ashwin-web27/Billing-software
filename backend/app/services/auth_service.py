from datetime import timedelta
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.jwt import create_access_token
from app.auth.password import verify_password
from app.core.config import get_settings
from app.core.exceptions import UnauthorizedException
from app.core.logging import get_logger
from app.db.base import UserStatus
from app.models.company import User
from app.repositories.auth_repository import AuthRepository
from app.schemas.auth import TokenResponse, UserResponse

logger = get_logger(__name__)


class AuthService:
    """
    Service class managing Authentication and token generation.
    """

    def __init__(self, repository: AuthRepository) -> None:
        self.repository = repository

    async def authenticate_user(
        self, db: AsyncSession, email: str, password: str
    ) -> User:
        """
        Validate credentials and return User if successful.
        """
        user = await self.repository.get_by_email(db, email)
        if not user:
            logger.warning("auth_failed_user_not_found", email=email)
            raise UnauthorizedException("Invalid email or password.")

        if user.status != UserStatus.ACTIVE:
            logger.warning("auth_failed_inactive_user", email=email)
            raise UnauthorizedException("User account is inactive.")

        if not verify_password(password, user.password_hash):
            logger.warning("auth_failed_invalid_password", email=email)
            raise UnauthorizedException("Invalid email or password.")

        logger.info(
            "auth_successful", email=email, user_id=str(user.id), role=user.role
        )
        return user

    async def login_user(self, db: AsyncSession, user: User) -> TokenResponse:
        """
        Generate access token for the authenticated user.
        """
        settings = get_settings()
        expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

        # Build token claims
        token_data = {
            "sub": str(user.id),
            "email": user.email,
            "role": user.role.value,
        }

        access_token = create_access_token(
            data=token_data, expires_delta=expires_delta
        )

        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserResponse.model_validate(user),
        )
