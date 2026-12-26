"""Request auth dependencies."""
from fastapi import Depends, Header, HTTPException

import auth


def _load_user(payload: dict) -> dict | None:
    """Token is stateless; confirm the user row still exists so deleted
    accounts lose access immediately."""
    from db import get_db
    with get_db() as conn:
        row = conn.execute("SELECT id, phone, role, hospital_slug FROM users "
                           "WHERE id=?", (payload["sub"],)).fetchone()
    if row is None:
        return None
    return {"sub": row["id"], "phone": row["phone"], "role": row["role"],
            "hosp": row["hospital_slug"], "exp": payload.get("exp")}


def current_user(authorization: str | None = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "login required")
    payload = auth.parse_token(authorization[7:])
    if payload is None:
        raise HTTPException(401, "invalid or expired session")
    user = _load_user(payload)
    if user is None:
        raise HTTPException(401, "account no longer exists")
    return user


def optional_user(authorization: str | None = Header(None)) -> dict | None:
    """Like current_user but returns None instead of 401."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    payload = auth.parse_token(authorization[7:])
    return _load_user(payload) if payload else None


def require_role(*roles: str):
    def dep(user: dict = Depends(current_user)) -> dict:  # noqa: B008
        if user["role"] not in roles:
            raise HTTPException(403, "insufficient role")
        return user
    return dep
