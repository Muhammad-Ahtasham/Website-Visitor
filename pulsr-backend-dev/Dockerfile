# ── Stage 1: base ─────────────────────────────────────────────────────────────
FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    # Store Prisma binaries inside /app so non-root user can access them
    PRISMA_BINARY_CACHE_DIR=/app/.prisma-cache

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libatomic1 \
    && rm -rf /var/lib/apt/lists/*

# ── Stage 2: dependencies ──────────────────────────────────────────────────────
FROM base AS deps

COPY pyproject.toml .

RUN pip install --upgrade pip && \
    pip install fastapi uvicorn[standard] prisma httpx arq redis \
        pydantic-settings structlog cryptography python-multipart email-validator

# Generate Prisma client — binary lands in /app/.prisma-cache (not /root/.cache)
COPY prisma/ prisma/
RUN prisma generate

# ── Stage 3: production image ──────────────────────────────────────────────────
FROM deps AS prod

COPY app/ app/
COPY scripts/ scripts/

# Create non-root user and give ownership of the entire /app directory
RUN addgroup --system pulsr && \
    adduser --system --ingroup pulsr pulsr && \
    chown -R pulsr:pulsr /app

USER pulsr

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
