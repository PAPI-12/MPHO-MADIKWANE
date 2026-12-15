import { useEffect, useMemo, useRef, useState } from "react";

/**
 * ProgrammeDeck — an animated three-photo deck for the home programme cards.
 *
 * Every photo change is an ASSEMBLY ("connecting the pieces"): the incoming
 * frame arrives as a 3×3 grid of tiles that settle into place while the
 * blueprint seams dissolve, the last piece clicks home with an ochre outline,
 * and a sweep of light passes over the finished frame as the outgoing photo
 * recedes underneath. Each card gets its own choreography so the three
 * transitions read as a family, not a copy-paste:
 *
 *   - cascade  → tiles dealt diagonally from the top-left, tilted like cards
 *   - curtain  → columns roll down like blinds, staggered row by row
 *   - converge → outer pieces fly inward, centre piece snaps in last
 *
 * `prefers-reduced-motion` falls back to a quiet crossfade.
 */

export type DeckChoreography = "cascade" | "curtain" | "converge";

export type DeckImage = { src: string; alt: string };

type Props = {
  images: DeckImage[];
  choreography: DeckChoreography;
  /** Current index from the shared cycle in Home. */
  index: number;
  className?: string;
};

/**
 * Transition beats (kept in sync with the CSS below):
 *   tiles land by ~1300ms · seams dissolve over the assembly ·
 *   click fires per-choreography (`.pd-click-*` delays) ·
 *   sweep starts at 1150ms (`.pd-sweep::after` delay) · commit at 2050ms.
 */
const COMMIT_MS = 2050;
/** Reduced-motion crossfade length. */
const CROSSFADE_MS = 700;

const COLS = 3;
const ROWS = 3;

type Tile = { row: number; col: number; delay: number; tx: string; ty: string; centre: boolean };

/** Per-choreography entry choreography for the nine tiles. */
function buildTiles(choreography: DeckChoreography): Tile[] {
  const tiles: Tile[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const centre = row === 1 && col === 1;
      let delay = 0;
      let tx = "0%";
      let ty = "0%";
      if (choreography === "cascade") {
        // Diagonal deal from the top-left: (row + col) * stagger.
        delay = (row + col) * 85;
      } else if (choreography === "curtain") {
        // Blinds: each column drops in, top tile first, columns offset.
        delay = col * 75 + row * 105;
      } else {
        // Converge: outer pieces start away from centre and fly inward;
        // the centre piece is handed over last and snaps home.
        if (centre) {
          delay = 430;
        } else {
          delay = 70 + (row + col) * 55;
          tx = `${(col - 1) * 150}%`;
          ty = `${(row - 1) * 150}%`;
        }
      }
      tiles.push({ row, col, delay, tx, ty, centre });
    }
  }
  return tiles;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export default function ProgrammeDeck({
  images,
  choreography,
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

  // Pre-decode every photo so assemblies start instantly, even on first cycle.
  useEffect(() => {
    images.forEach(({ src }) => {
      const img = new Image();
      img.src = src;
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
      window.setTimeout(commit, reduced ? CROSSFADE_MS : COMMIT_MS),
    );
  }, [safeIndex, reduced]);

  useEffect(() => clearTimers, []);

  const frame = images[shown];
  const next = incoming !== null ? images[incoming] : null;
  const assembling = next !== null && !reduced;
  const tiles = useMemo(
    () => (assembling ? buildTiles(choreography) : []),
    [assembling, choreography],
  );

  return (
    <div
      className={`pd-frame relative h-full w-full overflow-hidden bg-ink ${className}`}
    >
      {/* Outgoing photo — recedes underneath while the pieces land. */}
      <img
        src={frame.src}
        alt={frame.alt}
        className={`pd-base img-mono absolute inset-0 h-full w-full object-cover ${
          assembling ? "pd-recede" : ""
        }`}
      />

      {/* Reduced motion: a quiet crossfade instead of an assembly. */}
      {next && reduced && (
        <img
          src={next.src}
          alt=""
          aria-hidden="true"
          className="pd-base pd-fade img-mono absolute inset-0 h-full w-full object-cover"
        />
      )}

      {/* Assembly: nine tiles of the incoming photo settling into place. */}
      {assembling && next && (
        <div key={`tiles-${runId}`} className={`pd-tiles pd-${choreography}`} aria-hidden="true">
          {tiles.map((tile) => (
            <div
              key={`${tile.row}-${tile.col}`}
              className={`pd-tile img-mono${
                choreography === "converge" && tile.centre ? " pd-tile-centre" : ""
              }`}
              style={
                {
                  left: `${(tile.col * 100) / COLS}%`,
                  top: `${(tile.row * 100) / ROWS}%`,
                  width: `calc(100% / ${COLS})`,
                  height: `calc(100% / ${ROWS})`,
                  backgroundImage: `url(${next.src})`,
                  backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
                  backgroundPosition: `${tile.col * 50}% ${tile.row * 50}%`,
                  animationDelay: `${tile.delay}ms`,
                  "--tx": tile.tx,
                  "--ty": tile.ty,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Faint blueprint seams — visible while the frame is in pieces. */}
      {assembling && <div key={`seams-${runId}`} className="pd-seams" aria-hidden="true" />}

      {/* The last piece clicks home with an ochre outline. */}
      {assembling && (
        <div
          key={`click-${runId}`}
          className={`pd-click pd-click-${choreography}`}
          aria-hidden="true"
        />
      )}

      {/* A sweep of light passes over the finished frame. */}
      {assembling && (
        <div key={`sweep-${runId}`} className="pd-sweep" aria-hidden="true" />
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
