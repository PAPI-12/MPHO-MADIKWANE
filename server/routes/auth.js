/** Auth endpoints — login issues an HMAC session cookie; logout clears it. */
import { Router } from "express";
import { config } from "../config.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { sign, safeEqual } from "../util/token.js";
import { log } from "../logger.js";

const router = Router();

const loginLimiter = createRateLimiter({
  name: "login",
  ...config.rateLimits.login,
});

const cookieBase = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: config.isProd,
};

router.post("/auth/login", loginLimiter, (req, res) => {
  const password = req.body?.password;
  if (typeof password !== "string" || !safeEqual(password, config.adminPassword)) {
    log("warn", "auth.login.failed", { id: req.id, ip: req.ip });
    res.status(401).json({ error: "Invalid credentials." });
    return;
  }

  const token = sign(
    { sub: "admin", role: "admin" },
    config.tokenSecret,
    config.sessionTtlMs
  );
  res.cookie(config.cookieName, token, {
    ...cookieBase,
    maxAge: config.sessionTtlMs,
  });
  log("info", "auth.login.ok", { id: req.id, ip: req.ip });
  res.json({ ok: true, role: "admin" });
});

router.post("/auth/logout", (req, res) => {
  res.clearCookie(config.cookieName, { path: "/" });
  res.json({ ok: true });
});

router.get("/auth/session", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    authenticated: Boolean(req.user),
    role: req.user?.role ?? null,
  });
});

export default router;
