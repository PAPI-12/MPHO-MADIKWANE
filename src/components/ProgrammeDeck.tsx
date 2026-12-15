import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { PHOTOS } from "../data/media";
import { Photo } from "./Photo";

/**
 * ProgrammeDeck — an animated three-photo deck for the home programme cards.
 *
 * Every photo change is a CINEMATIC DIRECTIONAL WIPE:
 *   - the outgoing photo slides away and fades underneath,
 *   - the incoming photo is revealed through a sweeping clip-path while
 *     parallax-settling in from a slight zoom (it enters counter to the wipe,
 *     so the image reads as a plane with depth rather than a flat swap),
 *   - a thin ochre edge rides the reveal boundary.
 *
 * Each card wipes from its own side so the three transitions read as a family
 * rather than a copy-paste — 01 from the right, 02 from below, 03 from the left.
 *
 * `prefers-reduced-motion` falls back to a quiet crossfade.
 */

export type DeckDirection = "left" | "right" | "up";

export type DeckImage = { src: string; alt: string };

type Props = {
  images: DeckImage[];
  direction: DeckDirection;
  /** Current index from the shared cycle in Home. */
  index: number;
  className?: string;
};

/** Wipe duration (kept in sync with the CSS custom properties below). */
const WIPE_MS = 1250;
/** Reduced-motion crossfade length. */
const CROSSFADE_MS = 320;
const WIPE_EASE = "cubic-bezier(0.65, 0.05, 0.2, 1)";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export default function ProgrammeDeck({
  images,
  direction,
  index,
  className = "",
}: Props) {
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const safeIndex = ((index % images.length) + images.length) % images.length;
  const [shown, setShown] = useState(safeIndex);
  const [incoming, setIncoming] = useState<number | null>(null);
  // Bumped on every transition so CSS animations restart from frame zero.
  const [runId, setRunId] = useState(0);
  const displayedRef = useRef(safeIndex);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  // Pre-decode every photo (mid rendition) so wipes start instantly.
  useEffect(() => {
    images.forEach(({ src }) => {
      const entry = PHOTOS[src];
      const url = entry?.src ?? src;
      const img = new Image();
      img.src = url;
      if (typeof img.decode === "function") img.decode().catch(() => {});
    });
  }, [images]);

  // The shared cycle index moved → run a transition to the new photo.
  useEffect(() => {
    if (safeIndex === displayedRef.current) return;
    clearTimers();
    setIncoming(safeIndex);
    setRunId((id) => id + 1);
    const commit = () => {
      displayedRef.current = safeIndex;
      setShown(safeIndex);
      setIncoming(null);
    };
    timersRef.current.push(
      window.setTimeout(commit, reduced ? CROSSFADE_MS : WIPE_MS)
    );
  }, [safeIndex, reduced]);

  useEffect(() => clearTimers, []);

  const frame = images[shown];
  const next = incoming !== null ? images[incoming] : null;
  const wiping = next !== null && !reduced;
  const fading = next !== null && reduced;

  const wipeVars = {
    "--pd-dur": `${WIPE_MS}ms`,
    "--pd-ease": WIPE_EASE,
  } as CSSProperties;

  return (
    <div
      className={`pd-frame relative h-full w-full overflow-hidden bg-ink ${className}`}
      style={wipeVars}
    >
      {wiping && next ? (
        <>
          {/* Outgoing photo — slides away underneath as the wipe passes. */}
          <div key={`out-${runId}`} className={`pd-out pd-out-${direction}`} aria-hidden="true">
            <PhotoLayer src={frame.src} alt={frame.alt} />
          </div>

          {/* Incoming photo — revealed through the wipe, parallax-settling. */}
          <div key={`in-${runId}`} className={`pd-in pd-in-${direction}`} aria-hidden="true">
            <PhotoLayer src={next.src} alt="" />
          </div>

          {/* Leading ochre edge riding the reveal boundary. */}
          <div key={`edge-${runId}`} className={`pd-edge pd-edge-${direction}`} aria-hidden="true" />
        </>
      ) : (
        <>
          {/* Resting frame — always mounted so the card is never empty. */}
          <PhotoLayer src={frame.src} alt={frame.alt} />
          {fading && next && (
            <Photo
              key={`fade-${runId}`}
              src={next.src}
              alt=""
              eager
              sizes="(min-width: 768px) 33vw, 100vw"
              className="pd-img pd-fade"
              style={{ zIndex: 2 }}
              draggable={false}
            />
          )}
        </>
      )}

      {/* Progress ticks + counter. */}
      <div className="pd-meta" aria-hidden="true">
        <span className="pd-ticks">
          {images.map((img, i) => (
            <i key={img.src} className={`pd-tick${i === shown ? " is-on" : ""}`} />
          ))}
        </span>
        <span className="pd-count mono-num">
          {String(shown + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}

/** One manifest-driven photo layer (hashed WebP srcset + LQIP blur-up). */
function PhotoLayer({ src, alt }: { src: string; alt: string }) {
  return (
    <Photo
      src={src}
      alt={alt}
      eager
      sizes="(min-width: 768px) 33vw, 100vw"
      className="pd-img"
      draggable={false}
    />
  );
}
