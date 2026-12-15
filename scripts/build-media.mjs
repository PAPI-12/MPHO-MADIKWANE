#!/usr/bin/env node
/**
 * Responsive media pipeline — the single source of truth for public/images.
 *
 * Source masters live in `options/media-masters/` (never shipped in the
 * image, never referenced by the app). For every master this script writes:
 *
 *   - WebP renditions at 480 / 960 / 1600 px (capped at the intrinsic width),
 *     with monochrome baked in (the site renders all photography grayscale —
 *     no per-frame GPU filter, smaller bytes) and a short content hash in the
 *     filename so the files can be cached `immutable` forever.
 *   - a 24 px LQIP (low-quality image placeholder) as a base64 data URI.
 *   - hero MP4s (`.mp4` masters) copied with the same hashing scheme.
 *   - `src/data/media.ts` — the typed manifest the <Photo> component reads:
 *     dimensions (CLS-free layout), srcset, and the instant LQIP.
 *
 * Re-run after adding or replacing any master:  node scripts/build-media.mjs
 * Requires ImageMagick (`convert`). Deterministic; safe to re-run.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MASTERS = path.join(ROOT, "options", "media-masters");
const OUT_IMAGES = path.join(ROOT, "public", "images");
const MANIFEST = path.join(ROOT, "src", "data", "media.ts");

const WIDTHS = [480, 960, 1600];
const MAX_EDGE = 1600;
const QUALITY = 72;
const LQIP_WIDTH = 24;

/** Dimensions of the mp4 masters (MP4 has no cheap runtime probe here). */
const VIDEO_DIMS = {
  "about-hero.mp4": { w: 1280, h: 704 },
  "programs-hero.mp4": { w: 1280, h: 720 },
};

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(jpe?g|png|mp4)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

function convert(args) {
  execFileSync("convert", args, { stdio: ["ignore", "ignore", "inherit"] });
}

function dimensions(file) {
  const out = execFileSync("identify", ["-format", "%w %h", file], {
    encoding: "utf8",
  }).trim();
  const [w, h] = out.split(" ").map(Number);
  return { w, h };
}

function hash8(buffer) {
  return crypto.createHash("sha1").update(buffer).digest("hex").slice(0, 8);
}

const masters = walk(MASTERS).sort();
if (masters.length === 0) {
  console.error(`No masters found in ${MASTERS}`);
  process.exit(1);
}

// Clean generated output so re-runs never leave stale hashed files behind.
if (fs.existsSync(OUT_IMAGES)) {
  for (const file of walk(OUT_IMAGES).concat(
    fs
      .readdirSync(OUT_IMAGES, { recursive: true })
      .filter((f) => /\.(webp|mp4)$/i.test(String(f)))
      .map((f) => path.join(OUT_IMAGES, String(f)))
  )) {
    if (/\.(webp|mp4)$/i.test(file)) fs.rmSync(file, { force: true });
  }
}

const photos = {};
const videos = {};
let written = 0;

