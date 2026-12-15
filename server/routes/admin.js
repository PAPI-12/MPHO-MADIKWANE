/** Admin API — role-guarded reads over the row-level-secured repositories. */
import { Router } from "express";
import { requireRole } from "../middleware/auth.js";
import { listMessages, archiveMessage, backupMessages } from "../db/messages.js";
import { listClientErrors } from "../db/clientErrors.js";
import { log } from "../logger.js";

const router = Router();

router.get("/admin/messages", requireRole("admin"), (_req, res) => {
  const messages = listMessages({ role: "admin" }); // RLS: admin scope
  res.setHeader("Cache-Control", "no-store");
  res.json({ count: messages.length, messages });
});

router.delete("/admin/messages/:id", requireRole("admin"), (req, res) => {
  const row = archiveMessage(req.params.id);
  if (!row) {
    res.status(404).json({ error: "Message not found." });
    return;
  }
  log("info", "admin.message.archived", { id: req.id, messageId: row.id });
  res.json({ ok: true, message: row });
});

router.get("/admin/errors", requireRole("admin"), (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ errors: listClientErrors(100) });
});

router.post("/admin/backup", requireRole("admin"), (_req, res) => {
  const file = backupMessages();
  log("info", "admin.backup", { id: req.id, file });
  res.json({ ok: true, file: file ? file.split("/").pop() : null });
});

export default router;
