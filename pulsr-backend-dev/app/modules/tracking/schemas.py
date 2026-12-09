from pydantic import BaseModel, Field


class IngestRequest(BaseModel):
    # ip and user_agent are extracted from HTTP headers — not trusted from body
    fp: str | None = Field(default=None, max_length=512)
    pageUrl: str = Field(min_length=1, max_length=2048)
    referrer: str | None = Field(default=None, max_length=2048)
    consentAnalytics: bool = False


class FormDataRequest(BaseModel):
    fp: str | None = Field(default=None, max_length=512)
    pageUrl: str = Field(min_length=1, max_length=2048)
    referrer: str | None = Field(default=None, max_length=2048)
    consentEnrichment: bool = False
    # Captured deterministic fields keyed by canonical label (e.g. "email", "phone")
    fields: dict[str, str] = Field(default_factory=dict)
