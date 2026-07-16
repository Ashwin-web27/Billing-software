from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class APIModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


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


class LoginResponse(APIModel):
    access_token: str = Field(serialization_alias="accessToken")
    refresh_token: str = Field(serialization_alias="refreshToken")
    token_type: str = Field(default="Bearer", serialization_alias="tokenType")
    user: AuthUserResponse
    companies: list[UserCompanyResponse]
    active_company: UserCompanyResponse | None = Field(default=None, serialization_alias="activeCompany")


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
