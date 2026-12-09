from pydantic import BaseModel, EmailStr, Field


class RoleResponse(BaseModel):
    name: str
    permissions: list[str]


class RoleUpsertRequest(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    permissions: list[str] = Field(default_factory=list)


class UserAdminResponse(BaseModel):
    id: str
    email: EmailStr
    roles: list[str]
    permissions: list[str]


class UserCreateRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=200)
    roles: list[str] = Field(default_factory=list)


class UserUpdateRequest(BaseModel):
    roles: list[str] | None = None
    password: str | None = Field(default=None, min_length=6, max_length=200)

