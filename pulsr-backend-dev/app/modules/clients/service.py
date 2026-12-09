from prisma.models import Client

from app.core.database import db
from app.core.exceptions import NotFoundError


async def get_all_clients(q: str | None = None) -> list[dict]:
    """
    Return all clients with aggregated pixel stats.
    Optionally fuzzy-search by name or websiteUrl.
    Stats are computed by summing denormalized counters on the pixels table —
    never by scanning the raw pixel_hits log.
    """
    where: dict = {}
    if q is not None and q.strip():
        where["OR"] = [
            {"name": {"contains": q, "mode": "insensitive"}},
            {"websiteUrl": {"contains": q, "mode": "insensitive"}},
        ]

    clients = await db.client.find_many(
        where=where,
        include={"pixels": True},
        order={"createdAt": "desc"},
    )
    stats_by_client = await _compute_client_stats([c.id for c in clients])
    return [_with_stats(c, stats_by_client.get(c.id)) for c in clients]


async def get_client_by_id(client_id: str) -> dict:
    client = await db.client.find_unique(
        where={"id": client_id},
        include={"pixels": True},
    )
    if client is None:
        raise NotFoundError("Client", client_id)
    stats_by_client = await _compute_client_stats([client.id])
    return _with_stats(client, stats_by_client.get(client.id))


async def create_client(name: str, website_url: str, industry: str | None) -> dict:
    client = await db.client.create(
        data={
            "name": name,
            "websiteUrl": website_url,
            "industry": industry,
        },
        include={"pixels": True},
    )
    stats_by_client = await _compute_client_stats([client.id])
    return _with_stats(client, stats_by_client.get(client.id))


async def update_client(
    client_id: str,
    name: str | None = None,
    website_url: str | None = None,
    industry: str | None = None,
) -> dict:
    client = await db.client.find_unique(where={"id": client_id})
    if client is None:
        raise NotFoundError("Client", client_id)

    update_data: dict = {}
    if name is not None:
        update_data["name"] = name
    if website_url is not None:
        update_data["websiteUrl"] = website_url
    if industry is not None:
        update_data["industry"] = industry

    if not update_data:
        stats_by_client = await _compute_client_stats([client.id])
        return _with_stats(client, stats_by_client.get(client.id))

    updated = await db.client.update(
        where={"id": client_id},
        data=update_data,
        include={"pixels": True},
    )
    stats_by_client = await _compute_client_stats([updated.id])
    return _with_stats(updated, stats_by_client.get(updated.id))


async def delete_client(client_id: str) -> None:
    client = await db.client.find_unique(where={"id": client_id})
    if client is None:
        raise NotFoundError("Client", client_id)
    # Pixels are cascade-deleted by the DB (defined in schema)
    await db.client.delete(where={"id": client_id})


async def _compute_client_stats(client_ids: list[str]) -> dict[str, dict[str, int | float]]:
    if not client_ids:
        return {}

    pixels = await db.pixel.find_many(where={"clientId": {"in": client_ids}})
    pixel_ids = [p.id for p in pixels]
    stats: dict[str, dict[str, int | float]] = {cid: {"pixelCount": 0, "totalVisitors": 0, "identifiedVisitors": 0, "matchRate": 0.0} for cid in client_ids}
    pixel_to_client: dict[str, str] = {}

    for pixel in pixels:
        pixel_to_client[pixel.id] = pixel.clientId
        stats[pixel.clientId]["pixelCount"] += 1

    if pixel_ids:
        hits = await db.pixelhit.find_many(
            where={"pixelId": {"in": pixel_ids}},
            include={"enrichedData": True},
        )
        for hit in hits:
            client_id = pixel_to_client.get(hit.pixelId)
            if not client_id:
                continue
            stats[client_id]["totalVisitors"] += 1
            if getattr(hit, "enrichedData", None) is not None:
                stats[client_id]["identifiedVisitors"] += 1

    for client_id, row in stats.items():
        total = int(row["totalVisitors"])
        identified = int(row["identifiedVisitors"])
        row["matchRate"] = round(identified / total * 100, 1) if total > 0 else 0.0

    return stats


def _with_stats(client: Client, stats: dict[str, int | float] | None = None) -> dict:
    """Attach computed stats derived from raw hits/enriched rows."""
    pixels = client.pixels or []
    stats = stats or {}
    pixel_count = int(stats.get("pixelCount", len(pixels)))
    total_visitors = int(stats.get("totalVisitors", 0))
    identified_visitors = int(stats.get("identifiedVisitors", 0))
    match_rate = float(stats.get("matchRate", 0.0))
    return {
        "id": client.id,
        "name": client.name,
        "websiteUrl": client.websiteUrl,
        "industry": client.industry,
        "createdAt": client.createdAt,
        "pixelCount": pixel_count,
        "totalVisitors": total_visitors,
        "identifiedVisitors": identified_visitors,
        "matchRate": match_rate,
    }
