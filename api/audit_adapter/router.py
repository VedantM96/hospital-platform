"""Only code in the platform that talks to the vendored auditor.

Contract (auditor @ 79216d3):
  POST /api/audit            multipart: bill (required), discharge, lab, tpa
                             optional form field `review` (JSON) for OCR flow
  POST /api/audit/sample/{flagged|clean|summary}
  GET  /api/health
  GET  /api/audit/review/{token}?  (not used in v1)

Response AuditResponse:
  status: "ok" | "itemized_bill_required" | "ocr_review"
  flags, not_checked, documents (line coverage), checks_run, checks_skipped
"""
import os
import time
from collections import defaultdict, deque

import httpx
from fastapi import APIRouter, File, HTTPException, Request, UploadFile

AUDITOR_URL = os.environ.get("AUDITOR_URL", "http://localhost:8000").rstrip("/")
AUDIT_TIMEOUT = float(os.environ.get("AUDIT_TIMEOUT_SECONDS", "120"))

MAX_UPLOAD_BYTES = 10 * 1024 * 1024   # matches auditor MAX_PDF_BYTES
ALLOWED_TYPES = {"application/pdf", "image/jpeg", "image/png"}
ALLOWED_KEYS = {"bill", "discharge", "lab", "tpa"}

# Simple per-IP rate limit for audit calls (in-memory; fine for single
# instance, replace with Redis if we scale out).
RATE_LIMIT = int(os.environ.get("AUDIT_RATE_LIMIT_PER_MIN", "10"))
_hits: dict[str, deque] = defaultdict(deque)

router = APIRouter(prefix="/api", tags=["audit"])


class AuditorUnavailable(Exception):
    pass


def _rate_limit(request: Request) -> None:
    ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    q = _hits[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= RATE_LIMIT:
        raise HTTPException(429, "Too many audit requests — try again shortly")
    q.append(now)


async def _post_multipart(path: str, files: dict[str, bytes],
                          data: dict[str, str] | None = None) -> httpx.Response:
    """Forward a multipart body to the auditor, preserving field names."""
    multipart = []
    for key, blob in files.items():
        filename = f"{key}.pdf"
        ctype = "application/pdf"
        if blob[:3] == b"\xff\xd8\xff":
            filename, ctype = f"{key}.jpg", "image/jpeg"
        elif blob[:8] == b"\x89PNG\r\n\x1a\n":
            filename, ctype = f"{key}.png", "image/png"
        multipart.append((key, (filename, blob, ctype)))
    for k, v in (data or {}).items():
        multipart.append((k, (None, v)))
    try:
        async with httpx.AsyncClient(timeout=AUDIT_TIMEOUT) as client:
            return await client.post(f"{AUDITOR_URL}{path}", files=multipart)
    except httpx.HTTPError as e:
        raise AuditorUnavailable(str(e)) from e


def _platform_warnings(data: dict) -> list[str]:
    """Guards for known auditor findings (plan F3/F8): stent findings are
    flagged for review but must never feed public records."""
    warnings = []
    for f in data.get("flags", []):
        if f.get("category") == "Stent pricing":
            warnings.append(
                "Stent pricing findings require manual verification of the "
                "applicable rate order before use.")
            break
    unread = sum(d.get("lines_unread", 0) for d in data.get("documents", []))
    skipped = data.get("checks_skipped", [])
    if unread:
        warnings.append(f"{unread} line(s) could not be read — coverage is partial.")
    if skipped:
        warnings.append(f"{len(skipped)} check(s) could not run — see not_checked.")
    return warnings


async def _forward(path: str, files: dict[str, bytes] | None = None) -> dict:
    try:
        if files is None:
            async with httpx.AsyncClient(timeout=AUDIT_TIMEOUT) as client:
                resp = await client.post(f"{AUDITOR_URL}{path}")
        else:
            resp = await _post_multipart(path, files)
    except AuditorUnavailable:
        raise HTTPException(503, "Audit service unavailable - could not check")

    if resp.status_code >= 500:
        raise HTTPException(502, "Audit service error - could not check")
    if resp.status_code != 200:
        raise HTTPException(resp.status_code, resp.text[:500])

    data = resp.json()
    if data.get("status") == "ocr_review":
        # v1: no OCR review UI. Never silently proceed - tell the user.
        raise HTTPException(
            422,
            "This document appears to be scanned or image-based. "
            "Please upload PDFs with selectable text for now.",
        )
    warnings = _platform_warnings(data)
    if warnings:
        data["platform_warnings"] = warnings
    return data


@router.post("/audit")
async def audit(request: Request,
                bill: UploadFile = File(...),  # noqa: B008
    discharge: UploadFile | None = File(None),  # noqa: B008
    lab: UploadFile | None = File(None),  # noqa: B008
    tpa: UploadFile | None = File(None),  # noqa: B008
):
    """Forward the upload packet to the auditor.

    v1 scope: text-based PDFs only. Scanned documents that trigger the
    auditor's OCR review flow are rejected with a clear message rather
    than silently dropping lines (the platform never shows 'clean'
    when coverage is unknown).
    """
    _rate_limit(request)
    uploads = {"bill": bill, "discharge": discharge, "lab": lab, "tpa": tpa}
    files: dict[str, bytes] = {}
    for key, up in uploads.items():
        if up is None:
            continue
        blob = await up.read()
        if len(blob) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, f"{key}: file exceeds 10 MB limit")
        ctype = (up.content_type or "").lower()
        if ctype and ctype not in ALLOWED_TYPES:
            raise HTTPException(415, f"{key}: unsupported type {ctype}")
        files[key] = blob
    if "bill" not in files:
        raise HTTPException(422, "bill is required")

    return await _forward("/api/audit", files)


@router.post("/audit/sample/{packet}")
async def audit_sample(packet: str):
    if packet not in {"flagged", "clean", "summary"}:
        raise HTTPException(404, "unknown sample")
    return await _forward(f"/api/audit/sample/{packet}")
