"""Patient reviews — moderated before public display."""
import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from db import get_db
from deps import current_user
from directory import _hospital_or_404

router = APIRouter(prefix="/api", tags=["reviews"])


class ReviewCreate(BaseModel):
    hospital_slug: str
    rating: int = Field(ge=1, le=5)
    text: str = Field(min_length=10, max_length=2000)


@router.post("/reviews")
def create_review(body: ReviewCreate, user: dict = Depends(current_user)):
    _hospital_or_404(body.hospital_slug)
    with get_db() as conn:
        # One live review per user per hospital — prevents review spam
        # and rating manipulation by a single account.
        dup = conn.execute(
            "SELECT id FROM reviews WHERE user_id=? AND hospital_slug=? "
            "AND status IN ('pending','approved')",
            (user["sub"], body.hospital_slug)).fetchone()
        if dup:
            raise HTTPException(
                409, "You already have a review for this hospital. "
                     "Delete it first to submit a new one.")
        cur = conn.execute(
            "INSERT INTO reviews (user_id,hospital_slug,rating,text,status) "
            "VALUES (?,?,?,?,'pending')",
            (user["sub"], body.hospital_slug, body.rating, body.text.strip()))
        rid = cur.lastrowid
        conn.execute(
            "INSERT INTO moderation_events (target_type,target_id,actor,action) "
            "VALUES ('review',?,?,'submitted')", (rid, user["sub"]))
    return {"id": rid, "status": "pending"}


@router.delete("/reviews/{rid}")
def delete_review(rid: int, user: dict = Depends(current_user)):  # noqa: B008
    """Delete own review (any status). Moderation events are kept."""
    with get_db() as conn:
        cur = conn.execute(
            "DELETE FROM reviews WHERE id=? AND user_id=?", (rid, user["sub"]))
        if cur.rowcount == 0:
            raise HTTPException(404, "review not found")
        conn.execute(
            "INSERT INTO moderation_events (target_type,target_id,actor,action) "
            "VALUES ('review',?,?,'deleted_by_user')", (rid, user["sub"]))
    return {"deleted": True}


@router.get("/me/reviews")
def my_reviews(user: dict = Depends(current_user)):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT r.id,r.hospital_slug,r.rating,r.text,r.status,r.created_at "
            "FROM reviews r WHERE r.user_id=? ORDER BY r.created_at DESC",
            (user["sub"],)).fetchall()
    return {"reviews": [dict(r) for r in rows]}
