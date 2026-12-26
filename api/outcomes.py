"""Billing-case follow-up: user records what happened after audit questions.

- client_token / Idempotency-Key makes creation idempotent.
- Only categories + consent timestamp are stored — never bill text or
  quotes (privacy rule R2).
- Outcomes feed the moderated billing record; nothing goes public until
  the publication gate is enabled AND verification passes.
"""
import json
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

from db import get_db
from deps import current_user
from directory import PUBLICATION_GATE, _hospital_or_404

router = APIRouter(prefix="/api", tags=["outcomes"])

ALLOWED_CATEGORIES = {
    "duplicate_charges", "stent_caps", "tests_vs_reports",
    "discharge_delay", "deductions", "reconciliation",
}


class CaseCreate(BaseModel):
    hospital_slug: str
    categories: list[str] = Field(default_factory=list, max_length=20)


class OutcomeSubmit(BaseModel):
    outcome: str = Field(pattern="^(explained|corrected|unresolved)$")


class ReplyCreate(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


@router.post("/billing-cases")
def create_case(body: CaseCreate,
                user: dict = Depends(current_user),  # noqa: B008
                idempotency_key: str | None = Header(None)):
    _hospital_or_404(body.hospital_slug)
    cats = [c for c in body.categories if c in ALLOWED_CATEGORIES]
    token = idempotency_key or body.model_dump().get("client_token")
    consent_at = datetime.now(UTC).isoformat()

    with get_db() as conn:
        if token:
            existing = conn.execute(
                "SELECT * FROM billing_cases WHERE client_token=?",
                (token,)).fetchone()
            if existing:
                return {"id": existing["id"], "status": "duplicate_ignored",
                        "case": dict(existing)}
        cur = conn.execute(
            "INSERT INTO billing_cases (user_id,hospital_slug,categories,"
            "consent_at,client_token) VALUES (?,?,?,?,?)",
            (user["sub"], body.hospital_slug,
             json.dumps(cats), consent_at, token))
        cid = cur.lastrowid
        conn.execute(
            "INSERT INTO moderation_events (target_type,target_id,actor,action) "
            "VALUES ('billing_case',?,?,'created')", (cid, user["sub"]))
    return {"id": cid, "status": "created", "consent_at": consent_at,
            "publication_gate": PUBLICATION_GATE}


@router.get("/me/cases")
def my_cases(user: dict = Depends(current_user)):  # noqa: B008
    with get_db() as conn:
        rows = conn.execute(
            "SELECT c.*, h.name hospital_name FROM billing_cases c "
            "JOIN hospitals h ON h.slug=c.hospital_slug "
            "WHERE c.user_id=? ORDER BY c.created_at DESC", (user["sub"],)).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["categories"] = json.loads(d["categories"])
        out.append(d)
    return {"cases": out}


@router.post("/cases/{case_id}/outcome")
def submit_outcome(case_id: int, body: OutcomeSubmit,
                   user: dict = Depends(current_user)):  # noqa: B008
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM billing_cases WHERE id=? AND user_id=?",
            (case_id, user["sub"])).fetchone()
        if row is None:
            raise HTTPException(404, "case not found")
        conn.execute(
            "UPDATE billing_cases SET outcome=?, updated_at=datetime('now') "
            "WHERE id=?", (body.outcome, case_id))
        conn.execute(
            "INSERT INTO moderation_events (target_type,target_id,actor,action) "
            "VALUES ('billing_case',?,?,'outcome:'+?)", (case_id, user["sub"],
                                                        body.outcome))
    return {"id": case_id, "outcome": body.outcome, "verification": "pending"}


@router.post("/cases/{case_id}/reply")
def hospital_reply(case_id: int, body: ReplyCreate,
                   user: dict = Depends(current_user)):  # noqa: B008
    """Hospital accounts may reply to cases at their own hospital."""
    text = body.text
    if user["role"] != "hospital":
        raise HTTPException(403, "hospital role required")
    with get_db() as conn:
        row = conn.execute(
            "SELECT hospital_slug FROM billing_cases WHERE id=?",
            (case_id,)).fetchone()
        if row is None:
            raise HTTPException(404, "case not found")
        if row["hospital_slug"] != user.get("hosp"):
            raise HTTPException(403, "not your hospital's case")
        cur = conn.execute(
            "INSERT INTO hospital_replies (case_id,author_role,text) "
            "VALUES (?, 'hospital', ?)", (case_id, text))
    return {"reply_id": cur.lastrowid}
