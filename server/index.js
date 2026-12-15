/**
 * Server entry — binds the port, logs startup, and shuts down gracefully
 * (availability: in-flight requests drain before the process exits).
 */
import http from "node:http";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { log } from "./logger.js";

const app = createApp();
const server = http.createServer(app);

// Keep-alive tuned for proxies (nginx default is 60s).
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

server.listen(config.port, "0.0.0.0", () => {
  log("info", "server.started", {
    port: config.port,
    env: config.env,
    version: config.version,
    trustProxy: config.trustProxy,
    pid: process.pid,
  });
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log("info", "server.shutdown", { signal });

  server.close(() => {
    log("info", "server.closed", {});
    process.exit(0);
  });
  // Hard deadline — never hang a deploy.
  setTimeout(() => {
    log("warn", "server.forced-exit", {});
    process.exit(0);
  }, 8_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// Last-resort guards — the process must not die silently.
process.on("uncaughtException", (err) => {
  log("error", "uncaughtException", { err: err?.message, stack: err?.stack });
});
process.on("unhandledRejection", (reason) => {
  log("error", "unhandledRejection", { reason: String(reason) });
});
