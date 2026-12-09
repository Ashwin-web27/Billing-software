import re
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

GSTIN_REGEX = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$")

INDIAN_STATES: set[str] = {
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
    "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
    "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
    "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
    "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
    "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Andaman and Nicobar Islands", "Chandigarh",
    "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
    "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
}


# -------------------------------------------------------------------------
# Common
# -------------------------------------------------------------------------

class APIModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


# -------------------------------------------------------------------------
# Registration
# -------------------------------------------------------------------------

class RegisterRequest(BaseModel):
    owner_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(min_length=8)
    phone: str | None = Field(default=None, max_length=30)

    company_name: str = Field(min_length=2, max_length=255)
    company_gstin: str | None = Field(default=None, max_length=15)
    company_state: str = Field(min_length=2, max_length=100)

    @field_validator("owner_name", "company_name", "company_state", mode="before")
    @classmethod
    def trim_required_text(cls, value: str) -> str:
        return value.strip()

    @field_validator("phone", "company_gstin", mode="before")
    @classmethod
    def trim_optional_text(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None

    @field_validator("owner_name", mode="after")
    @classmethod
    def validate_owner_name(cls, value: str) -> str:
        if value.isdigit():
            raise ValueError("Name cannot contain only numbers.")
        return value

    @field_validator("password", mode="after")
    @classmethod
    def validate_password_complexity(cls, value: str) -> str:
        if not re.search(r"[A-Z]", value):
            raise ValueError("Password must contain at least one uppercase letter (A-Z).")
        if not re.search(r"[a-z]", value):
            raise ValueError("Password must contain at least one lowercase letter (a-z).")
        if not re.search(r"[0-9]", value):
            raise ValueError("Password must contain at least one numeric digit (0-9).")
        if not re.search(r"[^A-Za-z0-9]", value):
            raise ValueError("Password must contain at least one special character.")
        return value

    @field_validator("phone", mode="after")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not re.match(r"^[0-9]{10}$", value):
            raise ValueError("Phone number must be exactly 10 digits.")
        return value

    @field_validator("company_name", mode="after")
    @classmethod
    def validate_company_name(cls, value: str) -> str:
        if value.isdigit():
            raise ValueError("Business name cannot contain only numbers.")
        return value

    @field_validator("company_gstin", mode="after")
    @classmethod
    def validate_company_gstin(cls, value: str | None) -> str | None:
        if value is None:
            return None
        upper = value.upper()
        if not GSTIN_REGEX.match(upper):
            raise ValueError("Enter a valid 15-character GSTIN (e.g. 27ABCDE1234F1Z5).")
        return upper

    @field_validator("company_state", mode="after")
    @classmethod
    def validate_company_state(cls, value: str) -> str:
        matched = next((s for s in INDIAN_STATES if s.lower() == value.lower()), None)
        if not matched:
            raise ValueError("Please select a valid Indian state.")
        return matched


class RegisterResponse(APIModel):
    message: str
    user_id: UUID = Field(serialization_alias="userId")
    email_masked: str = Field(serialization_alias="emailMasked")
    expires_in_seconds: int = Field(serialization_alias="expiresInSeconds")


class VerifyEmailRequest(BaseModel):
    user_id: UUID = Field(validation_alias="userId")
    otp: str = Field(min_length=6, max_length=6)


# VerifyEmailResponse is defined further down, after AuthUserResponse and
# UserCompanyResponse exist — it deliberately mirrors LoginResponse's shape
# so the client can go straight to the dashboard after verifying, the same
# way it would after a normal login.


class ResendOtpRequest(BaseModel):
    user_id: UUID = Field(validation_alias="userId")


class ResendOtpResponse(APIModel):
    message: str
    expires_in_seconds: int = Field(serialization_alias="expiresInSeconds")


# -------------------------------------------------------------------------
# Login
# -------------------------------------------------------------------------

class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AuthUserResponse(APIModel):
    id: UUID
    name: str = Field(serialization_alias="name")
    email: EmailStr


class UserCompanyResponse(APIModel):
    company_id: UUID
    company_name: str
    gstin: str | None = None
    role: str
    is_default: bool
    is_active: bool
    permissions: list[str] = Field(default_factory=list)


class VerifyEmailResponse(APIModel):
    access_token: str = Field(serialization_alias="accessToken")
    refresh_token: str = Field(serialization_alias="refreshToken")
    token_type: str = Field(default="Bearer", serialization_alias="tokenType")
    user: AuthUserResponse
    active_company: UserCompanyResponse = Field(serialization_alias="activeCompany")


class LoginResponse(APIModel):
    access_token: str = Field(serialization_alias="accessToken")
    refresh_token: str = Field(serialization_alias="refreshToken")
    token_type: str = Field(default="Bearer", serialization_alias="tokenType")
    user: AuthUserResponse
    companies: list[UserCompanyResponse]
    active_company: UserCompanyResponse | None = Field(
        default=None,
        serialization_alias="activeCompany",
    )


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(validation_alias="refreshToken")


class RefreshTokenResponse(APIModel):
    access_token: str = Field(serialization_alias="accessToken")
    token_type: str = Field(default="Bearer", serialization_alias="tokenType")


class CurrentUserResponse(APIModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: EmailStr
    company_id: UUID
    role: str


class SwitchCompanyRequest(BaseModel):
    company_id: UUID


class SwitchCompanyResponse(APIModel):
    access_token: str = Field(serialization_alias="accessToken")
    token_type: str = Field(default="Bearer", serialization_alias="tokenType")
    company: UserCompanyResponse


class CompanyListResponse(BaseModel):
    data: list[UserCompanyResponse]


class CreateCompanyRequest(BaseModel):
    company_name: str = Field(min_length=2, max_length=255)
    company_gstin: str | None = Field(default=None, max_length=15)
    company_state: str = Field(min_length=2, max_length=100)

    @field_validator("company_name", "company_state", mode="before")
    @classmethod
    def trim_required_text(cls, value: str) -> str:
        return value.strip()

    @field_validator("company_gstin", mode="before")
    @classmethod
    def trim_gstin(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None


# -------------------------------------------------------------------------
# Password Reset
# -------------------------------------------------------------------------

class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(APIModel):
    message: str
    email_masked: str = Field(serialization_alias="emailMasked")
    expires_in_seconds: int = Field(serialization_alias="expiresInSeconds")


class ResetPasswordRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    email: EmailStr
    otp: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, validation_alias="newPassword")

