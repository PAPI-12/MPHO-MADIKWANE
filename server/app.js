/**
 * Backend foundation — the HTTP app assembly.
 * Middleware pipeline (in order):
 *   request identity/log → security headers → CORS → JSON body (32kb cap)
 *   → API routers (rate-limited at the route level) → API 404
 *   → static SPA (cache-managed) → SPA fallback → error handler
 */
import path from "node:path";
import fs from "node:fs";
import express from "express";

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

export function createApp() {
  const app = express();

  sharedMiddleware(app);

  // ---- API surface -------------------------------------------------------
  app.use("/api", apiRoutes());

  // ---- Static SPA (production: Express is the only server) ---------------
  const distDir = path.join(config.root, "dist");
  const indexHtml = path.join(distDir, "index.html");

  if (fs.existsSync(indexHtml)) {
    app.use(
      express.static(distDir, {
        index: false,
        etag: true,
        lastModified: true,
        setHeaders(res, filePath) {
          if (/\.(?:mp4|jpg|jpeg|png|webp|gif|svg|woff2?|ttf|otf)$/i.test(filePath)) {
            // Immutable assets — a year of cache-first (0.0s repeat views)
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else if (filePath.endsWith(".html") || filePath.endsWith("sw.js")) {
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
      res.sendFile(indexHtml, { headers: { "Cache-Control": "no-cache" } });
    });
  }

  app.use(errorHandler);
  return app;
}
