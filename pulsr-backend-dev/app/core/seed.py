from __future__ import annotations

from app.core.config import Settings
from app.core.database import db
from app.core.security import hash_password


async def ensure_default_admin(settings: Settings) -> None:
    # Always ensure baseline roles exist so permission-based RBAC works even when
    # admin seeding is disabled.
    await _ensure_default_roles()

    if not settings.seed_admin_on_startup:
        return

    email = settings.seed_admin_email.strip().lower()
    password = settings.seed_admin_password
    if not email or not password:
        return

    existing = await db.user.find_unique(where={"email": email})
    if existing is not None:
        # Ensure admin role exists
        roles = set((existing.roles or []))
        if "admin" not in {r.lower() for r in roles}:
            roles.add("admin")
            await db.user.update(where={"id": existing.id}, data={"roles": sorted(roles)})
        await _ensure_default_roles()
        return

    await db.user.create(
        data={
            "email": email,
            "passwordHash": hash_password(password),
            "roles": ["admin"],
        }
    )

    # Ensure baseline roles exist for non-admin users
    await _ensure_default_roles()


async def _ensure_default_roles() -> None:
    defaults: dict[str, list[str]] = {
        "user": ["dashboard:view", "pixels:view", "clients:view", "exports:view", "settings:view"],
        "manager": [
            "dashboard:view",
            "pixels:view",
            "pixels:manage",
            "clients:view",
            "clients:manage",
            "exports:view",
            "settings:view",
        ],
    }

    for name, perms in defaults.items():
        existing = await db.role.find_unique(where={"name": name})
        if existing is None:
            await db.role.create(data={"name": name, "permissions": perms})

