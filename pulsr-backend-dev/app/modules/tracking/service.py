from datetime import datetime, timezone

from prisma import Prisma
from prisma.enums import PixelStatus
from prisma.models import PixelHit

from app.core.database import db
from app.core.exceptions import NotFoundError
from app.core.logging import get_logger

logger = get_logger()


async def record_hit(
    db: Prisma,
    pixel_id: str,
    ip_address: str | None,
    user_agent: str | None,
    page_url: str,
    referrer: str | None,
    fp_hash: str | None,
    enrichment_id: str | None = None,
) -> PixelHit:
    """
    Write a PixelHit row and atomically update the parent Pixel counters.
    Flips status inactive → active on the first hit.
    Caller is responsible for verifying pixel_id exists before calling this.
    """
    hit = await db.pixelhit.create(
        data={
            "pixelId": pixel_id,
            "ipAddress": ip_address,
            "userAgent": user_agent,
            "pageUrl": page_url,
            "referrer": referrer,
            "fpHash": fp_hash,
            "enrichmentId": enrichment_id,
        }
    )

    # Atomically increment counter and timestamp
    update_data = {
        "totalHits": {"increment": 1},
        "lastHitAt": datetime.now(tz=timezone.utc),
    }
    if enrichment_id is not None:
        update_data["identifiedHits"] = {"increment": 1}

    await db.pixel.update(
        where={"id": pixel_id},
        data=update_data,
    )

    # Flip inactive → active (no-op if already active)
    await db.pixel.update_many(
        where={"id": pixel_id, "status": PixelStatus.inactive},
        data={"status": PixelStatus.active},
    )

    return hit


async def ingest_hit(
    pixel_id: str,
    page_url: str,
    fp_hash: str | None,
    ip_address: str | None,
    user_agent: str | None,
    referrer: str | None,
    enrichment_id: str | None = None,
) -> PixelHit:
    """Public entry point for the ingest endpoint. Raises NotFoundError for unknown pixels."""
    pixel = await db.pixel.find_unique(where={"id": pixel_id})
    if pixel is None:
        raise NotFoundError("Pixel", pixel_id)

    return await record_hit(
        db=db,
        pixel_id=pixel_id,
        ip_address=ip_address,
        user_agent=user_agent,
        page_url=page_url,
        referrer=referrer,
        fp_hash=fp_hash,
        enrichment_id=enrichment_id,
    )
