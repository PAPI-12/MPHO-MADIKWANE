import { useEffect, useState, type CSSProperties } from "react";

/**
 * ProgrammeDeck — the animated image deck used by the three programme cards in
 * the Home page's 3rd section.
 *
 * Every photo change is an "assembly": the incoming frame arrives as nine
 * pieces (3 × 3) that fly, drop or converge into place, close their seams,
 * click home with an ochre corner piece, and settle under a passing sweep of
 * light while the outgoing frame recedes underneath. Three choreographies give
 * each card its own way of "connecting the pieces":
 *
 *   cascade  — pieces are dealt in diagonally from the top-left corner
 *   curtain  — columns roll down like blinds, left to right
 *   converge — outer pieces fly inward to meet the centre piece, which snaps in last
 *
 * Timing is deterministic (no randomness at runtime) so the plan is computed
 * once per variant and the settle timer always matches the CSS animation.
 */

export type DeckVariant = "cascade" | "curtain" | "converge";
export type DeckImage = { src: string; alt: string };

type TileSpec = {
  r: number;
  c: number;
  delay: number;
  duration: number;
  ease: string;
  vars: Record<string, string>;
};

type DeckPlan = {
  tiles: TileSpec[];
  click: { r: number; c: number; start: number };
  sweep: { start: number };
  swapMs: number;
};

const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
const EASE_CURTAIN = "cubic-bezier(0.76, 0, 0.24, 1)";
const EASE_CLICK = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const CLICK_MS = 520; // keep in sync with .pdeck-click animation-duration
const SWEEP_MS = 900; // keep in sync with .pdeck-sweep animation-duration
const CLICK_LEAD_MS = 90; // the outline appears just before the hero piece lands

/** Deterministic per-tile jitter (ms) — hand-set rhythm, never mechanical. */
const jitter = (r: number, c: number) => (((r * 3 + c) * 37) % 5) * 6;

function buildPlan(variant: DeckVariant): DeckPlan {
  const tiles: TileSpec[] = [];
  let hero = { r: 2, c: 2 };
  let sweepStart = 260;

  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const j = jitter(r, c);

      if (variant === "cascade") {
        // Dealt in diagonally, top-left → bottom-right.
        tiles.push({ r, c, delay: (r + c) * 36 + j, duration: 720, ease: EASE_OUT, vars: {} });
      } else if (variant === "curtain") {
        // Columns drop like blinds, staggered by row inside each column.
        tiles.push({ r, c, delay: c * 78 + r * 30 + j, duration: 760, ease: EASE_CURTAIN, vars: {} });
      } else {
        // Converge: corners first, edges second, the centre piece snaps in last.
        const dx = c - 1;
        const dy = r - 1;
        const centre = dx === 0 && dy === 0;
        if (centre) {
          tiles.push({
            r,
            c,
            delay: 300,
            duration: 720,
            ease: EASE_CLICK,
            vars: { "--tx": "0%", "--ty": "0%", "--rot": "-40deg", "--s0": "0.08" },
          });
        } else if (dx !== 0 && dy !== 0) {
          tiles.push({
            r,
            c,
            delay: ((r === 0 ? 0 : 1) * 2 + (c === 0 ? 0 : 1)) * 22 + j,
            duration: 680,
            ease: EASE_OUT,
            vars: {
              "--tx": `${dx * 125}%`,
              "--ty": `${dy * 125}%`,
              "--rot": `${dx * 8}deg`,
              "--s0": "0.8",
            },
          });
        } else {
          tiles.push({
            r,
            c,
            delay: 70 + ((r + c) % 3) * 14 + j,
            duration: 680,
            ease: EASE_OUT,
            vars: {
              "--tx": `${dx * 130}%`,
              "--ty": `${dy * 130}%`,
              "--rot": `${dx * 6}deg`,
              "--s0": "0.86",
            },
          });
        }
      }
    }
  }

  if (variant === "converge") {
    hero = { r: 1, c: 1 };
    sweepStart = 1000; // let the centre piece land before the light passes over
  } else if (variant === "curtain") {
    sweepStart = 300;
  }

  const heroTile = tiles.find((t) => t.r === hero.r && t.c === hero.c) ?? tiles[tiles.length - 1];
  const clickStart = heroTile.delay + heroTile.duration - CLICK_LEAD_MS;
  const tilesEnd = Math.max(...tiles.map((t) => t.delay + t.duration));
  const swapMs = Math.max(tilesEnd, clickStart + CLICK_MS, sweepStart + SWEEP_MS) + 60;

  return {
    tiles,
    click: { r: hero.r, c: hero.c, start: clickStart },
    sweep: { start: sweepStart },
    swapMs,
  };
}

const PLANS: Record<DeckVariant, DeckPlan> = {
  cascade: buildPlan("cascade"),
  curtain: buildPlan("curtain"),
  converge: buildPlan("converge"),
};

