from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.core.config import Settings, get_settings
from app.core.database import db
from app.core.response import ok
from app.core.security import create_access_token, get_current_user, get_user_permissions, verify_password
from app.modules.auth.schemas import LoginRequest

router = APIRouter(prefix="/auth", tags=["Auth"])


def _auth_mode(settings: Settings) -> str:
    if settings.auth_mode.strip():
        m = settings.auth_mode.strip().lower()
        if m in {"token", "cookie"}:
            return m
    return "token" if settings.app_env.strip().lower() == "development" else "cookie"


@router.post("/login")
async def login(body: LoginRequest, response: Response, settings: Settings = Depends(get_settings)) -> dict:
    user = await db.user.find_unique(where={"email": body.email.lower()})
    if user is None or not verify_password(body.password, user.passwordHash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    token = create_access_token(user_id=user.id, roles=list(user.roles or []), settings=settings)
    perms = await get_user_permissions(user)
    mode = _auth_mode(settings)

    if mode == "cookie":
        response.set_cookie(
            key=settings.auth_cookie_name,
            value=token,
            httponly=True,
            secure=bool(settings.auth_cookie_secure),
            samesite=settings.auth_cookie_samesite,
            max_age=settings.auth_access_token_ttl_seconds,
            path="/",
        )
        return ok(
            {
                "user": {
                    "id": user.id,
                    "email": user.email,
                    "roles": list(user.roles or []),
                    "permissions": sorted([p for p in perms if p != "*"]),
                }
            },
            message="Logged in",
            status_code=200,
        )

    return ok(
        {
            "user": {
                "id": user.id,
                "email": user.email,
                "roles": list(user.roles or []),
                "permissions": sorted([p for p in perms if p != "*"]),
            },
            "accessToken": token,
        },
        message="Logged in",
        status_code=200,
    )


@router.post("/logout", status_code=status.HTTP_200_OK)
async def logout(response: Response, settings: Settings = Depends(get_settings)) -> dict:
    # Clear cookie regardless of mode (harmless in token mode)
    response.delete_cookie(key=settings.auth_cookie_name, path="/")
    return ok(None, message="Logged out", status_code=200)


@router.get("/me")
async def me(user=Depends(get_current_user)) -> dict:
    perms = await get_user_permissions(user)
    return ok(
        {
            "id": user.id,
            "email": user.email,
            "roles": list(user.roles or []),
            "permissions": sorted([p for p in perms if p != "*"]),
        },
        message="User fetched",
        status_code=200,
    )

