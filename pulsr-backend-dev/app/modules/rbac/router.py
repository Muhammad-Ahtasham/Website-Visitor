from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import db
from app.core.response import ok
from app.core.security import get_user_permissions, hash_password, require_permissions
from app.modules.rbac.schemas import (
    RoleResponse,
    RoleUpsertRequest,
    UserAdminResponse,
    UserCreateRequest,
    UserUpdateRequest,
)

router = APIRouter(prefix="/rbac", tags=["RBAC"])


PERMISSION_CATALOG: list[dict[str, object]] = [
    {
        "module": "Dashboard",
        "permissions": [{"key": "dashboard:view", "label": "View dashboard"}],
    },
    {
        "module": "Pixels",
        "permissions": [
            {"key": "pixels:view", "label": "View pixels"},
            {"key": "pixels:manage", "label": "Create / edit / delete pixels"},
        ],
    },
    {
        "module": "Clients",
        "permissions": [
            {"key": "clients:view", "label": "View clients"},
            {"key": "clients:manage", "label": "Create / edit / delete clients"},
        ],
    },
    {
        "module": "Exports",
        "permissions": [{"key": "exports:view", "label": "View exports"}],
    },
    {
        "module": "Settings",
        "permissions": [{"key": "settings:view", "label": "View settings"}],
    },
    {
        "module": "Role-based Access",
        "permissions": [{"key": "rbac:manage", "label": "Manage users, roles, permissions"}],
    },
]


@router.get("/permissions", dependencies=[Depends(require_permissions("rbac:manage"))])
async def permissions_catalog() -> dict:
    return ok(PERMISSION_CATALOG, message="Permissions catalog fetched", status_code=200)


@router.get("/roles", dependencies=[Depends(require_permissions("rbac:manage"))])
async def list_roles() -> dict:
    roles = await db.role.find_many(order={"name": "asc"})
    data: list[RoleResponse] = [
        RoleResponse(name=r.name, permissions=list(r.permissions or [])) for r in roles
    ]
    return ok([d.model_dump() for d in data], message="Roles fetched", status_code=200)


@router.post("/roles", dependencies=[Depends(require_permissions("rbac:manage"))])
async def create_role(body: RoleUpsertRequest) -> dict:
    name = body.name.strip().lower()
    if name == "admin":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="admin role is reserved")

    existing = await db.role.find_unique(where={"name": name})
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Role already exists")

    perms = sorted({p.strip() for p in body.permissions if p.strip()})
    row = await db.role.create(data={"name": name, "permissions": perms})
    return ok(
        RoleResponse(name=row.name, permissions=list(row.permissions or [])).model_dump(),
        message="Role created",
        status_code=201,
    )


@router.put("/roles/{name}", dependencies=[Depends(require_permissions("rbac:manage"))])
async def update_role(name: str, body: RoleUpsertRequest) -> dict:
    role_name = name.strip().lower()
    if role_name == "admin":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="admin role is reserved")

    existing = await db.role.find_unique(where={"name": role_name})
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")

    perms = sorted({p.strip() for p in body.permissions if p.strip()})
    row = await db.role.update(where={"name": role_name}, data={"permissions": perms})
    return ok(
        RoleResponse(name=row.name, permissions=list(row.permissions or [])).model_dump(),
        message="Role updated",
        status_code=200,
    )


@router.get("/users", dependencies=[Depends(require_permissions("rbac:manage"))])
async def list_users() -> dict:
    users = await db.user.find_many(order={"email": "asc"})
    out: list[dict] = []
    for u in users:
        perms = await get_user_permissions(u)
        out.append(
            UserAdminResponse(
                id=u.id,
                email=u.email,
                roles=list(u.roles or []),
                permissions=sorted([p for p in perms if p != "*"]),
            ).model_dump()
        )
    return ok(out, message="Users fetched", status_code=200)


@router.post("/users", dependencies=[Depends(require_permissions("rbac:manage"))])
async def create_user(body: UserCreateRequest) -> dict:
    email = body.email.strip().lower()
    existing = await db.user.find_unique(where={"email": email})
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User already exists")

    roles = sorted({r.strip().lower() for r in (body.roles or []) if r.strip()})
    row = await db.user.create(
        data={
            "email": email,
            "passwordHash": hash_password(body.password),
            "roles": roles,
        }
    )
    perms = await get_user_permissions(row)
    return ok(
        UserAdminResponse(
            id=row.id,
            email=row.email,
            roles=list(row.roles or []),
            permissions=sorted([p for p in perms if p != "*"]),
        ).model_dump(),
        message="User created",
        status_code=201,
    )


@router.put("/users/{user_id}", dependencies=[Depends(require_permissions("rbac:manage"))])
async def update_user(user_id: str, body: UserUpdateRequest) -> dict:
    existing = await db.user.find_unique(where={"id": user_id})
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    data: dict = {}
    if body.roles is not None:
        data["roles"] = sorted({r.strip().lower() for r in body.roles if r.strip()})
    if body.password is not None and body.password.strip():
        data["passwordHash"] = hash_password(body.password)

    if not data:
        perms = await get_user_permissions(existing)
        return ok(
            UserAdminResponse(
                id=existing.id,
                email=existing.email,
                roles=list(existing.roles or []),
                permissions=sorted([p for p in perms if p != "*"]),
            ).model_dump(),
            message="No changes",
            status_code=200,
        )

    row = await db.user.update(where={"id": user_id}, data=data)
    perms = await get_user_permissions(row)
    return ok(
        UserAdminResponse(
            id=row.id,
            email=row.email,
            roles=list(row.roles or []),
            permissions=sorted([p for p in perms if p != "*"]),
        ).model_dump(),
        message="User updated",
        status_code=200,
    )

