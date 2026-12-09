import json
import logging

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse, PlainTextResponse

from app.core.config import get_settings
from app.core.database import db
from app.core.exceptions import NotFoundError, ValidationError
from app.modules.tracking import service
from app.modules.tracking.pixel_script import render_pixel_script
from app.modules.tracking.schemas import FormDataRequest, IngestRequest
from app.utils.ip import extract_ip

router = APIRouter(tags=["Tracking"])
logger = logging.getLogger(__name__)

_CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
}


@router.get("/pixel/{pixel_id}.js")
async def serve_pixel_script(pixel_id: str) -> PlainTextResponse:
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)

    settings = get_settings()
    script = render_pixel_script(pixel_id=pixel_id, api_public_root=settings.public_api_root())

    return PlainTextResponse(
        content=script,
        media_type="application/javascript",
        headers={
            **_CORS_HEADERS,
            "Cache-Control": "public, max-age=300",
        },
    )


@router.options("/ingest/{pixel_id}")
async def ingest_preflight(pixel_id: str) -> Response:
    return Response(status_code=204, headers=_CORS_HEADERS)


@router.post("/ingest/{pixel_id}")
async def ingest_pixel_hit(
    pixel_id: str,
    request: Request,
) -> JSONResponse:
    settings = get_settings()
    # Some browser/beacon modes send raw JSON bytes; parse manually for robustness.
    try:
        payload = await request.json()
    except Exception:
        raw = await request.body()
        try:
            payload = json.loads(raw.decode("utf-8", errors="replace"))
        except Exception as e:
            raise ValidationError(f"Invalid ingest payload: {e}") from e

    try:
        parsed = IngestRequest.model_validate(payload)
    except Exception as e:
        raise ValidationError(f"Invalid ingest payload fields: {e}") from e

    if settings.gdpr_enforcement and settings.gdpr_require_analytics_consent and not parsed.consentAnalytics:
        response = JSONResponse(content={"ok": True, "ignored": True, "reason": "missing_analytics_consent"})
        response.headers["Access-Control-Allow-Origin"] = "*"
        return response

    ip = extract_ip(request)

    if ip:
        existing = await db.enrichmentresults.find_unique(where={"ipAddress": ip})
        if not existing:
            await request.app.state.arq_pool.enqueue_job("enrich_ip_task", ip)

        hit = await service.ingest_hit(
            pixel_id=pixel_id,
            page_url=parsed.pageUrl,
            fp_hash=parsed.fp,
            ip_address=ip,
            user_agent=request.headers.get("user-agent"),
            referrer=parsed.referrer,
            enrichment_id=existing.id if existing else None,
        )
    else:
        hit = await service.ingest_hit(
            pixel_id=pixel_id,
            page_url=parsed.pageUrl,
            fp_hash=parsed.fp,
            ip_address=None,
            user_agent=request.headers.get("user-agent"),
            referrer=parsed.referrer,
        )

    response = JSONResponse(content={"ok": True, "hitId": hit.id})
    response.headers["Access-Control-Allow-Origin"] = "*"
    return response


@router.options("/form")
async def form_preflight() -> Response:
    return Response(status_code=204, headers=_CORS_HEADERS)


@router.post("/form")
async def ingest_form_data(request: Request) -> JSONResponse:
    settings = get_settings()
    try:
        payload = await request.json()
    except Exception:
        raw = await request.body()
        try:
            payload = json.loads(raw.decode("utf-8", errors="replace"))
        except Exception as e:
            raise ValidationError(f"Invalid form payload: {e}") from e

    try:
        parsed = FormDataRequest.model_validate(payload)
    except Exception as e:
        raise ValidationError(f"Invalid form payload fields: {e}") from e

    if settings.gdpr_enforcement and settings.gdpr_require_enrichment_consent and not parsed.consentEnrichment:
        response = JSONResponse(content={"ok": True, "ignored": True, "reason": "missing_enrichment_consent"})
        response.headers["Access-Control-Allow-Origin"] = "*"
        return response

    ip = extract_ip(request)
    if not ip:
        response = JSONResponse(content={"ok": True, "ignored": True, "reason": "missing_ip"})
        response.headers["Access-Control-Allow-Origin"] = "*"
        return response

    existing = await db.enrichmentresults.find_unique(where={"ipAddress": ip})

    if existing and existing.isPersonEnriched:
        logger.info("Person already enriched for IP %s, skipping.", ip)
        response = JSONResponse(content={"ok": True})
        response.headers["Access-Control-Allow-Origin"] = "*"
        return response

    _ALLOWED_FORM_FIELDS = frozenset({
        "email", "name", "first_name", "last_name", "middle_name",
        "postal_code", "phone", "country", "street_address",
        "location", "locality", "region", "company", "school",
        "lid", "birth_date",
    })

    # Strip any keys not in the allowed set before enqueueing.
    filtered = {k: v for k, v in parsed.fields.items() if k in _ALLOWED_FORM_FIELDS}

    if filtered:
        await request.app.state.arq_pool.enqueue_job("enrich_person_task", ip, bool(existing), filtered)

    response = JSONResponse(content={"ok": True})
    response.headers["Access-Control-Allow-Origin"] = "*"
    return response
