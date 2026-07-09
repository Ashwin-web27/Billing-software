"""
Service layer for staff registration.
"""

from sqlalchemy.ext.asyncio import AsyncSession
from passlib.hash import bcrypt

from app.models.company import User
from app.db.base import UserRole, UserStatus
from app.core.exceptions import ConflictException
from app.repositories.user_repository import UserRepository
from app.schemas.register import RegisterRequest
from app.core.logging import get_logger

logger = get_logger(__name__)


class RegisterService:
    """
    Service class managing staff registration workflow.
    """

    def __init__(self) -> None:
        self.user_repo = UserRepository()

    async def register_staff(
        self, db: AsyncSession, *, obj_in: RegisterRequest, current_user: User
    ) -> User:
        """
        Register a new staff member under the same company as the current admin.
        """
        # 1. Verify email uniqueness
        existing_email = await self.user_repo.get_by_email(db, obj_in.email)
        if existing_email:
            raise ConflictException("Email address is already registered.")

        # 2. Verify phone uniqueness
        existing_phone = await self.user_repo.get_by_phone(db, obj_in.phone)
        if existing_phone:
            raise ConflictException("Phone number is already registered.")

        # 3. Hash password using Passlib bcrypt
        hashed_password = bcrypt.hash(obj_in.password)

        # 4. Create User model instance
        new_user = User(
            company_id=current_user.company_id,
            full_name=obj_in.full_name,
            email=obj_in.email.lower(),
            phone=obj_in.phone,
            password_hash=hashed_password,
            role=obj_in.role,
            visible_pages=obj_in.visible_pages,
            status=UserStatus.ACTIVE,
            email_verified=False,
            phone_verified=False,
            created_by=current_user.id,
            updated_by=current_user.id,
        )

        # 5. Persist the User record
        created_user = await self.user_repo.create(db, obj_in=new_user)

        # 6. Log REGISTRATION activity
        from app.services.enterprise_auth_service import EnterpriseAuthService
        ent_service = EnterpriseAuthService()
        await ent_service.log_activity(
            db,
            user_id=created_user.id,
            action="REGISTRATION"
        )

        logger.info(
            "staff_registered",
            registered_email=created_user.email,
            company_id=str(created_user.company_id),
            admin_email=current_user.email,
        )

        return created_user
