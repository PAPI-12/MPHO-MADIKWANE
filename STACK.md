# MPHO MADIKWANE — Full Tech Stack (14 Layers)

Every layer below is **implemented and tested** in this repository — not planned.
Run it with:

```bash
npm ci
npm run typecheck   # frontend foundations gate
npm test            # 45 tests (auth, RLS, rate limits, storage, API, contact delivery)
npm run build       # production SPA (single-file)
npm run dev:api     # backend on :3001  (terminal 1)
npm run dev         # frontend on :5173, proxies /api → :3001 (terminal 2)
```

Production: `npm run build && npm start` (one process serves API + SPA), or
`docker compose -f deploy/docker-compose.yml up -d` (nginx + N api replicas).

---

## 1. Front end foundations
- **Instant content, zero blank sections**: the Home "What we are" sequence no
  longer starts on page load — an `IntersectionObserver` starts it the moment
  the section is reached (`.sec2-active`), with a reduced-motion / no-IO
  fallback (`.sec2-final`) that shows every layer immediately.
  (`src/pages/Home.tsx`, `src/index.css`)
- Hero typing starts on the first frame with tightened human pacing (~2s total).
- Above-the-fold media is `loading="eager"`; hero images of *other* pages are
  warmed on nav hover/focus so navigation paints instantly.
  (`src/lib/media.ts`, `src/components/WebsiteNav.tsx`)
- **Home 3rd section — "connecting the pieces" programme decks** (images from
  the Drive `Programmes` folder, shipped in `public/images/programmes/`): each
  of the three programme cards holds three photos that rotate on one shared
  cycle. Every photo change is an assembly — nine tiles (3 × 3) of the incoming
  frame arrive, the seams close, the final corner piece "clicks" home with an
  ochre outline and a light sweep passes over — and each card has its own
  choreography: **cascade** (diagonal deal), **curtain** (columns drop like
  blinds), **converge** (outer pieces fly inward, centre piece snaps in last).
  Timing is a deterministic plan in `ProgrammeDeck.tsx` (the swap timer can
  never drift from the CSS), the cycle pauses off-screen and on hidden tabs,
  all nine images are pre-decoded, and `prefers-reduced-motion` degrades to a
  quiet crossfade. (`src/components/ProgrammeDeck.tsx`, `src/index.css`,
  `src/pages/Home.tsx`)
- No route-level code splitting on purpose: all six pages ship in the single
  bundle — navigation can never wait on a chunk.
- Service worker: media cache-first, navigation network-first with offline
  fallback. (`public/sw.js`, `src/lib/sw.ts`)
- `ErrorBoundary` guarantees a styled fallback instead of a blank screen.
  (`src/components/ErrorBoundary.tsx`)

## 2. APIs and backend logic
- Express app with a strict middleware pipeline and versioned JSON API:
  `POST /api/contact`, `POST/GET /api/auth/*`, `GET /api/admin/*`,
  `POST /api/client-errors`, `GET /api/health|ready`. (`server/app.js`, `server/routes/*`)
- Contact flow: validation → honeypot → rate limit → persistent storage.
- The Contact page form consumes the API with timeouts and friendly errors
  (`src/lib/contact.ts`, `src/pages/Contact.tsx`). Delivery is dual-channel so
  "Send message" works on every host: `POST /api/contact` (stored) **and** a
  browser-side email relay to the inbox (FormSubmit AJAX) run in parallel;
  static hosts (no Node server) are covered by the relay alone.
  The relay's reply body is parsed regardless of `Content-Type` (FormSubmit
  labels its JSON `text/html`), only literal `true`/`"true"` counts as
  delivered (a refusal is HTTP 200 with `success: "false"`), and the
  activation notice surfaces as "Almost there" rather than an error.
  If both channels are blocked the fields stay put and three visible fallbacks
  appear: **Open email draft** (prefilled `mailto:`), **Copy message**, and
  **Send via web form** (native POST to formsubmit.co in a new tab — no CORS;
  CSP `form-action` allows `https://formsubmit.co`). Delivery failures beacon
  to `/api/client-errors`. Regressions: `server/tests/contactDelivery.test.js`.
- `server/app.js` exports `createApiApp()` — the same `/api` surface is mounted
  in-process by Vite (`vite.config.ts`) for `npm run dev` and `npm run preview`,
  so the form works with a single command (no separate `npm run dev:api`).

## 3. Database and storage
- Repository pattern over atomic JSON collections (`tmp file + rename`, so a
  crash never leaves half-written data). (`server/db/store.js`)
- Repos: `messages` (with owner/status/ip metadata), `client-errors`
  (bounded to 1 000 rows). (`server/db/messages.js`, `server/db/clientErrors.js`)
- Swapping to Postgres/S3 later only touches `server/db/*`.

## 4. Auth and permissions
- HMAC-SHA256 session tokens (JWT-shaped, constant-time verify, 7-day expiry)
  in an `HttpOnly; SameSite=Lax` cookie. (`server/util/token.js`)
