import asyncio
import logging
from datetime import datetime, timedelta, timezone

import httpx
from prisma import Prisma

from app.core.config import get_settings
from app.utils.ip_enrichment import enrich_ip
from app.utils.person_enrichment import enrich_person

logger = logging.getLogger(__name__)

_INTEGRATION_KEYS = ("hubspot", "mailchimp", "google_sheets", "pipedrive")


def _normalize_single_integration(raw: list[str]) -> list[str]:
    """
    Keep a single valid integration for payload routing.
    This hardens old rows that may still contain multiple integrations.
    """
    normalized: list[str] = []
    for item in raw:
        if item in _INTEGRATION_KEYS and item not in normalized:
            normalized.append(item)
    return normalized[:1]


async def _apply_identified_counters_for_ip(db: Prisma, ip: str, enrichment_id: str) -> None:
    pending_hits = await db.pixelhit.find_many(
        where={"ipAddress": ip, "enrichmentId": None},
    )
    if not pending_hits:
        return

    hit_ids: list[str] = []
    counts_by_pixel: dict[str, int] = {}

    for hit in pending_hits:
        hit_ids.append(hit.id)
        counts_by_pixel[hit.pixelId] = counts_by_pixel.get(hit.pixelId, 0) + 1

    await db.pixelhit.update_many(
        where={"id": {"in": hit_ids}},
        data={"enrichmentId": enrichment_id},
    )

    await asyncio.gather(
        *(
            db.pixel.update(
                where={"id": pixel_id},
                data={"identifiedHits": {"increment": count}},
            )
            for pixel_id, count in counts_by_pixel.items()
        )
    )

async def enrich_ip_task(ctx: dict, ip: str) -> None:
    """Check if IP is already enriched; if not, call PDL and store the result."""
    db: Prisma = ctx["db"]

    enriched = await enrich_ip(ip)
    if not enriched:
        return

    ip_data = enriched.get("data") or {}
    location = ip_data.get("location") or {}
    company = ip_data.get("company") or {}

    raw_ip_payload = {
        "ipLocality": location.get("locality"),
        "ipRegion": location.get("region"),
        "ipCountry": location.get("country"),
        "ipPostalCode": location.get("postal_code"),
        "companyName": company.get("name"),
        "companyWebsite": company.get("website"),
        "companyIndustry": company.get("industry"),
    }
    
    ip_payload = {k: v for k, v in raw_ip_payload.items() if isinstance(v, str)}

    record = await db.enrichmentresults.create(
        data={"ipAddress": ip, **ip_payload}
    )

    await _apply_identified_counters_for_ip(db=db, ip=ip, enrichment_id=record.id)


async def enrich_person_task(ctx: dict, ip: str, row_exists: bool, fields: dict[str, str]) -> None:
    """Call PDL person/enrich and upsert the result into EnrichmentResults."""
    db: Prisma = ctx["db"]

    enriched = await enrich_person(fields)
    if not enriched:
        return

    data = enriched.get("data") or {}

    raw_payload = {
        "firstName": data.get("first_name"),
        "middleName": data.get("middle_name"),
        "lastName": data.get("last_name"),
        "gender": data.get("sex"),
        "birthDate": data.get("birth_date"),
        "linkedinUrl": data.get("linkedin_url"),
        "personalEmail": data.get("recommended_personal_email"),
        "workEmail": data.get("work_email"),
        "jobTitle": data.get("job_title"),
        "companyName": data.get("job_company_name"),
        "companyWebsite": data.get("job_company_website"),
        "companyIndustry": data.get("job_company_industry"),
        "country": data.get("country"),
        "region": data.get("region"),
        "locality": data.get("locality"),
        "postalCode": data.get("postal_code"),
    }
    
    person_payload = {k: v for k, v in raw_payload.items() if isinstance(v, str)}
    person_payload["isPersonEnriched"] = True

    if row_exists:
        record = await db.enrichmentresults.update(
            where={"ipAddress": ip},
            data=person_payload,
        )
    else:
        record = await db.enrichmentresults.create(
            data={"ipAddress": ip, **person_payload}
        )

    await _apply_identified_counters_for_ip(db=db, ip=ip, enrichment_id=record.id)

    logger.info("Person enriched and saved for IP %s", ip)


