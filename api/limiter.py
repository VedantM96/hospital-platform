"""Shared in-memory rate limiter.

Per-key sliding window. Single-instance only — replace with Redis or an
edge limiter (e.g. nginx limit_req) before scaling out.
"""
import os
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

_hits: dict[str, deque] = defaultdict(deque)


def rate_limit(request: Request, bucket: str, limit: int, window: int = 60) -> None:
    ip = request.client.host if request.client else "unknown"
    key = f"{bucket}:{ip}"
    now = time.monotonic()
    q = _hits[key]
    while q and now - q[0] > window:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Too many requests — try again shortly")
    q.append(now)


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def phone_bucket(phone: str) -> str:
    """Rate-limit key for phone-scoped actions (OTP)."""
    return f"otp:{phone}"


OTP_REQUEST_LIMIT = int(os.environ.get("OTP_RATE_LIMIT_PER_HOUR", "5"))
