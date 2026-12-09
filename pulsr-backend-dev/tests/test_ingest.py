import pytest
from httpx import AsyncClient
from prisma import Prisma
from prisma.enums import PixelStatus

VALID_BODY = {
    "fp": "abc123",
    "pageUrl": "https://testclient.com/home",
    "referrer": "https://google.com",
}


# ── Happy flow ────────────────────────────────────────────────────────────────

async def test_ingest_creates_pixel_hit(http_client: AsyncClient, test_pixel, db: Prisma):
    response = await http_client.post(f"/ingest/{test_pixel.id}", json=VALID_BODY)

    assert response.status_code == 200
    data = response.json()
    assert data["ok"] is True
    assert data["hitId"] is not None

    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit is not None
    assert hit.pixelId == test_pixel.id
    assert hit.pageUrl == "https://testclient.com/home"
    assert hit.referrer == "https://google.com"
    assert hit.fpHash == "abc123"
    assert hit.createdAt is not None


async def test_ingest_increments_total_hits(http_client: AsyncClient, test_pixel, db: Prisma):
    await http_client.post(f"/ingest/{test_pixel.id}", json={"pageUrl": "https://testclient.com/1"})
    await http_client.post(f"/ingest/{test_pixel.id}", json={"pageUrl": "https://testclient.com/2"})

    pixel = await db.pixel.find_unique(where={"id": test_pixel.id})
    assert pixel.totalHits == 2
    assert pixel.lastHitAt is not None


async def test_ingest_sets_pixel_active_on_first_hit(http_client: AsyncClient, test_pixel, db: Prisma):
    assert test_pixel.status == PixelStatus.inactive

    await http_client.post(f"/ingest/{test_pixel.id}", json={"pageUrl": "https://testclient.com"})

    pixel = await db.pixel.find_unique(where={"id": test_pixel.id})
    assert pixel.status == PixelStatus.active


async def test_ingest_captures_ip_from_x_forwarded_for_header(
    http_client: AsyncClient, test_pixel, db: Prisma
):
    await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={"pageUrl": "https://testclient.com"},
        headers={"X-Forwarded-For": "203.0.113.42"},
    )
    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit.ipAddress == "203.0.113.42"


async def test_ingest_captures_ip_from_x_real_ip_header(
    http_client: AsyncClient, test_pixel, db: Prisma
):
    await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={"pageUrl": "https://testclient.com"},
        headers={"X-Real-IP": "198.51.100.7"},
    )
    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit.ipAddress == "198.51.100.7"


async def test_ingest_x_forwarded_for_takes_first_ip(
    http_client: AsyncClient, test_pixel, db: Prisma
):
    await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={"pageUrl": "https://testclient.com"},
        headers={"X-Forwarded-For": "203.0.113.42, 10.0.0.1, 172.16.0.5"},
    )
    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit.ipAddress == "203.0.113.42"


async def test_ingest_captures_user_agent(http_client: AsyncClient, test_pixel, db: Prisma):
    await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={"pageUrl": "https://testclient.com"},
        headers={"User-Agent": "Mozilla/5.0 TestBrowser"},
    )
    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit.userAgent == "Mozilla/5.0 TestBrowser"


async def test_ingest_with_null_referrer(http_client: AsyncClient, test_pixel, db: Prisma):
    response = await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={"pageUrl": "https://testclient.com", "referrer": None},
    )
    assert response.status_code == 200
    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit.referrer is None


async def test_ingest_with_null_fingerprint(http_client: AsyncClient, test_pixel, db: Prisma):
    response = await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={"pageUrl": "https://testclient.com"},
    )
    assert response.status_code == 200
    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit.fpHash is None


async def test_ingest_cors_header_present(http_client: AsyncClient, test_pixel):
    response = await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={"pageUrl": "https://testclient.com"},
    )
    assert response.headers.get("access-control-allow-origin") == "*"


# ── Error flow ────────────────────────────────────────────────────────────────

async def test_ingest_returns_404_for_unknown_pixel(http_client: AsyncClient):
    response = await http_client.post(
        "/ingest/nonexistent-pixel-id",
        json={"pageUrl": "https://testclient.com"},
    )
    assert response.status_code == 404
    assert response.json()["success"] is False


async def test_ingest_returns_422_for_missing_page_url(http_client: AsyncClient, test_pixel):
    response = await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={"fp": "abc"},
    )
    assert response.status_code == 422
