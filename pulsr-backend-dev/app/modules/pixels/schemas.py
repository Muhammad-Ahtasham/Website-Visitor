from datetime import datetime

from pydantic import BaseModel, Field, HttpUrl, field_serializer, field_validator

from prisma.enums import PixelStatus


class CreatePixelRequest(BaseModel):
    clientId: str = Field(min_length=1)
    name: str = Field(min_length=1, max_length=255)
    targetUrl: HttpUrl

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Name cannot be blank")
        return v.strip()


class UpdatePixelRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    targetUrl: HttpUrl | None = None
    status: PixelStatus | None = None
    webhookUrl: str | None = Field(
        default=None,
        description="Zapier webhook URL. Send null/empty to disable.",
        max_length=2048,
    )
    webhookIntegrations: list[str] | None = Field(
        default=None,
        description="Enabled CRM destinations (hubspot|mailchimp|google_sheets|pipedrive).",
        max_length=10,
    )

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, v: str | None) -> str | None:
        if v is not None and not v.strip():
            raise ValueError("Name cannot be blank")
        return v.strip() if v else v

    @field_validator("webhookUrl")
    @classmethod
    def webhook_url_must_be_http(cls, v: str | None) -> str | None:
        if v is None:
            return None
        t = v.strip()
        if not t:
            return None
        # Zapier uses https://hooks.zapier.com/... (or any https endpoint the user owns)
        if not (t.startswith("https://") or t.startswith("http://")):
            raise ValueError("Webhook URL must start with http:// or https://")
        return t

    @field_validator("webhookIntegrations")
    @classmethod
    def webhook_integrations_validate(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        allowed = {"hubspot", "mailchimp", "google_sheets", "pipedrive"}
        normalized: list[str] = []
        for item in v:
            if not isinstance(item, str):
                continue
            key = item.strip().lower()
            if not key:
                continue
            if key not in allowed:
                raise ValueError(f"Invalid integration: {item}")
            if key not in normalized:
                normalized.append(key)
        if len(normalized) > 1:
            raise ValueError("Only one integration can be selected")
        return normalized


class PixelResponse(BaseModel):
    id: str
    clientId: str
    name: str
    targetUrl: str
    status: str
    createdAt: datetime
    updatedAt: datetime
    lastHitAt: datetime | None
    totalHits: int
    identifiedHits: int
    anonymousHits: int
    matchRate: float
    snippetUrl: str
    webhookUrl: str | None = None
    webhookIntegrations: list[str] = []
    webhookLastSyncedAt: str | None = None

    @field_serializer("createdAt", "updatedAt")
    def serialize_dt(self, value: datetime) -> str:
        return value.isoformat()

    @field_serializer("lastHitAt")
    def serialize_last_hit(self, value: datetime | None) -> str | None:
        return value.isoformat() if value else None

    @field_serializer("webhookLastSyncedAt")
    def serialize_optional_dt(self, value: datetime | None) -> str | None:
        return value.isoformat() if value else None


class TestPixelRequest(BaseModel):
    pageUrl: str = "https://test.pulsr.io/ping"


class PixelHitResponse(BaseModel):
    id: str
    pixelId: str
    ipAddress: str | None
    userAgent: str | None
    referrer: str | None
    pageUrl: str
    fpHash: str | None
    createdAt: str
