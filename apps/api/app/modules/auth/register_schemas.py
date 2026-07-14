"""
Pydantic schemas for the staff registration module.
"""

from typing import List

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.modules.company.schemas import _validate_phone
from app.shared.utils.password import validate_password_strength
from app.modules.users.schemas import UserResponse


from app.db.base import UserRole


class RegisterRequest(BaseModel):
    """
    Schema for staff registration request.
    """
    full_name: str = Field(..., min_length=1, max_length=255, description="Full name of the staff member")
    email: EmailStr = Field(..., description="Unique email address of the staff member")
    phone: str = Field(..., description="Unique phone number of the staff member (10-15 digits)")
    password: str = Field(..., min_length=8, description="Login password (minimum 8 characters)")
    role: str = Field("STAFF", min_length=1, max_length=100, description="Role of the registered user")
    visible_pages: List[str] = Field(default_factory=list, description="Dashboard pages visible to this user")

    @field_validator("phone")
    @classmethod
    def validate_phone_number(cls, v: str) -> str:
        return _validate_phone(v)

    @field_validator("password")
    @classmethod
    def validate_password_strength_check(cls, v: str) -> str:
        ok, err = validate_password_strength(v)
        if not ok:
            raise ValueError(err)
        return v


class RegisterResponse(BaseModel):
    """
    Schema for staff registration response.
    """
    message: str = "Staff registered successfully."
    user: UserResponse
