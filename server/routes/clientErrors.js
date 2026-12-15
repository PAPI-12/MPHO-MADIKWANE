/** Client error ingest — browser beacons from the ErrorBoundary and globals. */
import { Router } from "express";
import { config } from "../config.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { cleanText } from "../util/validate.js";
import { recordClientError } from "../db/clientErrors.js";

const router = Router();

const errorLimiter = createRateLimiter({
  name: "client-errors",
  ...config.rateLimits.clientErrors,
});

router.post("/client-errors", errorLimiter, (req, res) => {
  const body = req.body ?? {};
  recordClientError({
    source: cleanText(body.source, 40) || "unknown",
    message: cleanText(body.message, 500),
    page: cleanText(body.page, 200),
    componentStack: cleanText(body.componentStack, 500),
    ua: cleanText(req.headers["user-agent"], 200),
  });
  res.status(202).json({ ok: true });
});

export default router;
