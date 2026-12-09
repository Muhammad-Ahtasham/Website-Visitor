from httpx import AsyncClient
from prisma import Prisma
from prisma.enums import PixelStatus


async def test_pixel_test_returns_ok(http_client: AsyncClient, test_pixel):
    response = await http_client.post(f"/pixels/{test_pixel.id}/test", json={})

    assert response.status_code == 200
    data = response.json()
    assert data["ok"] is True
    assert data["hitId"] is not None
    assert data["pixelId"] == test_pixel.id
    assert "ipAddress" in data
    assert "timestamp" in data
    # timestamp should be parseable ISO format
    from datetime import datetime
    datetime.fromisoformat(data["timestamp"])


async def test_pixel_test_creates_hit_in_db(http_client: AsyncClient, test_pixel, db: Prisma):
    await http_client.post(f"/pixels/{test_pixel.id}/test", json={})

    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit is not None
    assert hit.pageUrl == "https://test.pulsr.io/ping"


async def test_pixel_test_increments_total_hits(http_client: AsyncClient, test_pixel, db: Prisma):
    await http_client.post(f"/pixels/{test_pixel.id}/test", json={})

    pixel = await db.pixel.find_unique(where={"id": test_pixel.id})
    assert pixel.totalHits == 1


async def test_pixel_test_sets_pixel_active(http_client: AsyncClient, test_pixel, db: Prisma):
    assert test_pixel.status == PixelStatus.inactive

    await http_client.post(f"/pixels/{test_pixel.id}/test", json={})

    pixel = await db.pixel.find_unique(where={"id": test_pixel.id})
    assert pixel.status == PixelStatus.active


async def test_pixel_test_returns_404_for_unknown_pixel(http_client: AsyncClient):
    response = await http_client.post("/pixels/nonexistent-id/test", json={})
    assert response.status_code == 404


async def test_pixel_test_accepts_custom_page_url(http_client: AsyncClient, test_pixel, db: Prisma):
    await http_client.post(
        f"/pixels/{test_pixel.id}/test",
        json={"pageUrl": "https://myclient.com/about"},
    )

    hit = await db.pixelhit.find_first(where={"pixelId": test_pixel.id})
    assert hit.pageUrl == "https://myclient.com/about"
