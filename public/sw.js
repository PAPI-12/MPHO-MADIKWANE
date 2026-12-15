/*
 * Service worker — caching/CDN layer on the client.
 *
 *  - Navigations: network-first, cached copy only when offline (availability),
 *    and the fresh HTML is cached for instant repeat loads.
 *  - Content-hashed media/fonts (city-960.ab12cd34.webp, …): CACHE-FIRST with
 *    background refresh — never revalidated, because the URL changes when the
 *    bytes do. This is what makes repeat views and page switches 0.0s.
 *  - Unhashed media: stale-while-revalidate.
 *  - Range requests (video seeking) bypass the cache: the Cache API answers
 *    full-body 200s only, so caching a 206 would break scrubbing.
 *  - /api/*: always network — never serve stale APIs.
 */
const VERSION = "mm-v2";
const STATIC_CACHE = "mm-static-" + VERSION;
const MEDIA_RE = /\.(?:jpg|jpeg|png|webp|gif|svg|mp4|woff2?|ttf|otf)$/i;
const HASHED_RE = /\.[0-9a-f]{8}\.[a-z0-9]+$/i;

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

  // Video byte-ranges (seeking): let the browser's own HTTP cache handle it.
  if (req.headers.has("range")) return;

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

  if (MEDIA_RE.test(url.pathname)) {
    // Content-hashed → immutable cache-first (no revalidation needed).
    if (HASHED_RE.test(url.pathname)) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(STATIC_CACHE);
          const hit = await cache.match(req);
          if (hit) return hit;
          const res = await fetch(req);
          if (res.ok) void cache.put(req, res.clone()).catch(() => {});
          return res;
        })()
      );
      return;
    }

    // Unhashed media → stale-while-revalidate.
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const hit = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res.ok) void cache.put(req, res.clone()).catch(() => {});
            return res;
          })
          .catch(() => null);
        return hit || (await network) || Response.error();
      })()
    );
  }
});
