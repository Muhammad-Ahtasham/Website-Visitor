from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.database import db
from app.utils.ip_enrichment import enrich_ip
from app.utils.person_enrichment import enrich_person

router = APIRouter(prefix="/debug", tags=["Debug"])
logger = logging.getLogger(__name__)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _token_fingerprint(token: str) -> str:
    t = (token or "").strip()
    if len(t) < 8:
        return "***"
    return f"{t[:4]}...{t[-4:]}"


class IpBody(BaseModel):
    ip: str


class CompanyProbeBody(BaseModel):
    companyWebsite: str | None = None
    companyName: str | None = None


class ContactOutProbeBody(BaseModel):
    linkedinUrl: str


def _first_str(values) -> str | None:
    if isinstance(values, list):
        for item in values:
            if isinstance(item, str) and item.strip():
                return item.strip()
        return None
    if isinstance(values, str) and values.strip():
        return values.strip()
    return None


def _domain_from_url(raw: str | None) -> str | None:
    if not raw:
        return None
    parsed = urlparse(raw if "://" in raw else f"https://{raw}")
    host = (parsed.netloc or parsed.path).strip().lower()
    return host.replace("www.", "") or None


def _serialize_enriched(record) -> dict | None:
    if not record:
        return None
    return {
        "ipCountry": record.ipCountry,
        "ipRegion": record.ipRegion,
        "ipLocality": record.ipLocality,
        "ipPostalCode": record.ipPostalCode,
        "companyName": record.companyName,
        "companyWebsite": record.companyWebsite,
        "companyIndustry": record.companyIndustry,
        "firstName": record.firstName,
        "middleName": record.middleName,
        "lastName": record.lastName,
        "jobTitle": record.jobTitle,
        "workEmail": record.workEmail,
        "siteEmails": None,
        "phone": None,
        "personalEmail": record.personalEmail,
        "personalPhone": None,
        "linkedinUrl": record.linkedinUrl,
        "gender": record.gender,
        "birthDate": record.birthDate,
        "isPersonEnriched": bool(record.isPersonEnriched),
    }


@router.post("/enrich-ip")
async def debug_enrich_ip(body: IpBody) -> dict:
    ip = body.ip.strip()
    requested_at = _utc_now_iso()
    ip_raw = await enrich_ip(ip)
    pdl_ip_status = "ok" if ip_raw else "failed"
    if pdl_ip_status == "failed":
        logger.warning("Debug enrich-ip failed for ip=%s", ip)

    fields: dict[str, str] = {}
    ip_data = (ip_raw or {}).get("data") if isinstance(ip_raw, dict) else None
    if isinstance(ip_data, dict):
        company = ip_data.get("company") or {}
        if isinstance(company, dict):
            if isinstance(company.get("name"), str) and company["name"]:
                fields["company"] = company["name"]
            if isinstance(company.get("website"), str) and company["website"]:
                fields["company_website"] = company["website"]

    person_raw = await enrich_person(fields) if fields else None
    person_status = "found" if person_raw else ("no_results" if fields else "not_needed")
    if fields and person_status == "no_results":
        logger.warning("Debug person enrichment produced no results for ip=%s fields=%s", ip, fields)

    existing = await db.enrichmentresults.find_unique(where={"ipAddress": ip})
    return {
        "requestedAt": requested_at,
        "ip": ip,
        "pdlIpStatus": pdl_ip_status,
        "pdlPersonStatus": person_status,
        "hunterStatus": "not_needed",
        "apolloStatus": "not_needed",
        "contactoutStatus": "not_needed",
        "pdlRaw": ip_raw,
        "personRaw": person_raw,
        "enrichedResult": _serialize_enriched(existing),
    }


@router.post("/pdl-probe")
async def debug_pdl_probe(body: CompanyProbeBody) -> dict:
    fields: dict[str, str] = {}
    if body.companyName:
        fields["company"] = body.companyName
    if body.companyWebsite:
        fields["company_website"] = body.companyWebsite

    result = await enrich_person(fields) if fields else None
    attempt = {
        "strategy": "person_enrich",
        "httpStatus": 200 if result else None,
        "total": 1 if result else 0,
        "peopleCount": 1 if result else 0,
        "firstPerson": (result or {}).get("data") if result else None,
        "error": None if result else "No result",
    }
    return {
        "requestedAt": _utc_now_iso(),
        "companyWebsite": body.companyWebsite,
        "companyName": body.companyName,
        "attempts": [attempt],
    }


@router.post("/apollo-probe")
async def debug_apollo_probe(body: CompanyProbeBody) -> dict:
    return {
        "requestedAt": _utc_now_iso(),
        "companyWebsite": body.companyWebsite,
        "companyName": body.companyName,
        "attempts": [
            {
                "strategy": "not_configured",
                "url": "",
                "body": {},
                "httpStatus": None,
                "peopleCount": 0,
                "firstPerson": None,
                "topLevelKeys": [],
                "rawError": "Apollo probe endpoint is not configured in this backend.",
            }
        ],
    }


