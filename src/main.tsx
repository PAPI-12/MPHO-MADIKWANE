import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { reportClientError } from "./lib/report";
import { registerServiceWorker } from "./lib/sw";
import { warmVideosOnIdle } from "./lib/media";

// Global error tracking — uncaught errors and rejections are beaconed to the API.
window.addEventListener("error", (e) => {
  reportClientError("window", e.message);
});
window.addEventListener("unhandledrejection", (e) => {
  reportClientError("unhandledrejection", String(e.reason));
});

// Hero videos warm into cache right after first paint → they start at 0.0s.
warmVideosOnIdle();

// Client-side cache layer for repeat visits / offline.
registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
