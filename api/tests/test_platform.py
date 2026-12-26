"""Platform feature tests — run with a throwaway sqlite DB."""
import os
import sys
import tempfile

# Point the DB at a temp file BEFORE importing app modules.
_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)  # noqa: SIM115
_tmp.close()
os.environ["DATABASE_PATH"] = _tmp.name
os.environ["AUTH_DEV_MODE"] = "true"
os.environ["MODERATOR_PHONES"] = "9000000001"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient

import db
import directory
from main import app

db.migrate()
directory.import_hospitals()

client = TestClient(app)


def _login(phone="9999999999") -> str:
    r = client.post("/api/auth/otp", json={"phone": phone})
    code = r.json()["dev_code"]
    r = client.post("/api/auth/verify", json={"phone": phone, "code": code})
    assert r.status_code == 200
    return r.json()["token"]


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_health_and_hospitals():
    assert client.get("/api/health").json()["status"] == "ok"
    r = client.get("/api/hospitals")
    assert r.status_code == 200 and len(r.json()["hospitals"]) >= 5


def test_auth_flow_and_bad_code():
    r = client.post("/api/auth/verify",
                    json={"phone": "9999999999", "code": "000000"})
    assert r.status_code == 401
    token = _login()
    me = client.get("/api/auth/me", headers=_auth(token))
    assert me.json()["role"] == "user"


def test_review_requires_auth_and_moderation():
    r = client.post("/api/reviews", json={
        "hospital_slug": "apollo-hospitals-raipur",
        "rating": 5, "text": "This review text is long enough."})
    assert r.status_code == 401

    token = _login()
    r = client.post("/api/reviews", headers=_auth(token), json={
        "hospital_slug": "apollo-hospitals-raipur",
        "rating": 5, "text": "This review text is long enough."})
    assert r.status_code == 200
    rid = r.json()["id"]

    # Not visible publicly until moderated
    prof = client.get("/api/hospitals/apollo-hospitals-raipur").json()
    assert prof["reviews"] == []

    mod_token = _login("9000000001")
    assert client.get("/api/auth/me", headers=_auth(mod_token)
                      ).json()["role"] == "moderator"
    r = client.post(f"/api/moderation/reviews/{rid}", headers=_auth(mod_token),
                    json={"action": "approve"})
    assert r.status_code == 200
    prof = client.get("/api/hospitals/apollo-hospitals-raipur").json()
    assert len(prof["reviews"]) == 1


def test_billing_case_idempotent_and_gate_closed():
    token = _login()
    key = {"Idempotency-Key": "abc-123"}
    body = {"hospital_slug": "apollo-hospitals-raipur",
            "categories": ["duplicate_charges"]}
    r1 = client.post("/api/billing-cases", headers={**_auth(token), **key},
                     json=body)
    r2 = client.post("/api/billing-cases", headers={**_auth(token), **key},
                     json=body)
    assert r1.json()["id"] == r2.json()["id"]
    assert r2.json()["status"] == "duplicate_ignored"

    # Publication gate closed: verified cases must not be public
    cid = r1.json()["id"]
    client.post(f"/api/cases/{cid}/outcome", headers=_auth(token),
                json={"outcome": "explained"})
    mod_token = _login("9000000001")
    client.post(f"/api/moderation/cases/{cid}", headers=_auth(mod_token),
                json={"action": "verify"})
    prof = client.get("/api/hospitals/apollo-hospitals-raipur").json()
    assert prof["billing_records"]["public"] is False
    assert prof["billing_records"]["verified_cases"] is None


def test_hospital_reply_scoped_to_own_hospital():
    # user creates a case; a different "hospital" user cannot reply
    token = _login("9999999998")
    cid = client.post("/api/billing-cases", headers=_auth(token), json={
        "hospital_slug": "apollo-hospitals-raipur",
        "categories": ["deductions"]}).json()["id"]

    hosp_token = _login("9000000002")   # no contact_phone match -> user role
    r = client.post(f"/api/cases/{cid}/reply", headers=_auth(hosp_token),
                    json={"text": "We dispute this."})
    assert r.status_code == 403


def test_review_delete_own_only():
    token = _login("9999999996")
    other = _login("9999999995")
    rid = client.post("/api/reviews", headers=_auth(token), json={
        "hospital_slug": "apollo-hospitals-raipur",
        "rating": 2, "text": "Delete me review text."}).json()["id"]
    r = client.delete(f"/api/reviews/{rid}", headers=_auth(other))
    assert r.status_code == 404
    r = client.delete(f"/api/reviews/{rid}", headers=_auth(token))
    assert r.status_code == 200 and r.json()["deleted"] is True


def test_deep_health_shape():
    r = client.get("/api/health/deep")
    assert r.status_code == 200
    checks = r.json()["checks"]
    assert checks["api"] == "ok" and checks["db"] == "ok"


def test_account_deletion():
    token = _login("9999999997")
    client.post("/api/reviews", headers=_auth(token), json={
        "hospital_slug": "apollo-hospitals-raipur",
        "rating": 3, "text": "Deletion test review text."})
    r = client.delete("/api/auth/me", headers=_auth(token))
    assert r.status_code == 200 and r.json()["deleted"] is True
    assert client.get("/api/auth/me", headers=_auth(token)).status_code == 401
