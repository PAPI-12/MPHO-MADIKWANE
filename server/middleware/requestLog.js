/**
 * Request identity + access logging, and the terminal error handlers.
 * Every request gets an id that shows up in logs and error responses.
 */
import crypto from "node:crypto";
import { log } from "../logger.js";
import { config } from "../config.js";

export function requestContext(req, res, next) {
  req.id = crypto.randomUUID().slice(0, 8);
  const started = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    const isAsset = /^\/(images|fonts)\//.test(req.path) || req.path === "/sw.js";
    const level =
      res.statusCode >= 500
        ? "error"
        : res.statusCode >= 400
          ? "warn"
          : isAsset
            ? "debug" // asset traffic is noisy — keep stdout for real requests
            : "info";
    log(level, "http", {
      id: req.id,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      ms: Math.round(ms * 10) / 10,
      ip: req.ip,
    });
  });
  next();
}

/** Terminal 404 for unknown API routes (JSON, never HTML). */
export function apiNotFound(req, res) {
  res.status(404).json({ error: `Unknown endpoint: ${req.method} ${req.path}` });
}

/** Terminal error handler — log with stack, respond generic in production. */
export function errorHandler(err, req, res, _next) {
  log("error", "unhandled", {
    id: req.id,
    method: req.method,
    path: req.path,
    err: err?.message,
    stack: err?.stack?.split("\n").slice(0, 5).join(" | "),
  });
  if (res.headersSent) return;
  const status = Number(err?.status ?? err?.statusCode ?? 500);
  // 4xx errors (malformed JSON, payload too large) are the client's own
  // request — say what's wrong. 5xx detail never leaks in production.
  const clientSafe = status >= 400 && status < 500;
  res.status(status).json({
    error:
      clientSafe || !config.isProd ? (err?.message ?? "Bad request.") : "Internal server error.",
  });
}
