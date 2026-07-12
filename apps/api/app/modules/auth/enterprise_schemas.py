"""
Pydantic validation schemas for enterprise authentication.
"""

from pydantic import BaseModel, EmailStr, Field, field_validator
from app.shared.utils.password import validate_password_strength


class RefreshTokenRequest(BaseModel):
    """Schema for access token refresh request."""
    refresh_token: str = Field(..., description="The raw refresh token string")


class SendVerificationRequest(BaseModel):
    """Schema for requesting a new verification email."""
    email: EmailStr = Field(..., description="Email address to send verification code to")


class VerifyEmailRequest(BaseModel):
    """Schema for email verification request."""
    token: str = Field(..., description="Verification token sent to email")


class ForgotPasswordRequest(BaseModel):
    """Schema for password reset request."""
    email: EmailStr = Field(..., description="Email address linked to the user account")


class ResetPasswordRequest(BaseModel):
    """Schema for setting a new password using reset token."""
    token: str = Field(..., description="Password reset token")
    new_password: str = Field(..., min_length=8, description="New secure password")

    @field_validator("new_password")
    @classmethod
    def validate_new_password_strength(cls, v: str) -> str:
        ok, err = validate_password_strength(v)
        if not ok:
            raise ValueError(err)
        return v


class ChangePasswordRequest(BaseModel):
    """Schema for updating password while authenticated."""
    current_password: str = Field(..., description="Current user password")
    new_password: str = Field(..., min_length=8, description="New secure password")

    @field_validator("new_password")
    @classmethod
    def validate_new_password_strength(cls, v: str) -> str:
        ok, err = validate_password_strength(v)
        if not ok:
            raise ValueError(err)
        return v
