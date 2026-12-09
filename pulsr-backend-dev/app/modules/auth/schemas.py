from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=200)


class UserResponse(BaseModel):
    id: str
    email: EmailStr
    roles: list[str]
    permissions: list[str] = []


class LoginResponse(BaseModel):
    user: UserResponse
    accessToken: str | None = None

