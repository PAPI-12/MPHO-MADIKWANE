/**
 * Security layer — response headers, CSP, CORS, and hardening defaults.
 */
import { config } from "../config.js";

const BASE_DIRECTIVES = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  // The Contact page's "Send via web form" fallback posts to the email relay
  // in a new tab; without this the browser blocks the navigation.
  "form-action 'self' https://formsubmit.co",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "font-src 'self' data: https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
];

// Dev needs eval + inline scripts (React Fast Refresh) and websockets (HMR).
// Prod ships a single inlined bundle, so inline scripts must stay allowed —
// the tradeoff is documented in STACK.md.
const scriptSrc = config.isProd
  ? "script-src 'self' 'unsafe-inline'"
  : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
const connectSrc = config.isProd
  ? "connect-src 'self' https://formsubmit.co"
  : "connect-src 'self' ws: wss: https://formsubmit.co";

const CSP = [...BASE_DIRECTIVES, scriptSrc, connectSrc].join("; ");

export function securityHeaders(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", CSP);
  if (config.isProd) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }
  next();
}

/** CORS — locked to an explicit allowlist; same-origin needs none. */
export function cors(req, res, next) {
  const origin = req.headers.origin;
  if (
    origin &&
    (config.allowedOrigins.includes(origin) ||
      (!config.isProd && config.allowedOrigins.length === 0))
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
}
