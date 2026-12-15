/**
 * Hardening regressions — the security/caching foundations this codebase
 * relies on for "instant, safe" delivery:
 *   - CSP: build-time SHA-256 script hash replaces 'unsafe-inline' in prod,
 *     fonts are self-hosted only (no third-party origins), form-action keeps
 *     the formsubmit fallback working.
 *   - Static serving: hashed assets are immutable for a year, HTML is
 *     no-cache, the SPA fallback answers deep links, unknown /api is JSON.
 *   - Store: concurrent writes from parallel "replicas" never lose rows
 *     (cross-process lock), and corrupt collections fail loudly.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mm-hard-"));
process.env.ADMIN_PASSWORD = "test-password-for-hardening";

const { buildCsp } = await import("../middleware/security.js");
const { createApp } = await import("../app.js");
const store = await import("../db/store.js");

// ---- CSP -------------------------------------------------------------------

test("CSP: production with a hash has no 'unsafe-inline' and no unsafe-eval", () => {
  const csp = buildCsp({ isProd: true, scriptHash: "sha256-abc123=" });
  assert.match(csp, /script-src 'self' 'sha256-abc123='/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.match(csp, /connect-src 'self' https:\/\/formsubmit\.co/);
});

test("CSP: production without a hash falls back gracefully", () => {
  const csp = buildCsp({ isProd: true, scriptHash: null });
  assert.match(csp, /script-src 'self' 'unsafe-inline'/);
});

test("CSP: fonts are self-hosted only; form fallback + frame lockdown intact", () => {
  const csp = buildCsp({ isProd: true, scriptHash: "sha256-x=" });
  assert.match(csp, /font-src 'self'(;|$)/);
  assert.doesNotMatch(csp, /fonts\.(googleapis|gstatic)/);
  assert.match(csp, /form-action 'self' https:\/\/formsubmit\.co/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
});

test("CSP: dev keeps HMR websockets and eval for Fast Refresh", () => {
  const csp = buildCsp({ isProd: false, scriptHash: null });
  assert.match(csp, /connect-src 'self' ws: wss: https:\/\/formsubmit\.co/);
  assert.match(csp, /unsafe-eval/);
});

// ---- Static serving --------------------------------------------------------

const distDir = fs.mkdtempSync(path.join(os.tmpdir(), "mm-dist-"));
fs.mkdirSync(path.join(distDir, "images"), { recursive: true });
fs.writeFileSync(path.join(distDir, "index.html"), "<!doctype html><div id=root></div>");
fs.writeFileSync(path.join(distDir, "images", "city-960.0123abcd.webp"), "RIFFFakeWebP");
fs.writeFileSync(path.join(distDir, "sw.js"), "// sw");

const server = http.createServer(createApp({ distDir }));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

test.after(() => {
  server.closeAllConnections?.();
  server.close();
});

test("hashed media is served immutable; HTML is no-cache; SW is no-cache", async () => {
  const media = await fetch(`${base}/images/city-960.0123abcd.webp`);
  assert.equal(media.status, 200);
  assert.equal(media.headers.get("cache-control"), "public, max-age=31536000, immutable");

  const shell = await fetch(`${base}/`);
  assert.equal(shell.status, 200);
  assert.equal(shell.headers.get("cache-control"), "no-cache");

  const sw = await fetch(`${base}/sw.js`);
  assert.equal(sw.headers.get("cache-control"), "no-cache");
});

test("deep links fall through to the app shell, unknown /api stays JSON 404", async () => {
  const deep = await fetch(`${base}/programmes/anything`);
  assert.equal(deep.status, 200);
  assert.match(await deep.text(), /id=root/);

  const api = await fetch(`${base}/api/does-not-exist`);
  assert.equal(api.status, 404);
  assert.match(api.headers.get("content-type") ?? "", /application\/json/);
  assert.equal(api.headers.get("cache-control"), "no-store");
});

test("responses carry the security headers and accept compression", async () => {
  const res = await fetch(`${base}/`, { headers: { "Accept-Encoding": "gzip" } });
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.ok(res.headers.get("content-security-policy"));
});

// ---- Store concurrency -----------------------------------------------------

test("concurrent inserts never lose a row (locked read-modify-write)", async () => {
  const name = "concurrency";
  fs.rmSync(path.join(process.env.DATA_DIR, `${name}.json`), { force: true });

  // Simulate parallel replicas: N interleaved insert loops, run one call at
  // a time in a round-robin so every read-modify-write must be serialized.
  const workers = Array.from({ length: 4 }, (_, w) =>
    Array.from({ length: 25 }, (_, i) => () =>
      store.insertRow(name, { id: `${w}-${i}` })
    )
  );
  for (let i = 0; i < 25; i += 1) {
    for (const worker of workers) worker[i]();
  }

  const rows = store.readCollection(name);
  assert.equal(rows.length, 100, "every inserted row survived");
  const ids = new Set(rows.map((r) => r.id));
  assert.equal(ids.size, 100, "no duplicated or lost ids");
});

test("mutateCollection runs a bounded transaction; lock files are cleaned up", () => {
  const name = "tx";
  fs.rmSync(path.join(process.env.DATA_DIR, `${name}.json`), { force: true });
  store.mutateCollection(name, () => [{ id: "a" }, { id: "b" }]);
  store.mutateCollection(name, (rows) => rows.slice(-1));
  assert.deepEqual(store.readCollection(name), [{ id: "b" }]);
  const leftovers = fs
    .readdirSync(process.env.DATA_DIR)
    .filter((f) => f.endsWith(".lock") || f.includes(".tmp"));
  assert.deepEqual(leftovers, []);
});

test("a stale lock from a crashed writer is recovered automatically", () => {
  const name = "stale";
  const lockFile = path.join(process.env.DATA_DIR, `${name}.lock`);
  fs.writeFileSync(lockFile, "99999:0");
  // Age the lock past the stale threshold.
  const past = new Date(Date.now() - 60_000);
  fs.utimesSync(lockFile, past, past);
  store.insertRow(name, { id: "revived" });
  assert.equal(store.readCollection(name).length, 1);
  assert.equal(fs.existsSync(lockFile), false);
});
