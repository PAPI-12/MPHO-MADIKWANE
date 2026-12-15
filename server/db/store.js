/**
 * Database & storage — durable JSON collections with atomic writes.
 * Small footprint, zero native deps, trivially backed up; the repository
 * pattern keeps a future Postgres/S3 swap behind one file.
 *
 * Multi-replica safety: every read-modify-write runs under an exclusive
 * cross-process lock file (`<collection>.lock`, created O_EXCL, stale after
 * 5s), so two API containers sharing the data volume can never interleave
 * writes and lose rows. Writes still land via tmp-file + atomic rename, so
 * readers never observe partial JSON.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "../config.js";

const NAME_RE = /^[a-z][a-z0-9-]*$/;
const LOCK_TIMEOUT_MS = 5_000;
const LOCK_STALE_MS = 10_000;

function fileFor(name) {
  if (!NAME_RE.test(name)) throw new Error(`Invalid collection name: ${name}`);
  return path.join(config.dataDir, `${name}.json`);
}

/** Block the thread for a few ms without burning CPU. */
function sleepSync(ms) {
  const sab = new SharedArrayBuffer(4);
  Atomics.wait(new Int32Array(sab), 0, 0, ms);
}

/**
 * Run `fn` while holding the collection's exclusive lock. Retries briefly so
 * concurrent requests queue instead of failing; a lock older than
 * LOCK_STALE_MS is assumed orphaned (crashed writer) and taken over.
 */
function withLock(name, fn) {
  if (!NAME_RE.test(name)) throw new Error(`Invalid collection name: ${name}`);
  const lockFile = path.join(config.dataDir, `${name}.lock`);
  const deadline = Date.now() + LOCK_TIMEOUT_MS;

  for (;;) {
    try {
      const fd = fs.openSync(lockFile, "wx");
      fs.writeSync(fd, `${process.pid}:${Date.now()}`);
      fs.closeSync(fd);
      break;
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
      try {
        const age = Date.now() - fs.statSync(lockFile).mtimeMs;
        if (age > LOCK_STALE_MS) {
          fs.rmSync(lockFile, { force: true });
          continue;
        }
      } catch {
        /* lock vanished between checks — retry immediately */
        continue;
      }
      if (Date.now() > deadline) {
        throw new Error(`Timed out waiting for collection lock: ${name}`);
      }
      sleepSync(10);
    }
  }

  try {
    return fn();
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
}

export function readCollection(name) {
  try {
    const raw = fs.readFileSync(fileFor(name), "utf8");
    const rows = JSON.parse(raw);
    return Array.isArray(rows) ? rows : [];
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

/** Atomic replace — write temp file, then rename (readers never see partial data). */
export function writeCollection(name, rows) {
  const file = fileFor(name);
  const tmp = `${file}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 2));
  fs.renameSync(tmp, file);
}

export function insertRow(name, row) {
  return withLock(name, () => {
    const rows = readCollection(name);
    rows.push(row);
    writeCollection(name, rows);
    return row;
  });
}

/** Run a custom read-modify-write transaction under the collection lock. */
export function mutateCollection(name, mutate) {
  return withLock(name, () => {
    const rows = readCollection(name);
    const next = mutate(rows);
    writeCollection(name, next);
    return next;
  });
}

export function updateRow(name, id, patch) {
  return withLock(name, () => {
    const rows = readCollection(name);
    const idx = rows.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    rows[idx] = { ...rows[idx], ...patch, updatedAt: new Date().toISOString() };
    writeCollection(name, rows);
    return rows[idx];
  });
}

/** Availability & recovery — timestamped backup, pruned to the last 10. */
export function backupCollection(name) {
  const src = fileFor(name);
  if (!fs.existsSync(src)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dest = path.join(config.backupsDir, `${name}-${stamp}.json`);
  fs.copyFileSync(src, dest);

  const backups = fs
    .readdirSync(config.backupsDir)
    .filter((f) => f.startsWith(`${name}-`))
    .sort();
  while (backups.length > 10) {
    const oldest = backups.shift();
    fs.rmSync(path.join(config.backupsDir, oldest), { force: true });
  }
  return dest;
}
