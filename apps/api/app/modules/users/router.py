from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.db.models.user import User
from app.db.models.user_company import UserCompany
from app.modules.auth.service import AuthService
from app.modules.users.schemas import UserListResponse, UserResponse, UserCreateInput, UserUpdateInput
from app.shared.middleware.authenticate import CurrentUser


def require_admin(current_user: CurrentUser) -> None:
    if current_user.role.lower() != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "Only company ADMINs can manage users."}
        )


router = APIRouter(
    prefix="/users",
    tags=["User Management"],
    dependencies=[Depends(require_admin)]
)


@router.get("", response_model=UserListResponse)
def list_users(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> UserListResponse:
    stmt = (
        select(User, UserCompany)
        .join(UserCompany, User.id == UserCompany.user_id)
        .where(UserCompany.company_id == current_user.company_id)
        .order_by(User.full_name)
    )
    results = db.execute(stmt).all()
    data = []
    for user, uc in results:
        # Default all permissions if not explicitly stored yet
        perms = uc.permissions
        if perms is None:
            perms = ["dashboard", "customers", "vendors", "products", "settings"]
        data.append(UserResponse(
            id=user.id,
            name=user.full_name,
            email=user.email,
            role=uc.role,
            permissions=perms
        ))
    return UserListResponse(data=data)


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateInput,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> UserResponse:
    # Check if user already exists
    stmt = select(User).where(User.email == payload.email)
    user = db.scalar(stmt)

    if not user:
        # Create new user account
        user = User(
            full_name=payload.name,
            email=payload.email,
            password_hash=AuthService.hash_password(payload.password),
            email_verified=True,  # Pre-verified since added by Admin
        )
        db.add(user)
        db.flush()
    else:
        # Check if already a member of this company
        stmt = select(UserCompany).where(
            UserCompany.user_id == user.id,
            UserCompany.company_id == current_user.company_id
        )
        existing = db.scalar(stmt)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "ALREADY_MEMBER", "message": "This user is already a member of this company."}
            )

    # Check if this is their first company to mark as default
    stmt = select(func.count(UserCompany.id)).where(UserCompany.user_id == user.id)
    has_companies = db.scalar(stmt) > 0
    is_default = not has_companies

    # Add to company
    membership = UserCompany(
        user_id=user.id,
        company_id=current_user.company_id,
        role=payload.role.strip(),
        permissions=payload.permissions,
        is_default=is_default,
    )
    db.add(membership)
    db.commit()

    return UserResponse(
        id=user.id,
        name=user.full_name,
        email=user.email,
        role=membership.role,
        permissions=payload.permissions
    )


@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: UUID,
    payload: UserUpdateInput,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> UserResponse:
    stmt = select(User, UserCompany).join(UserCompany, User.id == UserCompany.user_id).where(
        UserCompany.user_id == user_id,
        UserCompany.company_id == current_user.company_id
    )
    res = db.execute(stmt).first()
    if not res:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "User not found in this company."}
        )
    user, membership = res

    # Prevent demoting the last Admin
    if membership.role.lower() == "admin" and payload.role.strip().lower() != "admin":
        stmt = select(func.count(UserCompany.id)).where(
            UserCompany.company_id == current_user.company_id,
            func.lower(UserCompany.role) == "admin"
        )
        admins_count = db.scalar(stmt)
        if admins_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "DEMOTE_FAILED", "message": "Cannot demote the last ADMIN of the company."}
            )

    membership.role = payload.role.strip()
    membership.permissions = payload.permissions
    db.commit()

    return UserResponse(
        id=user.id,
        name=user.full_name,
        email=user.email,
        role=membership.role,
        permissions=payload.permissions
    )


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: UUID,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
):
    if user_id == current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "DELETE_SELF_FAILED", "message": "You cannot remove yourself from the company."}
        )

    stmt = select(UserCompany).where(
        UserCompany.user_id == user_id,
        UserCompany.company_id == current_user.company_id
    )
    membership = db.scalar(stmt)
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "User not found in this company."}
        )

    # Prevent deleting the last Admin
    if membership.role.lower() == "admin":
        stmt = select(func.count(UserCompany.id)).where(
            UserCompany.company_id == current_user.company_id,
            func.lower(UserCompany.role) == "admin"
        )
        admins_count = db.scalar(stmt)
        if admins_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "DELETE_ADMIN_FAILED", "message": "Cannot remove the last ADMIN of the company."}
            )

    is_default = membership.is_default
    db.delete(membership)

    # If it was default, reassign default to another membership
    if is_default:
        stmt = select(UserCompany).where(UserCompany.user_id == user_id)
        other = db.scalars(stmt).first()
        if other:
            other.is_default = True

    db.commit()
