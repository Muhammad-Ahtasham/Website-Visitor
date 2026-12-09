"""Normalize ASGI paths when the public URL uses /api but Nginx forwards that prefix unchanged."""

from starlette.types import ASGIApp, Receive, Scope, Send


class StripPublicApiPrefixMiddleware:
    """
    Browser and clients call ``/api/agencies/...`` (see ``Settings.public_api_root``).
    Some proxies strip ``/api`` before uvicorn; some forward the full path. Routers are
    registered without ``/api``, so strip one leading ``/api`` segment here when present.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] in ("http", "websocket"):
            path = scope.get("path") or ""
            if path == "/api" or path.startswith("/api/"):
                rest = path.removeprefix("/api")
                scope["path"] = "/" if not rest else (rest if rest.startswith("/") else f"/{rest}")
        await self.app(scope, receive, send)
