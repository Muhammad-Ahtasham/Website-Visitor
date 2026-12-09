import asyncio
import math
import re

import httpx
from datetime import datetime, timezone
from prisma.enums import PixelStatus
from prisma.models import Pixel

from app.core.config import get_settings
from app.core.database import db
from app.core.exceptions import NotFoundError
from app.modules.tracking.service import record_hit


_MISSING = object()


async def list_pixels(
    client_id: str | None = None,
    status: PixelStatus | None = None,
    q: str | None = None,
    page: int = 1,
    limit: int = 20,
) -> dict:
    where: dict = {}

    if client_id is not None:
        where["clientId"] = client_id

    if status is not None:
        where["status"] = status

    if q is not None and q.strip():
        where["OR"] = [
            {"name": {"contains": q, "mode": "insensitive"}},
            {"targetUrl": {"contains": q, "mode": "insensitive"}},
        ]

    skip = (page - 1) * limit

    total, pixels = await asyncio.gather(
        db.pixel.count(where=where),
        db.pixel.find_many(where=where, skip=skip, take=limit, order={"createdAt": "desc"}),
    )
    stats_by_pixel = await _fetch_authoritative_pixel_stats([p.id for p in pixels])

    return {
        "items": [_format_pixel(p, stats_override=stats_by_pixel.get(p.id)) for p in pixels],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": math.ceil(total / limit) if total > 0 else 1,
    }


async def get_pixel_by_id(pixel_id: str) -> dict:
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)
    stats_by_pixel = await _fetch_authoritative_pixel_stats([pixel.id])
    return _format_pixel(pixel, stats_override=stats_by_pixel.get(pixel.id))


async def create_pixel(client_id: str, name: str, target_url: str) -> dict:
    client = await db.client.find_unique(where={"id": client_id})
    if client is None:
        raise NotFoundError("Client", client_id)

    pixel = await db.pixel.create(
        data={
            "clientId": client_id,
            "name": name,
            "targetUrl": target_url,
        }
    )
    return _format_pixel(pixel)


async def update_pixel(
    pixel_id: str,
    name: str | None = None,
    target_url: str | None = None,
    status: str | None = None,
    webhook_url: object = _MISSING,
    webhook_integrations: object = _MISSING,
) -> dict:
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)

    update_data: dict = {}
    if name is not None:
        update_data["name"] = name
    if target_url is not None:
        update_data["targetUrl"] = target_url
    if status is not None:
        update_data["status"] = status

    if webhook_url is not _MISSING:
        webhook_url_value: str | None = webhook_url if isinstance(webhook_url, str) else None
        # `None` means "clear/disable"
        update_data["webhookUrl"] = webhook_url_value
        if webhook_url_value is None:
            # When disabling, reset integrations + sync state
            update_data["webhookIntegrations"] = []
            update_data["webhookLastSyncedAt"] = None
            update_data["webhookLastAttemptAt"] = None
            update_data["webhookLastError"] = None
        else:
            # When enabling for the first time, start from "now" to avoid backfilling huge history.
            if pixel.webhookLastSyncedAt is None:
                update_data["webhookLastSyncedAt"] = datetime.now(tz=timezone.utc)

    if webhook_integrations is not _MISSING:
        update_data["webhookIntegrations"] = (
            webhook_integrations if isinstance(webhook_integrations, list) else []
        )

    if not update_data:
        return _format_pixel(pixel)

    updated = await db.pixel.update(where={"id": pixel_id}, data=update_data)
    return _format_pixel(updated)


async def delete_pixel(pixel_id: str) -> None:
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)
    # PixelHits are cascade-deleted by the DB (defined in schema)
    await db.pixel.delete(where={"id": pixel_id})


