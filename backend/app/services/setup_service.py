"""
Service layer for the application setup system.
"""

from sqlalchemy.ext.asyncio import AsyncSession
from passlib.hash import bcrypt

from app.models.company import Company, User
from app.schemas.setup import SetupRequest
from app.db.base import UserRole, UserStatus
from app.core.logging import get_logger

logger = get_logger(__name__)


class SetupService:
    """
    Service class managing the first-time setup system.
    """

    async def initialize_application(self, db: AsyncSession, *, obj_in: SetupRequest) -> None:
        """
        Create a Company and an Admin User within one database transaction.
        """
        # Create Company model instance
        company = Company(
            company_name=obj_in.company_name,
            gstin=obj_in.gstin.upper(),
            pan=obj_in.pan.upper(),
            address=obj_in.address,
            city=obj_in.city,
            state=obj_in.state,
            pincode=obj_in.pincode,
            phone=obj_in.phone,
            email=obj_in.company_email.lower(),
        )

        db.add(company)
        await db.flush()  # Flushes to database to generate ID and run DB checks/validations

        # Hash password using Passlib bcrypt
        hashed_password = bcrypt.hash(obj_in.password)

        # Create Admin User model instance
        admin_user = User(
            company_id=company.id,
            full_name=obj_in.admin_name,
            email=obj_in.admin_email.lower(),
            phone=obj_in.admin_phone if obj_in.admin_phone else None,
            password_hash=hashed_password,
            role=UserRole.ADMIN,
            status=UserStatus.ACTIVE,
        )

        db.add(admin_user)
        await db.flush()

        logger.info(
            "application_setup_completed",
            company_name=company.company_name,
            company_id=str(company.id),
            admin_email=admin_user.email,
        )
