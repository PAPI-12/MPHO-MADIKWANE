/**
 * Contact delivery regressions — exercises the real `src/lib/contact.ts`
 * frontend module against stubbed fetch replies shaped like the real ones:
 *
 *  - FormSubmit's AJAX endpoint returns a JSON body labelled `text/html`
 *    and sends `success` as a STRING ("true"/"false"), always HTTP 200.
 *  - The site API returns JSON `{ ok: true }` or `{ error }`.
 *
 * Run with `node --test server/tests/*.test.js` (Node ≥ 22.18 strips TS).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

// The frontend module imports "./report" without an extension (bundler
// resolution). Teach Node the same trick for .ts files.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier.startsWith(".") &&
      context.parentURL &&
      !/\.[a-z0-9]+$/i.test(specifier)
    ) {
      const candidate = new URL(`${specifier}.ts`, context.parentURL);
      if (fs.existsSync(fileURLToPath(candidate))) {
        return { url: candidate.href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const contact = await import("../../src/lib/contact.ts");
const { deliverContactMessage, classifyRelayReply, readJsonBody, buildMailto, formatMessage } =
  contact;

// ---- environment stubs -----------------------------------------------------
const realFetch = globalThis.fetch;
const beacons = [];

Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: {
    sendBeacon: (url, blob) => {
      beacons.push({ url, blob });
      return true;
    },
  },
});
globalThis.location = {
  href: "https://mpho-madikwane.vercel.app/contact",
  origin: "https://mpho-madikwane.vercel.app",
  pathname: "/contact",
};

function stubFetch(handler) {
  globalThis.fetch = async (url, init) => handler(String(url), init);
}

function json(body, { status = 200, contentType = "application/json" } = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": contentType },
  });
}

/** No API on this host: static fallback page (HTML, 200). */
const htmlFallback = () =>
  new Response("<!doctype html><title>Not found</title>", {
    status: 200,
    headers: { "content-type": "text/html" },
  });

const payload = {
  name: "Thabo N",
  email: "thabo@example.com",
  message: "Partnership enquiry.",
};

test.after(() => {
  globalThis.fetch = realFetch;
});

// ---- classification unit tests --------------------------------------------

test("classifyRelayReply: string \"true\" is delivered", () => {
  assert.deepEqual(
    classifyRelayReply({
      success: "true",
      message: "The form was submitted successfully.",
    }),
    { status: "sent" }
  );
});

test("classifyRelayReply: literal true is delivered", () => {
  assert.deepEqual(classifyRelayReply({ success: true }), { status: "sent" });
});

test("classifyRelayReply: string \"false\" is a refusal, never a success", () => {
  assert.equal(
    classifyRelayReply({
      success: "false",
      message: "Make sure you open this page through a web server.",
    }),
    "unavailable"
  );
});

test("classifyRelayReply: activation notice is queued, not failed", () => {
  assert.deepEqual(
    classifyRelayReply({
      success: "false",
      message:
        "This form needs Activation. We have sent you an activation email — your message will be actived after you click the link.",
    }),
    { status: "pending-activation" }
  );
});

test("classifyRelayReply: body with only a success message is delivered", () => {
  assert.deepEqual(
    classifyRelayReply({ message: "The form was submitted successfully." }),
    { status: "sent" }
  );
});

test("classifyRelayReply: null / empty body is unavailable", () => {
  assert.equal(classifyRelayReply(null), "unavailable");
  assert.equal(classifyRelayReply({}), "unavailable");
});

// ---- body parsing ----------------------------------------------------------

test("readJsonBody parses JSON even when the header says text/html", async () => {
  const res = json(
    { success: "true", message: "The form was submitted successfully." },
    { contentType: "text/html; charset=utf-8" }
  );
  const data = await readJsonBody(res);
  assert.equal(data?.success, "true");
});

test("readJsonBody returns null for HTML or empty bodies", async () => {
  const html = await readJsonBody(
    new Response("<html>hello</html>", {
      headers: { "content-type": "text/html" },
    })
  );
  assert.equal(html, null);
  const empty = await readJsonBody(new Response(null, { status: 204 }));
  assert.equal(empty, null);
});

// ---- end-to-end delivery ---------------------------------------------------

