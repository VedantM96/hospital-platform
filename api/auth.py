"""Phone OTP login + signed session tokens (stdlib only).

Dev mode (AUTH_DEV_MODE=true, the default locally): the OTP is logged
and also returned in the response so the flow is testable without an
SMS provider. In production set AUTH_DEV_MODE=false and wire a real
SMS gateway — until then verification cannot complete.
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time

from db import get_db

AUTH_SECRET = os.environ.get("AUTH_SECRET", "dev-secret-change-me")
AUTH_DEV_MODE = os.environ.get("AUTH_DEV_MODE", "true").lower() == "true"
OTP_TTL = 600          # 10 minutes
OTP_MAX_ATTEMPTS = 5
TOKEN_TTL = 60 * 60 * 24 * 30   # 30 days

MODERATOR_PHONES = {
    p.strip() for p in os.environ.get("MODERATOR_PHONES", "").split(",") if p.strip()
}

# Extra hospital accounts: "phone:slug,phone2:slug2" — used when the
# hospital's contact_phone isn't in hospitals.csv yet.
HOSPITAL_USERS = {}
for _pair in os.environ.get("HOSPITAL_USERS", "").split(","):
    if ":" in _pair:
        _p, _s = _pair.split(":", 1)
        HOSPITAL_USERS[_p.strip()] = _s.strip()


def _b64e(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def _b64d(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _hash_code(phone: str, code: str) -> str:
    return hmac.new(AUTH_SECRET.encode(), f"{phone}:{code}".encode(),
                    hashlib.sha256).hexdigest()


def issue_otp(phone: str) -> str | None:
    """Create an OTP. Returns the code only in dev mode (else None —
    it must be delivered by an SMS provider)."""
    code = f"{secrets.randbelow(1_000_000):06d}"
    with get_db() as conn:
        conn.execute(
            "INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES (?,?,?) "
            "ON CONFLICT(phone) DO UPDATE SET code_hash=excluded.code_hash, "
            "expires_at=excluded.expires_at, attempts=0",
            (phone, _hash_code(phone, code), time.time() + OTP_TTL))
    return code if AUTH_DEV_MODE else None


def verify_otp(phone: str, code: str) -> bool:
    with get_db() as conn:
        row = conn.execute(
            "SELECT code_hash, expires_at, attempts FROM otp_codes WHERE phone=?",
            (phone,)).fetchone()
        if row is None or row["expires_at"] < time.time():
            return False
        if row["attempts"] >= OTP_MAX_ATTEMPTS:
            return False
        conn.execute("UPDATE otp_codes SET attempts=attempts+1 WHERE phone=?",
                     (phone,))
        return hmac.compare_digest(row["code_hash"], _hash_code(phone, code))


def _role_for(phone: str, conn) -> tuple[str, str | None]:
    if phone in MODERATOR_PHONES:
        return "moderator", None
    if phone in HOSPITAL_USERS:
        return "hospital", HOSPITAL_USERS[phone]
    hosp = conn.execute(
        "SELECT slug FROM hospitals WHERE contact_phone=?", (phone,)).fetchone()
    if hosp:
        return "hospital", hosp["slug"]
    return "user", None


def ensure_user(phone: str) -> dict:
    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE phone=?", (phone,)).fetchone()
        if row:
            # Upgrade role if privileges were granted after signup.
            role, slug = _role_for(phone, conn)
            if role != row["role"] or slug != row["hospital_slug"]:
                conn.execute("UPDATE users SET role=?, hospital_slug=? WHERE id=?",
                             (role, slug, row["id"]))
                row = conn.execute("SELECT * FROM users WHERE id=?",
                                   (row["id"],)).fetchone()
            return dict(row)
        role, slug = _role_for(phone, conn)
        cur = conn.execute(
            "INSERT INTO users (phone, role, hospital_slug) VALUES (?,?,?)",
            (phone, role, slug))
        return {"id": cur.lastrowid, "phone": phone, "role": role,
                "hospital_slug": slug}


def issue_token(user: dict) -> str:
    payload = {
        "sub": user["id"], "phone": user["phone"], "role": user["role"],
        "hosp": user.get("hospital_slug"), "exp": int(time.time()) + TOKEN_TTL,
    }
    body = _b64e(json.dumps(payload, separators=(",", ":")).encode())
    sig = _b64e(hmac.new(AUTH_SECRET.encode(), body.encode(),
                         hashlib.sha256).digest())
    return f"{body}.{sig}"


def parse_token(token: str) -> dict | None:
    try:
        body, sig = token.split(".", 1)
        expected = _b64e(hmac.new(AUTH_SECRET.encode(), body.encode(),
                                  hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(_b64d(body))
        if payload.get("exp", 0) < time.time():
            return None
        return payload
    except Exception:  # noqa: BLE001
        return None
