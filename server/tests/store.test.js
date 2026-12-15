import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Isolate storage in a temp dir BEFORE the config module loads.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mm-store-"));

const { readCollection, writeCollection, insertRow, updateRow, backupCollection } =
  await import("../db/store.js");
const messages = await import("../db/messages.js");

test("collections start empty", () => {
  assert.deepEqual(readCollection("things"), []);
});

test("insert + read round-trips", () => {
  insertRow("things", { id: "1", v: "a" });
  insertRow("things", { id: "2", v: "b" });
  const rows = readCollection("things");
  assert.equal(rows.length, 2);
  assert.equal(rows[1].v, "b");
});

test("updateRow patches in place", () => {
  const updated = updateRow("things", "1", { v: "z" });
  assert.equal(updated.v, "z");
  assert.equal(readCollection("things").find((r) => r.id === "1").v, "z");
});

test("writes are atomic (no temp files left behind)", () => {
  writeCollection("things", [{ id: "9" }]);
  const leftovers = fs
    .readdirSync(process.env.DATA_DIR)
    .filter((f) => f.includes(".tmp"));
  assert.deepEqual(leftovers, []);
});

test("invalid collection names are rejected", () => {
  assert.throws(() => readCollection("../escape"));
});

test("backupCollection creates a prunable timestamped copy", () => {
  const file = backupCollection("things");
  assert.ok(file && fs.existsSync(file));
  assert.ok(path.basename(file).startsWith("things-"));
});

test("RLS: anonymous sees nothing, owner sees own rows, admin sees all", () => {
  messages.createMessage(
    { name: "A", email: "a@b.co", message: "hello" },
    { ip: "1.2.3.4" }
  );

  assert.equal(messages.listMessages(null).length, 0);
  assert.equal(messages.listMessages({ sub: "someone-else", role: null }).length, 0);
  assert.equal(messages.listMessages({ role: "admin" }).length, 1);
  assert.equal(messages.listMessages({ sub: "public", role: null }).length, 1);
});
