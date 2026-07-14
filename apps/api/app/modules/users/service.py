import uuid
from typing import Any, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password
from app.shared.errors.app_error import ConflictException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.base import UserRole, UserStatus
from app.db.models.company import User
from app.modules.users.repository import UserRepository
from app.modules.users.schemas import UserCreate, UserUpdate
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)


class UserService(BaseService[User, UserRepository]):
    """
    Service class managing User operations.
    Enforces password hashing, email uniqueness, and admin deletion logic.
    """

    def __init__(self, repository: UserRepository) -> None:
        super().__init__(repository)

    async def create_user(
        self, db: AsyncSession, *, obj_in: UserCreate
    ) -> User:
        """
        Create a new user with a hashed password.
        """
        # Check email uniqueness
        existing = await self.repository.get_by_email(db, obj_in.email)
        if existing:
            raise ConflictException("Email address is already registered.")

        # Hash the password
        hashed_password = hash_password(obj_in.password)

        user = User(
            company_id=obj_in.company_id,
            full_name=obj_in.full_name,
            email=obj_in.email.lower(),
            phone=obj_in.phone,
            password_hash=hashed_password,
            role=obj_in.role,
            visible_pages=obj_in.visible_pages,
            status=obj_in.status,
        )

        logger.info("user_created", email=user.email, role=getattr(user.role, "value", user.role))
        return await self.repository.create(db, obj_in=user)

    async def update_user(
        self, db: AsyncSession, *, db_obj: User, obj_in: UserUpdate
    ) -> User:
        """
        Update an existing user. Hashes new password if provided.
        """
        update_data = obj_in.model_dump(exclude_unset=True)

        # Handle password hashing if being updated
        if "password" in update_data and update_data["password"]:
            update_data["password_hash"] = hash_password(update_data["password"])
            del update_data["password"]

        if "email" in update_data:
            email_val = update_data["email"].lower()
            existing = await self.repository.get_by_email(db, email_val)
            if existing and existing.id != db_obj.id:
                raise ConflictException("Email is already registered by another user.")
            update_data["email"] = email_val

        # Prevent removing last active admin status/role changes
        if "status" in update_data or "role" in update_data:
            if db_obj.role.upper() == "ADMIN":
                # If trying to deactivate or demote this admin
                new_status = update_data.get("status", db_obj.status)
                new_role = update_data.get("role", db_obj.role)
                if new_status == UserStatus.INACTIVE or new_role.upper() != "ADMIN":
                    admin_count = await self.repository.count_admins(db, db_obj.company_id)
                    if admin_count <= 1:
                        raise ValidationException(
                            "Cannot deactivate or demote the only active administrator in the company."
                        )

        logger.info("user_updated", user_id=str(db_obj.id))
        return await self.repository.update(db, db_obj=db_obj, obj_in=update_data)

    async def delete_user(
        self, db: AsyncSession, *, id: uuid.UUID, current_user_id: uuid.UUID
    ) -> User:
        """
        Delete a user record. Prevents self-deletion and removing the last admin.
        """
        if id == current_user_id:
            raise ValidationException("Administrators cannot delete their own accounts.")

        user = await self.repository.get_by_id(db, id)
        if not user:
            from app.shared.errors.app_error import NotFoundException
            raise NotFoundException("User not found.")

        # Prevent deleting the last active admin
        if user.role.upper() == "ADMIN":
            admin_count = await self.repository.count_admins(db, user.company_id)
            if admin_count <= 1:
                raise ValidationException(
                    "Cannot delete the only active administrator in the company."
                )

        logger.info("user_deleted", user_id=str(id))
        deleted_user = await self.repository.delete(db, id=id)
        # Ensure we return a User object
        if not deleted_user:
            from app.shared.errors.app_error import NotFoundException
            raise NotFoundException("User not found.")
        return deleted_user

    async def get_users_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[User], int]:
        """
        Get paginated users list and count under a company.
        """
        items = await self.repository.get_paginated(
            db,
            company_id=company_id,
            skip=skip,
            limit=limit,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(db, company_id=company_id, search=search)
        return items, total
