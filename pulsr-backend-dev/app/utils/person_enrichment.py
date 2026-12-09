import logging
from typing import Any

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def _first_str(values: Any) -> str | None:
    if isinstance(values, list):
        for item in values:
            if isinstance(item, str) and item.strip():
                return item.strip()
        return None
    if isinstance(values, str) and values.strip():
        return values.strip()
    return None


def _normalize_contactout_profile(profile: dict[str, Any]) -> dict[str, Any]:
    company = profile.get("company") if isinstance(profile.get("company"), dict) else {}
    personal_email = _first_str(profile.get("personal_email")) or _first_str(profile.get("email"))
    work_email = _first_str(profile.get("work_email"))

    return {
        "first_name": profile.get("first_name"),
        "middle_name": profile.get("middle_name"),
        "last_name": profile.get("last_name"),
        "sex": profile.get("gender"),
        "birth_date": profile.get("birth_date"),
        "linkedin_url": profile.get("url") or profile.get("linkedin_url"),
        "recommended_personal_email": personal_email,
        "work_email": work_email,
        "job_title": profile.get("headline") or profile.get("job_title"),
        "job_company_name": company.get("name"),
        "job_company_website": company.get("website") or company.get("url"),
        "job_company_industry": company.get("industry") or profile.get("industry"),
        "country": profile.get("country"),
        "region": profile.get("region"),
        "locality": profile.get("location"),
        "postal_code": profile.get("postal_code"),
    }


def _safe_params_for_log(params: dict[str, str]) -> dict[str, str]:
    safe = dict(params)
    if "api_key" in safe:
        safe["api_key"] = "***"
    return safe


async def _enrich_person_contactout(
    *,
    fields: dict[str, str],
    api_key: str,
) -> dict | None:
    logger.warning(
        "ContactOut enrichment started: fields=%s",
        sorted([k for k, v in fields.items() if v]),
    )
    body = {
        "full_name": fields.get("name"),
        "first_name": fields.get("first_name"),
        "last_name": fields.get("last_name"),
        "email": fields.get("email"),
        "phone": fields.get("phone"),
        "linkedin_url": fields.get("lid"),
        "company": [fields["company"]] if fields.get("company") else None,
        "location": fields.get("location") or fields.get("locality"),
        "education": [fields["school"]] if fields.get("school") else None,
        "include": ["work_email", "personal_email", "phone"],
    }
    payload = {k: v for k, v in body.items() if v}

    if not any(payload.get(k) for k in ("email", "phone", "linkedin_url", "full_name", "first_name", "last_name")):
        return None

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                "https://api.contactout.com/v1/people/enrich",
                json=payload,
                headers={
                    "token": api_key,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                },
                timeout=10.0,
            )
            resp.raise_for_status()
            raw = resp.json()
            message = raw.get("message") if isinstance(raw, dict) else None
            message_text = message.lower() if isinstance(message, str) else ""
            sample_response = "sample response" in message_text or "unlock full access" in message_text
            logger.warning(
                "ContactOut enrichment response: http_status=%s sample_response=%s message=%s",
                resp.status_code,
                sample_response,
                (message[:200] if isinstance(message, str) else None),
            )
            profile = raw.get("profile") if isinstance(raw, dict) else None
            if not isinstance(profile, dict):
                logger.warning("ContactOut enrichment failed: missing_profile_in_response")
                return None
            return {"data": _normalize_contactout_profile(profile)}
    except httpx.HTTPStatusError as e:
        body = e.response.text[:500] if e.response is not None else ""
        logger.warning(
            "ContactOut person enrichment failed: status=%s body=%s payload=%s",
            e.response.status_code if e.response is not None else "unknown",
            body,
            payload,
        )
        return None
    except Exception as e:
        logger.warning("ContactOut person enrichment failed: %s payload=%s", e, payload)
        return None


async def enrich_person(fields: dict[str, str]) -> dict | None:
    settings = get_settings()
    if settings.contactout_api_key:
        enriched = await _enrich_person_contactout(fields=fields, api_key=settings.contactout_api_key)
        if enriched:
            return enriched

    if not settings.pdl_api_key:
        return None

    _PDL_FIELD_MAP = frozenset({
        "email", "name", "first_name", "last_name", "middle_name",
        "phone", "locality", "region", "country", "postal_code",
        "company", "school", "birth_date", "lid",
    })

    params: dict[str, str] = {"api_key": settings.pdl_api_key}
    params.update({k: v for k, v in fields.items() if k in _PDL_FIELD_MAP and v})

    if len(params) == 1:
        return None

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://api.peopledatalabs.com/v5/person/enrich",
                params=params,
                timeout=10.0,
            )
            resp.raise_for_status()
            return resp.json()
    except httpx.HTTPStatusError as e:
        body = e.response.text[:500] if e.response is not None else ""
        logger.warning(
            "PDL person enrichment failed: status=%s body=%s params=%s",
            e.response.status_code if e.response is not None else "unknown",
            body,
            _safe_params_for_log(params),
        )
        return None
    except Exception as e:
        logger.warning(
            "PDL person enrichment failed: %s params=%s",
            e,
            _safe_params_for_log(params),
        )
        return None