test("static host: relay JSON under text/html counts as delivered", async () => {
  const seen = [];
  stubFetch((url, init) => {
    seen.push({ url, init });
    if (url === "/api/contact") return htmlFallback();
    return json(
      { success: "true", message: "The form was submitted successfully." },
      { contentType: "text/html" } // the real FormSubmit header
    );
  });

  const result = await deliverContactMessage(payload);
  assert.deepEqual(result, { status: "sent", emailed: true });

  const relay = seen.find((c) => c.url.includes("formsubmit.co"));
  assert.ok(relay, "relay was called");
  assert.match(String(relay.init.body), /name=Thabo\+N/);
  assert.equal(relay.init.credentials, "omit");
});

test("relay activation reply surfaces as pending-activation, not failure", async () => {
  stubFetch((url) =>
    url === "/api/contact"
      ? htmlFallback()
      : json(
          {
            success: "false",
            message:
              "This form needs Activation. Please check your inbox — it will be actived after activation.",
          },
          { contentType: "text/html" }
        )
  );

  const result = await deliverContactMessage(payload);
  assert.deepEqual(result, { status: "pending-activation" });
});

test("refusal + no API → failed (and a diagnostic beacon is sent)", async () => {
  beacons.length = 0;
  stubFetch((url) =>
    url === "/api/contact"
      ? htmlFallback()
      : json(
          {
            success: "false",
            message: "Make sure you open this page through a web server.",
          },
          { contentType: "text/html" }
        )
  );

  const result = await deliverContactMessage(payload);
  assert.deepEqual(result, { status: "failed" });
  assert.equal(beacons.length, 1);
  assert.equal(beacons[0].url, "/api/client-errors");
});

test("API success alone is delivered when the relay is down", async () => {
  stubFetch((url) => {
    if (url === "/api/contact") {
      return json({ ok: true, id: "m1" }, { status: 201 });
    }
    throw new TypeError("Failed to fetch"); // relay blocked by the network
  });

  const result = await deliverContactMessage(payload);
  assert.deepEqual(result, { status: "sent", emailed: false });
});

test("relay success wins even when the API rate-limits (429)", async () => {
  stubFetch((url) => {
    if (url === "/api/contact") {
      return json({ error: "Too many requests" }, { status: 429 });
    }
    return json(
      { success: "true", message: "The form was submitted successfully." },
      { contentType: "text/html" }
    );
  });

  const result = await deliverContactMessage(payload);
  assert.deepEqual(result, { status: "sent", emailed: true });
});

test("API validation error is surfaced verbatim when both channels answer", async () => {
  stubFetch((url) => {
    if (url === "/api/contact") {
      return json({ error: "A valid email address is required." }, { status: 400 });
    }
    return json({ success: "false", message: "Invalid email" });
  });

  const result = await deliverContactMessage(payload);
  assert.deepEqual(result, {
    status: "invalid",
    message: "A valid email address is required.",
  });
});

test("rate limited API + refused relay → rate", async () => {
  stubFetch((url) => {
    if (url === "/api/contact") {
      return json({ error: "Too many requests" }, { status: 429 });
    }
    return json({ success: "false", message: "nope" });
  });

  const result = await deliverContactMessage(payload);
  assert.deepEqual(result, { status: "rate" });
});

test("honeypot submissions short-circuit without any network call", async () => {
  let calls = 0;
  stubFetch(() => {
    calls += 1;
    return json({ ok: true });
  });

  const result = await deliverContactMessage({ ...payload, company: "SpamCo" });
  assert.deepEqual(result, { status: "sent", emailed: false });
  assert.equal(calls, 0);
});

// ---- fallbacks -------------------------------------------------------------

test("buildMailto carries the typed message and reply-to address", () => {
  const href = buildMailto(payload);
  assert.ok(href.startsWith(`mailto:${contact.CONTACT_EMAIL}?subject=`));
  const decoded = decodeURIComponent(href);
  assert.match(decoded, /Partnership enquiry\./);
  assert.match(decoded, /Reply to: thabo@example\.com/);
  assert.match(decoded, /— Thabo N/);
});

test("formatMessage produces a copyable plain-text block", () => {
  const text = formatMessage(payload);
  assert.equal(
    text,
    "Partnership enquiry.\n\n— Thabo N\nReply to: thabo@example.com"
  );
});
