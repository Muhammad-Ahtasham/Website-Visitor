from contextlib import asynccontextmanager
from typing import AsyncGenerator

import arq
from arq.connections import RedisSettings
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import connect_db, disconnect_db
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, get_logger
from app.core.seed import ensure_default_admin
from app.core.strip_api_prefix import StripPublicApiPrefixMiddleware

logger = get_logger()


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    configure_logging()
    logger.info("starting pulsr api")
    await connect_db()
    try:
        await ensure_default_admin(get_settings())
    except Exception as e:
        logger.exception("default admin seed failed", error=str(e))

    settings = get_settings()
    _app.state.arq_pool = await arq.create_pool(
        RedisSettings(
            host=settings.redis_host,
            port=settings.redis_port,
            password=settings.redis_password,
        )
    )

    yield

    await _app.state.arq_pool.close()
    await disconnect_db()
    logger.info("pulsr api shutdown - please check the logs for any errors")


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="Pulsr API",
        version="1.0.0",
        docs_url="/docs" if settings.debug else None,
        redoc_url=None,
        lifespan=lifespan,
    )

    # Register first so it sits inside CORS: Nginx may forward ``/api/...`` unchanged.
    # app.add_middleware(StripPublicApiPrefixMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["Content-Disposition", "Content-Length", "X-Export-Filename"],
    )

    # ── Register module routers ───────────────────────────────────────────────
    from app.modules.auth.router import router as auth_router
    from app.modules.analytics.router import router as analytics_router
    from app.modules.clients.router import router as clients_router
    from app.modules.export.router import router as exports_router
    from app.modules.pixels.router import router as pixels_router
    from app.modules.privacy.router import router as privacy_router
    from app.modules.tracking.router import router as tracking_router
    from app.modules.rbac.router import router as rbac_router
    from app.modules.debug.router import router as debug_router
    from app.core.security import get_current_user

    # Public URLs use `/api/...` (see `Settings.public_api_root`). Nginx usually terminates that
    # prefix and forwards to this app without it, so routers stay at `/agencies`, `/clients`, etc.
    app.include_router(auth_router)
    app.include_router(analytics_router, dependencies=[Depends(get_current_user)])
    app.include_router(clients_router, dependencies=[Depends(get_current_user)])
    app.include_router(exports_router, dependencies=[Depends(get_current_user)])
    app.include_router(pixels_router, dependencies=[Depends(get_current_user)])
    app.include_router(privacy_router, dependencies=[Depends(get_current_user)])
    app.include_router(rbac_router, dependencies=[Depends(get_current_user)])
    app.include_router(debug_router, dependencies=[Depends(get_current_user)])
    app.include_router(tracking_router)

    register_exception_handlers(app)

    return app


app = create_app()
