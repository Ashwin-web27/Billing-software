import uuid
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr

from app.db.base import UserRole, UserStatus


class LoginRequest(BaseModel):
    """
    Schema for login request parameters.
    """

    email: EmailStr
    password: str


class UserResponse(BaseModel):
    """
    Schema representing user profile details returned in API responses.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    role: UserRole
    status: UserStatus


class TokenResponse(BaseModel):
    """
    Schema representing a successful login token response.
    """

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse
    refresh_token: Optional[str] = None
