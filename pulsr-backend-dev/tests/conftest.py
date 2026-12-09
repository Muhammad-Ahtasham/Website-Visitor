import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from prisma import Prisma
from prisma.enums import PixelStatus

from app.main import app
from app.core.database import db as global_db


@pytest_asyncio.fixture
async def db():
    client = Prisma()
    await client.connect()
    yield client
    await client.pixelhit.delete_many()
    await client.pixel.delete_many()
    await client.client.delete_many()
    await client.disconnect()


@pytest_asyncio.fixture
async def http_client():
    # ASGITransport does not trigger the FastAPI lifespan, so we connect
    # the app's global Prisma client manually for the duration of each test.
    if not global_db.is_connected():
        await global_db.connect()
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        yield client
    if global_db.is_connected():
        await global_db.disconnect()


@pytest_asyncio.fixture
async def test_client(db):
    client = await db.client.create(data={
        "name": "Test Client",
        "websiteUrl": "https://testclient.com",
    })
    return client


@pytest_asyncio.fixture
async def test_pixel(db, test_client):
    pixel = await db.pixel.create(data={
        "clientId": test_client.id,
        "name": "Test Pixel",
        "targetUrl": "https://testclient.com",
        "status": PixelStatus.inactive,
    })
    return pixel
