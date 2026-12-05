#!/usr/bin/env node
/**
 * Generates the illustrated cover images used by DEMONSTRATION courses
 * (public/demo/covers/<category-slug>.svg). Real courses use photos uploaded
 * by instructors; these covers exist so demo data looks complete without
 * relying on third-party photos.
 *
 * Usage: node scripts/demo/generate-cover-art.mjs
 * Icon geometry comes from lucide-react (ISC license).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const iconsDir = join(root, "node_modules", "lucide-react", "dist", "esm", "icons");
const outDir = join(root, "public", "demo", "covers");

/** slug → [icon key, gradient start, gradient end] */
const CATEGORIES = {
  swimming: ["waves", "#38bdf8", "#0369a1"],
  football: ["goal", "#4ade80", "#15803d"],
  basketball: ["basketball", "#fb923c", "#c2410c"],
  gymnastics: ["person-standing", "#f472b6", "#be185d"],
  "martial-arts": ["hand-fist", "#f87171", "#b91c1c"],
  "drawing-arts": ["palette", "#ff9b7f", "#e3401d"],
  music: ["music", "#a78bfa", "#6d28d9"],
  ballet: ["feather", "#fda4af", "#e11d48"],
  "dabke-dance": ["footprints", "#fbbf24", "#b45309"],
  chess: ["chess-king", "#94a3b8", "#1e293b"],
  "horse-riding": ["chess-knight", "#d6a26a", "#7c4a1e"],
  languages: ["languages", "#2dd4bf", "#0f766e"],
  mathematics: ["calculator", "#818cf8", "#4338ca"],
  "programming-robotics": ["bot", "#22d3ee", "#0e7490"],
  "school-preparation": ["backpack", "#facc15", "#b45309"],
  "educational-workshops": ["lightbulb", "#34d399", "#047857"],
};

async function loadIconNode(key) {
  const file = join(iconsDir, `${key}.mjs`);
  const mod = await import(pathToFileURL(file).href);
  if (mod.__iconData) return mod.__iconData.node;
  // Alias modules only re-export another icon file.
  const target = /from '\.\/(.+?)\.mjs'/.exec(readFileSync(file, "utf8"))?.[1];
  if (!target) throw new Error(`Cannot resolve icon ${key}`);
  return loadIconNode(target);
}

const escapeAttr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;");

function renderNode(node) {
  return node
    .map(([tag, attrs]) => {
      const attributes = Object.entries(attrs)
        .filter(([name]) => name !== "key")
        .map(([name, value]) => `${name}="${escapeAttr(value)}"`)
        .join(" ");
      return `<${tag} ${attributes}/>`;
    })
    .join("");
}

/** Deterministic pseudo-random generator so output is stable across runs. */
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function cover(slug, iconMarkup, from, to, index) {
  const random = seeded(index + 7);
  const pattern = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++) {
      const x = col * 180 + (row % 2) * 90 + random() * 40 - 20;
      const y = row * 175 + random() * 40 - 30;
      const rotate = Math.round(random() * 50 - 25);
      const scale = (2.2 + random() * 1.2).toFixed(2);
      pattern.push(
        `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${rotate}) scale(${scale})">${iconMarkup}</g>`,
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" role="img" aria-label="${slug}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.45" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
<filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#000000" flood-opacity="0.22"/></filter>
</defs>
<rect width="1200" height="800" fill="url(#bg)"/>
<g fill="none" stroke="#ffffff" stroke-opacity="0.13" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${pattern.join("")}</g>
<circle cx="1080" cy="90" r="220" fill="#ffffff" fill-opacity="0.08"/>
<circle cx="110" cy="760" r="260" fill="#ffffff" fill-opacity="0.07"/>
<ellipse cx="600" cy="400" rx="420" ry="320" fill="url(#glow)"/>
<g filter="url(#shadow)"><rect x="440" y="240" width="320" height="320" rx="88" fill="#ffffff"/></g>
<g transform="translate(480 280) scale(10)" fill="none" stroke="${to}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${iconMarkup}</g>
</svg>
`;
}

mkdirSync(outDir, { recursive: true });
let index = 0;
for (const [slug, [icon, from, to]] of Object.entries(CATEGORIES)) {
  const markup = renderNode(await loadIconNode(icon));
  writeFileSync(join(outDir, `${slug}.svg`), cover(slug, markup, from, to, index++));
}
console.log(`Generated ${index} demo covers in public/demo/covers`);
