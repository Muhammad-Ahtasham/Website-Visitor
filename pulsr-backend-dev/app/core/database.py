from prisma import Prisma

# Single Prisma client instance shared across the application.
# Connected/disconnected during FastAPI lifespan.
db = Prisma()


async def connect_db() -> None:
    await db.connect()


async def disconnect_db() -> None:
    if db.is_connected():
        await db.disconnect()
