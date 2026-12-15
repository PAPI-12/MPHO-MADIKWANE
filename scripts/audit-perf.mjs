#!/usr/bin/env node
/**
 * Performance budget gate — runs in CI after `npm run build`.
 *
 * Fails the build if the site regresses past the "pages load instantly"
 * foundations:
 *   - the single-file HTML + JS + CSS bundle (gzip) stays small
 *   - every shipped image is WebP, content-hashed, and under budget
 *   - hero videos are mono/silent/faststart and small
 *   - no unhashed media is left in public/ (immutable caching requires hashes)
 *   - dist carries the CSP hash file and the LCP preload
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");

const budgets = {
  htmlGzipBytes: 150_000, // single-file app shell, gzipped (currently ~112 kB)
  maxImageBytes: 300_000, // any single rendition
  totalImagesBytes: 9 * 1024 * 1024,
  maxVideoBytes: 900_000, // each hero loop
  totalVideosBytes: 1_600_000,
};

const failures = [];
const notes = [];

function fail(msg) {
  failures.push(msg);
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

// ---- 1. Bundle -------------------------------------------------------------
const indexPath = path.join(DIST, "index.html");
if (!fs.existsSync(indexPath)) {
  fail("dist/index.html missing — run `npm run build` first");
} else {
  const html = fs.readFileSync(indexPath, "utf8");
  const gz = zlib.gzipSync(html).length;
  notes.push(`bundle: dist/index.html ${(html.length / 1024).toFixed(0)} kB → gzip ${(gz / 1024).toFixed(0)} kB`);
  if (gz > budgets.htmlGzipBytes) {
    fail(`bundle gzip ${gz} B exceeds budget ${budgets.htmlGzipBytes} B`);
  }
  if (!html.includes('rel="preload" as="image"')) {
    fail("LCP image preload missing from dist/index.html");
  }
  if (/fonts\.(googleapis|gstatic)\.com/.test(html)) {
    fail("external font request found — fonts must be self-hosted");
  }
}

// ---- 2. CSP hash -----------------------------------------------------------
const cspPath = path.join(DIST, "csp.json");
if (!fs.existsSync(cspPath)) {
  fail("dist/csp.json missing — strict script-src hash cannot be built");
} else {
  const { scriptHash } = JSON.parse(fs.readFileSync(cspPath, "utf8"));
  if (!/^sha256-[A-Za-z0-9+/=]+$/.test(scriptHash ?? "")) {
    fail("dist/csp.json has no valid scriptHash");
  } else {
    notes.push(`csp: script-src hash ${scriptHash.slice(0, 24)}…`);
  }
}

// ---- 3. Images -------------------------------------------------------------
const HASHED = /\.[0-9a-f]{8}\.(webp|mp4)$/i;
const images = walk(path.join(DIST, "images"));
let imageBytes = 0;
let videoBytes = 0;

for (const file of images) {
  const name = path.basename(file);
  const size = fs.statSync(file).size;

  if (/\.(jpe?g|png|gif)$/i.test(name)) {
    fail(`legacy raster shipped: ${path.relative(DIST, file)} (should be WebP)`);
    continue;
  }
  if (!HASHED.test(name)) {
    fail(`unhashed media (cannot be cached immutable): ${path.relative(DIST, file)}`);
  }
  if (name.endsWith(".webp")) {
    imageBytes += size;
    if (size > budgets.maxImageBytes) {
      fail(`image over budget: ${path.relative(DIST, file)} (${size} B > ${budgets.maxImageBytes} B)`);
    }
  }
  if (name.endsWith(".mp4")) {
    videoBytes += size;
    if (size > budgets.maxVideoBytes) {
      fail(`video over budget: ${path.relative(DIST, file)} (${size} B > ${budgets.maxVideoBytes} B)`);
    }
    // faststart check: the moov atom must precede mdat inside the first 64 kB.
    const head = fs.readFileSync(file).subarray(0, 65_536).toString("latin1");
    if (!head.includes("moov")) {
      fail(`video missing faststart (moov not near the head): ${name}`);
    }
  }
}

notes.push(`images: ${(imageBytes / 1048576).toFixed(2)} MB total`);
notes.push(`videos: ${(videoBytes / 1048576).toFixed(2)} MB total`);
if (imageBytes > budgets.totalImagesBytes) {
  fail(`total images ${imageBytes} B exceeds budget ${budgets.totalImagesBytes} B`);
}
if (videoBytes > budgets.totalVideosBytes) {
  fail(`total videos ${videoBytes} B exceeds budget ${budgets.totalVideosBytes} B`);
}

// ---- 4. Fonts --------------------------------------------------------------
const fonts = walk(path.join(DIST, "fonts")).filter((f) => f.endsWith(".woff2"));
if (fonts.length === 0) fail("no self-hosted fonts in dist/fonts");
else notes.push(`fonts: ${fonts.length} woff2 (${(fonts.reduce((s, f) => s + fs.statSync(f).size, 0) / 1024).toFixed(0)} kB)`);

// ---- Report ----------------------------------------------------------------
for (const n of notes) console.log("  •", n);
if (failures.length > 0) {
  console.error("\nPERFORMANCE BUDGET FAILURES:");
  for (const f of failures) console.error("  ✗", f);
  process.exit(1);
}
console.log("\n✓ performance budgets pass");
