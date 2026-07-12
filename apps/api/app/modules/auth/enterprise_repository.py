"""
Repository layer for enterprise authentication models.
"""

import uuid
from datetime import datetime, timezone
from typing import Optional, Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.enterprise_auth import (
    RefreshToken,
    EmailVerification,
    PasswordResetRequest,
    UserActivityLog,
)
from app.shared.utils.base_repository import BaseRepository


class RefreshTokenRepository(BaseRepository[RefreshToken]):
    """Repository for RefreshToken operations."""

    def __init__(self):
        super().__init__(RefreshToken)

    async def get_by_hash(self, db: AsyncSession, token_hash: str) -> Optional[RefreshToken]:
        """Retrieve a refresh token by its SHA-256 hash."""
        result = await db.execute(
            select(self.model).filter(
                self.model.token_hash == token_hash,
                self.model.revoked == False
            )
        )
        return result.scalars().first()

    async def revoke_token(self, db: AsyncSession, db_obj: RefreshToken) -> RefreshToken:
        """Mark a refresh token as revoked."""
        return await self.update(db, db_obj=db_obj, obj_in={"revoked": True})


class EmailVerificationRepository(BaseRepository[EmailVerification]):
    """Repository for EmailVerification operations."""

    def __init__(self):
        super().__init__(EmailVerification)

    async def get_by_token(self, db: AsyncSession, token: str) -> Optional[EmailVerification]:
        """Retrieve an email verification request by token."""
        result = await db.execute(
            select(self.model).filter(
                self.model.verification_token == token,
                self.model.verified == False
            )
        )
        return result.scalars().first()


class PasswordResetRequestRepository(BaseRepository[PasswordResetRequest]):
    """Repository for PasswordResetRequest operations."""

    def __init__(self):
        super().__init__(PasswordResetRequest)

    async def get_by_token(self, db: AsyncSession, token: str) -> Optional[PasswordResetRequest]:
        """Retrieve a password reset request by token."""
        result = await db.execute(
            select(self.model).filter(
                self.model.reset_token == token,
                self.model.used == False
            )
        )
        return result.scalars().first()


class UserActivityLogRepository(BaseRepository[UserActivityLog]):
    """Repository for UserActivityLog operations."""

    def __init__(self):
        super().__init__(UserActivityLog)

    async def get_by_user(self, db: AsyncSession, user_id: uuid.UUID) -> Sequence[UserActivityLog]:
        """Retrieve activity logs for a user ordered by newest first."""
        result = await db.execute(
            select(self.model)
            .filter(self.model.user_id == user_id)
            .order_by(self.model.created_at.desc())
        )
        return result.scalars().all()
