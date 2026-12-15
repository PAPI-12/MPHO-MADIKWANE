/**
 * Media warming — the reason videos start at 0.0s.
 *
 * Hero videos are several MB; if the browser only starts downloading them when
 * the <video> element mounts, the viewer stares at the static poster first.
 * We therefore pull the bytes into the HTTP cache in the background:
 *   1. as soon as the app is idle (a few hundred ms after first paint), and
 *   2. the moment a nav link is hovered/focused (About, Programmes, …).
 * By the time the page mounts, the video is local — playback starts on frame one.
 */

const warmed = new Set<string>();

/** Force a full download of a video into the browser cache (idempotent). */
export function warmVideo(url: string): void {
  if (warmed.has(url)) return;
  warmed.add(url);
  try {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "video";
    link.type = "video/mp4";
    link.href = url;
    document.head.appendChild(link);

    // A detached <video preload="auto"> is universally honoured (unlike
    // `as=video` preloads in some browsers) and shares its cache entry with
    // the real element rendered later.
    const v = document.createElement("video");
    v.preload = "auto";
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.src = url;
    v.style.cssText =
      "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
    document.body.appendChild(v);
    v.load();
  } catch {
    /* warming is best-effort — never break the page for it */
  }
}

/** Warm an image into the cache at low priority (idempotent). */
export function warmImage(url: string): void {
  if (warmed.has(url)) return;
  warmed.add(url);
  try {
    const img = new Image();
    img.fetchPriority = "low";
    img.src = url;
  } catch {
    /* ignore */
  }
}

/** Per-route hero assets — warmed on nav hover/focus so navigation paints instantly. */
export const ROUTE_HEROES: Record<string, string[]> = {
  "/": ["/images/leader.jpg"],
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

let warmedAtBoot = false;

/** Called once the shell has painted: warm the two hero videos in the background. */
export function warmVideosOnIdle(): void {
  if (warmedAtBoot) return;
  warmedAtBoot = true;
  const run = () => {
    warmVideo("/images/about-hero.mp4");
    warmVideo("/images/programs-hero.mp4");
  };
  // Give first paint absolute priority, then start pulling video bytes.
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => setTimeout(run, 200), { timeout: 1500 });
  } else {
    setTimeout(run, 600);
  }
}
