/** Health & readiness — availability layer probes for LBs and orchestrators. */
import { Router } from "express";
import fs from "node:fs";
import { config } from "../config.js";
import { readCollection } from "../db/store.js";

const router = Router();

/** Liveness — is the process up? Never touches storage (cheap, no cache). */
router.get("/health", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    status: "ok",
    version: config.version,
    env: config.env,
    uptimeSec: Math.round(process.uptime()),
    ts: Date.now(),
  });
});

/** Readiness — can it actually serve traffic (data dir writable, store readable)? */
router.get("/ready", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    fs.accessSync(config.dataDir, fs.constants.W_OK);
    readCollection("messages");
    res.json({ ready: true });
  } catch (err) {
    res.status(503).json({ ready: false, error: err.message });
  }
});

export default router;
