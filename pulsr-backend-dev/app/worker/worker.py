from arq.connections import RedisSettings
from arq import cron
from prisma import Prisma
from app.core.config import get_settings
from app.core.logging import configure_logging
from app.worker.tasks import (
    enrich_ip_task,
    enrich_person_task,
    gdpr_retention_purge_task,
    sync_pixel_webhooks_task,
)

async def startup(ctx: dict) -> None:
    configure_logging()
    db = Prisma()
    await db.connect()
    ctx["db"] = db

async def shutdown(ctx: dict) -> None:
    db: Prisma = ctx["db"]
    if db.is_connected():
        await db.disconnect()


def _redis_settings() -> RedisSettings:
    s = get_settings()
    return RedisSettings(
        host=s.redis_host,
        port=s.redis_port,
        password=s.redis_password,
    )

class WorkerSettings:
    functions = [
        enrich_ip_task,
        enrich_person_task,
        gdpr_retention_purge_task,
        sync_pixel_webhooks_task,
    ]
    on_startup = startup
    on_shutdown = shutdown
    redis_settings = _redis_settings()
    # Run every minute.
    cron_jobs = [cron(sync_pixel_webhooks_task, unique=True)]