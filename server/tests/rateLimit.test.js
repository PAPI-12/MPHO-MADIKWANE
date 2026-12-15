import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../middleware/rateLimit.js";

function mockRes() {
  const res = { headers: {}, statusCode: null, body: null };
  res.setHeader = (k, v) => {
    res.headers[k] = v;
  };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    res.body = obj;
    return res;
  };
  return res;
}

function run(limiter, ip) {
  const req = { ip };
  const res = mockRes();
  let passed = false;
  limiter(req, res, () => {
    passed = true;
  });
  return { passed, res };
}

test("allows up to capacity, then blocks with 429", () => {
  const limiter = createRateLimiter({ name: "t1", capacity: 3, refillPerSec: 0 });

  assert.equal(run(limiter, "1.1.1.1").passed, true);
  assert.equal(run(limiter, "1.1.1.1").passed, true);
  assert.equal(run(limiter, "1.1.1.1").passed, true);

  const blocked = run(limiter, "1.1.1.1");
  assert.equal(blocked.passed, false);
  assert.equal(blocked.res.statusCode, 429);
  assert.ok(blocked.res.body.error);
  assert.ok(blocked.res.headers["Retry-After"]);
});

test("keys are per-client", () => {
  const limiter = createRateLimiter({ name: "t2", capacity: 1, refillPerSec: 0 });
  assert.equal(run(limiter, "2.2.2.2").passed, true);
  assert.equal(run(limiter, "2.2.2.2").passed, false);
  assert.equal(run(limiter, "3.3.3.3").passed, true);
});

test("exposes rate-limit headers", () => {
  const limiter = createRateLimiter({ name: "t3", capacity: 10, refillPerSec: 1 });
  const { res } = run(limiter, "4.4.4.4");
  assert.equal(res.headers["X-RateLimit-Limit"], "10");
  assert.equal(res.headers["X-RateLimit-Remaining"], "9");
});
