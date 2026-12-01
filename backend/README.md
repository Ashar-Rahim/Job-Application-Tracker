# Application Tracker — Backend (Django + DRF)

## Layout
```
config/            project config (settings split: base / dev / prod), root URLs
apps/accounts/     custom User (email login, roles), JWT auth endpoints
apps/jobs/         job applications & interviews        (Step 2+)
apps/resumes/      resume builder, scoring, PDF export   (Step 2+)
apps/analytics/    pipeline / outcome analytics          (Step 2+)
templates/         server-side templates (resume PDF layouts)
```

## Setup
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # set DJANGO_SECRET_KEY and DATABASE_URL
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Postgres: either `docker compose up -d db` (stop any local Postgres on 5432 first),
or create the role/db on a local install:
```bash
sudo -u postgres psql -c "CREATE ROLE tracker LOGIN PASSWORD 'tracker' CREATEDB;"
sudo -u postgres psql -c "CREATE DATABASE application_tracker OWNER tracker;"
```

## Tests
```bash
DJANGO_SETTINGS_MODULE=config.settings.test python manage.py test apps
```
Uses in-memory SQLite unless `TEST_DATABASE_URL` is set.

## API
All endpoints require `Authorization: Bearer <access>` unless noted.

| Method      | Path                   | Body                         | Response / notes                                         |
|-------------|------------------------|------------------------------|----------------------------------------------------------|
| GET         | `/health/`             | –                            | public liveness                                          |
| POST        | `/api/auth/register/`  | email, password, first_name, last_name, target_role, experience_level, location | public · 201 `{user, access}` + refresh cookie; role is always USER |
| POST        | `/api/auth/login/`     | email, password              | public · `{access, user}` + refresh cookie; access has `role` claim |
| POST        | `/api/auth/refresh/`   | – (cookie)                   | public · `{access}` + rotated cookie; old token blacklisted |
| POST        | `/api/auth/logout/`    | – (cookie)                   | 204; token blacklisted, cookie cleared; works with an expired access token |
| GET / PATCH | `/api/auth/me/`        | profile fields               | `role` and `email` are read-only                         |
| GET / PATCH | `/api/auth/users/` · `/{id}/` | role, is_active       | **admin only** · `?search=`, `?role=`, `?is_active=`; admins can't demote/deactivate themselves |

**Refresh token = HttpOnly cookie.** It is never in a response body. Cookie `refresh_token`, `HttpOnly`,
`Path=/api/auth/`, `SameSite=Lax`, `Secure` outside dev (see `REFRESH_COOKIE` in settings and `.env.example`).
Cookie-authenticated `refresh`/`logout` calls must send `X-Requested-With: XMLHttpRequest` (anti-CSRF; 403 otherwise).
Non-browser clients may instead POST `{"refresh": "..."}` in the body.

Tokens: access 15 min, refresh 7 days, rotating. Throttles: login/register 10/min, refresh 60/min.

