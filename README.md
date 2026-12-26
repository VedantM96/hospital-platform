# hospital-platform

A hospital bill review platform. The bill auditor is a **separate service**
(`vendor/auditor`, a pinned git submodule of
[hospital-bill-auditor](https://github.com/VedantM96/hospital-bill-auditor))
and is never edited from this repo.

## Status: Stage 0 scaffold

- `api/` — FastAPI service; the only component that talks to the auditor
  (`api/audit_adapter/`). Proxies uploads, enforces size/type limits,
  maps auditor errors to safe "could not check" states.
- `vendor/auditor/` — submodule pinned to `79216d3` (never edited).
- `docker/auditor.Dockerfile` — auditor image (API-only; its own
  frontend is not built).
- `docker-compose.yml` — `api` + `auditor`. The auditor has **no host
  port** — reachable only as `http://auditor:8000` inside the compose
  network.

Not yet built: `web/`, `db/` (PostgreSQL arrives in Stage 2), reviews,
outcomes, moderation, auth.

## Auditor contract (pinned @ 79216d3)

- `POST /api/audit` — multipart `bill` (required), `discharge`, `lab`, `tpa`
- `POST /api/audit/sample/{flagged|clean|summary}`
- `GET /api/health`
- Response `status`: `ok` | `itemized_bill_required` | `ocr_review`
- v1 policy: `ocr_review` responses are **rejected** with a clear
  message (no OCR review UI yet). Never shown as clean.

## Run locally (no Docker)

```bash
# terminal 1 — auditor
cd vendor/auditor/backend && pip install -r requirements.txt && python main.py

# terminal 2 — platform api
cd api && pip install -r requirements.txt && uvicorn main:app --port 8001

# contract tests (auditor must be running)
cd api && AUDITOR_URL=http://localhost:8000 pytest tests -v
```

## Run with Docker

```bash
docker compose up --build
# api on http://localhost:8001, auditor internal-only
```

## Rules carried over from the auditor

- Findings are "Needs review" — never fraud/illegality claims.
- Missing evidence -> `not_checked`, never silent clean.
- No document content, filenames or patient identifiers in logs.
- Uploads processed in memory; nothing persisted.
- Platform rule: no audit-derived record goes public until the known
  auditor findings (F2–F8 in the plan) are fixed and coverage is
  reported — the publication gate is OFF by default.
