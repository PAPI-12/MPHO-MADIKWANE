/**
 * Media warming — makes navigation paint instantly without hogging the pipe.
 *
 * Hero photos of other routes are warmed ON NAV HOVER/FOCUS only (a pointer
 * that rests on a link is a clear signal of intent). Hero videos are NOT
 * pre-downloaded on boot any more: they are ~0.6 MB of hashed, faststart MP4
 * that stream on demand, and warming them eagerly delayed the first
 * interaction on slower connections.
 */
import { PHOTOS, VIDEOS } from "../data/media";

const warmed = new Set<string>();

function warm(url: string, as: "image" | "video", priority: "low" | "auto"): void {
  if (warmed.has(url)) return;
  warmed.add(url);
  try {
    if (as === "video") {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.muted = true;
      v.playsInline = true;
      v.src = url;
    } else {
      const img = new Image();
      img.fetchPriority = priority;
      img.decoding = "async";
      img.src = url;
    }
  } catch {
    /* warming is best-effort — never break the page for it */
  }
}

/** Warm an image into the cache at low priority (idempotent). */
export function warmImage(key: string): void {
  const entry = PHOTOS[key];
  warm(entry?.src ?? key, "image", "low");
}

/** Warm a video's metadata into the cache (idempotent). */
export function warmVideo(key: string): void {
  const entry = VIDEOS[key];
  warm(entry?.src ?? key, "video", "low");
}

/** Per-route hero assets — warmed on nav hover/focus so navigation paints instantly. */
export const ROUTE_HEROES: Record<string, string[]> = {
  "/": ["/images/gen-social.jpg"],
  "/about": ["/images/about-hero.jpg", "/images/about-hero.mp4"],
  "/programmes": ["/images/home-hero-b.jpg", "/images/programs-hero.mp4"],
  "/impact": ["/images/research.jpg"],
  "/partners": ["/images/city.jpg"],
  "/contact": ["/images/hero.jpg"],
};

export function warmRoute(pathname: string): void {
  for (const url of ROUTE_HEROES[pathname] ?? []) {
    if (url.endsWith(".mp4")) warmVideo(url);
    else warmImage(url);
  }
}