async def duplicate_pixel_hits_for_dev(pixel_id: str) -> dict:
    """
    Dev-only helper: duplicate current PixelHit rows so Zapier incremental sync
    can be tested without waiting for real website traffic.
    """
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)

    hits = await db.pixelhit.find_many(where={"pixelId": pixel_id}, order={"createdAt": "asc"})
    if not hits:
        return {"pixelId": pixel_id, "duplicated": 0}

    now = datetime.now(tz=timezone.utc)
    duplicate_rows = [
        {
            "pixelId": h.pixelId,
            "ipAddress": h.ipAddress,
            "userAgent": h.userAgent,
            "referrer": h.referrer,
            "pageUrl": h.pageUrl,
            "fpHash": h.fpHash,
            "enrichmentId": h.enrichmentId,
            "createdAt": now,
        }
        for h in hits
    ]
    await db.pixelhit.create_many(data=duplicate_rows)

    identified_count = sum(1 for h in hits if getattr(h, "enrichmentId", None) is not None)
    update_data: dict = {
        "totalHits": {"increment": len(hits)},
        "lastHitAt": now,
        "status": "active",
    }
    if identified_count > 0:
        update_data["identifiedHits"] = {"increment": identified_count}

    await db.pixel.update(where={"id": pixel_id}, data=update_data)
    return {"pixelId": pixel_id, "duplicated": len(hits)}


async def test_pixel_hit(
    pixel_id: str,
    page_url: str,
    ip_address: str | None,
    user_agent: str | None,
) -> dict:
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)

    settings = get_settings()
    cdn_base = settings.cdn_base_url.rstrip("/")
    expected_script_url = f"{cdn_base}/pixel/{pixel_id}.js"

    # 1) Scrape the page and check for script tag.
    html: str | None = None
    scrape_error: str | None = None
    http_status: int | None = None
    final_url: str | None = None
    content_type: str | None = None
    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(10.0),
            follow_redirects=True,
            headers={
                "User-Agent": "Pulsr/Test (+local)",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            },
        ) as client:
            resp = await client.get(page_url)
            http_status = resp.status_code
            final_url = str(resp.url)
            content_type = resp.headers.get("content-type")
            resp.raise_for_status()
            html = resp.text or ""
    except Exception as e:
        scrape_error = str(e)

    found_script = False
    match_context: str | None = None
    script_srcs: list[str] = []
    if html is not None:
        # Cheap + robust check (covers whitespace/attribute ordering):
        needle_full = expected_script_url
        needle_path = f"/pixel/{pixel_id}.js"
        idx = html.find(needle_full)
        if idx == -1:
            idx = html.find(needle_path)
        found_script = idx != -1

        if found_script and idx != -1:
            start = max(0, idx - 200)
            end = min(len(html), idx + 200)
            match_context = html[start:end]

        # Extract a small list of script src candidates for debugging.
        # This avoids extra deps and helps when the expected URL differs slightly.
        for m in re.finditer(r"<script[^>]+src=['\"]([^'\"]+)['\"]", html, flags=re.IGNORECASE):
            script_srcs.append(m.group(1))
            if len(script_srcs) >= 25:
                break

    return {
        # Pure validation: if the page doesn't contain the script, it's a failure.
        # We intentionally do NOT create a hit here; real hits come from the website running the snippet.
        "success": bool(found_script) and scrape_error is None,
        "foundScriptTag": found_script,
        "expectedScriptUrl": expected_script_url,
        "scrapeError": scrape_error,
        "pixelId": pixel_id,
        # Debug info for real-world testing
        "httpStatus": http_status,
        "finalUrl": final_url,
        "contentType": content_type,
        "matchContext": match_context,
        "scriptSrcs": script_srcs,
        "htmlPreview": (html[:2000] if html is not None else None),
    }


async def list_pixel_hits(pixel_id: str, page: int = 1, limit: int = 20) -> dict:
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)

    skip = (page - 1) * limit

    total, hits = await asyncio.gather(
        db.pixelhit.count(where={"pixelId": pixel_id}),
        db.pixelhit.find_many(
            where={"pixelId": pixel_id},
            skip=skip,
            take=limit,
            order={"createdAt": "desc"},
            include={"enrichedData": True}
        ),
    )

    return {
        "data": [_format_hit(h) for h in hits],
        "total": total,
        "page": page,
        "limit": limit,
    }


