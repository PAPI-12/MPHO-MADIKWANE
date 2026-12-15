import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";

// Isolate storage + credentials BEFORE app modules load.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mm-api-"));
process.env.ADMIN_PASSWORD = "correct-horse-battery";

const { createApp } = await import("../app.js");
const server = http.createServer(createApp());

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

async function post(urlPath, body, headers = {}) {
  const res = await fetch(`${base}${urlPath}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

test.after(() => {
  server.closeAllConnections?.();
  server.close();
});

test("GET /api/health is live, uncacheable, and hardened", async () => {
  const res = await fetch(`${base}/api/health`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.status, "ok");
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.ok(res.headers.get("content-security-policy"));
});

test("GET /api/ready reports readiness", async () => {
  const res = await fetch(`${base}/api/ready`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.ready, true);
});

test("POST /api/contact rejects invalid payloads", async () => {
  const empty = await post("/api/contact", {});
  assert.equal(empty.status, 400);
  const badEmail = await post("/api/contact", {
    name: "Test",
    email: "not-an-email",
    message: "hi",
  });
  assert.equal(badEmail.status, 400);
});

test("POST /api/contact accepts a valid message", async () => {
  const ok = await post("/api/contact", {
    name: "Thabo N",
    email: "thabo@example.com",
    message: "Partnership enquiry.",
  });
  assert.equal(ok.status, 201);
  assert.ok(ok.json.id);
});

test("honeypot submissions are faked-success but never stored", async () => {
  const res = await post("/api/contact", {
    name: "Bot",
    email: "bot@spam.io",
    message: "buy now",
    company: "SpamCo",
  });
  assert.equal(res.status, 201); // pretend success
  // Verify via admin listing below — count stays at 1 real message.
});

test("contact endpoint rate-limits after capacity", async () => {
  // capacity = 5 for this file's contact posts; 4 already consumed above.
  const lastAllowed = await post("/api/contact", {}); // burns the final token (400 — not stored)
  assert.equal(lastAllowed.status, 400);

  const blocked = await post("/api/contact", {});
  assert.equal(blocked.status, 429);
  assert.ok(blocked.res.headers.get("retry-after"));

  const stillBlocked = await post("/api/contact", {
    name: "T3",
    email: "t3@x.co",
    message: "m3",
  });
  assert.equal(stillBlocked.status, 429);
});

test("login: wrong password 401, right password sets session cookie", async () => {
  const bad = await post("/api/auth/login", { password: "wrong" });
  assert.equal(bad.status, 401);

  const good = await post("/api/auth/login", {
    password: "correct-horse-battery",
  });
  assert.equal(good.status, 200);
  assert.equal(good.json.role, "admin");
  const setCookie = good.res.headers.get("set-cookie");
  assert.ok(setCookie?.startsWith("mm_session="));
  assert.ok(setCookie.includes("HttpOnly"));
});

test("admin messages: 401 without session, 200 with it (RLS scope)", async () => {
  const anon = await fetch(`${base}/api/admin/messages`);
  assert.equal(anon.status, 401);

  const login = await post("/api/auth/login", {
    password: "correct-horse-battery",
  });
  const cookie = login.res.headers.get("set-cookie").split(";")[0];

  const authed = await fetch(`${base}/api/admin/messages`, {
    headers: { Cookie: cookie },
  });
  assert.equal(authed.status, 200);
  const body = await authed.json();
  assert.equal(body.count, 1); // only the real message — honeypot not stored

  // Soft-delete (archive) a message
  const del = await fetch(`${base}/api/admin/messages/${body.messages[0].id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });
  assert.equal(del.status, 200);

  // Session endpoint reports the role
  const session = await fetch(`${base}/api/auth/session`, {
    headers: { Cookie: cookie },
  });
  assert.equal((await session.json()).role, "admin");
});

test("POST /api/client-errors accepts beacons", async () => {
  const res = await post("/api/client-errors", {
    source: "test",
    message: "boom",
    page: "/",
  });
  assert.equal(res.status, 202);
});

test("unknown API routes return JSON 404, not HTML", async () => {
  const res = await fetch(`${base}/api/nope`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.ok(body.error);
});
