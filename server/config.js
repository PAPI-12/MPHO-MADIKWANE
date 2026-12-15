/**
 * Backend foundations — single source of configuration.
 * Everything is env-driven so the same image runs in dev, CI, and any cloud.
 */
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const env = process.env.NODE_ENV ?? "development";
const isProd = env === "production";

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const dataDir = ensureDir(path.resolve(root, process.env.DATA_DIR ?? "data"));

/** Persistent HMAC secret for session tokens — generated once, survives restarts. */
function loadSecret() {
  if (process.env.TOKEN_SECRET) return process.env.TOKEN_SECRET;
  const file = path.join(dataDir, ".secret");
  try {
    const existing = fs.readFileSync(file, "utf8").trim();
    if (existing.length >= 32) return existing;
  } catch {
    /* first boot */
  }
  const secret = crypto.randomBytes(48).toString("hex");
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

export const config = {
  env,
  isProd,
  version: pkg.version,
  root,
  port: Number(process.env.PORT ?? 3001),
  dataDir,
  logsDir: ensureDir(path.join(dataDir, "logs")),
  backupsDir: ensureDir(path.join(dataDir, "backups")),

  // Logging — stdout threshold ("debug" | "info" | "warn" | "error").
  // The file log always keeps everything (forensics).
  logLevel: (process.env.LOG_LEVEL ?? (isProd ? "info" : "debug")).toLowerCase(),

  // Auth & permissions
  adminPassword: process.env.ADMIN_PASSWORD ?? "mpho-admin-dev",
  usingDefaultPassword: !process.env.ADMIN_PASSWORD,
  tokenSecret: loadSecret(),
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000,
  cookieName: "mm_session",

  // Networking
  // Trust X-Forwarded-For by default (dev goes through the Vite proxy, prod
  // through nginx). Set TRUST_PROXY=0 only if the app is exposed directly.
  trustProxy: process.env.TRUST_PROXY
    ? process.env.TRUST_PROXY !== "0"
    : !isProd,
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),

  // Rate limiting (token buckets: capacity + refill rate per second)
  rateLimits: {
    api: { capacity: 120, refillPerSec: 2 },
    contact: { capacity: 5, refillPerSec: 1 / 12 }, // 5 quick, then 1 per 12s
    login: { capacity: 5, refillPerSec: 1 / 12 },
    clientErrors: { capacity: 30, refillPerSec: 0.5 },
  },
};

if (isProd && config.usingDefaultPassword) {
  // Loud, but never fatal — boot stays up (availability first).
  console.warn(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: "warn",
      msg: "ADMIN_PASSWORD not set — using the development default. Set it before going live.",
    })
  );
}
