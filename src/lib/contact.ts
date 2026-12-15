/**
 * Contact delivery — makes "Send message" work everywhere the site is hosted.
 *
 * Two deliveries run in parallel when a visitor presses Send:
 *
 * 1. Same-origin API (`POST /api/contact`) — used when the Node server is
 *    running (npm start, Docker) or the Vite proxy has the API up: the message
 *    is validated, rate-limited and stored (readable at /api/admin/messages).
 *    On a static host (e.g. Vercel) there is no API — that attempt just fails
 *    fast and is ignored.
 *
 * 2. Browser email relay (FormSubmit AJAX) — works on any host, including
 *    static ones and the preview: the visitor's browser posts the message
 *    straight to formsubmit.co, which emails it to CONTACT_EMAIL. The very
 *    first submission triggers a one-time activation email to the inbox;
 *    FormSubmit holds submissions and delivers them once activated.
 *
 * 3. `buildMailto` — a prefilled email draft link that is always on the page
 *    as the final fallback, so a message can never be lost.
 */

export const CONTACT_EMAIL = "MPHOMADIKWANESDMZ@GMAIL.COM";
// Canonical (lowercase) inbox for the relay — matches what the site displays.
const RELAY_EMAIL = "mphomadikwanesdmz@gmail.com";
const RELAY_URL = `https://formsubmit.co/ajax/${RELAY_EMAIL}`;

export type ContactPayload = {
  name: string;
  email: string;
  message: string;
  company?: string;
};

export type ContactResult =
  | { status: "sent"; emailed: boolean }
  | { status: "pending-activation" }
  | { status: "invalid"; message: string }
  | { status: "rate" }
  | { status: "failed" };

/** An attempt either yields a result, or tells us this channel isn't available. */
type Attempt<T> = T | "unavailable";

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function tryApi(payload: ContactPayload): Promise<
  Attempt<
    | { status: "sent"; emailed: false }
    | { status: "rate" }
    | { status: "invalid"; message: string }
  >
> {
  try {
    const res = await fetchWithTimeout(
      "/api/contact",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        credentials: "same-origin",
      },
      10000
    );

    if (res.status === 429) return { status: "rate" };

    const contentType = res.headers.get("content-type") ?? "";
    const data = contentType.includes("application/json")
      ? ((await res.json().catch(() => null)) as
          | { ok?: boolean; error?: string }
          | null)
      : null;

    if (res.ok && data?.ok === true) {
      return { status: "sent", emailed: false };
    }
    if (res.status === 400 && data?.error) {
      return { status: "invalid", message: data.error };
    }
    // 404 / 405 / 5xx / HTML fallback / empty body → no API on this host.
    return "unavailable";
  } catch {
    return "unavailable";
  }
}

async function tryRelay(
  payload: ContactPayload
): Promise<Attempt<{ status: "sent"; emailed: true } | { status: "pending-activation" }>> {
  try {
    // Form-encoded body + Accept: application/json is a CORS "simple request"
    // (no preflight), which is what FormSubmit's AJAX endpoint expects.
    const form = new URLSearchParams();
    form.set("name", payload.name);
    form.set("email", payload.email);
    form.set("message", payload.message);
    form.set("_subject", `New website message — ${payload.name}`);
    form.set("_template", "table");
    form.set("_captcha", "false");
    if (typeof location !== "undefined" && location.href) {
      form.set("_url", location.href);
    }

    const res = await fetchWithTimeout(
      RELAY_URL,
      {
        method: "POST",
        headers: { Accept: "application/json" },
        body: form,
        credentials: "omit",
      },
      15000
    );

    const contentType = res.headers.get("content-type") ?? "";
    const data = contentType.includes("json")
      ? ((await res.json().catch(() => null)) as
          | { success?: boolean | string; message?: string }
          | null)
      : null;
    if (!data) return "unavailable";

    if (data.success === true || String(data.success).toLowerCase() === "true") {
      return { status: "sent", emailed: true };
    }
    if (/activ/i.test(String(data.message ?? ""))) {
      return { status: "pending-activation" };
    }
    return "unavailable";
  } catch {
    return "unavailable";
  }
}

export async function deliverContactMessage(
  payload: ContactPayload
): Promise<ContactResult> {
  // Honeypot: bots fill the hidden field, humans never see it. Pretend success.
  if (payload.company && payload.company.trim() !== "") {
    return { status: "sent", emailed: false };
  }

  const [api, relay] = await Promise.all([tryApi(payload), tryRelay(payload)]);

  // 1. The email relay reached the inbox — delivered (even if the API was
  //    rate-limited or absent, as on static hosts).
  if (relay !== "unavailable" && relay.status === "sent") return relay;

  // 2. The API validated + stored it — the message is safe.
  if (api !== "unavailable" && api.status === "sent") return api;

  // 3. The API rejected the payload (our own validation message).
  if (api !== "unavailable" && api.status === "invalid") return api;

  // 4. Relay is waiting on the one-time inbox activation.
  if (relay !== "unavailable") return relay;

  // 5. Only the API answered — rate limited.
  if (api !== "unavailable") return api;

  return { status: "failed" };
}

/** Prefilled email draft — the last-resort delivery path (and always available). */
export function buildMailto(payload: {
  name?: string;
  email?: string;
  message?: string;
}): string {
  const name = payload.name?.trim() ?? "";
  const email = payload.email?.trim() ?? "";
  const raw = payload.message?.trim() ?? "";
  // mailto: URLs have practical length limits in mail clients — clip politely.
  const message = raw.length > 1800 ? `${raw.slice(0, 1800)}…` : raw;
  const subject = name ? `Website enquiry — ${name}` : "Website enquiry";
  const body = [
    message,
    "",
    name ? `— ${name}` : "",
    email ? `Reply to: ${email}` : "",
  ]
    .join("\n")
    .trim();
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}