async def list_pixel_captured_fields(pixel_id: str, page: int = 1, limit: int = 10) -> dict:
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)

    hits = await db.pixelhit.find_many(
        where={"pixelId": pixel_id, "enrichmentId": {"not": None}},
        include={"enrichedData": True},
        order={"createdAt": "desc"},
        take=limit,
    )

    field_map: list[tuple[str, str, str]] = [
        ("first_name", "First Name", "firstName"),
        ("middle_name", "Middle Name", "middleName"),
        ("last_name", "Last Name", "lastName"),
        ("personal_email", "Personal Email", "personalEmail"),
        ("work_email", "Work Email", "workEmail"),
        ("phone", "Phone", "phone"),
        ("birth_date", "Birth Date", "birthDate"),
        ("linkedin_url", "LinkedIn URL", "linkedinUrl"),
        ("job_title", "Job Title", "jobTitle"),
        ("company", "Company", "companyName"),
        ("company_website", "Company Website", "companyWebsite"),
        ("company_industry", "Company Industry", "companyIndustry"),
        ("street_address", "Street Address", "streetAddress"),
        ("locality", "Locality", "locality"),
        ("region", "Region", "region"),
        ("postal_code", "Postal Code", "postalCode"),
        ("country", "Country", "country"),
    ]
    stats = {
        key: {"key": key, "label": label, "count": 0, "samples": [], "lastSeenAt": None}
        for key, label, _ in field_map
    }

    for hit in hits:
        enriched = getattr(hit, "enrichedData", None)
        if enriched is None:
            continue
        for key, _label, attr in field_map:
            value = getattr(enriched, attr, None)
            if not isinstance(value, str):
                continue
            normalized = value.strip()
            if not normalized:
                continue
            row = stats[key]
            row["count"] += 1
            if len(row["samples"]) < 3 and normalized not in row["samples"]:
                row["samples"].append(normalized)
            if row["lastSeenAt"] is None:
                row["lastSeenAt"] = hit.createdAt.isoformat()

    rows = [row for row in stats.values() if row["count"] > 0]
    rows.sort(key=lambda r: r["count"], reverse=True)
    total = len(rows)
    pages = math.ceil(total / limit) if total > 0 else 1
    current_page = min(max(1, page), pages)
    start = (current_page - 1) * limit
    end = start + limit

    return {
        "pixelId": pixel_id,
        "scannedHits": len(hits),
        "fields": rows[start:end],
        "total": total,
        "page": current_page,
        "limit": limit,
        "pages": pages,
    }


def _format_pixel(pixel: Pixel, stats_override: dict[str, int] | None = None) -> dict:
    settings = get_settings()
    total = pixel.totalHits
    identified = pixel.identifiedHits
    if stats_override is not None:
        total = int(stats_override.get("totalHits", total))
        identified = int(stats_override.get("identifiedHits", identified))
    anonymous = total - identified
    match_rate = round(identified / total * 100, 1) if total > 0 else 0.0
    return {
        "id": pixel.id,
        "clientId": pixel.clientId,
        "name": pixel.name,
        "targetUrl": pixel.targetUrl,
        "status": pixel.status if pixel.status else "inactive",
        "createdAt": pixel.createdAt,
        "updatedAt": pixel.updatedAt,
        "lastHitAt": pixel.lastHitAt,
        "totalHits": total,
        "identifiedHits": identified,
        "anonymousHits": anonymous,
        "matchRate": match_rate,
        "snippetUrl": f"{settings.public_script_root()}/pixel/{pixel.id}.js",
        "webhookUrl": getattr(pixel, "webhookUrl", None),
        "webhookIntegrations": list(getattr(pixel, "webhookIntegrations", []) or []),
        "webhookLastSyncedAt": getattr(pixel, "webhookLastSyncedAt", None),
    }


async def _fetch_authoritative_pixel_stats(pixel_ids: list[str]) -> dict[str, dict[str, int]]:
    if not pixel_ids:
        return {}

    async def _stats_for_pixel(pixel_id: str) -> tuple[str, dict[str, int]]:
        total_hits, identified_hits = await asyncio.gather(
            db.pixelhit.count(where={"pixelId": pixel_id}),
            db.pixelhit.count(where={"pixelId": pixel_id, "enrichmentId": {"not": None}}),
        )
        return (
            pixel_id,
            {
                "totalHits": total_hits,
                "identifiedHits": identified_hits,
            },
        )

    rows = await asyncio.gather(*(_stats_for_pixel(pid) for pid in pixel_ids))
    return dict(rows)


def _format_hit(hit) -> dict:
    return {
        "id": hit.id,
        "pixelId": hit.pixelId,
        "ipAddress": hit.ipAddress,
        "userAgent": hit.userAgent,
        "referrer": hit.referrer,
        "pageUrl": hit.pageUrl,
        "fpHash": hit.fpHash,
        "enrichedData": hit.enrichedData,
        "createdAt": hit.createdAt.isoformat()
    }
