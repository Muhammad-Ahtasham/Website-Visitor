from datetime import datetime

from pydantic import BaseModel, Field, HttpUrl, field_serializer, field_validator


class CreateClientRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    websiteUrl: HttpUrl
    industry: str | None = Field(default=None, max_length=100)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Name cannot be blank")
        return v.strip()


class UpdateClientRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    websiteUrl: HttpUrl | None = None
    industry: str | None = Field(default=None, max_length=100)

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, v: str | None) -> str | None:
        if v is not None and not v.strip():
            raise ValueError("Name cannot be blank")
        return v.strip() if v else v


class ClientResponse(BaseModel):
    id: str
    name: str
    websiteUrl: str
    industry: str | None
    createdAt: datetime
    pixelCount: int
    totalVisitors: int
    identifiedVisitors: int
    matchRate: float

    @field_serializer("createdAt")
    def serialize_created_at(self, value: datetime) -> str:
        return value.isoformat()
