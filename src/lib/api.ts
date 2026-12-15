/** Tiny typed fetch wrapper for the site API (same-origin, JSON, timeout). */

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiPost<T = unknown>(
  path: string,
  body: unknown,
  timeoutMs = 10000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      throw new ApiError(
        data.error ?? `Request failed (${res.status})`,
        res.status
      );
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("Request timed out — please try again.", 0);
    }
    throw new ApiError("Network unreachable — please try again.", 0);
  } finally {
    window.clearTimeout(timer);
  }
}
