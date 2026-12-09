from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query

from app.core.database import db
from app.core.response import ok
from app.core.security import require_permissions

router = APIRouter(tags=["Analytics"])


async def _aggregate_client_hit_stats() -> tuple[dict[str, dict[str, int]], int, int, int]:
    clients = await db.client.find_many(include={"pixels": True})
    pixel_to_client: dict[str, str] = {}
    client_pixel_count: dict[str, int] = {}

    for client in clients:
        pixels = client.pixels or []
        client_pixel_count[client.id] = len(pixels)
        for pixel in pixels:
            pixel_to_client[pixel.id] = client.id

    hit_rows = await db.pixelhit.find_many(include={"enrichedData": True})
    stats_by_client: dict[str, dict[str, int]] = {
        client.id: {"pixelCount": client_pixel_count.get(client.id, 0), "totalVisitors": 0, "identifiedVisitors": 0}
        for client in clients
    }

    total_visitors = 0
    identified_visitors = 0
    for hit in hit_rows:
        client_id = pixel_to_client.get(hit.pixelId)
        if not client_id:
            continue
        stats_by_client[client_id]["totalVisitors"] += 1
        total_visitors += 1
        if getattr(hit, "enrichedData", None) is not None:
            stats_by_client[client_id]["identifiedVisitors"] += 1
            identified_visitors += 1

    active_pixels = sum(1 for client in clients for pixel in (client.pixels or []) if str(getattr(pixel, "status", "")).lower() == "active")
    return stats_by_client, total_visitors, identified_visitors, active_pixels


@router.get(
    "/agencies/{agency_id}/analytics/dashboard",
    dependencies=[Depends(require_permissions("dashboard:view"))],
)
async def dashboard_metrics(agency_id: str) -> dict:
    # No Agency model yet; keep signature for frontend compatibility.
    stats_by_client, total_visitors, identified_visitors, active_pixels = await _aggregate_client_hit_stats()
    _ = stats_by_client
    match_rate = (
        round((identified_visitors / total_visitors * 100), 1) if total_visitors > 0 else 0.0
    )

    # Simple 7-day trend (UTC). We don’t have per-day counters yet, so derive from pixel_hits.
    today = datetime.now(tz=timezone.utc).date()
    days: list[date] = [today - timedelta(days=i) for i in range(6, -1, -1)]
    trend = []
    for d in days:
        start = datetime(d.year, d.month, d.day, tzinfo=timezone.utc)
        end = start + timedelta(days=1)
        day_hits = await db.pixelhit.find_many(
            where={"createdAt": {"gte": start, "lt": end}},
            include={"enrichedData": True},
        )
        total = len(day_hits)
        identified = sum(1 for hit in day_hits if getattr(hit, "enrichedData", None) is not None)
        trend.append({"date": d.isoformat(), "total": total, "identified": identified})

    return ok(
        {
            "totalVisitors": total_visitors,
            "identifiedVisitors": identified_visitors,
            "matchRate": match_rate,
            "activePixels": active_pixels,
            "visitorTrend": trend,
        },
        message="Dashboard analytics fetched successfully",
        status_code=200,
    )


@router.get(
    "/agencies/{agency_id}/analytics/recent-hits",
    dependencies=[Depends(require_permissions("dashboard:view"))],
)
async def recent_hits(agency_id: str, limit: int = Query(default=10, ge=1, le=100)) -> dict:
    hits = await db.pixelhit.find_many(
        order={"createdAt": "desc"},
        take=limit,
        include={"pixel": True, "enrichedData": True},
    )
    rows = []
    for h in hits:
        visitor_name = " ".join(
            part
            for part in [
                getattr(h.enrichedData, "firstName", None) if getattr(h, "enrichedData", None) is not None else None,
                getattr(h.enrichedData, "lastName", None) if getattr(h, "enrichedData", None) is not None else None,
            ]
            if part
        ) or (getattr(h.enrichedData, "companyName", None) if getattr(h, "enrichedData", None) is not None else None)
        rows.append(
            {
                "id": h.id,
                "pixelId": h.pixelId,
                "pixelName": getattr(h.pixel, "name", None) or "—",
                "visitorName": visitor_name,
                "pageUrl": h.pageUrl,
                "timestamp": h.createdAt.isoformat(),
                "identified": getattr(h, "enrichedData", None) is not None,
            }
        )
    return ok(rows, message="Recent hits fetched successfully", status_code=200)


@router.get(
    "/agencies/{agency_id}/analytics/clients",
    dependencies=[Depends(require_permissions("dashboard:view"))],
)
async def client_analytics(agency_id: str) -> dict:
    clients = await db.client.find_many(include={"pixels": True}, order={"createdAt": "desc"})
    stats_by_client, _, _, _ = await _aggregate_client_hit_stats()
    rows = []
    for c in clients:
        stats = stats_by_client.get(c.id, {"pixelCount": len(c.pixels or []), "totalVisitors": 0, "identifiedVisitors": 0})
        total = stats["totalVisitors"]
        identified = stats["identifiedVisitors"]
        match_rate = round((identified / total * 100), 1) if total > 0 else 0.0
        rows.append(
            {
                "clientId": c.id,
                "clientName": c.name,
                "pixelCount": stats["pixelCount"],
                "totalVisitors": total,
                "identifiedVisitors": identified,
                "matchRate": match_rate,
            }
        )
    return ok(rows, message="Client analytics fetched successfully", status_code=200)

