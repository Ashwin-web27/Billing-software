import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.db.base import UserRole, UserStatus


class UserCreate(BaseModel):
    """Schema for creating a user."""

    company_id: uuid.UUID
    full_name: str = Field(..., min_length=1, max_length=255)
    email: EmailStr
    phone: Optional[str] = Field(None, max_length=15)
    password: str = Field(..., min_length=8)
    role: str = "STAFF"
    visible_pages: List[str] = Field(default_factory=list)
    status: UserStatus = UserStatus.ACTIVE


class UserUpdate(BaseModel):
    """Schema for updating a user."""

    full_name: Optional[str] = Field(None, min_length=1, max_length=255)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=15)
    password: Optional[str] = Field(None, min_length=8)
    role: Optional[str] = None
    visible_pages: Optional[List[str]] = None
    status: Optional[UserStatus] = None


class UserResponse(BaseModel):
    """Schema for returning user information."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    role: str
    visible_pages: List[str] = Field(default_factory=list)
    status: UserStatus
    created_at: datetime
    updated_at: datetime
