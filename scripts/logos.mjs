// Writes the static logo SVGs in logo/ from the geometry of the brand
// board (ideas.html, kept in the archive repo under design/abimo brand/):
// its #mark and #tile symbols and its drawnWord() function. Run: node scripts/logos.mjs
// Output is deterministic; running it twice changes nothing.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "logo");

// Colours from tokens.css: --ink, --accent, --surface per theme.
const THEMES = {
  light: { ink: "#211f1c", accent: "#cd4800", surface: "#ffffff" },
  dark: { ink: "#f3f1ed", accent: "#ff8442", surface: "#161513" },
};

const svg = (viewBox, title, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none" role="img" aria-label="${title}">\n` +
  `  <title>${title}</title>\n${body}</svg>\n`;

// The mark: bowl r24 at (60,60), stem tangent at x=84, stroke 10, orange core.
const mark = ({ ink, accent }) =>
  svg("26 26 68 68", "abimo", [
    `  <circle cx="60" cy="60" r="24" stroke="${ink}" stroke-width="10" fill="none"/>`,
    `  <path d="M84 36 V84" stroke="${ink}" stroke-width="10" stroke-linecap="round"/>`,
    `  <circle cx="60" cy="60" r="9" fill="${accent}"/>`,
  ].join("\n") + "\n");

// The tile: the mark knocked out of an ink square.
const tile = ({ ink, accent, surface }) =>
  svg("0 0 120 120", "abimo", [
    `  <rect x="6" y="6" width="108" height="108" rx="28" fill="${ink}"/>`,
    `  <circle cx="58" cy="60" r="22" stroke="${surface}" stroke-width="10" fill="none"/>`,
    `  <path d="M80 38 V82" stroke="${surface}" stroke-width="10" stroke-linecap="round"/>`,
    `  <circle cx="58" cy="60" r="8.5" fill="${accent}"/>`,
  ].join("\n") + "\n");

// The drawn wordmark "abimo": drawnWord() with its defaults (w = 9, no Desk).
// Spacing is optical, the gap between outer edges per pair.
const GAPS = { ab: 14, bi: 8, im: 13, mo: 10 };
function wordmark({ ink, accent }, w = 9) {
  const c = 70, r = 24, dotR = w * 0.62 + 2, dotY = c - r - 22, dotTop = dotY - dotR,
        k = `stroke="${ink}" stroke-width="${w}" stroke-linecap="round" fill="none"`, core = Math.min(9, r - w / 2 - 4);
  const ax = 29, aStem = ax + r, bStem = aStem + w + GAPS.ab, bx = bStem + r, ix = bx + r + w + GAPS.bi;
  const m1 = ix + w + GAPS.im, m2 = m1 + 36, ox = m2 + 36 + w + GAPS.mo + r;
  const base = c + r + w / 2;
  const left = ax - r - w / 2 - 3, right = ox + r + w / 2 + 3;
  const top = dotTop - 3, bottom = base + 3;
  // Rounded to drop float noise (13.420000000000002); the board renders the same box.
  const n = (x) => +x.toFixed(3);
  return svg(`${n(left)} ${n(top)} ${n(right - left)} ${n(bottom - top)}`, "abimo", [
    `  <circle cx="${ax}" cy="${c}" r="${r}" ${k}/><path d="M${aStem} ${c - r} V${c + r}" ${k}/>`,
    `  <circle cx="${ax}" cy="${c}" r="${core}" fill="${accent}"/>`,
    `  <path d="M${bStem} ${dotTop + w / 2} V${c + r}" ${k}/><circle cx="${bx}" cy="${c}" r="${r}" ${k}/>`,
    `  <path d="M${ix} ${c - r} V${c + r}" ${k}/><circle cx="${ix}" cy="${dotY}" r="${dotR}" fill="${ink}"/>`,
    `  <path d="M${m1} ${c + r} V${c - 6} a18 18 0 0 1 36 0 V${c + r} M${m2} ${c - 6} a18 18 0 0 1 36 0 V${c + r}" ${k}/>`,
    `  <circle cx="${ox}" cy="${c}" r="${r}" ${k}/>`,
  ].join("\n") + "\n");
}

mkdirSync(out, { recursive: true });
const write = (name, text) => writeFileSync(join(out, name), text);
for (const [theme, colours] of Object.entries(THEMES)) {
  write(`mark-${theme}.svg`, mark(colours));
  write(`tile-${theme}.svg`, tile(colours));
  write(`wordmark-${theme}.svg`, wordmark(colours));
}
// One colour, taken from the surrounding text: the core in the same colour.
write("mark-mono.svg", mark({ ink: "currentColor", accent: "currentColor" }));
