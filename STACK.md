# MPHO MADIKWANE — Full Tech Stack (12-layer production audit)

Every layer below is **implemented and tested** in this repository — not
planned. Run it with:

```bash
npm ci
npm run typecheck   # frontend foundations gate
npm test            # 55 tests (auth, RLS, rate limits, storage, hardening, API, contact delivery)
npm run build       # production SPA (single-file)
npm run audit:perf  # performance budgets (bundle, media, CSP, preload) — fails CI on regression
npm run media       # rebuild WebP renditions + manifest from options/media-masters/
npm run dev:api     # backend on :3001  (terminal 1)
npm run dev         # frontend on :5173, proxies /api → :3001 (terminal 2)
```

Production: `npm run build && npm start` (one process serves API + SPA), or
`docker compose -f deploy/docker-compose.yml up -d` (nginx + N api replicas).

---

## 1. Front end foundations — instant content, zero blank sections
- **Nothing waits on JavaScript to be visible**: hero headline renders on the first
  frame (CSS word-stagger, no typewriter re-render storms), Sec2 copy is visible by
  default — the hidden state only exists while the section is *armed* off-screen
  (`sec2-idle`), and a section already in the viewport on mount jumps straight in.
  (`src/pages/Home.tsx`, `src/index.css`)
- **Media pipeline** (`scripts/build-media.mjs`): hi-res masters live in
  `options/media-masters/` and are never shipped. Every photo becomes 3 content-hashed
  WebP renditions (480/960/1600) with **monochrome baked in** (no per-frame GPU
  filter), intrinsic dimensions (zero CLS), and a 24 px inline LQIP painted as the
  image background (`<Photo>`). Hero videos re-encoded mono/silent/faststart:
  13.0 MB → 1.26 MB. (`src/components/Photo.tsx`, `src/data/media.ts`)
- **Self-hosted fonts** (Archivo variable + Instrument Serif, hashed & preloaded) —
  no Google Fonts requests, no third-party render-blocking CSS. (`index.html`, `src/index.css`)
- **LCP preload** injected at build for the Home hero (`imagesrcset` aware).
- **Home programme cards** are animated three-photo decks: a cinematic directional
  **wipe** (clip-path reveal + parallax settle + leading ochre edge, the outgoing
  photo sliding away underneath). Card 01 wipes from the right, 02 from below, 03
  from the left. Shared 4.6 s cycle with a 200 px rootMargin observer, pauses
  off-screen and on hidden tabs; `prefers-reduced-motion` falls back to a crossfade.
  (`src/components/ProgrammeDeck.tsx`, `src/index.css`)
- Nav hover/focus warms the next route's hero (images at low priority, video metadata
  only — hero videos are no longer pre-downloaded on boot). (`src/lib/media.ts`)
- No route-level code splitting: all six pages ship in the single bundle — navigation
  can never wait on a chunk. `ErrorBoundary` guarantees a styled fallback.
- Dead editorial modules (Nav, Cover, Closing, Part01–06) removed.

## 2. APIs and backend logic
- Express app with a strict middleware pipeline: request id/log → security → CORS →
  JSON (32 kB cap) → session → routers → JSON 404 → error handler.
  Endpoints: `POST /api/contact`, `POST/GET /api/auth/*`, `GET/DELETE /api/admin/*`,
  `POST /api/client-errors`, `GET /api/health|ready`. (`server/app.js`, `server/routes/*`)
- **Malformed JSON now answers 400** with the parser's own message (client-safe 4xx);
  5xx detail is never exposed in production. (`server/middleware/requestLog.js`)
- **Response compression** built in (threshold 1 kB, skips pre-compressed media) so
  `npm start` and the container are as fast as the nginx path. (`server/app.js`)
- Contact flow: validation → honeypot → rate limit → persistent storage; dual-channel
  delivery (API + FormSubmit relay) with manual fallbacks; regressions in
  `server/tests/contactDelivery.test.js`.
- `createApiApp()` is mounted in-process by Vite dev/preview, so the form works with
  a single command. (`vite.config.ts`)

## 3. Database and storage
- Repository pattern over atomic JSON collections (`tmp file + rename`).
  (`server/db/store.js`)
- **Cross-process write lock**: every read-modify-write runs under an exclusive lock
  file (`<collection>.lock`, O_EXCL, 5 s acquire timeout, 10 s stale takeover), so
  multiple API replicas sharing the data volume can never interleave writes and lose
  rows. Proven by a 4×25 interleaved-writer test. (`server/tests/hardening.test.js`)
- Repos: `messages` (owner/status/ip metadata), `client-errors` (bounded to 1 000
  rows, written via locked transaction). Swapping to Postgres/S3 only touches
  `server/db/*`.

## 4. Auth and permissions
- HMAC-SHA256 session tokens (JWT-shaped, constant-time verify, 7-day expiry) in an
  `HttpOnly; SameSite=Lax` cookie (`Secure` in production). (`server/util/token.js`)
- `POST /api/auth/login` rate-limited, constant-time password compare; role guards
  `requireAuth` / `requireRole('admin')`. (`server/middleware/auth.js`)

## 5. Hosting and deployment
- Multi-stage `Dockerfile` (typecheck → build → slim non-root runtime with
  healthcheck). `deploy/docker-compose.yml` = nginx + 2 api replicas + named data
  volume + persistent nginx cache volume. `npm start` = single-process prod (API+SPA).
- **Dependency fix**: `react-router-dom` 7.18.4 → 7.18.7 closes 2 high-severity
  advisories (DoS via route-manifest, prototype pollution). `npm audit --omit=dev`
  reports 0 vulnerabilities and now gates CI.

