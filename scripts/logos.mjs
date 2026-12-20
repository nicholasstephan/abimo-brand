// Writes the static logo SVGs in logo/ from the geometry of the brand
// board (ideas.html, kept in the archive repo under design/abimo brand/):
// its #mark and #tile symbols and its drawnWord() function. Run: node scripts/logos.mjs
// Output is deterministic; running it twice changes nothing.
//
// The "abimo Desk" lockup also needs Inter's outlines, read from
// fonts/inter/InterVariable.woff2 with fontkit (a dev dependency: run
// npm install once first). Desk is written as filled paths, so the SVG
// needs no font.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { openSync as openFont } from "fontkit";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "logo");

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
// Rounded to drop float noise (13.420000000000002); the board renders the same box.
const n = (x) => +x.toFixed(3);
function drawnWord({ ink, accent }, w = 9) {
  const c = 70, r = 24, dotR = w * 0.62 + 2, dotY = c - r - 22, dotTop = dotY - dotR,
        k = `stroke="${ink}" stroke-width="${w}" stroke-linecap="round" fill="none"`, core = Math.min(9, r - w / 2 - 4);
  const ax = 29, aStem = ax + r, bStem = aStem + w + GAPS.ab, bx = bStem + r, ix = bx + r + w + GAPS.bi;
  const m1 = ix + w + GAPS.im, m2 = m1 + 36, ox = m2 + 36 + w + GAPS.mo + r;
  const base = c + r + w / 2;
  const box = { left: ax - r - w / 2 - 3, right: ox + r + w / 2 + 3, top: dotTop - 3, bottom: base + 3 };
  // The ink's own edges: the b's ascender (round cap) tops out at dotTop,
  // every letter sits on base, and the o ends at oRight.
  const edges = { ascender: dotTop, base, oRight: ox + r + w / 2 };
  const body = [
    `  <circle cx="${ax}" cy="${c}" r="${r}" ${k}/><path d="M${aStem} ${c - r} V${c + r}" ${k}/>`,
    `  <circle cx="${ax}" cy="${c}" r="${core}" fill="${accent}"/>`,
    `  <path d="M${bStem} ${dotTop + w / 2} V${c + r}" ${k}/><circle cx="${bx}" cy="${c}" r="${r}" ${k}/>`,
    `  <path d="M${ix} ${c - r} V${c + r}" ${k}/><circle cx="${ix}" cy="${dotY}" r="${dotR}" fill="${ink}"/>`,
    `  <path d="M${m1} ${c + r} V${c - 6} a18 18 0 0 1 36 0 V${c + r} M${m2} ${c - 6} a18 18 0 0 1 36 0 V${c + r}" ${k}/>`,
    `  <circle cx="${ox}" cy="${c}" r="${r}" ${k}/>`,
  ].join("\n") + "\n";
  return { box, edges, body };
}

function wordmark(colours) {
  const { box: { left, right, top, bottom }, body } = drawnWord(colours);
  return svg(`${n(left)} ${n(top)} ${n(right - left)} ${n(bottom - top)}`, "abimo", body);
}

// The "abimo Desk" lockup: the drawn wordmark, a word space, then "Desk" in
// Inter Light (wght 300, at the display optical size, opsz 32), outlined.
// Desk sits on the wordmark's baseline (the ink's bottom edge) and its cap
// height equals the b's ascender (the top of its round cap), so D and k
// stand exactly as tall as the b. The space is Inter's own, at that size.
const DESK = { text: "Desk", wght: 300, opsz: 32 };
const inter = openFont(join(root, "fonts", "inter", "InterVariable.woff2"))
  .getVariation({ wght: DESK.wght, opsz: DESK.opsz });

// A glyph's outline, scaled to the lockup and flipped to SVG's y-down,
// with every number rounded so the output is stable.
function outline(path, x0, y0, scale) {
  const X = (x) => n(x0 + x * scale), Y = (y) => n(y0 - y * scale);
  return path.commands.map(({ command, args }) => {
    const p = [];
    for (let i = 0; i < args.length; i += 2) p.push(`${X(args[i])} ${Y(args[i + 1])}`);
    return { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" }[command] + p.join(" ");
  }).join("");
}

function lockup({ ink, accent }) {
  const { box, edges, body } = drawnWord({ ink, accent });
  const scale = (edges.base - edges.ascender) / inter.capHeight;
  let x = edges.oRight + inter.layout(" ").positions[0].xAdvance * scale;
  const run = inter.layout(DESK.text);
  const d = run.glyphs.map((g, i) => {
    const pos = run.positions[i], part = outline(g.path, x + pos.xOffset * scale, edges.base - pos.yOffset * scale, scale);
    x += pos.xAdvance * scale;
    return part;
  }).join("");
  // Desk's right edge is its ink's, the k's, plus the wordmark's 3 of margin.
  const last = run.glyphs.at(-1), lastX = x - run.positions.at(-1).xAdvance * scale;
  const right = lastX + last.bbox.maxX * scale + 3;
  const { left, top, bottom } = box;
  return svg(`${n(left)} ${n(top)} ${n(right - left)} ${n(bottom - top)}`, "abimo Desk",
    body + `  <path d="${d}" fill="${ink}"/>\n`);
}

mkdirSync(out, { recursive: true });
const write = (name, text) => writeFileSync(join(out, name), text);
for (const [theme, colours] of Object.entries(THEMES)) {
  write(`mark-${theme}.svg`, mark(colours));
  write(`tile-${theme}.svg`, tile(colours));
  write(`wordmark-${theme}.svg`, wordmark(colours));
  write(`lockup-${theme}.svg`, lockup(colours));
}
// One colour, taken from the surrounding text: the core in the same colour.
write("mark-mono.svg", mark({ ink: "currentColor", accent: "currentColor" }));
write("lockup-mono.svg", lockup({ ink: "currentColor", accent: "currentColor" }));