async def gdpr_retention_purge_task(ctx: dict) -> None:
    """
    Purge aged personal data based on GDPR retention settings.
    This task is safe to run repeatedly.
    """
    db: Prisma = ctx["db"]
    settings = get_settings()
    now = datetime.now(tz=timezone.utc)
    hit_cutoff = now - timedelta(days=max(1, settings.gdpr_pixel_hit_retention_days))
    export_cutoff = now - timedelta(days=max(1, settings.gdpr_export_history_retention_days))

    deleted_hits = await db.pixelhit.delete_many(where={"createdAt": {"lt": hit_cutoff}})
    deleted_exports = await db.exporthistory.delete_many(where={"createdAt": {"lt": export_cutoff}})
    logger.info(
        "GDPR retention purge complete",
        extra={
            "deleted_hits": deleted_hits,
            "deleted_exports": deleted_exports,
            "hit_cutoff": hit_cutoff.isoformat(),
            "export_cutoff": export_cutoff.isoformat(),
        },
    )


def _build_zapier_payload(*, pixel, hit) -> dict:
    enriched = getattr(hit, "enrichedData", None)
    enriched_payload = None
    if enriched is not None:
        enriched_payload = {
            "firstName": getattr(enriched, "firstName", None),
            "middleName": getattr(enriched, "middleName", None),
            "lastName": getattr(enriched, "lastName", None),
            "gender": getattr(enriched, "gender", None),
            "birthDate": getattr(enriched, "birthDate", None),
            "linkedinUrl": getattr(enriched, "linkedinUrl", None),
            "personalEmail": getattr(enriched, "personalEmail", None),
            "workEmail": getattr(enriched, "workEmail", None),
            "jobTitle": getattr(enriched, "jobTitle", None),
            "companyName": getattr(enriched, "companyName", None),
            "companyWebsite": getattr(enriched, "companyWebsite", None),
            "companyIndustry": getattr(enriched, "companyIndustry", None),
            "ipCountry": getattr(enriched, "ipCountry", None),
            "ipRegion": getattr(enriched, "ipRegion", None),
            "ipLocality": getattr(enriched, "ipLocality", None),
            "ipPostalCode": getattr(enriched, "ipPostalCode", None),
            "country": getattr(enriched, "country", None),
            "region": getattr(enriched, "region", None),
            "locality": getattr(enriched, "locality", None),
            "postalCode": getattr(enriched, "postalCode", None),
        }
    return {
        "id": hit.id,
        "pixelId": hit.pixelId,
        "pageUrl": hit.pageUrl,
        "ipAddress": hit.ipAddress,
        "userAgent": hit.userAgent,
        "referrer": hit.referrer,
        "fpHash": hit.fpHash,
        "createdAt": hit.createdAt.isoformat() if hit.createdAt else None,
        "isIdentified": enriched is not None,
        "enrichedData": enriched_payload,
    }


def _build_zapier_batch_payload(
    *,
    pixel,
    hits: list,
) -> dict:
    first = hits[0]
    last = hits[-1]
    integrations_list = _normalize_single_integration(
        list(getattr(pixel, "webhookIntegrations", []) or [])
    )
    return {
        "type": "pixel_hits_batch",
        "source": "incremental",
        "backfill": False,
        "pixel": {
            "id": pixel.id,
            "clientId": pixel.clientId,
            "name": pixel.name,
            "targetUrl": pixel.targetUrl,
        },
        "integration": integrations_list[0] if integrations_list else None,
        "batch": {
            "size": len(hits),
            "fromHitId": first.id,
            "toHitId": last.id,
            "fromCreatedAt": first.createdAt.isoformat() if first.createdAt else None,
            "toCreatedAt": last.createdAt.isoformat() if last.createdAt else None,
        },
        "hits": [_build_zapier_payload(pixel=pixel, hit=h) for h in hits],
    }


def _should_dispatch_incremental(
    *,
    unsynced_count: int,
    last_attempt_at: datetime | None,
    now: datetime,
    flush_threshold_hits: int,
    flush_max_age_minutes: int,
) -> bool:
    if unsynced_count <= 0:
        return False
    threshold = max(1, int(flush_threshold_hits))
    if unsynced_count >= threshold:
        return True
    if last_attempt_at is None:
        return True
    if last_attempt_at.tzinfo is None:
        last_attempt_at = last_attempt_at.replace(tzinfo=timezone.utc)
    max_age = timedelta(minutes=max(1, int(flush_max_age_minutes)))
    return now - last_attempt_at >= max_age


