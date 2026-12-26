# Auditor service image — pinned submodule, never edited.
# Build context MUST be the submodule root (vendor/auditor), e.g.:
#   docker build -f ../../docker/auditor.Dockerfile -t auditor .
# or via docker-compose which sets context: ./vendor/auditor.
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Backend deps are pinned in the submodule's requirements.txt.
# python-multipart is required for /api/audit form uploads.
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./

# API-only: the auditor's own frontend/dist is intentionally not built here.
# The platform's web app is a separate service.
EXPOSE 8000

# Bind inside the container only; docker network isolation is the boundary.
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
