/**
 * Rate limiting — in-process token bucket per client IP and route family.
 * Cheap, predictable, and dependency-free; the bucket refills continuously.
 */
const buckets = new Map();
const SWEEP_INTERVAL_MS = 60_000;

const sweeper = setInterval(() => {
  const cutoff = Date.now() - 10 * 60_000;
  for (const [key, bucket] of buckets) {
    if (bucket.last < cutoff) buckets.delete(key);
  }
}, SWEEP_INTERVAL_MS);
sweeper.unref?.();

export function createRateLimiter({ name, capacity, refillPerSec, keyFn }) {
  return function rateLimit(req, res, next) {
    const key = `${name}:${keyFn ? keyFn(req) : req.ip ?? "unknown"}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { tokens: capacity, last: now };
      buckets.set(key, bucket);
    }
    bucket.tokens = Math.min(
      capacity,
      bucket.tokens + ((now - bucket.last) / 1000) * refillPerSec
    );
    bucket.last = now;

    bucket.tokens -= 1;

    res.setHeader("X-RateLimit-Limit", String(capacity));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, Math.floor(bucket.tokens))));

    if (bucket.tokens < 0) {
      // Re-credit the attempt — it was refused, not served.
      bucket.tokens += 1;
      res.setHeader("X-RateLimit-Remaining", "0");
      const retryAfter = Math.max(1, Math.ceil((1 - bucket.tokens) / refillPerSec));
      res.setHeader("Retry-After", String(retryAfter));
      res.status(429).json({
        error: "Too many requests — wait a moment and try again.",
      });
      return;
    }

    next();
  };
}

/** Test helper — clears all buckets. */
export function resetRateLimits() {
  buckets.clear();
}
