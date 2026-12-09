from httpx import AsyncClient


async def test_pixel_script_returns_javascript(http_client: AsyncClient, test_pixel):
    response = await http_client.get(f"/pixel/{test_pixel.id}.js")

    assert response.status_code == 200
    assert "application/javascript" in response.headers["content-type"]


async def test_pixel_script_contains_pixel_id(http_client: AsyncClient, test_pixel):
    response = await http_client.get(f"/pixel/{test_pixel.id}.js")

    assert test_pixel.id in response.text


async def test_pixel_script_contains_ingest_url(http_client: AsyncClient, test_pixel):
    response = await http_client.get(f"/pixel/{test_pixel.id}.js")

    assert "/ingest/" in response.text


async def test_pixel_script_returns_404_for_unknown_pixel(http_client: AsyncClient):
    response = await http_client.get("/pixel/nonexistent-id.js")

    assert response.status_code == 404
