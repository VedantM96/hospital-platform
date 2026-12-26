"""Phone OTP auth endpoints."""
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

import auth
from deps import current_user
from limiter import OTP_REQUEST_LIMIT, phone_bucket, rate_limit

router = APIRouter(prefix="/api/auth", tags=["auth"])


class OtpRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)


class OtpVerify(BaseModel):
    phone: str
    code: str = Field(min_length=4, max_length=8)


@router.post("/otp")
def request_otp(body: OtpRequest, request: Request):
    # Per-phone AND per-IP limits — prevents SMS-cost abuse and OTP spam.
    rate_limit(request, phone_bucket(body.phone), OTP_REQUEST_LIMIT, window=3600)
    rate_limit(request, "otp_ip", OTP_REQUEST_LIMIT * 4, window=3600)
    code = auth.issue_otp(body.phone)
    resp = {"sent": True}
    if code is not None:
        resp["dev_code"] = code   # dev mode only — no SMS provider yet
    return resp


@router.post("/verify")
def verify(body: OtpVerify):
    if not auth.verify_otp(body.phone, body.code):
        raise HTTPException(401, "invalid or expired code")
    user = auth.ensure_user(body.phone)
    return {"token": auth.issue_token(user), "user": user}


@router.get("/me")
def me(user: dict = Depends(current_user)):  # noqa: B008
    return user


@router.delete("/me")
def delete_me(user: dict = Depends(current_user)):  # noqa: B008
    """Account/data deletion (DPDP): removes the user and everything they
    submitted. Moderation events are kept anonymised (actor id only)."""
    from db import get_db
    uid = user["sub"]
    with get_db() as conn:
        conn.execute("DELETE FROM reviews WHERE user_id=?", (uid,))
        conn.execute("DELETE FROM billing_cases WHERE user_id=?", (uid,))
        conn.execute("DELETE FROM users WHERE id=?", (uid,))
    return {"deleted": True}
