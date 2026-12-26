"""hospital-platform API — Stage 0-2 scaffold.

Proxies audit requests to the vendored auditor service and hosts the
platform features: phone auth, hospital directory, reviews, billing
outcomes and moderation. No bill content or quotes are stored.
"""
import logging
import os
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

import auth_routes
import db
import directory
import moderation
import outcomes
import reviews
from audit_adapter.router import router as audit_router

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s %(levelname)s %(name)s %(message)s')
log = logging.getLogger("hospital_platform")

app = FastAPI(title="hospital-platform API", version="0.2.0")

# Platform web origin only — never a wildcard.
_web_origin = os.environ.get("WEB_ORIGIN", "http://localhost:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[_web_origin],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Structured-ish access log — method/path/status/ms only, never bodies."""
    start = time.perf_counter()
    response = await call_next(request)
    ms = round((time.perf_counter() - start) * 1000, 1)
    log.info("%s %s -> %s (%sms)", request.method, request.url.path,
             response.status_code, ms)
    return response


@app.on_event("startup")
def startup():
    db.migrate()
    n = directory.import_hospitals()
    log.info("startup: db migrated, %d hospitals imported", n)


app.include_router(audit_router)
app.include_router(auth_routes.router)
app.include_router(directory.router)
app.include_router(reviews.router)
app.include_router(outcomes.router)
app.include_router(moderation.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
