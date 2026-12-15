/** Client error store — bounded collection feeding the error-tracking layer. */
import crypto from "node:crypto";
import { readCollection, writeCollection } from "./store.js";

const COLLECTION = "client-errors";
const MAX_ROWS = 1000;

export function recordClientError(entry) {
  const rows = readCollection(COLLECTION);
  rows.push({
    id: crypto.randomUUID(),
    ts: new Date().toISOString(),
    ...entry,
  });
  // Keep only the most recent rows — errors are diagnostics, not archives.
  writeCollection(COLLECTION, rows.slice(-MAX_ROWS));
}

export function listClientErrors(limit = 100) {
  return readCollection(COLLECTION).slice(-limit).reverse();
}
