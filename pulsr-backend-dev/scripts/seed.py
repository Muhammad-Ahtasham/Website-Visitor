"""
Seed script — creates default admin + sample client for local development.

Usage:
    cd pulsr-backend
    python scripts/seed.py
"""

import asyncio

from prisma import Prisma

from app.core.security import hash_password


async def main() -> None:
    db = Prisma()
    await db.connect()

    # Default admin (idempotent)
    admin_email = "admin@pulsr.local"
    admin_password = "admin12345"
    existing = await db.user.find_unique(where={"email": admin_email})
    if existing is None:
        await db.user.create(
            data={
                "email": admin_email,
                "passwordHash": hash_password(admin_password),
                "roles": ["admin"],
            }
        )
        print(f"Created admin: {admin_email} (password: {admin_password})")
    else:
        print(f"Admin exists: {admin_email}")

    client = await db.client.create(
        data={
            "name": "Acme Corp",
            "websiteUrl": "https://acme.com",
            "industry": "Technology",
        }
    )
    print(f"Created client: {client.id} — {client.name}")

    await db.disconnect()


if __name__ == "__main__":
    asyncio.run(main())
