"""Owner unlock for private features (e.g. YouTube analytics).

Set HQ_ADMIN_PASSWORD on the server. Unlocking sets a signed, HTTP-only cookie that is
valid for 30 days; changing the password invalidates every existing unlock.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import time
from collections import defaultdict, deque

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field

COOKIE = "hq_admin"
MAX_AGE = 30 * 24 * 3600
_attempts: dict[str, deque] = defaultdict(deque)  # ip -> recent failed attempt times


def password() -> str:
    return os.environ.get("HQ_ADMIN_PASSWORD", "").strip()


def _secret() -> bytes:
    # Derived from the password: rotating the password logs everyone out.
    return hashlib.sha256(f"hq-admin-v1:{password()}".encode()).digest()


def make_token(now: float | None = None) -> str:
    exp = int((now or time.time()) + MAX_AGE)
    sig = hmac.new(_secret(), f"admin:{exp}".encode(), hashlib.sha256).hexdigest()
    return f"{exp}.{sig}"


def valid_token(token: str | None) -> bool:
    if not token or not password() or "." not in token:
        return False
    exp_s, sig = token.split(".", 1)
    if not exp_s.isdigit() or int(exp_s) < time.time():
        return False
    good = hmac.new(_secret(), f"admin:{exp_s}".encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(good, sig)


def valid_password(candidate: str) -> bool:
    return bool(password()) and hmac.compare_digest(candidate.encode(), password().encode())


def is_admin(request: Request) -> bool:
    return valid_token(request.cookies.get(COOKIE))


def require_admin(request: Request) -> None:
    if not password():
        raise HTTPException(403, "Set HQ_ADMIN_PASSWORD on the server to use private features")
    if not is_admin(request):
        raise HTTPException(401, "Unlock with the HQ password first")


router = APIRouter(prefix="/api/hq/admin", tags=["admin"])


class Login(BaseModel):
    password: str = Field(min_length=1, max_length=200)


@router.get("/me")
def me(request: Request):
    return {"configured": bool(password()), "admin": is_admin(request)}


@router.post("/login")
def login(body: Login, request: Request, response: Response):
    if not password():
        raise HTTPException(403, "No HQ_ADMIN_PASSWORD is set on the server")
    ip = request.client.host if request.client else "?"
    recent = _attempts[ip]
    now = time.time()
    while recent and now - recent[0] > 300:
        recent.popleft()
    if len(recent) >= 8:
        raise HTTPException(429, "Too many wrong attempts. Try again in a few minutes.")
    if not hmac.compare_digest(body.password.encode(), password().encode()):
        recent.append(now)
        raise HTTPException(401, "Wrong password")
    recent.clear()
    response.set_cookie(COOKIE, make_token(), max_age=MAX_AGE, httponly=True,
                        secure=request.url.scheme == "https", samesite="lax", path="/")
    return {"configured": True, "admin": True}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(COOKIE, path="/")
    return {"configured": bool(password()), "admin": False}
