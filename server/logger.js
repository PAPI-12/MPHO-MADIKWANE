/**
 * Structured logging — one JSON object per line to stdout (12-factor) and to
 * data/logs/app.log for local forensics. Never throws, never blocks the request.
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

const LOG_FILE = path.join(config.logsDir, "app.log");
const MAX_LOG_BYTES = 5 * 1024 * 1024;

// Simple rotation on boot: keep one previous file.
try {
  if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > MAX_LOG_BYTES) {
    fs.renameSync(LOG_FILE, `${LOG_FILE}.1`);
  }
} catch {
  /* ignore */
}

let stream = null;
try {
  stream = fs.createWriteStream(LOG_FILE, { flags: "a" });
  stream.on("error", () => {
    stream = null;
  });
} catch {
  stream = null;
}

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const STDOUT_THRESHOLD = LEVELS[config.logLevel] ?? LEVELS.info;

export function log(level, msg, fields = {}) {
  const entry = { ts: new Date().toISOString(), level, msg, ...fields };
  const line = JSON.stringify(entry);
  try {
    if ((LEVELS[level] ?? LEVELS.info) >= STDOUT_THRESHOLD) {
      if (level === "error" || level === "warn") process.stderr.write(line + "\n");
      else process.stdout.write(line + "\n");
    }
  } catch {
    /* ignore */
  }
  try {
    if (stream) stream.write(line + "\n");
  } catch {
    /* ignore */
  }
}

export const logger = {
  debug: (msg, fields) => log("debug", msg, fields),
  info: (msg, fields) => log("info", msg, fields),
  warn: (msg, fields) => log("warn", msg, fields),
  error: (msg, fields) => log("error", msg, fields),
};
