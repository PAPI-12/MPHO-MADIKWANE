/**
 * Contact delivery — makes "Send message" work everywhere the site is hosted.
 *
 * Two deliveries run in parallel when a visitor presses Send:
 *
 * 1. Same-origin API (`POST /api/contact`) — used when the Node server is
 *    running (npm start, Docker) or the Vite dev/preview server is running
 *    (which mounts the same API in-process): the message is validated,
 *    rate-limited and stored (readable at /api/admin/messages).
 *    On a static host (e.g. Vercel) there is no API — that attempt just fails
 *    fast and is ignored.
 *
 * 2. Browser email relay (FormSubmit AJAX) — works on any host, including
 *    static ones and the preview: the visitor's browser posts the message
 *    straight to formsubmit.co, which emails it to CONTACT_EMAIL. The very
 *    first submission triggers a one-time activation email to the inbox;
 *    FormSubmit holds submissions and delivers them once activated.
 *
 *    Two FormSubmit quirks are handled here explicitly:
 *    - the AJAX endpoint answers with a JSON *body* even though the
 *      `Content-Type` header says `text/html` — so the body is parsed
 *      regardless of the header, never gated on `application/json`;
 *    - `success` is a *string* (`"true"` / `"false"`) — a refusal is HTTP 200
 *      with `success: "false"`, which is truthy in JS, so only literal
 *      `true` / `"true"` counts as delivered.
 *
 * 3. `buildMailto` + `submitWebForm` + `formatMessage` — fallbacks that are
 *    always available on the page, so a message can never be lost.
 */
import { reportClientError } from "./report";

export const CONTACT_EMAIL = "MPHOMADIKWANESDMZ@GMAIL.COM";
// Canonical (lowercase) inbox for the relay — matches what the site displays.
const RELAY_EMAIL = "mphomadikwanesdmz@gmail.com";
const RELAY_URL = `https://formsubmit.co/ajax/${RELAY_EMAIL}`;
// Native (non-AJAX) endpoint — used for the no-CORS "Send via web form" path.
const RELAY_FORM_URL = `https://formsubmit.co/${RELAY_EMAIL}`;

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

/**
 * Read a reply body as JSON *without* trusting the Content-Type header.
 * FormSubmit labels its JSON reply `text/html`; some proxies strip the header
 * entirely. Parsing the text and trying JSON handles every case.
 */
export async function readJsonBody(
  res: Response
): Promise<Record<string, unknown> | null> {
  let text = "";
  try {
    text = await res.text();
  } catch {
    return null;
  }
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

type RelayReply =
  | { status: "sent" }
  | { status: "pending-activation" }
  | "unavailable";

/** Classify a FormSubmit AJAX reply body. Exported for regression tests. */
export function classifyRelayReply(
  body: Record<string, unknown> | null
): RelayReply {
  if (!body) return "unavailable";

  const success = body.success;
  const message = typeof body.message === "string" ? body.message : "";

  // Delivered — only literal true / "true" counts ("false" is truthy in JS).
  if (success === true || success === "true") {
    return { status: "sent" };
  }

  // Refused. The first-ever post to a new inbox gets an activation notice
  // (spelling varies: "actived"/"activated") — that is queued, not lost.
  if (/activ/i.test(message)) {
    return { status: "pending-activation" };
  }

  // Some relays answer a success with only a message and no flag.
  if (success === undefined && /submitted successfully/i.test(message)) {
    return { status: "sent" };
  }

  return "unavailable";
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

    const data = await readJsonBody(res);

    if (res.ok && data?.ok === true) {
      return { status: "sent", emailed: false };
    }
    if (res.status === 400 && typeof data?.error === "string") {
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
): Promise<
  Attempt<{ status: "sent"; emailed: true } | { status: "pending-activation" }>
> {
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
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form,
        credentials: "omit",
      },
      15000
    );

    // FormSubmit refuses with HTTP 200 too — the body decides, not the status.
    const reply = classifyRelayReply(await readJsonBody(res));
    if (reply === "unavailable") return "unavailable";
    if (reply.status === "sent") return { status: "sent", emailed: true };
    return reply;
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

  // Both automatic channels are blocked — leave a trace for diagnostics and
  // let the page offer the manual fallbacks (draft, copy, native web form).
  reportClientError(
    "contact",
    `delivery failed: api=${api} relay=${relay}`
  );
  return { status: "failed" };
}

/** Prefilled email draft — a fallback that is always available. */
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
  const body = [message, "", name ? `— ${name}` : "", email ? `Reply to: ${email}` : ""]
    .join("\n")
    .trim();
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

/** Plain-text version of a message — used by "Copy message". */
export function formatMessage(payload: {
  name?: string;
  email?: string;
  message?: string;
}): string {
  const name = payload.name?.trim() ?? "";
  const email = payload.email?.trim() ?? "";
  const message = payload.message?.trim() ?? "";
  return [
    message,
    "",
    name ? `— ${name}` : "",
    email ? `Reply to: ${email}` : "",
  ]
    .join("\n")
    .trim();
}

/**
 * Native web-form fallback: a plain HTML POST opened in a new tab, so it is
 * not subject to CORS at all — only the browser's `form-action` CSP.
 * Returns the URL the new tab is posting to (or null when there is no DOM).
 */
export function submitWebForm(payload: {
  name: string;
  email: string;
  message: string;
}): string | null {
  if (typeof document === "undefined") return null;
  const form = document.createElement("form");
  form.method = "POST";
  form.action = RELAY_FORM_URL;
  form.target = "_blank";
  form.acceptCharset = "UTF-8";
  form.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
  form.setAttribute("aria-hidden", "true");

  const fields: Record<string, string> = {
    name: payload.name,
    email: payload.email,
    message: payload.message,
    _subject: `New website message — ${payload.name}`,
    _template: "table",
    _captcha: "false",
  };
  // FormSubmit demands an absolute _next URL.
  if (typeof location !== "undefined" && location.origin) {
    fields._next = `${location.origin}/contact`;
    fields._url = `${location.origin}/contact`;
  }

  for (const [key, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = value;
    form.appendChild(input);
  }

  document.body.appendChild(form);
  try {
    form.submit();
  } finally {
    // The browser has already read the form; clean up on the next tick.
    setTimeout(() => form.remove(), 0);
  }
  return RELAY_FORM_URL;
}

/** Copy text to the clipboard, with an execCommand fallback for older browsers. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
