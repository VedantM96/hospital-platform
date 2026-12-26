"""Contract tests against the vendored auditor service.

Run with the auditor reachable (default http://localhost:8000):
    AUDITOR_URL=http://localhost:8000 pytest api/tests -v

These pin the HTTP contract the platform depends on. If the auditor
submodule pin changes, these tests are the gate.
"""
import os

import httpx
import pytest

AUDITOR_URL = os.environ.get("AUDITOR_URL", "http://localhost:8000").rstrip("/")


def _reachable() -> bool:
    try:
        return httpx.get(f"{AUDITOR_URL}/api/health", timeout=3).status_code == 200
    except httpx.HTTPError:
        return False


REACHABLE = _reachable()
needs_auditor = pytest.mark.skipif(not REACHABLE, reason="auditor not reachable")


@needs_auditor
def test_health():
    r = httpx.get(f"{AUDITOR_URL}/api/health", timeout=5)
    assert r.status_code == 200 and r.json()["status"] == "ok"


@needs_auditor
def test_sample_flagged_contract():
    """The flagged sample must return the full AuditResponse shape."""
    r = httpx.post(f"{AUDITOR_URL}/api/audit/sample/flagged", timeout=60)
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert len(data["flags"]) == 6
    # Coverage fields added after commit 2132d42 — pinned at 79216d3.
    assert "documents" in data and "checks_run" in data
    assert "checks_skipped" in data
    for d in data["documents"]:
        assert {"document", "name", "pages", "lines_total",
                "lines_read", "lines_unread"} <= set(d)


@needs_auditor
def test_sample_clean_contract():
    r = httpx.post(f"{AUDITOR_URL}/api/audit/sample/clean", timeout=60)
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["flags"] == []


@needs_auditor
def test_sample_summary_contract():
    r = httpx.post(f"{AUDITOR_URL}/api/audit/sample/summary", timeout=60)
    assert r.status_code == 200
    assert r.json()["status"] == "itemized_bill_required"
