from functools import lru_cache

import json

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # App
    app_env: str = "development"
    debug: bool = False
    log_level: str = "INFO"
    # Browser-facing API base (snippets, export links). Include public /api if you use it in Nginx.
    # You may set http://host or http://host/api — we normalize to the latter for URL building.
    api_base_url: str = "http://localhost:8000"
    cdn_base_url: str = "http://localhost:8000"

    # Database
    database_url: str = "postgresql://pulsr:pulsr@localhost:5432/pulsr"
    direct_url: str = ""  # Used by Prisma for migrations (port 5432 direct connection)

    # Redis
    redis_host: str = "redis"
    redis_port: int = 6379
    redis_password: str | None = None

    # Enrichment APIs
    iplocate_api_key: str = ""
    pdl_api_key: str = ""
    contactout_api_key: str = ""

    # Enrichment cache TTLs (seconds)
    iplocate_cache_ttl: int = 86_400       # 24h
    pdl_ip_cache_ttl: int = 604_800        # 7 days
    pdl_person_cache_ttl: int = 2_592_000  # 30 days

    # Security — Fernet key for CRM API key encryption at rest
    encryption_key: str = ""

    # GDPR controls
    gdpr_enforcement: bool = True
    gdpr_require_analytics_consent: bool = True
    gdpr_require_enrichment_consent: bool = True
    gdpr_pixel_hit_retention_days: int = 180
    gdpr_export_history_retention_days: int = 90

    # Auth / RBAC
    # - development: frontend uses Bearer token (localStorage) and API reads Authorization header
    # - production:  frontend uses HttpOnly cookie and API reads cookie
    auth_mode: str = ""  # token|cookie; if empty we infer from app_env
    auth_jwt_secret: str = ""
    auth_access_token_ttl_seconds: int = 60 * 60 * 12  # 12h
    auth_cookie_name: str = "pulsr_session"
    # If you are on plain HTTP in production, Secure cookies will not be sent by browsers.
    # Keep this false unless you terminate TLS (https).
    auth_cookie_secure: bool = False
    auth_cookie_samesite: str = "lax"  # lax|strict|none

    # Default admin seeding (idempotent)
    seed_admin_on_startup: bool = True
    seed_admin_email: str = "admin@pulsr.local"
    seed_admin_password: str = "admin12345"

    # Supabase
    supabase_url: str = ""
    supabase_service_key: str = ""
    export_storage_bucket: str = "pulsr-exports"

    # Email (SMTP) — used for CSV export delivery
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_pass: str = ""
    smtp_from: str = ""

    # Zapier dispatch tuning
    zapier_webhook_timeout_s: float = 10.0
    zapier_max_hits_per_pixel_per_run: int = 100_000

    # CORS
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        """
        Accept:
        - JSON array string: '["http://localhost:5173", "http://127.0.0.1:5173"]'
        - comma-separated string: 'http://localhost:5173,http://127.0.0.1:5173'
        - python list[str]
        Normalize by stripping whitespace and trailing slashes.
        """
        if v is None:
            return []
        if isinstance(v, list):
            vals = v
        elif isinstance(v, str):
            s = v.strip()
            try:
                parsed = json.loads(s)
                vals = parsed if isinstance(parsed, list) else [s]
            except Exception:
                vals = [p for p in (p.strip() for p in s.split(",")) if p]
        else:
            vals = [str(v)]

        normalized: list[str] = []
        for origin in vals:
            o = str(origin).strip()
            if o.endswith("/"):
                o = o.rstrip("/")
            if o and o not in normalized:
                normalized.append(o)
        return normalized

    def public_api_root(self) -> str:
        """Public base URL for browser calls (no implicit /api)."""
        return self.api_base_url.rstrip("/")

    def public_script_root(self) -> str:
        """Where /pixel/*.js is served (no /api prefix)."""
        return self.cdn_base_url.rstrip("/")


@lru_cache
def get_settings() -> Settings:
    return Settings()
