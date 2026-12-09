# Pulsr Backend

## Python version policy

- Supported local/runtime Python: `3.12.x`
- `3.14` is not supported for this backend right now (ARQ worker startup compatibility).

This repository is aligned to Python 3.12 via:

- `pyproject.toml` -> `requires-python = ">=3.12,<3.14"`
- Ruff target version -> `py312`
- Mypy version -> `3.12`
- Docker image -> `python:3.12-slim`
- `.python-version` -> `3.12`

## Local setup (Windows PowerShell)

```powershell
cd .\pulsr-backend\
py -3.12 -m venv .venv
.\.venv\Scripts\Activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

## Run services locally

Terminal 1 (API):

```powershell
cd .\pulsr-backend\
.\.venv\Scripts\Activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log
```

Terminal 2 (Worker):

```powershell
cd .\pulsr-backend\
.\.venv\Scripts\Activate
arq app.worker.worker.WorkerSettings
```

## If worker fails with "There is no current event loop"

You are likely running with Python 3.14.

Fix by recreating `.venv` with Python 3.12:

```powershell
deactivate
rmdir /s /q .venv
py -3.12 -m venv .venv
.\.venv\Scripts\Activate
pip install -r requirements.txt
arq app.worker.worker.WorkerSettings
```

