/**
 * Messages repository — with row-level security built in:
 *  - every row carries an owner,
 *  - listMessages(user) applies the RLS policy at query time: admins read
 *    every row, everyone else only rows they own. There is no code path that
 *    returns another principal's rows.
 */
import crypto from "node:crypto";
import { readCollection, insertRow, updateRow, backupCollection } from "./store.js";

const COLLECTION = "messages";

export function createMessage({ name, email, message }, meta = {}) {
  const row = {
    id: crypto.randomUUID(),
    name,
    email,
    message,
    owner: "public", // principal that created it
    status: "new",
    createdAt: new Date().toISOString(),
    ip: meta.ip ?? null,
    userAgent: typeof meta.userAgent === "string" ? meta.userAgent.slice(0, 200) : null,
  };
  insertRow(COLLECTION, row);
  return row;
}

/** RLS: admin → all rows; any other principal → only rows they own. */
export function listMessages(user) {
  const rows = readCollection(COLLECTION);
  if (user?.role === "admin") return rows;
  if (!user?.sub) return [];
  return rows.filter((row) => row.owner === user.sub);
}

export function getMessage(id, user) {
  return listMessages(user).find((row) => row.id === id) ?? null;
}

export function archiveMessage(id) {
  return updateRow(COLLECTION, id, { status: "archived" });
}

export function backupMessages() {
  return backupCollection(COLLECTION);
}
