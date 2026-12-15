/**
 * Database & storage — durable JSON collections with atomic writes.
 * Small footprint, zero native deps, trivially backed up; the repository
 * pattern keeps a future Postgres/S3 swap behind one file.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "../config.js";

const NAME_RE = /^[a-z][a-z0-9-]*$/;

function fileFor(name) {
  if (!NAME_RE.test(name)) throw new Error(`Invalid collection name: ${name}`);
  return path.join(config.dataDir, `${name}.json`);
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
  const rows = readCollection(name);
  rows.push(row);
  writeCollection(name, rows);
  return row;
}

export function updateRow(name, id, patch) {
  const rows = readCollection(name);
  const idx = rows.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  rows[idx] = { ...rows[idx], ...patch, updatedAt: new Date().toISOString() };
  writeCollection(name, rows);
  return rows[idx];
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
