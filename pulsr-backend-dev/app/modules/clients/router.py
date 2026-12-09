from fastapi import APIRouter, Depends, Query, status

from app.core.response import ok
from app.core.security import require_permissions
from app.modules.clients import service
from app.modules.clients.schemas import CreateClientRequest, UpdateClientRequest

router = APIRouter(prefix="/clients", tags=["Clients"])


@router.get("", dependencies=[Depends(require_permissions("clients:view"))])
async def list_clients(
    q: str | None = Query(default=None, max_length=255),
) -> dict:
    data = await service.get_all_clients(q=q)
    return ok(data, message="Clients fetched successfully", status_code=200)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("clients:manage"))],
)
async def create_client(body: CreateClientRequest) -> dict:
    data = await service.create_client(
        name=body.name,
        website_url=str(body.websiteUrl),
        industry=body.industry,
    )
    return ok(data, message="Client created successfully", status_code=201)


@router.get("/{client_id}", dependencies=[Depends(require_permissions("clients:view"))])
async def get_client(client_id: str) -> dict:
    data = await service.get_client_by_id(client_id)
    return ok(data, message="Client fetched successfully", status_code=200)


@router.patch("/{client_id}", dependencies=[Depends(require_permissions("clients:manage"))])
async def update_client(client_id: str, body: UpdateClientRequest) -> dict:
    data = await service.update_client(
        client_id=client_id,
        name=body.name,
        website_url=str(body.websiteUrl) if body.websiteUrl else None,
        industry=body.industry,
    )
    return ok(data, message="Client updated successfully", status_code=200)


@router.delete("/{client_id}", dependencies=[Depends(require_permissions("clients:manage"))])
async def delete_client(client_id: str) -> dict:
    await service.delete_client(client_id)
    return ok(None, message="Client deleted successfully", status_code=200)
