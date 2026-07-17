from uuid import UUID
from pydantic import BaseModel, EmailStr, Field
from app.modules.auth.schemas import APIModel

class UserResponse(APIModel):
    id: UUID
    name: str = Field(serialization_alias="name")
    email: EmailStr
    role: str
    permissions: list[str] = Field(default_factory=list)

class UserListResponse(APIModel):
    data: list[UserResponse]

class UserCreateInput(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str
    permissions: list[str] = Field(default_factory=list)

class UserUpdateInput(BaseModel):
    role: str
    permissions: list[str] = Field(default_factory=list)
