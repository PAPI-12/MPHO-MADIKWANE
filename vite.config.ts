import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin, type Connect } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Mounts the real backend (`server/app.js` — /api/contact, /api/health, auth,
 * admin, …) inside the Vite dev AND preview servers.
 *
 * Why: "Send message" posts to /api/contact. When only `npm run dev` (or
 * `vite preview`) is running there is no separate backend process on :3001, so
 * the proxy would 500 and the message would be lost. With this plugin a single
 * command runs the full site + API — same-origin, no extra terminal.
 */
function inProcessApi(): Plugin {
  let handlerPromise: Promise<Connect.NextHandleFunction> | null = null;

  async function loadHandler(): Promise<Connect.NextHandleFunction> {
    if (!handlerPromise) {
      handlerPromise = (async () => {
        const entry = pathToFileURL(
          path.resolve(__dirname, "server/app.js")
        ).href;
        const mod = (await import(/* @vite-ignore */ entry)) as {
          createApiApp?: () => unknown;
        };
        if (typeof mod.createApiApp !== "function") {
          throw new Error("server/app.js does not export createApiApp()");
        }
        return mod.createApiApp() as Connect.NextHandleFunction;
      })();
    }
    return handlerPromise;
  }

  // Connect strips the "/api" mount prefix from req.url before calling us —
  // which is exactly what the Express API app expects (its routers sit at /).
  const mount: Connect.NextHandleFunction = (req, res, next) => {
    loadHandler()
      .then((api) => api(req, res, next))
      .catch((err) => {
        // Degrade cleanly: never crash the dev server because of the API.
        // The browser still has the email relay + mailto fallbacks.
        console.error("[api] in-process backend failed to load:", err);
        next();
      });
  };

  return {
    name: "mm-in-process-api",
    configureServer(server) {
      // Registered before Vite's proxy middleware, so /api is always served.
      server.middlewares.use("/api", mount);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api", mount);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), inProcessApi()],
  server: {
    host: "0.0.0.0",
    allowedHosts: true,
    // Same-origin in the browser: /api is handled in-process by the plugin
    // above; the proxy remains as a fallback if that route is skipped.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: false,
        xfwd: true, // forward client IP so rate limiting stays per-visitor
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
