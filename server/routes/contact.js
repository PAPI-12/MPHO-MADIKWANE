/** Public contact endpoint — validated, honeypotted, rate-limited, stored. */
import { Router } from "express";
import { config } from "../config.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { cleanText, isEmail } from "../util/validate.js";
import { createMessage } from "../db/messages.js";
import { log } from "../logger.js";

const router = Router();

const contactLimiter = createRateLimiter({
  name: "contact",
  ...config.rateLimits.contact,
});

router.post("/contact", contactLimiter, (req, res) => {
  const body = req.body ?? {};
  const { name, email, message, company } = body;

  // Honeypot — bots fill the hidden field; humans never see it. Pretend success.
  if (typeof company === "string" && company.trim() !== "") {
    log("info", "contact.honeypot", { id: req.id });
    res.status(201).json({ ok: true });
    return;
  }

  const cleanName = cleanText(name, 120);
  const cleanEmail = cleanText(email, 200);
  const cleanMessage = cleanText(message, 4000);

  if (!cleanName || !cleanEmail || !cleanMessage) {
    res.status(400).json({ error: "Name, email and message are required." });
    return;
  }
  if (!isEmail(cleanEmail)) {
    res.status(400).json({ error: "A valid email address is required." });
    return;
  }

  const row = createMessage(
    { name: cleanName, email: cleanEmail, message: cleanMessage },
    { ip: req.ip, userAgent: req.headers["user-agent"] }
  );
  log("info", "contact.received", { id: req.id, messageId: row.id });
  res.status(201).json({ ok: true, id: row.id });
});

export default router;
