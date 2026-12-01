# Application Tracker — Frontend (React + Vite)

## Run
```bash
npm install
npm run dev        # http://localhost:5173 — /api is proxied to Django on :8000
npm run build      # production bundle in dist/
npm run lint
```
If Django runs on another port, create `.env.local` with `API_PROXY_TARGET=http://127.0.0.1:8001`.

Requires Node 18.18+ (Node 20+ recommended — Node 18 is end-of-life). Tailwind is pinned to 4.1.18
because 4.2+ needs Node 20; once you upgrade Node you can bump it.

## Structure
```
src/
  api/          client.js (Axios + interceptors), tokenStore.js, errors.js (DRF → {message, fieldErrors}), auth.js
  auth/         AuthContext (session lifecycle), useAuth + role helpers, guards (ProtectedRoute, PublicOnlyRoute, RoleGuard)
  components/
    layout/     AppShell (sidebar + mobile drawer), AuthLayout, PageHeader, Logo
    ui/         Button, Card, Field/Input/Select/Textarea, StatusPill/Badge, Modal, Alert, Spinner, EmptyState
    charts/     StatTile (charts land here)
  pages/        Login, Signup, Dashboard, Applications, ResumeBuilder, ResumePreview, ReviewQueue, Forbidden, NotFound, Styleguide
  lib/          constants.js (mirrors backend enums), format.js (Intl number/money/date/percent)
  styles/       index.css — design tokens (@theme) + base + utilities
```

## Routes
| Path | Access |
|------|--------|
| `/login`, `/signup` | signed-out only |
| `/`, `/applications`, `/resumes`, `/resumes/:id`, `/resumes/:id/preview` | signed in |
| `/reviews` | REVIEWER, ADMIN (`<RoleGuard>`) |
| `/manage/users` | ADMIN |
| `/styleguide` | dev builds only — live reference of every token and component |

## Dashboard (`/`)
- One filter row (date range presets + Weekly/Monthly), synced to `?range=&interval=`; it scopes every tile and chart.
- KPI tiles: applications, interview rate, active pipeline, latest resume score (each links to its detail).
- **Application velocity** (Recharts area): single series, 2px line + 10% wash, crosshair tooltip, labelled end point,
  clean integer ticks. **Pipeline by status**: horizontal bars in pipeline order, one hue, value at the tip, per-bar tooltip.
- Every chart has a **Table** view; refetches keep the previous render dimmed (no layout jump).
- Series colour `#4338ca` checked with the dataviz palette validator (lightness band, chroma, ≥3:1 contrast).

## Resume builder (`/resumes`, `/resumes/:id`, `/resumes/:id/preview`)
- **Split screen**: tabbed editors (Profile · Summary · Experience · Education + Certifications · Skills · Projects) on the
  left; on the right a **live, scaled preview** and a **Score** tab.
- The preview is the server's real template HTML for the *unsaved draft* (`POST /resumes/:id/preview/`), written into a
  sandboxed iframe (no scripts) and scaled to the pane — it matches the PDF. ~350ms after typing.
- **Autosave** 1.2s after the last edit; single-flight (edits during a save are saved next), flushed before PDF download
  and on leaving; field errors (e.g. `experience.0.end_date`) show inline with a dot on the tab.
- **Bullet helper**: per-bullet live checks mirroring the scorer (action verb, quantified, duty phrasing, 8–30 words) —
  `lib/bulletLint.js`. Summary word-count guidance; skills tag input with keyword suggestions from the score.
- **Score card**: overall /100 with state label, three weighted sub-scores, top fixes (biggest point loss first),
  missing role keywords (click to add), what's working, and reviewer feedback; "Share for review" toggle.
- **Download PDF**: fetched through the authenticated API client as a Blob (`api/resumes.js → downloadResumePdf`),
  filename from `Content-Disposition`, saved via an object URL. A4 / US Letter.

## Applications workspace (`/applications`)
- **URL is the state**: `?search=&status=&work_mode=&ordering=&page=&page_size=` mirror the API; `edit=<id>` / `new=1`
  open the drawer. Reload, bookmarks and Back/Forward restore the exact view (opening the drawer pushes history,
  so Back closes it).
- **Toolbar**: search debounced 300ms (history `replace`, one request per pause), multi-select Status / Work mode
  filters, sort menu; column headers (Company, Salary, Applied, Updated) toggle the same `ordering`.
- **Table → cards** below `md`. Inline status menu per row (optimistic, rolled back on error). `N` opens a new application.
- **Drawer** (`components/applications/ApplicationDrawer.jsx`): create/edit with client validation mirroring the API and
  server field errors; unsaved-changes guard; delete confirm; create switches straight to edit so stages can be logged.
  Interview stages are added/edited/deleted inline, with an offer to move the application to *Interview*.
- **Stable table while editing**: edits patch the visible row in place and mark lists stale without refetching, so rows
  don't jump under the default "recently updated" sort. Creates/deletes refetch (counts change). If the record changes
  while the form is open, untouched fields adopt the new value and your edits are kept (`formModel.rebase`).
- Data: TanStack Query (`hooks/useApplicationsQuery.js`); previous page stays visible while the next loads. Cache is
  cleared on sign-out.

## Auth flow
- **Access token**: memory only (`api/tokenStore.js`). **Refresh token**: HttpOnly cookie set by the API —
  never readable by JS. A non-secret `at.session` flag in localStorage only says "a session probably exists".
- **Request interceptor** (`api/client.js`): while a refresh is in flight, new requests are queued and sent
  with the fresh token; tokens within 30s of expiry are refreshed *before* sending.
- **Response interceptor**: 401 → join/start the single refresh → replay once. If another request already
  rotated the token, replay without refreshing again. No retry loops.
- **Refresh** is single-flight per tab and serialised across tabs via the Web Locks API (rotation would
  otherwise make concurrent refreshes fail). Rejected refresh → session ends → redirect to `/login`
  with "Your session expired", then back to the original page after sign-in. Network errors keep the session.
- **Cross-tab**: sign-out in one tab signs out all tabs; sign-in in one tab restores the others.
- **Roles**: sidebar sections come from `components/layout/navigation.js` (`roles` per section/item);
  routes are wrapped in `<RoleGuard>`; inline UI uses `<Can roles={...}>`. UI gating is cosmetic — the API enforces it.

| Role | Extra navigation |
|------|------------------|
| Member | — |
| Reviewer | Review → Review queue |
| Admin | Review queue, Admin → Users & roles (`/manage/users`) |

## Tests
```bash
npm test           # Vitest: interceptor queueing, single-flight refresh, proactive refresh, expiry, cross-tab lock
```

## Design tokens (`src/styles/index.css`)
Canvas `#F8FAFC`, surface `#FFFFFF`, hairline `#E2E8F0`, ink `#0F172A`, primary indigo `#4338CA`.
Status palette: `status-{saved,applied,interview,offer,rejected}-{fg,bg,ring,dot}`.
Utilities: `num` (tabular, lining figures — use on every count, salary, score and date), `eyebrow`, `hairline`.
