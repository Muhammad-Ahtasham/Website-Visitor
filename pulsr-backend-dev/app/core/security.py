from __future__ import annotations

import base64
import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from fastapi import Depends, HTTPException, Request, status

from app.core.config import Settings, get_settings
from app.core.database import db


def _auth_mode(settings: Settings) -> str:
    if settings.auth_mode.strip():
        m = settings.auth_mode.strip().lower()
        if m in {"token", "cookie"}:
            return m
    return "token" if settings.app_env.strip().lower() == "development" else "cookie"


def _require_jwt_secret(settings: Settings) -> str:
    secret = settings.auth_jwt_secret.strip()
    if not secret:
        raise RuntimeError("AUTH_JWT_SECRET is required for auth to work")
    return secret


def hash_password(password: str) -> str:
    """
    PBKDF2 hash format:
      pbkdf2_sha256$<iterations>$<salt_b64>$<hash_b64>
    """
    iterations = 210_000
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations, dklen=32)
    return "pbkdf2_sha256$%d$%s$%s" % (
        iterations,
        base64.urlsafe_b64encode(salt).decode("ascii").rstrip("="),
        base64.urlsafe_b64encode(dk).decode("ascii").rstrip("="),
    )


def verify_password(password: str, password_hash: str) -> bool:
    try:
        algo, it_s, salt_b64, hash_b64 = password_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        iterations = int(it_s)
        salt = base64.urlsafe_b64decode(salt_b64 + "==")
        expected = base64.urlsafe_b64decode(hash_b64 + "==")
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations, dklen=len(expected))
        return hmac.compare_digest(dk, expected)
    except Exception:
        return False


def create_access_token(*, user_id: str, roles: list[str], settings: Settings) -> str:
    now = datetime.now(tz=timezone.utc)
    exp = now + timedelta(seconds=settings.auth_access_token_ttl_seconds)
    payload: dict[str, Any] = {
        "sub": user_id,
        "roles": roles,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    secret = _require_jwt_secret(settings)
    return jwt.encode(payload, secret, algorithm="HS256")


def _decode_access_token(token: str, settings: Settings) -> dict[str, Any]:
    secret = _require_jwt_secret(settings)
    try:
        return jwt.decode(token, secret, algorithms=["HS256"])
    except jwt.ExpiredSignatureError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired") from e
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session") from e


async def get_current_user(
    request: Request,
    settings: Settings = Depends(get_settings),
):
    mode = _auth_mode(settings)
    token: str | None = None

    if mode == "token":
        auth = request.headers.get("authorization") or request.headers.get("Authorization")
        if auth and auth.lower().startswith("bearer "):
            token = auth.split(" ", 1)[1].strip()
    else:
        token = request.cookies.get(settings.auth_cookie_name)

    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")

    payload = _decode_access_token(token, settings)
    user_id = str(payload.get("sub") or "")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")

    user = await db.user.find_unique(where={"id": user_id})
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    return user


async def get_user_permissions(user) -> set[str]:
    roles = {str(r).strip().lower() for r in (user.roles or []) if str(r).strip()}
    if "admin" in roles:
        return {"*"}

    if not roles:
        return set()

    role_rows = await db.role.find_many(where={"name": {"in": sorted(roles)}})
    perms: set[str] = set()
    for rr in role_rows:
        for p in (rr.permissions or []):
            ps = str(p).strip()
            if ps:
                perms.add(ps)
    return perms


def require_roles(*required: str):
    req = {r.strip().lower() for r in required if r.strip()}

    async def _dep(user=Depends(get_current_user)):
        roles = {str(r).lower() for r in (user.roles or [])}
        if "admin" in roles:
            return user
        if req and roles.isdisjoint(req):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
        return user

    return _dep


def require_permissions(*required: str):
    req = {p.strip() for p in required if p.strip()}

    async def _dep(user=Depends(get_current_user)):
        roles = {str(r).strip().lower() for r in (user.roles or []) if str(r).strip()}
        if "admin" in roles:
            return user
        if not req:
            return user
        perms = await get_user_permissions(user)
        if "*" in perms:
            return user
        if perms.isdisjoint(req):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
        return user

    return _dep

