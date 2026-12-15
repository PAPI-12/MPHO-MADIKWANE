import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { reportClientError } from "./lib/report";
import { registerServiceWorker } from "./lib/sw";

// Global error tracking — uncaught errors and rejections are beaconed to the API.
window.addEventListener("error", (e) => {
  reportClientError("window", e.message);
});
window.addEventListener("unhandledrejection", (e) => {
  reportClientError("unhandledrejection", String(e.reason));
});

// Client-side cache layer for repeat visits / offline (registered after load,
// so it never competes with first paint).
registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
