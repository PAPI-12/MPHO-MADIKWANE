/**
 * Auth & permissions — session extraction plus role guards.
 * Roles: null (anonymous) | "admin". Row-level scoping lives in the repos.
 */
import { config } from "../config.js";
import { parseCookies, verify } from "../util/token.js";

/** Populates req.user (or null) on every request. */
export function session(req, _res, next) {
  const token = parseCookies(req.headers.cookie)[config.cookieName];
  req.user = token ? verify(token, config.tokenSecret) : null;
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  next();
}

export function requireRole(role) {
  return function roleGuard(req, res, next) {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: "Insufficient permissions." });
      return;
    }
    next();
  };
}