@router.post("/hunter-probe")
async def debug_hunter_probe(body: CompanyProbeBody) -> dict:
    domain = _domain_from_url(body.companyWebsite)
    api_key = os.getenv("HUNTER_API_KEY", "").strip()
    if not api_key or not domain:
        return {
            "requestedAt": _utc_now_iso(),
            "companyWebsite": body.companyWebsite,
            "companyName": body.companyName,
            "result": {
                "domain": domain,
                "httpStatus": None,
                "phone": None,
                "phoneNumbers": [],
                "emailCount": 0,
                "emails": [],
                "companyName": body.companyName,
                "location": None,
                "rawData": {},
                "error": "Hunter API key or domain missing.",
            },
        }

    url = "https://api.hunter.io/v2/domain-search"
    async with httpx.AsyncClient() as client:
        resp = await client.get(url, params={"domain": domain, "api_key": api_key}, timeout=10.0)
        raw = resp.json() if resp.headers.get("content-type", "").startswith("application/json") else {}

    data = raw.get("data") if isinstance(raw, dict) else {}
    emails = []
    if isinstance(data, dict) and isinstance(data.get("emails"), list):
        emails = [e.get("value") for e in data["emails"] if isinstance(e, dict) and isinstance(e.get("value"), str)]

    return {
        "requestedAt": _utc_now_iso(),
        "companyWebsite": body.companyWebsite,
        "companyName": body.companyName,
        "result": {
            "domain": domain,
            "httpStatus": resp.status_code,
            "phone": None,
            "phoneNumbers": [],
            "emailCount": len(emails),
            "emails": emails,
            "companyName": (data.get("organization") if isinstance(data, dict) else None) or body.companyName,
            "location": data.get("country") if isinstance(data, dict) else None,
            "rawData": raw if isinstance(raw, dict) else {},
        },
    }


@router.post("/contactout-probe")
async def debug_contactout_probe(body: ContactOutProbeBody) -> dict:
    settings = get_settings()
    logger.warning(
        "ContactOut probe started: linkedin=%s token_fingerprint=%s",
        body.linkedinUrl,
        _token_fingerprint(settings.contactout_api_key),
    )
    if not settings.contactout_api_key:
        logger.warning(
            "ContactOut probe failed: linkedin=%s reason=missing_contactout_api_key",
            body.linkedinUrl,
        )
        return {
            "requestedAt": _utc_now_iso(),
            "linkedinUrl": body.linkedinUrl,
            "result": {
                "httpStatus": None,
                "raw": None,
                "parsed": None,
                "error": "CONTACTOUT_API_KEY is missing.",
            },
        }

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://api.contactout.com/v1/linkedin/enrich",
                params={"profile": body.linkedinUrl},
                headers={"token": settings.contactout_api_key, "Accept": "application/json"},
                timeout=10.0,
            )
            raw = resp.json() if resp.headers.get("content-type", "").startswith("application/json") else {}
    except Exception as e:
        logger.warning(
            "ContactOut probe request exception: linkedin=%s error=%s",
            body.linkedinUrl,
            e,
        )
        return {
            "requestedAt": _utc_now_iso(),
            "linkedinUrl": body.linkedinUrl,
            "result": {
                "httpStatus": None,
                "raw": None,
                "parsed": None,
                "error": f"ContactOut request exception: {e}",
            },
        }

    message = raw.get("message") if isinstance(raw, dict) else None
    message_text = message.lower() if isinstance(message, str) else ""
    is_sample_response = "sample response" in message_text or "unlock full access" in message_text
    status_code_in_body = raw.get("status_code") if isinstance(raw, dict) else None

    profile = raw.get("profile") if isinstance(raw, dict) else None
    parsed = None
    if isinstance(profile, dict):
        parsed = {
            "personalEmail": _first_str(profile.get("personal_email")) or _first_str(profile.get("email")),
            "personalPhone": _first_str(profile.get("phone")),
        }

    logger.warning(
        "ContactOut probe result: linkedin=%s http_status=%s provider_status_code=%s sample_response=%s has_profile=%s has_personal_email=%s has_personal_phone=%s message=%s",
        body.linkedinUrl,
        resp.status_code,
        status_code_in_body,
        is_sample_response,
        isinstance(profile, dict),
        bool(parsed and parsed.get("personalEmail")),
        bool(parsed and parsed.get("personalPhone")),
        (message[:200] if isinstance(message, str) else None),
    )
    if resp.status_code >= 400:
        body_preview = ""
        if isinstance(raw, dict):
            body_preview = str(raw)[:500]
        logger.warning(
            "ContactOut probe failed HTTP: linkedin=%s status=%s body=%s",
            body.linkedinUrl,
            resp.status_code,
            body_preview,
        )

    return {
        "requestedAt": _utc_now_iso(),
        "linkedinUrl": body.linkedinUrl,
        "result": {
            "httpStatus": resp.status_code,
            "raw": raw if isinstance(raw, dict) else {},
            "parsed": parsed,
            "error": None if resp.status_code < 400 else "ContactOut request failed.",
        },
    }
