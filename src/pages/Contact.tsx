import { useMemo, useState, type FormEvent } from "react";
import { Photo } from "../components/Photo";
import {
  CONTACT_EMAIL,
  buildMailto,
  copyText,
  deliverContactMessage,
  formatMessage,
  submitWebForm,
} from "../lib/contact";

type Status =
  | "idle"
  | "sending"
  | "sent"
  | "pending"
  | "error"
  | "rate"
  | "failed";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Contact() {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [body, setBody] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [copied, setCopied] = useState(false);

  // Live mailto draft — stays current with whatever is typed, so even the
  // direct-email link carries the visitor's message.
  const draftHref = useMemo(
    () => buildMailto({ name, email, message: body }),
    [name, email, body]
  );

  // Both automatic paths blocked (or activation pending): offer visible,
  // manual ways to send — the fields stay put so nothing is retyped.
  const showFallbacks = status === "failed" || status === "pending";

  async function handleCopy() {
    const ok = await copyText(
      formatMessage({ name, email, message: body })
    );
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 2500);
  }

  function handleWebForm() {
    submitWebForm({
      name: name.trim(),
      email: email.trim(),
      message: body.trim().slice(0, 4000),
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending") return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedBody = body.trim();

    if (!trimmedName || !trimmedEmail || !trimmedBody) {
      setStatus("error");
      setMessage("Please complete every field.");
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setStatus("error");
      setMessage("That email address doesn't look right.");
      return;
    }

    setStatus("sending");
    setMessage("");
    const result = await deliverContactMessage({
      name: trimmedName,
      email: trimmedEmail,
      message: trimmedBody.slice(0, 4000),
      company: honeypot, // honeypot — bots fill it, humans never see it
    });

    if (result.status === "sent") {
      setStatus("sent");
      setMessage("Message received — we'll come back to you within two working days.");
      setName("");
      setEmail("");
      setBody("");
      return;
    }
    if (result.status === "pending-activation") {
      setStatus("pending");
      setMessage(
        "Almost there — one step left. The first message to this inbox needs a one-time activation, so yours is queued and will be delivered once that's done. Want it there now? Use one of the options below."
      );
      return;
    }
    if (result.status === "rate") {
      setStatus("rate");
      setMessage("Too many messages too quickly — give it a minute and try again.");
      return;
    }
    if (result.status === "invalid") {
      setStatus("error");
      setMessage(result.message);
      return;
    }
    // Both automatic channels failed — never a dead end: the fields are
    // intact and three manual options appear right below the status line.
    setStatus("failed");
    setMessage(
      `We couldn't send automatically, but your message is still here. Choose one of the options below, or write to ${CONTACT_EMAIL}.`
    );
  }

  const inputCls =
    "w-full border-0 border-b border-ink/25 bg-transparent py-3 font-sans text-lg text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-ink";

  return (
    <>
      {/* CONTACT HERO */}
      <section className="relative min-h-[60vh] border-t border-ink/20">
        <Photo src="/images/hero.jpg" alt="Collaboration and connection" priority eager sizes="100vw" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/70 via-ink/40 to-transparent" />
        <div className="relative z-10 flex min-h-[60vh] flex-col justify-end px-6 pb-16 pt-28 md:px-12 md:pb-20 md:pt-36">
          <div className="mx-auto max-w-[1600px] w-full">
            <p className="eyebrow text-paper/60">Contact</p>
            <h1 className="display mt-4 text-6xl text-paper md:text-[10vw] md:leading-[0.85]">Let's build something together.</h1>
          </div>
        </div>
      </section>

      {/* CONTACT DETAILS + FORM */}
      <section className="grid grid-cols-12 border-t border-ink/20">
        <div className="col-span-12 bg-ink px-6 py-16 text-paper md:col-span-5 md:px-12 md:py-24">
          <p className="eyebrow opacity-60">How to reach us</p>
          <h2 className="display mt-4 text-5xl md:text-7xl">Connect.</h2>
          <div className="mt-10 space-y-6">
            <div>
              <p className="eyebrow opacity-50">Location</p>
              <p className="text-xl md:text-2xl">Johannesburg, South Africa</p>
            </div>
            <div>
              <p className="eyebrow opacity-50">Email</p>
              <p className="text-xl md:text-2xl">MPHOMADIKWANESDMZ@GMAIL.COM</p>
            </div>
            <div>
              <p className="eyebrow opacity-50">Phone</p>
              <p className="text-xl md:text-2xl">+27 64 046 3912</p>
            </div>
          </div>
        </div>
        <div className="col-span-12 bg-paper px-6 py-12 md:col-span-7 md:px-12 md:py-16">
          <p className="serif text-3xl leading-[1.1] md:text-4xl">
            Whether you are a community leader, a government stakeholder, a corporate partner, an education institution, an NPO or a potential employer — the conversation begins with understanding.
          </p>
          <p className="serif-i mt-6 text-xl opacity-60 md:text-2xl">Don't start with the funding. Start with the problem.</p>

          {/* MESSAGE FORM — posts to /api/contact (validated + rate-limited) */}
          <form onSubmit={handleSubmit} className="mt-10 max-w-xl" noValidate>
            <p className="eyebrow mb-5 opacity-60">Send a message</p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <label className="block">
                <span className="eyebrow text-ink/45">Name</span>
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputCls}
                  placeholder="Your name"
                />
              </label>
              <label className="block">
                <span className="eyebrow text-ink/45">Email</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={200}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputCls}
                  placeholder="you@example.com"
                />
              </label>
            </div>
            <label className="mt-5 block">
              <span className="eyebrow text-ink/45">Message</span>
              <textarea
                name="message"
                rows={4}
                maxLength={4000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className={`${inputCls} resize-none`}
                placeholder="Tell us what you're working on…"
              />
            </label>

            {/* honeypot — hidden from people, irresistible to bots */}
            <input
              type="text"
              name="company"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
            />

            <div className="mt-7 flex flex-wrap items-center gap-5">
              <button
                type="submit"
                disabled={status === "sending"}
                className="border border-ink px-8 py-4 text-base font-medium uppercase tracking-[0.18em] transition-colors hover:bg-ink hover:text-paper disabled:cursor-wait disabled:opacity-50"
              >
                {status === "sending" ? "Sending…" : "Send message"}
              </button>
              <a
                href={draftHref}
                className="text-sm font-medium uppercase tracking-[0.14em] opacity-55 transition-opacity hover:opacity-100"
              >
                Or email directly
              </a>
            </div>

            {/* Status line — height reserved so nothing shifts */}
            <p
              role="status"
              aria-live="polite"
              className={`mt-4 min-h-6 text-base ${
                status === "sent"
                  ? "text-growth"
                  : status === "pending"
                    ? "text-earth"
                    : status === "error" ||
                        status === "rate" ||
                        status === "failed"
                      ? "text-earth"
                      : "opacity-0"
              }`}
            >
              {message}
            </p>

            {/* Manual fallbacks — appear only when both automatic paths are
                blocked (or activation is pending). The fields above stay put,
                so nothing the visitor typed is lost. */}
            {showFallbacks && (
              <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-ink/15 pt-5">
                <a
                  href={draftHref}
                  className="border border-ink px-5 py-3 text-sm font-medium uppercase tracking-[0.14em] transition-colors hover:bg-ink hover:text-paper"
                >
                  Open email draft
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="border border-ink/40 px-5 py-3 text-sm font-medium uppercase tracking-[0.14em] transition-colors hover:border-ink"
                >
                  {copied ? "Copied ✓" : "Copy message"}
                </button>
                <button
                  type="button"
                  onClick={handleWebForm}
                  disabled={!name.trim() || !email.trim() || !body.trim()}
                  className="border border-ink/40 px-5 py-3 text-sm font-medium uppercase tracking-[0.14em] transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Send via web form
                </button>
                <span className="w-full text-sm opacity-60">
                  “Send via web form” opens a new tab and posts your message
                  directly to the inbox.
                </span>
              </div>
            )}
          </form>
        </div>
      </section>

      {/* FINAL CALL */}
      <section className="border-t border-ink/20 bg-paper px-6 py-20 md:px-12 md:py-32">
        <div className="mx-auto max-w-[1600px] grid grid-cols-12 gap-8 md:gap-16">
          <div className="col-span-12 md:col-span-7">
            <h2 className="display text-5xl md:text-8xl">Build with us.</h2>
          </div>
          <div className="col-span-12 md:col-span-5 md:pl-8">
            <p className="serif-i text-2xl md:text-3xl">We don't just seek funding. We seek partners who want to create outcomes.</p>
            <p className="mt-6 text-xl md:text-xl">If you have resources, expertise, networks or opportunity to share — start the conversation. We bring insight, people, programme capability and community access. Together, we build pathways.</p>
          </div>
        </div>
      </section>
    </>
  );
}
