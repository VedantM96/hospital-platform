# hospital-platform

A hospital bill review platform. The bill auditor is a **separate service**
(`vendor/auditor`, a pinned git submodule of
[hospital-bill-auditor](https://github.com/VedantM96/hospital-bill-auditor))
and is never edited from this repo.

## Status: Stages 0–3 implemented (pilot-ready scaffold)

- `api/` — FastAPI service; the only component that talks to the auditor
  (`api/audit_adapter/`). Also hosts auth, directory, reviews, outcomes
  and moderation.
- `web/` — React + Vite + Tailwind SPA (bill check, hospitals, my cases,
  moderation queue).
- `vendor/auditor/` — submodule pinned to `f71b295` (never edited).
- `data/hospitals.csv` — hospital facts with source + checked date.
- `docker/` + `docker-compose.yml` — api, web, auditor (internal only),
  optional Postgres (commented; api currently uses SQLite).

## Auditor contract (pinned @ f71b295)

- `POST /api/audit` — multipart `bill` (required), `discharge`, `lab`, `tpa`
- `POST /api/audit/sample/{flagged|clean|summary}`
- `GET /api/health`
- Response `status`: `ok` | `itemized_bill_required` | `ocr_review`
- Platform policy: `ocr_review` is **rejected** with a clear message
  (no OCR review UI yet). Never shown as clean.

## API surface (platform)

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /api/audit` | — | proxy upload packet to auditor (rate-limited, 10MB/type checks) |
| `POST /api/audit/sample/{packet}` | — | sample audits |
| `POST /api/auth/otp` `/verify` | — | phone OTP login (dev mode returns code; needs SMS provider for prod) |
| `GET /api/auth/me`, `DELETE /api/auth/me` | user | session info / account+data deletion |
| `GET /api/hospitals`, `/api/hospitals/{slug}` | optional | directory + profile (facts/reviews/billing separate) |
| `POST /api/reviews`, `GET /api/me/reviews` | user | moderated reviews |
| `POST /api/billing-cases` | user | follow-up case (idempotent via Idempotency-Key; stores categories + consent only) |
| `GET /api/me/cases`, `POST /api/cases/{id}/outcome` | user | outcome reporting |
| `POST /api/cases/{id}/reply` | hospital | hospital reply (own hospital only) |
| `GET /api/moderation/queue`, `POST /api/moderation/{reviews,cases}/{id}` | moderator | moderation |

## Key rules carried over

- Findings are "Needs review" — never fraud/illegality claims.
- Missing evidence → `not_checked`, never silent clean; unread lines are
  surfaced via `documents[].lines_unread` and `platform_warnings`.
- Stretcher: stent findings get a platform warning (manual verification
  required) and are excluded from public records by design.
- **Publication gate** (`PUBLICATION_GATE_ENABLED`, default `false`):
  billing-derived outcomes never appear publicly until enabled AND
  moderation verifies the case.
- No document content, filenames, quotes or patient identifiers in logs
  or the database — only categories, ratings, text reviews, outcomes.
- Reviews require moderation before appearing on hospital profiles.

## Run locally (no Docker)

```bash
# terminal 1 — auditor
cd vendor/auditor/backend && pip install -r requirements.txt && python main.py   # :8000

# terminal 2 — platform api
cd api && pip install -r requirements.txt
DATABASE_PATH=platform_dev.db AUTH_DEV_MODE=true python -m uvicorn main:app --port 8001

# terminal 3 — web
cd web && npm install && npm run dev   # :5173, proxies /api -> :8001

# tests
cd api && AUDITOR_URL=http://localhost:8000 pytest tests -v
```

## Run with Docker

```bash
cp .env.example .env   # set AUTH_SECRET at minimum
docker compose up --build
# web on http://localhost:8080, api on :8001, auditor internal-only
```

## Not yet done / honest gaps

- **Postgres**: schema is SQLite today; `migrations/001_init.sql` is
  simple enough to port. Compose has a commented `db` service.
- **SMS provider**: OTP is dev-mode only (`AUTH_DEV_MODE=true` returns
  the code in the API response). Wire a real gateway before launch.
- **Docker build unverified** — no Docker on the dev machine.
- **OCR flow**: scanned docs are rejected with a clear message.
- **Legal**: hospital names beside ratings need legal review (defamation
  risk); consent + deletion flows exist but should be reviewed for DPDP.
- Stage 4 pilot items remaining: backups, grievance contact page,
  production error reporting, real hospital data verification.
