from httpx import AsyncClient
from prisma import Prisma


async def test_get_hits_returns_empty_list(http_client: AsyncClient, test_pixel):
    response = await http_client.get(f"/pixels/{test_pixel.id}/hits")

    assert response.status_code == 200
    data = response.json()
    assert data["data"] == []
    assert data["total"] == 0


async def test_get_hits_returns_created_hits(http_client: AsyncClient, test_pixel):
    await http_client.post(f"/ingest/{test_pixel.id}", json={"pageUrl": "https://testclient.com/a"})
    await http_client.post(f"/ingest/{test_pixel.id}", json={"pageUrl": "https://testclient.com/b"})
    await http_client.post(f"/ingest/{test_pixel.id}", json={"pageUrl": "https://testclient.com/c"})

    response = await http_client.get(f"/pixels/{test_pixel.id}/hits")

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 3
    assert len(data["data"]) == 3
    # newest first
    timestamps = [hit["createdAt"] for hit in data["data"]]
    assert timestamps == sorted(timestamps, reverse=True)


async def test_get_hits_pagination(http_client: AsyncClient, test_pixel):
    for i in range(5):
        await http_client.post(
            f"/ingest/{test_pixel.id}", json={"pageUrl": f"https://testclient.com/{i}"}
        )

    page1 = await http_client.get(f"/pixels/{test_pixel.id}/hits?limit=2&page=1")
    assert page1.status_code == 200
    data1 = page1.json()
    assert len(data1["data"]) == 2
    assert data1["total"] == 5

    page2 = await http_client.get(f"/pixels/{test_pixel.id}/hits?limit=2&page=2")
    assert page2.status_code == 200
    data2 = page2.json()
    assert len(data2["data"]) == 2


async def test_get_hits_returns_correct_fields(http_client: AsyncClient, test_pixel):
    await http_client.post(
        f"/ingest/{test_pixel.id}",
        json={
            "fp": "fp_test",
            "pageUrl": "https://testclient.com/page",
            "referrer": "https://google.com",
        },
        headers={"X-Forwarded-For": "1.2.3.4", "User-Agent": "TestAgent/1.0"},
    )

    response = await http_client.get(f"/pixels/{test_pixel.id}/hits")
    hit = response.json()["data"][0]

    for field in ("id", "pixelId", "ipAddress", "userAgent", "referrer", "pageUrl", "fpHash", "createdAt"):
        assert field in hit


async def test_get_hits_only_returns_hits_for_that_pixel(
    http_client: AsyncClient, db: Prisma, test_client
):
    pixel1 = await db.pixel.create(data={
        "clientId": test_client.id,
        "name": "Pixel 1",
        "targetUrl": "https://testclient.com",
    })
    pixel2 = await db.pixel.create(data={
        "clientId": test_client.id,
        "name": "Pixel 2",
        "targetUrl": "https://testclient.com",
    })

    await http_client.post(f"/ingest/{pixel1.id}", json={"pageUrl": "https://testclient.com/1"})
    await http_client.post(f"/ingest/{pixel1.id}", json={"pageUrl": "https://testclient.com/2"})
    await http_client.post(f"/ingest/{pixel2.id}", json={"pageUrl": "https://testclient.com/3"})
    await http_client.post(f"/ingest/{pixel2.id}", json={"pageUrl": "https://testclient.com/4"})
    await http_client.post(f"/ingest/{pixel2.id}", json={"pageUrl": "https://testclient.com/5"})

    response = await http_client.get(f"/pixels/{pixel1.id}/hits")

    data = response.json()
    assert data["total"] == 2
    assert all(hit["pixelId"] == pixel1.id for hit in data["data"])


async def test_get_hits_returns_404_for_unknown_pixel(http_client: AsyncClient):
    response = await http_client.get("/pixels/nonexistent-id/hits")
    assert response.status_code == 404
