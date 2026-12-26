"""hospital-platform API — Stage 0 scaffold.

Proxies audit requests to the vendored auditor service. No bill content
or quotes are stored; files pass through in memory only.
"""
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from audit_adapter.router import router as audit_router

app = FastAPI(title="hospital-platform API", version="0.1.0")

# Platform web origin only — never a wildcard.
_web_origin = os.environ.get("WEB_ORIGIN", "http://localhost:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[_web_origin],
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type"],
)

app.include_router(audit_router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
