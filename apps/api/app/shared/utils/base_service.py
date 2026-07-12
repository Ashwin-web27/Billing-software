from typing import Any, Generic, List, Optional, Sequence, TypeVar

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import Base
from app.shared.utils.base_repository import BaseRepository

ModelType = TypeVar("ModelType", bound=Base)
RepositoryType = TypeVar("RepositoryType", bound=BaseRepository)


class BaseService(Generic[ModelType, RepositoryType]):
    """
    Generic service layer coordinating repository operations.
    In Phase 2, this acts as a direct pass-through to database queries.
    Business rules and validation logic will be added in subsequent phases.
    """

    def __init__(self, repository: RepositoryType):
        self.repository = repository

    async def get_by_id(self, db: AsyncSession, id: Any) -> Optional[ModelType]:
        """
        Fetch a record by primary key.
        """
        return await self.repository.get_by_id(db, id)

    async def get_all(
        self, db: AsyncSession, *, skip: int = 0, limit: int = 100
    ) -> Sequence[ModelType]:
        """
        Fetch multiple records with optional pagination offsets.
        """
        return await self.repository.get_all(db, skip=skip, limit=limit)

    async def create(self, db: AsyncSession, *, obj_in: ModelType) -> ModelType:
        """
        Persist a new model instance.
        """
        return await self.repository.create(db, obj_in=obj_in)

    async def update(
        self, db: AsyncSession, *, db_obj: ModelType, obj_in: dict[str, Any]
    ) -> ModelType:
        """
        Update properties of an existing model instance.
        """
        return await self.repository.update(db, db_obj=db_obj, obj_in=obj_in)

    async def delete(self, db: AsyncSession, *, id: Any) -> Optional[ModelType]:
        """
        Delete a record from the database.
        """
        return await self.repository.delete(db, id=id)

    async def exists(self, db: AsyncSession, id: Any) -> bool:
        """
        Check existence by primary key.
        """
        return await self.repository.exists(db, id=id)
