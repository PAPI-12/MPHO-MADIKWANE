/**
 * Security layer — response headers, CSP, CORS, and hardening defaults.
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";

/**
 * Production ships one inlined module script (vite-plugin-singlefile writes
 * the bundle into index.html). vite.config.ts hashes that exact script at
 * build time into dist/csp.json, so the CSP can allow it by SHA-256 instead
 * of 'unsafe-inline' — inline script injection is then impossible.
 * Falls back to 'unsafe-inline' when no hash is found (dev, or a build
 * without the plugin).
 */
function readScriptHash() {
  try {
    const raw = fs.readFileSync(path.join(config.root, "dist", "csp.json"), "utf8");
    const hash = JSON.parse(raw).scriptHash;
    return typeof hash === "string" && hash.startsWith("sha256-") ? hash : null;
  } catch {
    return null;
  }
}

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
  // Fonts are self-hosted (public/fonts, immutable) — no third-party origins.
  "font-src 'self'",
  // React inline styles use the style attribute → style-src-attr; we allow
  // inline styles (Tailwind utilities remain static self-hosted CSS).
  "style-src 'self' 'unsafe-inline'",
  "manifest-src 'self'",
  "worker-src 'self'",
];

/**
 * Build the Content-Security-Policy string for an environment.
 * Exported pure so the header policy can be unit-tested without booting.
 *
 * @param {{ isProd: boolean, scriptHash?: string | null }} opts
 */
export function buildCsp({ isProd, scriptHash = null }) {
  // Dev needs eval + inline scripts (React Fast Refresh) and websockets (HMR).
  const scriptSrc = isProd
    ? scriptHash
      ? `script-src 'self' '${scriptHash}'`
      : "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
  const connectSrc = isProd
    ? "connect-src 'self' https://formsubmit.co"
    : "connect-src 'self' ws: wss: https://formsubmit.co";

  return [...BASE_DIRECTIVES, scriptSrc, connectSrc].join("; ");
}

const CSP = buildCsp({ isProd: config.isProd, scriptHash: readScriptHash() });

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
