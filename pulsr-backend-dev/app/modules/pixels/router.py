from fastapi import APIRouter, Depends, Query, Request, status
from app.core.config import get_settings
from app.core.response import ok
from app.core.security import require_permissions
from app.modules.pixels import service
from app.modules.pixels.schemas import CreatePixelRequest, TestPixelRequest, UpdatePixelRequest
from app.utils.ip import extract_ip
from prisma.enums import PixelStatus

router = APIRouter(prefix="/pixels", tags=["Pixels"])


@router.get("", dependencies=[Depends(require_permissions("pixels:view"))])
async def list_pixels(
    clientId: str | None = Query(default=None),
    status: PixelStatus | None = Query(default=None),
    q: str | None = Query(default=None, max_length=255),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
) -> dict:
    data = await service.list_pixels(
        client_id=clientId,
        status=status,
        q=q,
        page=page,
        limit=limit,
    )
    return ok(data, message="Pixels fetched successfully", status_code=200)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("pixels:manage"))],
)
async def create_pixel(body: CreatePixelRequest) -> dict:
    data = await service.create_pixel(
        client_id=body.clientId,
        name=body.name,
        target_url=str(body.targetUrl),
    )
    return ok(data, message="Pixel created successfully", status_code=201)


@router.get("/{pixel_id}", dependencies=[Depends(require_permissions("pixels:view"))])
async def get_pixel(pixel_id: str) -> dict:
    data = await service.get_pixel_by_id(pixel_id)
    return ok(data, message="Pixel fetched successfully", status_code=200)


@router.patch("/{pixel_id}", dependencies=[Depends(require_permissions("pixels:manage"))])
async def update_pixel(pixel_id: str, body: UpdatePixelRequest) -> dict:
    update_kwargs: dict = {
        "pixel_id": pixel_id,
        "name": body.name,
        "target_url": str(body.targetUrl) if body.targetUrl else None,
        "status": body.status.value if body.status else None,
    }

    # Only update webhook fields if the client actually sent them in PATCH.
    if "webhookUrl" in body.model_fields_set:
        update_kwargs["webhook_url"] = body.webhookUrl
    if "webhookIntegrations" in body.model_fields_set:
        update_kwargs["webhook_integrations"] = body.webhookIntegrations

    data = await service.update_pixel(
        **update_kwargs,
    )
    return ok(data, message="Pixel updated successfully", status_code=200)


@router.delete("/{pixel_id}", dependencies=[Depends(require_permissions("pixels:manage"))])
async def delete_pixel(pixel_id: str) -> dict:
    await service.delete_pixel(pixel_id)
    return ok(None, message="Pixel deleted successfully", status_code=200)


@router.post("/{pixel_id}/test", dependencies=[Depends(require_permissions("pixels:manage"))])
async def test_pixel(
    pixel_id: str,
    body: TestPixelRequest,
    request: Request,
) -> dict:
    return await service.test_pixel_hit(
        pixel_id=pixel_id,
        page_url=body.pageUrl,
        ip_address=extract_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.get("/{pixel_id}/hits", dependencies=[Depends(require_permissions("pixels:view"))])
async def list_pixel_hits(
    pixel_id: str,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
) -> dict:
    return await service.list_pixel_hits(pixel_id=pixel_id, page=page, limit=limit)


@router.get("/{pixel_id}/captured-fields", dependencies=[Depends(require_permissions("pixels:view"))])
async def list_pixel_captured_fields(
    pixel_id: str,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
) -> dict:
    data = await service.list_pixel_captured_fields(pixel_id=pixel_id, page=page, limit=limit)
    return ok(data, message="Captured fields fetched successfully", status_code=200)


@router.post("/{pixel_id}/dev/duplicate-hits", dependencies=[Depends(require_permissions("pixels:manage"))])
async def duplicate_hits_for_dev(pixel_id: str) -> dict:
    settings = get_settings()
    if (settings.app_env or "").strip().lower() != "development":
        return ok(
            {"allowed": False, "pixelId": pixel_id},
            message="This endpoint is available only in development",
            status_code=403,
        )
    data = await service.duplicate_pixel_hits_for_dev(pixel_id=pixel_id)
    return ok(data, message="Pixel hits duplicated for development testing", status_code=200)

