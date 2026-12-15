/** Client error reporting — every crash is beaconed to the API for the logs layer. */

export function reportClientError(
  source: string,
  message: string,
  extra?: Record<string, string>
): void {
  try {
    const payload = JSON.stringify({
      source,
      message: message.slice(0, 500),
      page: location.pathname,
      ts: Date.now(),
      ...extra,
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(
        "/api/client-errors",
        new Blob([payload], { type: "application/json" })
      );
    } else {
      void fetch("/api/client-errors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    /* reporting must never throw */
  }
}
