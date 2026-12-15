/** Client error store — bounded collection feeding the error-tracking layer. */
import crypto from "node:crypto";
import { readCollection, mutateCollection } from "./store.js";

const COLLECTION = "client-errors";
const MAX_ROWS = 1000;

export function recordClientError(entry) {
  const row = {
    id: crypto.randomUUID(),
    ts: new Date().toISOString(),
    ...entry,
  };
  // Locked read-modify-write — concurrent beacons from multiple replicas
  // queue on the collection lock instead of clobbering each other.
  mutateCollection(COLLECTION, (rows) => [...rows, row].slice(-MAX_ROWS));
  return row;
}

export function listClientErrors(limit = 100) {
  return readCollection(COLLECTION).slice(-limit).reverse();
}
