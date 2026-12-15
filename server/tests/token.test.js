import test from "node:test";
import assert from "node:assert/strict";
import { sign, verify, safeEqual, parseCookies } from "../util/token.js";

const SECRET = "unit-test-secret-value-1234567890";

test("sign + verify round-trips a payload", () => {
  const token = sign({ sub: "admin", role: "admin" }, SECRET, 60_000);
  const payload = verify(token, SECRET);
  assert.equal(payload.sub, "admin");
  assert.equal(payload.role, "admin");
});

test("tampered signature is rejected", () => {
  const token = sign({ sub: "admin" }, SECRET, 60_000);
  const [body] = token.split(".");
  assert.equal(verify(`${body}.forgedsigforgedsig000000000000`, SECRET), null);
});

test("wrong secret is rejected", () => {
  const token = sign({ sub: "admin" }, SECRET, 60_000);
  assert.equal(verify(token, "another-secret-another-secret!!"), null);
});

test("expired token is rejected", () => {
  const token = sign({ sub: "admin" }, SECRET, -1000);
  assert.equal(verify(token, SECRET), null);
});

test("garbage tokens never throw", () => {
  for (const t of ["", "a", "a.b.c", null, undefined, 42]) {
    assert.equal(verify(t, SECRET), null);
  }
});

test("safeEqual compares without throwing", () => {
  assert.equal(safeEqual("hunter2", "hunter2"), true);
  assert.equal(safeEqual("hunter2", "hunter3"), false);
  assert.equal(safeEqual("short", "much-longer-value"), false);
});

test("parseCookies parses a cookie header", () => {
  const jar = parseCookies("mm_session=abc.def; other=1");
  assert.equal(jar.mm_session, "abc.def");
  assert.equal(jar.other, "1");
  assert.deepEqual(parseCookies(undefined), {});
});
