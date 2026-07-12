from datetime import timedelta
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.jwt import create_access_token
from app.shared.utils.password import verify_password
from app.config import get_settings
from app.shared.errors.app_error import UnauthorizedException
from app.shared.utils.logging import get_logger
from app.db.base import UserStatus
from app.db.models.company import User
from app.modules.auth.repository import AuthRepository
from app.modules.auth.schemas import TokenResponse, UserResponse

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

        # Check account locking
        from datetime import datetime, timezone
        if user.account_locked_until and user.account_locked_until > datetime.now(timezone.utc):
            logger.warning("auth_failed_locked_account", email=email)
            raise UnauthorizedException("Account is temporarily locked. Please try again later.")

        settings = get_settings()

        if not verify_password(password, user.password_hash):
            logger.warning("auth_failed_invalid_password", email=email)
            
            # Increment failed attempts
            failed_attempts = user.failed_login_attempts + 1
            update_data = {"failed_login_attempts": failed_attempts}
            
            if failed_attempts >= settings.MAX_LOGIN_ATTEMPTS:
                from datetime import timedelta
                update_data["account_locked_until"] = datetime.now(timezone.utc) + timedelta(minutes=settings.LOCKOUT_DURATION_MINUTES)
                logger.warning("account_locked", email=email, duration_minutes=settings.LOCKOUT_DURATION_MINUTES)
            
            await self.repository.update(db, db_obj=user, obj_in=update_data)
            await db.flush()
            
            if failed_attempts >= settings.MAX_LOGIN_ATTEMPTS:
                raise UnauthorizedException("Account is locked due to too many failed attempts. Try again later.")
            raise UnauthorizedException("Invalid email or password.")

        # Successful login: reset attempts and lock, update last_login_at
        await self.repository.update(
            db,
            db_obj=user,
            obj_in={
                "failed_login_attempts": 0,
                "account_locked_until": None,
                "last_login_at": datetime.now(timezone.utc),
            }
        )
        await db.flush()

        logger.info(
            "auth_successful", email=email, user_id=str(user.id), role=user.role
        )
        return user

    async def login_user(self, db: AsyncSession, user: User) -> TokenResponse:
        """
        Generate access token and refresh token for the authenticated user.
        """
        settings = get_settings()
        expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

        # Build token claims
        token_data = {
            "sub": str(user.id),
            "email": user.email,
            "role": getattr(user.role, "value", user.role),
        }

        access_token = create_access_token(
            data=token_data, expires_delta=expires_delta
        )

        # Generate and store refresh token
        from app.modules.auth.enterprise_service import EnterpriseAuthService
        ent_service = EnterpriseAuthService()
        refresh_token = await ent_service.generate_refresh_token(db, user_id=user.id)

        # Log LOGIN activity
        await ent_service.log_activity(
            db,
            user_id=user.id,
            action="LOGIN"
        )

        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserResponse.model_validate(user),
            refresh_token=refresh_token,
        )