## Permissions (`apps/core/permissions.py`)
| Class               | Rule                                                                 |
|---------------------|----------------------------------------------------------------------|
| `IsOwnerOrAdmin`    | owner (via view's `owner_field`, dotted paths ok) or ADMIN           |
| `CanInspectResume`  | owner/ADMIN full; REVIEWER read-only if shared or assigned           |
| `CanRateResume`     | ADMIN, or REVIEWER on shared/assigned resumes; never the owner       |
| `IsReviewerOrAdmin`, `IsAdminRole` | role gates                                            |

Pair object permissions with `apps.core.mixins.OwnerScopedQuerysetMixin` so list
endpoints are tenant-scoped too (foreign rows 404 instead of 403).

## Jobs API
| Path | Methods |
|------|---------|
| `/api/jobs/applications/` · `/{id}/` | GET, POST · GET, PUT, PATCH, DELETE |
| `/api/jobs/interviews/` · `/{id}/`   | GET, POST · GET, PUT, PATCH, DELETE |

**Applications** query params
- filter: `status` & `work_mode` (repeatable: `?status=APPLIED&status=INTERVIEW`), `applied_date_after` / `applied_date_before`, `updated_at_after` / `updated_at_before`, `salary_min` (posting max ≥ n), `currency`, `company_name` (contains), `has_interviews=true|false`
- search: `?search=` over company_name, role_title, location, notes
- ordering: `?ordering=` updated_at (default `-updated_at`), created_at, applied_date, company_name, role_title, status, salary_max

**Interviews** query params: `application`, `scheduled_at_after` / `scheduled_at_before`, `upcoming=true|false`, `search`, `ordering`.

Rules: owner is always the caller; salary_min ≤ salary_max (also a DB constraint); currency is ISO-4217 (uppercased);
applied_date can't be in the future and defaults to today once status leaves SAVED; interviews can only be attached to your own applications.

**Pagination** (global): `?page=` & `?page_size=` (default 20, max 100) →
`{count, total_pages, page, page_size, next, previous, results}`.

## Resumes API
| Method | Path | Who | Notes |
|--------|------|-----|-------|
| GET, POST | `/api/resumes/` | any user | list (own + shared/assigned for reviewers) · create |
| GET, PUT, PATCH, DELETE | `/api/resumes/{id}/` | owner/admin (reviewers: GET only) | |
| POST | `/api/resumes/{id}/rate/` | owner/admin | runs the scorer, stores `overall_score` + `rating_breakdown`, logs an automated review |
| GET | `/api/resumes/{id}/reviews/` | owner/admin/permitted reviewer | paginated rating history, newest first |
| POST | `/api/resumes/{id}/reviews/` | reviewer (shared/assigned) or admin; never owner | rubric: `category_scores` {impact_metrics, ats_keywords, structure_clarity}, `strengths`/`improvements`, optional `score` override |
| GET | `/api/resumes/{id}/pdf/?size=A4\|LETTER` | owner/admin/permitted reviewer | `application/pdf`, `Content-Disposition: attachment` (exposed via CORS) |
| POST | `/api/resumes/{id}/preview/?size=A4\|LETTER` | owner/admin | body = any subset of resume fields (an unsaved draft) → `{html, score}`; same templates + scorer as the PDF/rate; nothing saved; 400 with field errors for invalid drafts |

List params: `template_key`, `min_score`, `max_score`, `is_shared_for_review`, `mine`, `search` (title, target_role, full_name, summary), `ordering`.

Sharing: owner sets `is_shared_for_review: true` (visible to all reviewers) or `assigned_reviewers: [ids]` (REVIEWER-role users only).
Every create/update re-scores automatically (`overall_score`, `rating_breakdown`, `scored_at`), so scores never go stale;
`/rate/` additionally snapshots the score into review history. Section items are validated whole even on PATCH.

**Section item schemas** (dates are `YYYY`, `YYYY-MM` or `YYYY-MM-DD`):
- `experience`: title*, company*, location, start_date, end_date, current, bullets[≤12]
- `education`: institution*, degree, field, start_date, end_date, current, grade, details
- `projects`: name*, url, description, bullets, technologies
- `certifications`: name*, issuer, date, url
- `links`: label, url* (http/https only) · `skills`: list of strings (deduped)

### Scoring (`apps/resumes/services/resume_scorer.py`)
Deterministic, no DB access. Overall = 40% Impact & Metrics + 30% ATS & Keywords + 30% Structure & Clarity.
- **Impact & Metrics** — action-verb openers, quantified bullets, duty-phrase detection, bullet length
- **ATS & Keywords** — keyword coverage for the target role family (`services/keywords.py`), skills depth, contact details, standard sections
- **Structure & Clarity** — summary length, bullets per role, dates, formatting hygiene (pronouns, punctuation, spacing, caps), supporting sections

### PDF templates (`templates/resumes/pdf/`)
`ats_clean` (single column, parser-safe) · `modern_split` (sidebar; table layout so columns paginate in WeasyPrint) · `executive` (serif).
Fonts come from the host system; for identical output across machines, bundle font files and reference them with `@font-face`.

## Analytics API
`GET /api/analytics/summary/?from=YYYY-MM-DD&to=YYYY-MM-DD&interval=month|week`
(all optional; admins may add `user=<id>`). `from`/`to` filter on the activity date (`applied_date`, or the created date for SAVED rows); without a range,
totals are all-time and the timeline shows the last 12 months/weeks. Max 104 timeline buckets.

```jsonc
{
  "range": {"from": null, "to": null},
  "totals": {"applications": 8, "active": 4, "upcoming_interviews": 1},
  "status_breakdown": [{"status": "SAVED", "label": "Saved", "count": 1}, ...],   // every status, pipeline order
  "conversion": {
    "counts": {"total": 8, "applied": 7, "responded": 4, "interviewed": 3, "offers": 1, "rejected": 2, "active": 4},
    "response_rate": 0.5714, "interview_rate": 0.4286, "offer_rate": 0.1429, "interview_to_offer_rate": 0.3333
  },
  "timeline_series": {"interval": "month", "from": "2025-07-01", "to": "2026-06-15",
                      "points": [{"period": "2026-06-01", "applications": 2, "interviews": 1, "offers": 0}, ...]},
  "resumes": {"total": 3, "scored": 2, "average_score": 70.5, "best_score": 80,
              "latest": {"id": 7, "title": "Backend", "overall_score": 61, "scored_at": "…"}}
}
```
- *applied* = left SAVED · *responded* = applied and (INTERVIEW/OFFER/REJECTED or has an interview stage) ·
  *interviewed* = applied and (INTERVIEW/OFFER or has an interview stage). Rates are 0–1, `null` when the denominator is 0.
- Timeline buckets are zero-filled; weeks start Monday. Offers are bucketed by `applied_date`.
- Constant cost: 7 queries regardless of data size.
