import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.modules.users.repository import UserRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.users.schemas import UserCreate, UserResponse, UserUpdate
from app.modules.users.service import UserService

router = APIRouter()


@router.get(
    "/",
    response_model=PaginatedResponse[UserResponse],
    summary="List and filter users",
)
async def list_users(
    params: PaginationParams = Depends(),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[UserResponse]:
    """
    Retrieve a paginated list of users for the current user's company.
    Supports searching by name or email, pagination, and sorting.
    """
    repo = UserRepository()
    service = UserService(repo)
    items, total = await service.get_users_paginated(
        db,
        company_id=current_user.company_id,
        skip=params.skip,
        limit=params.page_size,
        search=params.search,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )
    return PaginatedResponse.create(
        items=[UserResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get(
    "/{id}",
    response_model=UserResponse,
    summary="Get user details by ID",
)
async def get_user_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> UserResponse:
    """
    Retrieve user profile information by their user ID.
    """
    repo = UserRepository()
    service = UserService(repo)
    user = await service.get_by_id(db, id)
    if not user or user.company_id != current_user.company_id:
        raise NotFoundException("User not found.")
    return UserResponse.model_validate(user)


@router.post(
    "/",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new user",
)
async def create_user(
    obj_in: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> UserResponse:
    """
    Create a new user within the administrator's company.
    """
    # Force the new user to belong to the administrator's company
    obj_in.company_id = current_user.company_id
    repo = UserRepository()
    service = UserService(repo)
    user = await service.create_user(db, obj_in=obj_in)
    return UserResponse.model_validate(user)


@router.put(
    "/{id}",
    response_model=UserResponse,
    summary="Update user details",
)
async def update_user(
    id: uuid.UUID,
    obj_in: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> UserResponse:
    """
    Update details of an existing user.
    """
    repo = UserRepository()
    service = UserService(repo)
    user = await service.get_by_id(db, id)
    if not user or user.company_id != current_user.company_id:
        raise NotFoundException("User not found.")
    updated_user = await service.update_user(db, db_obj=user, obj_in=obj_in)
    return UserResponse.model_validate(updated_user)


@router.delete(
    "/{id}",
    response_model=UserResponse,
    summary="Delete a user",
)
async def delete_user(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> UserResponse:
    """
    Delete a user account.
    Administrators cannot delete their own accounts.
    """
    repo = UserRepository()
    service = UserService(repo)
    deleted_user = await service.delete_user(
        db, id=id, current_user_id=current_user.id
    )
    return UserResponse.model_validate(deleted_user)
