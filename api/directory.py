"""Hospital directory: import from data/hospitals.csv, browse profiles.

Every fact row carries source + checked_date. Profiles keep facts,
patient experience (reviews) and billing records strictly separate —
no combined score, no outcome ranking.
"""
import csv
import json
import os
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query

from db import get_db
from deps import optional_user

router = APIRouter(prefix="/api", tags=["directory"])

HOSPITALS_CSV = Path(os.environ.get(
    "HOSPITALS_CSV", Path(__file__).parent.parent / "data" / "hospitals.csv"))

PUBLICATION_GATE = os.environ.get(
    "PUBLICATION_GATE_ENABLED", "false").lower() == "true"


def slugify(name: str) -> str:
    return "".join(c if c.isalnum() else "-" for c in name.lower()).strip("-")


def import_hospitals(path: Path = HOSPITALS_CSV) -> int:
    if not path.exists():
        return 0
    n = 0
    with get_db() as conn, open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            slug = slugify(row["hospital"])
            facts = {k: v for k, v in row.items()
                     if k not in {"hospital", "city", "type", "source",
                                  "checked_date", "contact_phone"} and v}
            conn.execute(
                "INSERT INTO hospitals (slug,name,city,type,facts,source,"
                "checked_date,contact_phone) VALUES (?,?,?,?,?,?,?,?) "
                "ON CONFLICT(slug) DO UPDATE SET name=excluded.name, "
                "city=excluded.city, type=excluded.type, facts=excluded.facts, "
                "source=excluded.source, checked_date=excluded.checked_date, "
                "contact_phone=excluded.contact_phone",
                (slug, row["hospital"], row.get("city", ""), row.get("type", ""),
                 json.dumps(facts, ensure_ascii=False), row["source"],
                 row["checked_date"], row.get("contact_phone") or None))
            # Re-import must not duplicate doctor rows.
            conn.execute(
                "DELETE FROM doctors WHERE hospital_slug=?", (slug,))
            for doc in json.loads(row.get("doctors_json") or "[]"):
                conn.execute(
                    "INSERT INTO doctors (hospital_slug,name,affiliation,"
                    "source,checked_date) VALUES (?,?,?,?,?)",
                    (slug, doc["name"], doc.get("affiliation", ""),
                     row["source"], row["checked_date"]))
            n += 1
    return n


def _hospital_or_404(slug: str) -> dict:
    with get_db() as conn:
        row = conn.execute("SELECT * FROM hospitals WHERE slug=?", (slug,)).fetchone()
    if row is None:
        raise HTTPException(404, "hospital not found")
    d = dict(row)
    d["facts"] = json.loads(d["facts"])
    return d


@router.get("/hospitals")
def list_hospitals(q: str = Query("", max_length=100)):
    with get_db() as conn:
        if q:
            rows = conn.execute(
                "SELECT slug,name,city,type,checked_date FROM hospitals "
                "WHERE name LIKE ? OR city LIKE ? ORDER BY name LIMIT 50",
                (f"%{q}%", f"%{q}%")).fetchall()
        else:
            rows = conn.execute(
                "SELECT slug,name,city,type,checked_date FROM hospitals "
                "ORDER BY name LIMIT 50").fetchall()
    return {"hospitals": [dict(r) for r in rows]}


@router.get("/hospitals/{slug}")
def hospital_profile(slug: str, user: dict | None = Depends(optional_user)):  # noqa: B008
    h = _hospital_or_404(slug)
    with get_db() as conn:
        doctors = [dict(r) for r in conn.execute(
            "SELECT name,affiliation,source,checked_date FROM doctors "
            "WHERE hospital_slug=? ORDER BY name", (slug,))]
        reviews = [dict(r) for r in conn.execute(
            "SELECT id,rating,text,created_at FROM reviews "
            "WHERE hospital_slug=? AND status='approved' "
            "ORDER BY created_at DESC LIMIT 50", (slug,))]
        case_count = conn.execute(
            "SELECT COUNT(*) c FROM billing_cases WHERE hospital_slug=? "
            "AND verification='verified'", (slug,)).fetchone()["c"]

    profile = {
        "hospital": h,
        "doctors": doctors,
        "reviews": reviews,
        "billing_records": {
            "public": PUBLICATION_GATE,
            "verified_cases": case_count if PUBLICATION_GATE else None,
            "note": ("Billing outcomes are not public yet."
                     if not PUBLICATION_GATE else
                     "Verified billing outcomes, moderation-reviewed."),
        },
    }
    return profile
