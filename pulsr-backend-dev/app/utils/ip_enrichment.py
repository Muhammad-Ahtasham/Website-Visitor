import logging

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)

async def enrich_ip(ip: str) -> dict | None:
    settings = get_settings()
    if not ip or not settings.pdl_api_key:
        logger.warning(
            "PDL IP enrichment skipped: ip_present=%s pdl_api_key_present=%s",
            bool(ip),
            bool(settings.pdl_api_key),
        )
        return None
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://api.peopledatalabs.com/v5/ip/enrich",
                params={"ip": ip, "api_key": settings.pdl_api_key},
                timeout=5.0,
            )
            resp.raise_for_status()
            return resp.json()
    except httpx.HTTPStatusError as e:
        body = e.response.text[:500] if e.response is not None else ""
        logger.warning(
            "PDL IP enrichment failed: ip=%s status=%s body=%s",
            ip,
            e.response.status_code if e.response is not None else "unknown",
            body,
        )
        return None
    except Exception as e:
        logger.warning("PDL IP enrichment failed for ip=%s error=%s", ip, e)
        return None
