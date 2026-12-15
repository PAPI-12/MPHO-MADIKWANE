/**
 * Backend foundation — the HTTP app assembly.
 * Middleware pipeline (in order):
 *   request identity/log → security headers → CORS → JSON body (32kb cap)
 *   → session → API routers (rate-limited at the route level) → API 404
 *   → static SPA (compression + cache-managed) → SPA fallback → error handler
 */
import path from "node:path";
import fs from "node:fs";
import express from "express";
import compression from "compression";

import { config } from "./config.js";
import { requestContext, apiNotFound, errorHandler } from "./middleware/requestLog.js";
import { securityHeaders, cors } from "./middleware/security.js";
import { session } from "./middleware/auth.js";
import { createRateLimiter } from "./middleware/rateLimit.js";

import healthRouter from "./routes/health.js";
import contactRouter from "./routes/contact.js";
import authRouter from "./routes/auth.js";
import adminRouter from "./routes/admin.js";
import clientErrorsRouter from "./routes/clientErrors.js";

/** Content-hashed assets (e.g. city-960.28e74cd3.webp) can never change. */
const HASHED_ASSET_RE = /\.[0-9a-f]{8}\.[a-z0-9]+$/i;
const MEDIA_RE = /\.(?:mp4|webp|jpe?g|png|gif|svg|woff2?|ttf|otf)$/i;

/** Shared middleware every request passes through (API and static alike). */
function sharedMiddleware(app) {
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  app.use(requestContext);
  app.use(securityHeaders);
  app.use(cors);
  app.use(express.json({ limit: "32kb", strict: true }));
  app.use(session);

  // Caching & CDN — API responses are never cached by intermediaries.
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
}

/** The /api routes + limiter + JSON 404 + error handler (paths without /api). */
function apiRoutes() {
  const router = express.Router();
  const apiLimiter = createRateLimiter({ name: "api", ...config.rateLimits.api });

  router.use(apiLimiter, healthRouter, contactRouter, authRouter);
  router.use(clientErrorsRouter);
  router.use(adminRouter);
  router.use(apiNotFound); // unknown /api/* → JSON 404
  router.use(errorHandler);
  return router;
}

/**
 * The /api surface as a standalone express app (no static SPA). Mounted at
 * `/api` by `createApp()`, and also mounted in-process by the Vite dev/preview
 * servers (vite.config.ts) so "Send message" works with a single command.
 */
export function createApiApp() {
  const api = express();
  sharedMiddleware(api);
  api.use(apiRoutes());
  return api;
}

export function createApp(options = {}) {
  const app = express();

  sharedMiddleware(app);

  // Transfer compression for dynamic responses (nginx does this at the edge
  // in the compose topology; this keeps `npm start` single-process just as
  // fast). JSON and the inlined HTML bundle shrink ~70%.
  app.use(
    compression({
      threshold: 1024,
      // Images/video are already compressed — don't burn CPU re-encoding them.
      filter: (req, res) => {
        if (MEDIA_RE.test(req.path)) return false;
        return compression.filter(req, res);
      },
    })
  );

  // ---- API surface -------------------------------------------------------
  app.use("/api", apiRoutes());

  // ---- Static SPA (production: Express is the only server) ---------------
  const distDir = options.distDir ?? path.join(config.root, "dist");
  const indexHtml = path.join(distDir, "index.html");

  if (fs.existsSync(indexHtml)) {
    app.use(
      express.static(distDir, {
        index: false,
        etag: true,
        lastModified: true,
        maxAge: 0,
        setHeaders(res, filePath) {
          const name = path.basename(filePath);
          if (HASHED_ASSET_RE.test(name)) {
            // Content-hashed → the URL changes whenever the bytes do, so a
            // year of cache-first is always correct (0.0s repeat views).
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else if (name === "index.html" || name === "sw.js" || name === "csp.json") {
            res.setHeader("Cache-Control", "no-cache");
          } else {
            res.setHeader("Cache-Control", "public, max-age=3600");
          }
        },
      })
    );

    // SPA fallback — any non-API GET renders the app shell (fresh, never cached).
    app.get("*", (req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api")) return next();
      res.sendFile(indexHtml, {
        headers: {
          "Cache-Control": "no-cache",
          "Content-Type": "text/html; charset=utf-8",
        },
      });
    });
  }

  app.use(errorHandler);
  return app;
}
