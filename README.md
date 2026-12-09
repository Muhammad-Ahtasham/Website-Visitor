# Pulsr — Website Visitor Identification Platform

Pulsr turns anonymous website traffic into named, contactable leads. Agencies add their clients, install a lightweight tracking pixel on each client's website, and Pulsr identifies visitors, shows analytics, exports leads as CSV and pushes them to a CRM via webhooks (e.g. Zapier).

## The problem it solves

Most website visitors (~95%+) leave without filling in a form, so sales and marketing teams only see anonymous traffic. Pulsr enriches each visit (location, person, company, contact details) so those visitors become actionable leads. Agencies manage many clients from one multi-tenant dashboard.

## How it works

```
Visitor's browser ──► Pixel script on client site
                          │  IP, user agent, referrer, page URL, fingerprint
                          ▼
                    FastAPI  /pixel ingest ──► PostgreSQL (raw hit + counters)
                          │
                          ▼ enqueue
                    Redis ──► ARQ worker ──► IP + person enrichment APIs
                                                  │
                                                  ▼
                                   EnrichmentResults (cached per IP)
                                                  │
         React dashboard ◄── analytics / exports ◄┴──► Webhook → CRM / Zapier
```

- The raw request and fingerprint are written synchronously, so the pixel responds quickly.
- Enrichment runs asynchronously in a background worker.
- Hit counters on each pixel are updated atomically, so dashboard stats never scan the raw hit log.
- Enrichment results are unique per IP, so a repeat IP isn't looked up twice.

## Features

- Multi-tenant clients and tracking pixels, with copy-paste install snippets
- Live hit stream and per-pixel hit charts
- Analytics dashboard (visitors, identified hits, match rate)
- CSV export with export history
- CRM / webhook (Zapier) sync with last-sync and error tracking
- Role-based access control (users, roles, permissions)
- Privacy tooling: data-deletion requests (public form and admin view), GDPR retention settings

## Tech stack

| Area | Technologies |
|---|---|
| Frontend | React 18, TypeScript (strict), Vite 5, React Router v6, TanStack Query, Zustand, react-hook-form + Zod, Axios, Recharts, CSS Modules |
| Backend | Python 3.12, FastAPI, Uvicorn, Pydantic v2, PyJWT, structlog, httpx |
| Data | PostgreSQL (Supabase), Prisma (prisma-client-py), Redis |
| Background jobs | ARQ worker |
| Tooling | Docker / docker-compose, pytest, ESLint, Prettier |

## Repository layout

```
.
├── pulsr-backend-dev/      # FastAPI API + ARQ worker
│   ├── app/
│   │   ├── core/           # config, database, security, logging, seed
│   │   ├── modules/        # auth, rbac, clients, pixels, tracking,
│   │   │                   # analytics, export, privacy, debug
│   │   ├── utils/          # IP helpers and enrichment clients
│   │   └── worker/         # ARQ tasks and worker settings
│   ├── prisma/             # schema + migrations
│   ├── scripts/            # seed script
│   └── tests/
└── pulsr-dev/              # React + TypeScript dashboard
    └── src/
        ├── components/     # ui/, layout/, features/
        ├── hooks/  models/  services/  store/
        ├── pages/          # one folder per route
        └── router/
```

## Getting started

### Prerequisites

- Python **3.12** (3.14 is not supported — the ARQ worker fails on it)
- Node.js 18+
- PostgreSQL (a Supabase project works) and Redis

### 1. Backend

```powershell
cd pulsr-backend-dev
py -3.12 -m venv .venv
.\.venv\Scripts\Activate
pip install -r requirements.txt
copy .env.example .env      # then fill in DATABASE_URL, DIRECT_URL, AUTH_JWT_SECRET, ENCRYPTION_KEY
prisma generate
prisma migrate deploy
```

Run the API and the worker in two terminals:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log
```

```powershell
arq app.worker.worker.WorkerSettings
```

Or run everything (API, Redis, worker) with Docker:

```powershell
docker compose up --build
```

On startup an admin user is seeded from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` when `SEED_ADMIN_ON_STARTUP=true`. Change these before deploying.

### 2. Frontend

```powershell
cd pulsr-dev
npm install
copy .env.example .env.local
npm run dev
```

The app runs at http://localhost:5173. With `VITE_API_URL=/api`, the Vite dev server proxies `/api` to the backend on port 8000.

## Configuration

Copy the `.env.example` file in each project; real `.env` files are git-ignored.

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` / `DIRECT_URL` | backend | Pooled connection for queries / direct connection for migrations |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | backend | Queue for the ARQ worker |
| `IPLOCATE_API_KEY`, `PDL_API_KEY`, `CONTACTOUT_API_KEY` | backend | Enrichment providers (leave empty to no-op locally) |
| `AUTH_MODE`, `AUTH_JWT_SECRET` | backend | Bearer token (dev) or HttpOnly cookie (prod) auth |
| `ENCRYPTION_KEY`, `PRIVACY_HASH_KEY` | backend | Encryption and hashing of personal data |
| `GDPR_*` | backend | Consent requirements and retention windows |
| `CORS_ORIGINS` | backend | Allowed browser origins |
| `VITE_API_URL` | frontend | API base URL |
| `VITE_USE_REAL_API` | frontend | `true` to use the real API, otherwise demo data |
| `VITE_AUTH_MODE`, `VITE_SKIP_AUTH` | frontend | Match the backend auth mode; skip auth for local demos |

## Scripts

**Frontend** (`pulsr-dev`)

```powershell
npm run dev          # dev server
npm run build        # type-check and production build
npm run lint         # ESLint
npm run type-check   # tsc --noEmit
```

**Backend** (`pulsr-backend-dev`)

```powershell
pytest               # run tests
```

## Troubleshooting

- **Worker fails with "There is no current event loop"** — you are on Python 3.14. Recreate the virtualenv with Python 3.12.
- **Enrichment does nothing locally** — the provider API keys are empty; this is expected in development.
