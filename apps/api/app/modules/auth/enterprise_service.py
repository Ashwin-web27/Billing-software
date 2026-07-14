"""
Service layer for enterprise authentication features.
"""

import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.shared.errors.app_error import ConflictException, NotFoundException, UnauthorizedException, ValidationException
from app.db.base import UserRole, UserStatus
from app.db.models.company import User
from app.db.models.enterprise_auth import RefreshToken, EmailVerification, PasswordResetRequest, UserActivityLog
from app.modules.auth.enterprise_repository import (
    RefreshTokenRepository,
    EmailVerificationRepository,
    PasswordResetRequestRepository,
    UserActivityLogRepository,
)
from app.modules.users.repository import UserRepository
from app.shared.utils.jwt import create_access_token
from app.modules.auth.schemas import TokenResponse, UserResponse
from passlib.hash import bcrypt


class EnterpriseAuthService:
    """
    Service class orchestrating enterprise security workflows.
    """

    def __init__(self) -> None:
        self.user_repo = UserRepository()
        self.refresh_repo = RefreshTokenRepository()
        self.verification_repo = EmailVerificationRepository()
        self.reset_repo = PasswordResetRequestRepository()
        self.activity_repo = UserActivityLogRepository()

    def _hash_token(self, token: str) -> str:
        """Hash a token using SHA-256 for secure storage."""
        return hashlib.sha256(token.encode("utf-8")).hexdigest()

    async def log_activity(
        self,
        db: AsyncSession,
        *,
        user_id: uuid.UUID,
        action: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        """Log a user activity to the user_activity_logs table."""
        log = UserActivityLog(
            user_id=user_id,
            action=action,
            ip_address=ip_address,
            user_agent=user_agent
        )
        await self.activity_repo.create(db, obj_in=log)

    async def generate_refresh_token(self, db: AsyncSession, *, user_id: uuid.UUID) -> str:
        """Generate, hash, and store a refresh token, returning the raw token."""
        settings = get_settings()
        raw_token = secrets.token_hex(32)
        token_hash = self._hash_token(raw_token)
        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        refresh_token_obj = RefreshToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
            revoked=False
        )
        await self.refresh_repo.create(db, obj_in=refresh_token_obj)
        return raw_token

    async def refresh_session(
        self,
        db: AsyncSession,
        *,
        refresh_token: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> TokenResponse:
        """Exchange a refresh token for a new access token and rotated refresh token."""
        token_hash = self._hash_token(refresh_token)
        db_token = await self.refresh_repo.get_by_hash(db, token_hash)

        if not db_token:
            raise UnauthorizedException("Invalid or expired refresh token.")

        if db_token.expires_at < datetime.now(timezone.utc):
            raise UnauthorizedException("Refresh token has expired.")

        user = await self.user_repo.get_by_id(db, db_token.user_id)
        if not user:
            raise UnauthorizedException("User not found.")

        if user.status != UserStatus.ACTIVE:
            raise UnauthorizedException("User account is inactive.")

        if user.account_locked_until and user.account_locked_until > datetime.now(timezone.utc):
            raise UnauthorizedException("User account is locked.")

        # Revoke the used refresh token (rotation)
        await self.refresh_repo.revoke_token(db, db_token)

        # Generate new pair
        settings = get_settings()
        new_refresh_token = await self.generate_refresh_token(db, user_id=user.id)

        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        token_data = {
            "sub": str(user.id),
            "email": user.email,
            "role": getattr(user.role, "value", user.role),
        }
        new_access_token = create_access_token(data=token_data, expires_delta=access_token_expires)

        # Log refresh activity
        await self.log_activity(
            db,
            user_id=user.id,
            action="TOKEN_REFRESH",
            ip_address=ip_address,
            user_agent=user_agent
        )

        return TokenResponse(
            access_token=new_access_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserResponse.model_validate(user),
            refresh_token=new_refresh_token,
        )

    async def revoke_session(self, db: AsyncSession, *, refresh_token: str) -> None:
        """Revoke a refresh token to perform logout from one device."""
        token_hash = self._hash_token(refresh_token)
        db_token = await self.refresh_repo.get_by_hash(db, token_hash)
        if db_token:
            await self.refresh_repo.revoke_token(db, db_token)

    async def send_verification(self, db: AsyncSession, *, email: str) -> str:
        """Create and store an email verification token."""
        user = await self.user_repo.get_by_email(db, email)
        if not user:
            raise NotFoundException("User not found.")

        raw_token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(hours=24)

        verification_obj = EmailVerification(
            user_id=user.id,
            verification_token=raw_token,
            expires_at=expires_at,
            verified=False
        )
        await self.verification_repo.create(db, obj_in=verification_obj)

        # In production, send email here. In dev/testing, print to stdout/logs.
        print(f"EMAIL VERIFICATION TOKEN for {email}: {raw_token}")
        return raw_token

    async def verify_email(
        self,
        db: AsyncSession,
        *,
        token: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        """Validate email verification token and update user state."""
        db_verification = await self.verification_repo.get_by_token(db, token)
        if not db_verification:
            raise ValidationException("Invalid or expired verification token.")

        if db_verification.expires_at < datetime.now(timezone.utc):
            raise ValidationException("Verification token has expired.")

        user = await self.user_repo.get_by_id(db, db_verification.user_id)
        if not user:
            raise ValidationException("User not found.")

        # Update verification state
        await self.verification_repo.update(db, db_obj=db_verification, obj_in={"verified": True})
        await self.user_repo.update(db, db_obj=user, obj_in={"email_verified": True})

        await self.log_activity(
            db,
            user_id=user.id,
            action="EMAIL_VERIFIED",
            ip_address=ip_address,
            user_agent=user_agent
        )

    async def request_password_reset(self, db: AsyncSession, *, email: str) -> Optional[str]:
        """Create a password reset token and update user reset fields."""
        user = await self.user_repo.get_by_email(db, email)
        if not user:
            return None  # Prevent email enumeration

        raw_token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(hours=2)

        reset_obj = PasswordResetRequest(
            user_id=user.id,
            reset_token=raw_token,
            expires_at=expires_at,
            used=False
        )
        await self.reset_repo.create(db, obj_in=reset_obj)

        # Update user columns as well
        await self.user_repo.update(
            db,
            db_obj=user,
            obj_in={
                "password_reset_token": raw_token,
                "password_reset_expires_at": expires_at,
            }
        )

        print(f"PASSWORD RESET TOKEN for {email}: {raw_token}")
        return raw_token

    async def reset_password(
        self,
        db: AsyncSession,
        *,
        token: str,
        new_password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        """Reset password using a valid reset token."""
        db_reset = await self.reset_repo.get_by_token(db, token)
        if not db_reset:
            raise ValidationException("Invalid or expired reset token.")

        if db_reset.expires_at < datetime.now(timezone.utc):
            raise ValidationException("Reset token has expired.")

        user = await self.user_repo.get_by_id(db, db_reset.user_id)
        if not user:
            raise ValidationException("User not found.")

        hashed_password = bcrypt.hash(new_password)

        # Update password reset tables
        await self.reset_repo.update(db, db_obj=db_reset, obj_in={"used": True})
        await self.user_repo.update(
            db,
            db_obj=user,
            obj_in={
                "password_hash": hashed_password,
                "password_changed_at": datetime.now(timezone.utc),
                "password_reset_token": None,
                "password_reset_expires_at": None,
            }
        )

        # Log password reset activity
        await self.log_activity(
            db,
            user_id=user.id,
            action="PASSWORD_RESET",
            ip_address=ip_address,
            user_agent=user_agent
        )

    async def change_password(
        self,
        db: AsyncSession,
        *,
        user: User,
        current_password: str,
        new_password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        """Update current authenticated user's password."""
        from app.shared.utils.password import verify_password
        if not verify_password(current_password, user.password_hash):
            raise UnauthorizedException("Invalid current password.")

        hashed_password = bcrypt.hash(new_password)

        await self.user_repo.update(
            db,
            db_obj=user,
            obj_in={
                "password_hash": hashed_password,
                "password_changed_at": datetime.now(timezone.utc),
            }
        )

        # Log password change activity
        await self.log_activity(
            db,
            user_id=user.id,
            action="PASSWORD_CHANGE",
            ip_address=ip_address,
            user_agent=user_agent
        )