for (const master of masters) {
  const rel = path.relative(MASTERS, master);
  const isVideo = /\.mp4$/i.test(rel);

  if (isVideo) {
    const buf = fs.readFileSync(master);
    const name = rel.replace(/\.mp4$/i, "");
    const destRel = `${name}.${hash8(buf)}.mp4`;
    const dest = path.join(OUT_IMAGES, destRel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    const dims = VIDEO_DIMS[path.basename(rel)] ?? { w: 1280, h: 720 };
    videos[`/images/${rel.replace(/\.mp4$/i, ".mp4")}`] = {
      src: `/images/${destRel}`,
      w: dims.w,
      h: dims.h,
    };
    written += 1;
    continue;
  }

  const key = `/images/${rel.replace(/\.(jpe?g|png)$/i, ".jpg")}`;
  const stem = rel.replace(/\.(jpe?g|png)$/i, "");
  const { w: srcW, h: srcH } = dimensions(master);
  const ratio = srcH / srcW;

  const widths = [...new Set([...WIDTHS.filter((w) => w < srcW), Math.min(srcW, MAX_EDGE)])].sort(
    (a, b) => a - b
  );

  const renditions = [];
  for (const w of widths) {
    const tmp = path.join(OUT_IMAGES, `${stem}-${w}.webp`);
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    convert([
      master,
      "-auto-orient",
      "-grayscale",
      "Rec709Luma",
      "-brightness-contrast",
      "0x4", // matches the old img-mono contrast(1.05)
      "-resize",
      `${w}x`,
      "-strip",
      "-quality",
      String(QUALITY),
      "-define",
      "webp:method=4",
      tmp,
    ]);
    const buf = fs.readFileSync(tmp);
    const hashed = `${stem}-${w}.${hash8(buf)}.webp`;
    fs.renameSync(tmp, path.join(OUT_IMAGES, hashed));
    renditions.push({
      w,
      url: `/images/${hashed}`,
      bytes: buf.length,
    });
    written += 1;
  }

  // LQIP — tiny blur-up placeholder inlined into the HTML.
  const lqipFile = `/tmp/mm-lqip-${stem.replace(/\//g, "_")}.webp`;
  convert([
    master,
    "-auto-orient",
    "-grayscale",
    "Rec709Luma",
    "-brightness-contrast",
    "0x4",
    "-resize",
    `${LQIP_WIDTH}x`,
    "-strip",
    "-quality",
    "35",
    lqipFile,
  ]);
  const lqip = `data:image/webp;base64,${fs.readFileSync(lqipFile).toString("base64")}`;
  fs.rmSync(lqipFile, { force: true });

  const mid = renditions[Math.min(1, renditions.length - 1)];
  const largest = renditions[renditions.length - 1];
  photos[key] = {
    w: Math.min(srcW, MAX_EDGE),
    h: Math.round(Math.min(srcW, MAX_EDGE) * ratio),
    src: mid.url,
    srcSet: renditions.map((r) => `${r.url} ${r.w}w`).join(", "),
    lqip,
    bytes: largest.bytes,
  };
}

const body = `/**
 * GENERATED by scripts/build-media.mjs — do not edit by hand.
 *
 * Every photo key ("/images/city.jpg") maps to content-hashed WebP
 * renditions (immutable-cacheable), intrinsic dimensions (zero layout
 * shift) and an inline 24 px LQIP that paints the moment HTML arrives.
 * Video keys ("/images/about-hero.mp4") map to optimised, mono, silent,
 * faststart MP4s.
 */
export type PhotoEntry = {
  w: number;
  h: number;
  /** Mid-weight default rendition. */
  src: string;
  /** "…-480.<hash>.webp 480w, …-960.<hash>.webp 960w, …" */
  srcSet: string;
  /** Inline data-URI placeholder (base64 WebP, 24 px wide). */
  lqip: string;
  /** Size of the largest rendition in bytes. */
  bytes: number;
};

export type VideoEntry = { src: string; w: number; h: number };

export const PHOTOS: Record<string, PhotoEntry> = ${JSON.stringify(photos, null, 2)};

export const VIDEOS: Record<string, VideoEntry> = ${JSON.stringify(videos, null, 2)};

export function photo(key: string): PhotoEntry | undefined {
  return PHOTOS[key];
}

export function video(key: string): VideoEntry | undefined {
  return VIDEOS[key];
}
`;

fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, body);

// Preload hints for the home LCP image — injected into <head> by vite.config.ts.
const heroKey = "/images/gen-social.jpg";
const hero = photos[heroKey];
fs.writeFileSync(
  path.join(ROOT, "src", "data", "preloads.json"),
  JSON.stringify(
    {
      homeHero: hero
        ? { href: hero.src, srcSet: hero.srcSet, sizes: "100vw", type: "image/webp" }
        : null,
    },
    null,
    2
  )
);

console.log(
  `media: ${masters.length} masters → ${written} files (${Object.keys(photos).length} photos, ${Object.keys(videos).length} videos) → ${path.relative(ROOT, MANIFEST)}`
);
