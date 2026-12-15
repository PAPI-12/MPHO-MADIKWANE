/*
 * Service worker — caching/CDN layer on the client.
 *  - Navigations: network-first, cached copy only when offline (availability).
 *  - Media (images/video/fonts): cache-first with background refresh — repeat
 *    visits and page switches render at 0.0s from local cache.
 *  - /api/* and app modules: always network (never serve stale APIs).
 */
const VERSION = "mm-v1";
const STATIC_CACHE = "mm-static-" + VERSION;
const MEDIA_RE = /\.(?:jpg|jpeg|png|webp|gif|svg|mp4|woff2?|ttf|otf)$/i;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("mm-") && k !== STATIC_CACHE)
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // APIs: network only

  // Document navigation — fresh when online, cached when offline.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          if (fresh.ok) {
            const cache = await caches.open(STATIC_CACHE);
            void cache.put("/", fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cache = await caches.open(STATIC_CACHE);
          return (
            (await cache.match("/")) ||
            (await cache.match("/index.html")) ||
            Response.error()
          );
        }
      })()
    );
    return;
  }

  // Media — serve from cache instantly, refresh in the background.
  if (MEDIA_RE.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const hit = await cache.match(req);
        if (hit) {
          void fetch(req)
            .then((res) => {
              if (res.ok) void cache.put(req, res.clone()).catch(() => {});
            })
            .catch(() => {});
          return hit;
        }
        const res = await fetch(req);
        if (res.ok) void cache.put(req, res.clone()).catch(() => {});
        return res;
      })()
    );
  }
});
