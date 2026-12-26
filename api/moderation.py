"""Moderation queue: reviews and billing cases.

Publication gate: billing-derived records only become public when
PUBLICATION_GATE_ENABLED=true AND verification='verified'. With the
gate off (default), audit-derived outcomes never appear publicly.
"""
import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from db import get_db
from deps import require_role

router = APIRouter(prefix="/api/moderation", tags=["moderation"])

moderator = require_role("moderator")


class ModerationAction(BaseModel):
    action: str          # approve | reject | hide | verify
    note: str | None = None


def _log(conn, target_type, target_id, actor, action, note=None):
    conn.execute(
        "INSERT INTO moderation_events (target_type,target_id,actor,action,note)"
        " VALUES (?,?,?,?,?)", (target_type, target_id, actor, action, note))


@router.get("/queue")
def queue(user: dict = Depends(moderator)):  # noqa: B008
    with get_db() as conn:
        reviews = [dict(r) for r in conn.execute(
            "SELECT r.*, u.phone FROM reviews r JOIN users u ON u.id=r.user_id "
            "WHERE r.status='pending' ORDER BY r.created_at LIMIT 100")]
        cases = []
        for r in conn.execute(
                "SELECT c.*, u.phone, h.name hospital_name FROM billing_cases c "
                "JOIN users u ON u.id=c.user_id "
                "JOIN hospitals h ON h.slug=c.hospital_slug "
                "WHERE c.verification='pending' ORDER BY c.created_at LIMIT 100"):
            d = dict(r)
            d["categories"] = json.loads(d["categories"])
            cases.append(d)
    return {"pending_reviews": reviews, "pending_cases": cases}


@router.post("/reviews/{rid}")
def moderate_review(rid: int, body: ModerationAction,
                    user: dict = Depends(moderator)):  # noqa: B008
    if body.action not in {"approve", "reject", "hide"}:
        raise HTTPException(422, "action must be approve|reject|hide")
    status = {"approve": "approved", "reject": "rejected",
              "hide": "hidden"}[body.action]
    with get_db() as conn:
        cur = conn.execute(
            "UPDATE reviews SET status=? WHERE id=? AND status='pending'",
            (status, rid))
        if cur.rowcount == 0:
            raise HTTPException(404, "review not found or already actioned")
        _log(conn, "review", rid, user["sub"], body.action, body.note)
    return {"id": rid, "status": status}


@router.post("/cases/{cid}")
def moderate_case(cid: int, body: ModerationAction,
                  user: dict = Depends(moderator)):  # noqa: B008
    if body.action not in {"verify", "reject"}:
        raise HTTPException(422, "action must be verify|reject")
    status = "verified" if body.action == "verify" else "rejected"
    with get_db() as conn:
        cur = conn.execute(
            "UPDATE billing_cases SET verification=? WHERE id=? "
            "AND verification='pending'", (status, cid))
        if cur.rowcount == 0:
            raise HTTPException(404, "case not found or already actioned")
        _log(conn, "billing_case", cid, user["sub"], body.action, body.note)
    return {"id": cid, "verification": status}


@router.get("/events")
def events(user: dict = Depends(moderator)):  # noqa: B008
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM moderation_events ORDER BY id DESC LIMIT 200"
        ).fetchall()
    return {"events": [dict(r) for r in rows]}