## 6. Cloud and compute
- Everything env-driven (`server/config.js`): `PORT`, `DATA_DIR`, `TOKEN_SECRET`,
  `ADMIN_PASSWORD`, `TRUST_PROXY`, `ALLOWED_ORIGINS`, `LOG_LEVEL`.
- Image publishes to GHCR (`ghcr.io/papi-12/mpho-madikwane`) from CI — runs on any
  cloud. Stateless replicas + persistent volume = horizontal compute.

## 7. CI/CD and version control
- `.github/workflows/ci.yml` was **invalid YAML and failed on every run since
  creation** (unquoted `:` inside `name:` and `run:` scalars) — fixed, plus:
  concurrency cancellation, timeouts, `npm audit --omit=dev --audit-level=high`,
  `npm run audit:perf` budget gate, GHCR build cache, `DEPLOY_WEBHOOK` deploy job.
- Order on every push/PR: audit → typecheck → 55 tests → build → perf budgets.

## 8. Security and row level security
- **Strict CSP in production**: the single inlined module script is allowed by its
  build-time **SHA-256 hash** (`dist/csp.json`, computed in `closeBundle` after
  singlefile inlines) — `script-src 'self' 'sha256-…'` with **no `unsafe-inline`**
  and no `unsafe-eval`. `font-src 'self'` (self-hosted fonts), `frame-ancestors
  'none'`, `object-src 'none'`, `form-action 'self' https://formsubmit.co`,
  `connect-src 'self' https://formsubmit.co`. (`server/middleware/security.js`,
  `buildCsp()` exported pure and unit-tested.)
- Headers on every response: CSP, `X-Frame-Options: DENY`, nosniff, referrer policy,
  permissions policy, COOP/CORP, HSTS in production, `X-Powered-By` off.
- 32 kB JSON body cap, control-char stripping + length limits + email validation on
  every write (`server/util/validate.js`), honeypot on contact, CORS allowlist,
  non-root container.
- **RLS**: every row carries an `owner`; `listMessages(user)` enforces
  *admin reads all / principals read only their own* inside the repository — no
  route can bypass it. (`server/db/messages.js`, proven in tests)

## 9. Rate limiting
- In-memory token buckets per IP: global API (120 burst), contact (5), login (5),
  client-errors (30), with `X-RateLimit-*` + `Retry-After` and idle sweeping.
  (`server/middleware/rateLimit.js`)
- Edge second gate: nginx `limit_req` 20 r/s burst 40 + `limit_conn 64` per IP;
  `^~ /api/` wins prefix matching so a future regex location can never shadow it.

## 10. Caching and CDN
- **Content-hashed everything**: WebP renditions and MP4s carry an 8-hex content
  hash in the filename → `Cache-Control: public, max-age=31536000, immutable`
  (Express recognises the hash; HTML/SW stay `no-cache`; APIs `no-store`).
  (`server/app.js`, `scripts/build-media.mjs`)
- **nginx edge cache now actually works**: `proxy_cache_path` (20 MB keys zone,
  2 GB, 30-day inactive) + `proxy_cache_valid 200 1y` + `use_stale` +
  `proxy_cache_lock` on hashed media, `X-Cache-Status` header, persisted in a named
  volume. (Previously `proxy_cache_valid` referenced no zone and did nothing.)
- **Service worker `mm-v2`**: hashed media cache-first (no revalidation),
  unhashed media stale-while-revalidate, navigations network-first with offline
  shell; **Range requests (video seeking) bypass the cache** — the Cache API only
  stores 200s, so caching 206s broke scrubbing. (`public/sw.js`)
- gzip at both layers; image/video skip re-compression.

## 11. Load balancing and scaling
- nginx `least_conn` upstream, `max_fails=2 fail_timeout=10s`, keepalive 32,
  `proxy_next_upstream` retry on the next replica for 502/503/504, 5 s connect
  timeout; `--scale api=N` adds replicas. (`deploy/nginx.conf`)
- Graceful drain on SIGTERM with an 8 s hard deadline; keep-alive tuned (65 s/66 s).
  (`server/index.js`)

## 12. Error tracking, logs, availability, recovery
- Structured JSON logs (stdout threshold `LOG_LEVEL`, rotating `data/logs/app.log`
  keeps everything) with a request id traced through every layer; static-asset
  request logs go to `debug` so stdout stays signal-only. (`server/logger.js`)
- Browser-side: global `error`/`unhandledrejection` + React `ErrorBoundary` beacon to
  `POST /api/client-errors`, readable at `GET /api/admin/errors`.
- `GET /api/health` (liveness) and `/api/ready` (data-dir writable + store readable);
  nginx `/healthz`. Docker `HEALTHCHECK`, `restart: unless-stopped`, crash guards.
- `POST /api/admin/backup` → timestamped, pruned (10) backups; SW offline shell;
  lock-file stale recovery means a crashed writer can never wedge the store.

---

### Verification status
| Gate | Command | Status |
|---|---|---|
| Typecheck | `npm run typecheck` | ✅ clean |
| Tests (55) | `npm test` | ✅ 55/55 |
| Production build | `npm run build` | ✅ single-file `dist/index.html` (109 kB gzip) |
| Performance budgets | `npm run audit:perf` | ✅ bundle 109 kB gz · images 7.17 MB · videos 1.26 MB |
| Dependency audit | `npm audit --omit=dev` | ✅ 0 vulnerabilities |
| CI workflow | `.github/workflows/ci.yml` | ✅ valid YAML, green path restored |