- `POST /api/auth/login` rate-limited, constant-time password compare;
  role guards `requireAuth` / `requireRole('admin')`.
  (`server/middleware/auth.js`, `server/routes/auth.js`)

## 5. Hosting and deployment
- Multi-stage `Dockerfile` (typecheck → build → slim non-root runtime with
  healthcheck). `deploy/docker-compose.yml` = nginx + 2 api replicas + named
  data volume. `npm start` = single-process production mode serving API+SPA.

## 6. Cloud and compute
- Everything is env-driven (`server/config.js`): `PORT`, `DATA_DIR`,
  `TOKEN_SECRET`, `ADMIN_PASSWORD`, `TRUST_PROXY`, `ALLOWED_ORIGINS`.
- Image publishes to GHCR (`ghcr.io/papi-12/mpho-madikwane`) from CI — the
  same image runs on any cloud (Fly.io, Railway, ECS, Cloud Run, a VM).
- Stateless api replicas + a persistent volume = horizontal compute with
  durable storage.

## 7. CI/CD and version control
- `.github/workflows/ci.yml`: on every push/PR → `npm ci` → typecheck →
  45 tests → production build; on `main` → build & push the container image;
  rolling deploy fires automatically once `DEPLOY_WEBHOOK` is configured.

## 8. Security and row level security
- Headers on every response: CSP (incl. `form-action 'self' https://formsubmit.co`
  and `connect-src ... https://formsubmit.co` for the contact relay),
  `X-Frame-Options: DENY`, nosniff, referrer policy, permissions policy,
  COOP/CORP, HSTS in production.
  (`server/middleware/security.js`)
- 32 kB JSON body cap, control-char stripping + length limits + email
  validation on every write (`server/util/validate.js`), honeypot on contact,
  CORS locked to an explicit allowlist, non-root container.
- **RLS**: every row carries an `owner`; `listMessages(user)` enforces
  *admin reads all / principals read only their own* inside the repository —
  no route can bypass it. (`server/db/messages.js`, proven in tests)

## 9. Rate limiting
- In-memory token buckets per IP: global API (120 burst), contact (5),
  login (5 — brute-force guard), client-errors (30), with `X-RateLimit-*`
  + `Retry-After` headers and idle-bucket sweeping.
  (`server/middleware/rateLimit.js`)
- Edge second gate: nginx `limit_req` 20 r/s + `limit_conn` per IP.

## 10. Caching and CDN
- HTTP: media `public, max-age=31536000, immutable`, HTML/sw `no-cache`,
  APIs `no-store`, ETag/Last-Modified on statics. (`server/app.js`)
- nginx: gzip, `proxy_cache_valid 200 1y` for `/images/` (edge cache).
- Client: service-worker cache-first media → repeat views render at 0.0s.
  (`public/sw.js`)

## 11. Load balancing and scaling
- nginx `least_conn` upstream with `max_fails=2 fail_timeout=10s`, keepalive,
  5 s connect timeout; compose `--scale api=N` adds replicas that DNS
  round-robins and nginx re-balances. (`deploy/nginx.conf`, `deploy/docker-compose.yml`)
- Graceful drain on SIGTERM with an 8 s hard deadline (`server/index.js`).

## 12. Error tracking and logs
- Structured JSON logs (stdout + rotating `data/logs/app.log`) with a
  request id traced through every layer. (`server/logger.js`,
  `server/middleware/requestLog.js`)
- Browser side: global `error`/`unhandledrejection` handlers + React
  `ErrorBoundary` beacon to `POST /api/client-errors`, readable by admins at
  `GET /api/admin/errors`. (`src/lib/report.ts`, `server/routes/clientErrors.js`)

## 13. Availability and recovery
- `GET /api/health` (liveness) and `/api/ready` (data-dir writable + store
  readable) for LBs/orchestrators; nginx `/healthz` for edge checks.
- Docker `HEALTHCHECK`, `restart: unless-stopped`, crash guards
  (`uncaughtException`/`unhandledRejection` logged, process stays up).
- `POST /api/admin/backup` → timestamped, pruned (10) collection backups in
  `data/backups/`; service-worker offline shell keeps the site readable.

## 14. Backend foundations
- `server/` is a standalone Node 22 ESM codebase: `config → logger →
  middleware → routes → db`, dependency-injection-free but testable, boots in
  <100 ms, runs identically in dev (`npm run dev:api`), test (`npm test`),
  and the container (`node server/index.js`).

---

### Verification status
| Gate | Command | Status |
|---|---|---|
| Typecheck | `npm run typecheck` | ✅ clean |
| Tests (45) | `npm test` | ✅ 45/45 |
| Production build | `npm run build` | ✅ single-file `dist/index.html` |
| Live API + site | `npm run dev:api` + `npm run dev` | ✅ proxied same-origin |
