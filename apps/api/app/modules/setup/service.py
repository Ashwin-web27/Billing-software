"""
Service layer for the application setup system.
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from app.shared.utils.password import hash_password

from app.db.models.company import Company, User
from app.modules.setup.schemas import SetupRequest
from app.db.base import UserRole, UserStatus
from app.shared.utils.logging import get_logger
from app.shared.errors.app_error import ConflictException

logger = get_logger(__name__)


class SetupService:
    """
    Service class managing the first-time setup system.
    """

    async def initialize_application(self, db: AsyncSession, *, obj_in: SetupRequest) -> None:
        """
        Create a Company and an Admin User within one database transaction.
        """
        # 1. Validation Checks for Unique Fields
        company_stmt = select(Company).where(
            or_(
                Company.email == obj_in.company_email.lower(),
                Company.gstin == obj_in.gstin.upper(),
                Company.pan == obj_in.pan.upper()
            )
        )
        existing_company = (await db.execute(company_stmt)).scalars().first()
        
        if existing_company:
            if existing_company.email == obj_in.company_email.lower():
                raise ConflictException("Company email is already registered.")
            elif existing_company.gstin == obj_in.gstin.upper():
                raise ConflictException("GSTIN is already registered to another company.")
            elif existing_company.pan == obj_in.pan.upper():
                raise ConflictException("PAN is already registered to another company.")

        # Check if Admin User email already exists
        user_stmt = select(User).where(User.email == obj_in.admin_email.lower())
        existing_user = (await db.execute(user_stmt)).scalars().first()
        if existing_user:
            raise ConflictException("Administrator email is already registered.")

        # 2. Create Company model instance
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

        # Hash password
        hashed_password = hash_password(obj_in.password)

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

        # Seed default tax configurations
        from app.modules.gst.repository import TaxConfigurationRepository
        from app.modules.gst.service import TaxConfigurationService
        tax_service = TaxConfigurationService(TaxConfigurationRepository())
        await tax_service.seed_default_taxes(db, company_id=company.id)

        logger.info(
            "application_setup_completed",
            company_name=company.company_name,
            company_id=str(company.id),
            admin_email=admin_user.email,
        )