type DeckState = { shown: number; to: number | null; key: number };

function DeckMeta({ images, index }: { images: DeckImage[]; index: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-3 bg-gradient-to-t from-ink/60 via-ink/10 to-transparent px-3 pb-3 pt-12 md:px-4 md:pb-4"
    >
      <div className="flex items-center gap-1.5">
        {images.map((img, i) => (
          <span
            key={img.src}
            className={`h-[2px] w-5 transition-colors duration-500 ${
              i === index ? "bg-ochre" : "bg-paper/40"
            }`}
          />
        ))}
      </div>
      <span className="mono-num text-[10px] font-medium tracking-[0.16em] text-paper/90">
        {String(index + 1).padStart(2, "0")}
        <span className="text-paper/45"> / {String(images.length).padStart(2, "0")}</span>
      </span>
    </div>
  );
}

export function ProgrammeDeck({
  images,
  variant,
  index,
  reduced,
}: {
  images: DeckImage[];
  variant: DeckVariant;
  index: number;
  reduced: boolean;
}) {
  const [state, setState] = useState<DeckState>({ shown: index, to: null, key: 0 });

  // Warm the browser cache for every frame of this deck so the nine pieces of
  // an incoming photo are already decoded the instant an assembly begins.
  useEffect(() => {
    for (const img of images) {
      const pre = new Image();
      pre.decoding = "async";
      pre.src = img.src;
    }
  }, [images]);

  // Start an assembly whenever the shared index moves ahead of what is shown.
  useEffect(() => {
    if (state.to !== null || state.shown === index) return;
    if (reduced) {
      setState((s) => (s.shown === index ? s : { ...s, shown: index }));
      return;
    }
    setState((s) =>
      s.to !== null || s.shown === index ? s : { shown: s.shown, to: index, key: s.key + 1 }
    );
  }, [index, reduced, state.shown, state.to]);

  // Settle: once the pieces have landed, the assembled frame becomes the base photo.
  useEffect(() => {
    if (state.to === null) return;
    const id = window.setTimeout(() => {
      setState((s) => (s.to === null ? s : { shown: s.to, to: null, key: s.key }));
    }, PLANS[variant].swapMs);
    return () => window.clearTimeout(id);
  }, [state.to, state.key, variant]);

  // Reduced motion — a quiet opacity fade, no pieces, no movement.
  if (reduced) {
    return (
      <div className="pdeck">
        {images.map((img, i) => (
          <img
            key={img.src}
            src={img.src}
            alt={i === index ? img.alt : ""}
            aria-hidden={i !== index}
            loading="lazy"
            decoding="async"
            draggable={false}
            className={`pdeck-base img-mono pdeck-fade${i === index ? " is-on" : ""}`}
          />
        ))}
        <DeckMeta images={images} index={index} />
      </div>
    );
  }

  const outgoing = images[state.shown];
  const incoming = state.to !== null ? images[state.to] : null;
  const plan = PLANS[variant];

  return (
    <div className="pdeck">
      {/* Settled frame — also the outgoing photo that recedes during an assembly */}
      <img
        key={outgoing.src}
        src={outgoing.src}
        alt={outgoing.alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`pdeck-base img-mono${state.to !== null ? " pdeck-base--leaving" : ""}`}
      />

      {incoming && (
        <div key={state.key} className="pdeck-build" aria-hidden="true">
          {plan.tiles.map((t) => (
            <span
              key={`${t.r}-${t.c}`}
              className={`pdeck-tile pdeck-tile--${variant}`}
              style={
                {
                  left: `${(t.c * 100) / 3}%`,
                  top: `${(t.r * 100) / 3}%`,
                  "--d": `${t.delay}ms`,
                  "--dur": `${t.duration}ms`,
                  "--ease": t.ease,
                  ...t.vars,
                } as CSSProperties
              }
            >
              <img
                src={incoming.src}
                alt=""
                draggable={false}
                decoding="async"
                className="img-mono"
                style={{ left: `${-t.c * 100}%`, top: `${-t.r * 100}%` }}
              />
            </span>
          ))}

          {/* Blueprint grid: the 3 × 3 structure shows first, then dissolves as pieces land */}
          <span className={`pdeck-seams pdeck-seams--${variant}`} />

          {/* The final piece clicks home */}
          <span
            className="pdeck-click"
            style={
              {
                left: `${(plan.click.c * 100) / 3}%`,
                top: `${(plan.click.r * 100) / 3}%`,
                "--click-d": `${plan.click.start}ms`,
              } as CSSProperties
            }
          />

          {/* A sweep of light passes over the finished assembly */}
          <span
            className="pdeck-sweep"
            style={{ "--sweep-d": `${plan.sweep.start}ms` } as CSSProperties}
          />
        </div>
      )}

      <DeckMeta images={images} index={index} />
    </div>
  );
}
