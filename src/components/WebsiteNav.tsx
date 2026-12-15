import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mark, Wordmark } from "./Logo";
import { warmRoute } from "../lib/media";

const LINKS = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/programmes", label: "Programmes" },
  { to: "/impact", label: "Impact" },
  { to: "/partners", label: "Partners" },
  { to: "/contact", label: "Contact" },
];

export function WebsiteNav() {
  const loc = useLocation();
  const [open, setOpen] = useState(false);

  // Close the mobile menu on route change.
  useEffect(() => {
    setOpen(false);
  }, [loc.pathname]);

  // Close the mobile menu on Escape (the root shell already prevents body scroll).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <nav className="no-print flex-none border-b border-ink/20 bg-paper/80 backdrop-blur-md pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 py-4 md:px-12">
        <Link
          to="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2.5 text-ink hover:opacity-70 transition-opacity"
        >
          <Mark className="h-7 w-auto" stroke={16} />
          <span className="font-sans text-[0.65rem] font-semibold uppercase tracking-[0.22em]">
            MPHO MADIKWANE
          </span>
        </Link>

        {/* Desktop links — hovering/focusing one warms that page's hero media
            so navigation paints instantly (0.0s) */}
        <div className="hidden items-center gap-6 md:flex md:gap-10">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onPointerEnter={() => warmRoute(l.to)}
              onFocus={() => warmRoute(l.to)}
              className={`text-[0.65rem] font-medium uppercase tracking-[0.18em] transition-opacity ${
                loc.pathname === l.to
                  ? "text-ink opacity-100"
                  : "text-ink/40 hover:text-ink hover:opacity-100"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        {/* Mobile hamburger — three stacked lines */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="flex h-10 w-10 flex-col items-center justify-center gap-[5px] md:hidden"
        >
          <span
            className={`block h-[2px] w-6 bg-ink transition-transform duration-300 ${
              open ? "translate-y-[7px] rotate-45" : ""
            }`}
          />
          <span
            className={`block h-[2px] w-6 bg-ink transition-opacity duration-300 ${
              open ? "opacity-0" : "opacity-100"
            }`}
          />
          <span
            className={`block h-[2px] w-6 bg-ink transition-transform duration-300 ${
              open ? "-translate-y-[7px] -rotate-45" : ""
            }`}
          />
        </button>
      </div>

      {/* Mobile menu panel */}
      <div
        id="mobile-menu"
        className={`overflow-y-auto border-t bg-paper/95 backdrop-blur-md transition-[max-height,opacity] duration-300 ease-out md:hidden ${
          open ? "max-h-[90dvh] border-ink/10 opacity-100" : "max-h-0 border-transparent opacity-0"
        }`}
      >
        <ul className="mx-auto flex max-w-[1600px] flex-col px-6 py-4">
          {LINKS.map((l) => (
            <li key={l.to}>
              <Link
                to={l.to}
                onPointerEnter={() => warmRoute(l.to)}
                onFocus={() => warmRoute(l.to)}
                onClick={() => warmRoute(l.to)}
                className={`block border-b border-ink/10 py-4 font-sans text-lg font-medium uppercase tracking-[0.12em] transition-opacity ${
                  loc.pathname === l.to ? "text-ink" : "text-ink/50 hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-ink/20 bg-paper px-6 py-14 md:px-12 md:py-20">
      <div className="mx-auto max-w-[1600px]">
        <div className="grid grid-cols-12 gap-8 md:gap-16">
          <div className="col-span-12 md:col-span-4">
            <Link to="/" className="flex items-center gap-2 text-ink">
              <Mark className="h-10 w-auto" stroke={14} />
              <Wordmark className="text-sm" />
            </Link>
            <p className="serif-i mt-6 max-w-xs text-xl opacity-70">Social impact. Community development. Skills. Partnerships.</p>
          </div>
          <div className="col-span-6 md:col-span-3 md:col-start-6">
            <p className="eyebrow mb-4">Explore</p>
            <ul className="space-y-2 text-base font-medium">
              <li><Link to="/" className="opacity-60 hover:opacity-100">Home</Link></li>
              <li><Link to="/about" className="opacity-60 hover:opacity-100">About</Link></li>
              <li><Link to="/programmes" className="opacity-60 hover:opacity-100">Programmes</Link></li>
              <li><Link to="/impact" className="opacity-60 hover:opacity-100">Impact</Link></li>
              <li><Link to="/partners" className="opacity-60 hover:opacity-100">Partners</Link></li>
            </ul>
          </div>
          <div className="col-span-6 md:col-span-3 md:col-start-10">
            <p className="eyebrow mb-4">Connect</p>
            <ul className="space-y-2 text-base font-medium">
              <li><Link to="/contact" className="opacity-60 hover:opacity-100">Contact</Link></li>
              <li><span className="opacity-60">Johannesburg, South Africa</span></li>
              <li><span className="opacity-60">MPHOMADIKWANESDMZ@GMAIL.COM</span></li>
            </ul>
          </div>
        </div>
        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-ink/10 pt-8 md:flex-row md:items-end">
          <p className="eyebrow opacity-40">© 2026 Mpho Madikwane. All rights reserved.</p>
          <p className="display text-2xl md:text-4xl">From social insight to opportunity.</p>
        </div>
      </div>
    </footer>
  );
}
