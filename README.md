# Job Application Tracker

A full-stack app for tracking job applications and interviews, building ATS-friendly resumes with live scoring and PDF export, and seeing your job-search pipeline at a glance.

- **Backend:** Django 5.2 + Django REST Framework, JWT auth (SimpleJWT), WeasyPrint for PDFs
- **Frontend:** React 19 + Vite, Tailwind CSS 4, TanStack Query, Recharts

## Features

- **Applications & interviews**: track companies, roles, status (Saved → Applied → Interview → Offer / Rejected), salary, work mode and interview stages. Includes search, filters, sorting and pagination, and the filters are kept in the URL.
- **Resume builder**: split-screen editor with autosave and a live preview that uses the same templates as the PDF. Three templates: ATS Clean, Modern Split and Executive.
- **Resume scoring**: a 0–100 score from three weighted parts: Impact & Metrics 40%, ATS & Keywords 30%, Structure & Clarity 30%. It lists the top fixes and missing keywords, and checks each bullet as you type.
- **Reviews**: share a resume for review or assign it to reviewers. Reviewers leave rubric-based feedback.
- **Dashboard**: KPI tiles, an application-velocity chart, a pipeline breakdown and conversion rates (response, interview, offer).
- **Roles**: Member, Reviewer and Admin. Admins manage users and roles.
- **Secure auth**: the access token is kept in memory only. The refresh token is an HttpOnly cookie that rotates and is blacklisted after use. Refreshes are single-flight and stay in sync across tabs.

## Repository layout

```
backend/    Django API (apps: accounts, jobs, resumes, analytics, core)
frontend/   React + Vite single-page app
```

Each part has its own detailed README:
- [backend/README.md](backend/README.md): API reference, permissions, scoring, PDF templates, analytics
- [frontend/README.md](frontend/README.md): app structure, routes, auth flow, design tokens

## Prerequisites

- Python 3.10+
- Node.js 18.18+ (20+ recommended)
- WeasyPrint system libraries (Pango) for PDF export. On Debian/Ubuntu:
  ```bash
  sudo apt install libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz0b
  ```
- Optional: PostgreSQL 16 or Docker. SQLite is used by default.

## Quick start

### 1. Backend (http://127.0.0.1:8000)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env          # then set DJANGO_SECRET_KEY
python manage.py migrate
python manage.py createsuperuser   # optional: admin login for /admin and the Admin role
python manage.py runserver
```

Check it's running: `curl http://127.0.0.1:8000/health/` → `{"status": "ok"}`

### 2. Frontend (http://localhost:5173)

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and sign up. In development, Vite forwards `/api` requests to Django on port 8000. If Django runs on another port, set `API_PROXY_TARGET` in `frontend/.env.local`.

## Configuration

### `backend/.env`

| Variable | Purpose | Default |
|---|---|---|
| `DJANGO_SECRET_KEY` | Django secret key (**required**) | – |
| `DJANGO_DEBUG` | Debug mode | `True` |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated hosts | `localhost,127.0.0.1` |
| `JWT_SIGNING_KEY` | Separate JWT signing key | `DJANGO_SECRET_KEY` |
| `JWT_ACCESS_TOKEN_MINUTES` / `JWT_REFRESH_TOKEN_DAYS` | Token lifetimes | `15` / `7` |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend origins | `http://localhost:5173,...` |
| `DATABASE_URL` | Postgres URL (see below) | unused, SQLite |

### `frontend/.env`

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_BASE_URL` | API base URL used by the app | `/api` |
| `API_PROXY_TARGET` | Where the dev server forwards `/api` | `http://127.0.0.1:8000` |

### Using PostgreSQL (optional)

```bash
cd backend
docker compose up -d db     # Postgres 16 on :5432 (user/pass/db: tracker/tracker/application_tracker)
```

Then, in `backend/config/settings/base.py`, comment out the SQLite `DATABASES` block, uncomment the PostgreSQL block, and set `DATABASE_URL=postgres://tracker:tracker@localhost:5432/application_tracker` in `.env`.

## Running tests

```bash
# Backend (in-memory SQLite by default; set TEST_DATABASE_URL to use Postgres)
cd backend
DJANGO_SETTINGS_MODULE=config.settings.test python manage.py test apps

# Frontend
cd frontend
npm test
npm run lint
```

## Production build

```bash
cd frontend && npm run build      # static bundle in frontend/dist/
```

The backend uses `config.settings.prod` when served through WSGI (`config/wsgi.py`). In production, set `DJANGO_DEBUG=False`, a strong `DJANGO_SECRET_KEY`, real `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`, and serve over HTTPS, because the refresh cookie is `Secure` outside dev.

## API overview

| Area | Base path |
|---|---|
| Auth (register, login, refresh, logout, me, admin users) | `/api/auth/` |
| Job applications & interviews | `/api/jobs/applications/`, `/api/jobs/interviews/` |
| Resumes (CRUD, rate, reviews, PDF, preview) | `/api/resumes/` |
| Analytics summary | `/api/analytics/summary/` |
| Django admin | `/admin/` |

See [backend/README.md](backend/README.md) for every endpoint, query parameter and response shape.