async def _sync_one_pixel_webhook(
    *,
    db: Prisma,
    client: httpx.AsyncClient,
    pixel,
    max_hits_per_run: int,
) -> dict:
    webhook_url = getattr(pixel, "webhookUrl", None)
    integrations = _normalize_single_integration(
        list(getattr(pixel, "webhookIntegrations", []) or [])
    )
    if not webhook_url or not integrations:
        return {"sent": False, "error": None, "lastSuccessAt": None}

    last_synced_at = getattr(pixel, "webhookLastSyncedAt", None)
    last_attempt_at = getattr(pixel, "webhookLastAttemptAt", None)
    now = datetime.now(tz=timezone.utc)

    where: dict = {"pixelId": pixel.id}
    if last_synced_at is not None:
        where["createdAt"] = {"gt": last_synced_at}

    unsynced_count = await db.pixelhit.count(where=where)
    if not _should_dispatch_incremental(
        unsynced_count=unsynced_count,
        last_attempt_at=last_attempt_at,
        now=now,
        flush_threshold_hits=1,
        flush_max_age_minutes=1,
    ):
        return {"sent": False, "error": None, "lastSuccessAt": None}

    hits = await db.pixelhit.find_many(
        where=where,
        include={"enrichedData": True},
        order={"createdAt": "asc"},
        take=max_hits_per_run,
    )

    if not hits:
        return {"sent": False, "error": None, "lastSuccessAt": None}

    # Write attempt metadata early (helps debugging when webhook hangs).
    try:
        await db.pixel.update(
            where={"id": pixel.id},
            data={"webhookLastAttemptAt": now, "webhookLastError": None},
        )
    except Exception:
        logger.exception("zapier_pixel_attempt_meta_update_failed", extra={"pixel_id": pixel.id})

    last_success_at: datetime | None = None
    error: str | None = None

    # Single request per pixel per cron run (run-economy guarantee).
    payload = _build_zapier_batch_payload(pixel=pixel, hits=hits)
    try:
        resp = await client.post(webhook_url, json=payload)
        if resp.status_code < 200 or resp.status_code >= 300:
            error = f"non_2xx_status:{resp.status_code}"
        else:
            last_success_at = hits[-1].createdAt
    except Exception as e:
        error = str(e)

    if last_success_at is not None and error is None:
        try:
            await db.pixel.update(
                where={"id": pixel.id},
                data={
                    "webhookLastSyncedAt": last_success_at,
                    "webhookLastError": None,
                },
            )
        except Exception:
            logger.exception("zapier_pixel_cursor_update_failed", extra={"pixel_id": pixel.id})
    elif error is not None:
        try:
            await db.pixel.update(
                where={"id": pixel.id},
                data={"webhookLastError": error},
            )
        except Exception:
            logger.exception("zapier_pixel_error_update_failed", extra={"pixel_id": pixel.id})
    return {
        "sent": last_success_at is not None,
        "error": error,
        "lastSuccessAt": (last_success_at.isoformat() if last_success_at else None),
    }


async def sync_pixel_webhooks_task(ctx: dict) -> None:
    """
    Incrementally push new PixelHit rows to each Pixel's Zapier webhook URL.
    Safe to run every minute: it only sends hits created after `pixel.webhookLastSyncedAt`.
    """
    db: Prisma = ctx["db"]
    settings = get_settings()

    max_hits_per_pixel = max(1, int(getattr(settings, "zapier_max_hits_per_pixel_per_run", 100000) or 100000))
    timeout_s = float(getattr(settings, "zapier_webhook_timeout_s", 10.0) or 10.0)

    pixels = await db.pixel.find_many(
        where={
            "webhookUrl": {"not": None},
        },
        order={"updatedAt": "asc"},
        take=2000,
    )

    if not pixels:
        return

    async with httpx.AsyncClient(timeout=httpx.Timeout(timeout_s)) as client:
        for pixel in pixels:
            await _sync_one_pixel_webhook(
                db=db,
                client=client,
                pixel=pixel,
                max_hits_per_run=max_hits_per_pixel,
            )