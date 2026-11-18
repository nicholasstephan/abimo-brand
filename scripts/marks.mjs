// Writes the standalone pencil-mark SVGs in marks/svg/ from marks/marks.js,
// with DEFAULT_SETTINGS and a fixed seed per mark. Run: node scripts/marks.mjs
// (or npm run marks). Output is deterministic; running it twice changes nothing.
//
// Each mark comes in three files:
//   <mark>-light.svg  the accent of the light theme, as a literal
//   <mark>-dark.svg   the accent of the dark theme, as a literal
//   <mark>-mono.svg   currentColor, to take the colour of the text around it
// The theme colours are read from tokens.css, so they follow it.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_SETTINGS, MARK_LABELS, MARK_TYPES, markSVG } from "../marks/marks.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "marks", "svg");

// --accent per theme, from the [data-theme="…"] blocks of tokens.css.
const tokens = readFileSync(join(root, "tokens.css"), "utf8");
function themeToken(theme, name) {
  const start = tokens.indexOf(`[data-theme="${theme}"]`);
  if (start < 0) throw new Error(`tokens.css has no ${theme} theme`);
  const block = tokens.slice(tokens.indexOf("{", start), tokens.indexOf("}", start));
  const m = block.match(new RegExp(`${name}\\s*:\\s*([^;]+);`));
  if (!m) throw new Error(`tokens.css has no ${name} in the ${theme} theme`);
  return m[1].trim();
}
const COLOURS = {
  light: themeToken("light", "--accent"),
  dark: themeToken("dark", "--accent"),
  mono: "currentColor",
};

// Points at UI scale (px) and a fixed seed for each mark, chosen to show
// it at its usual size. Change a seed only to change that file's drawing.
const MARKS = {
  arrow:       { points: [[0, 48], [120, 0]], seed: 7 },
  curvedArrow: { points: [[0, 64], [128, 40], [28, 0]], seed: 4217 },
  underline:   { points: [[0, 0], [140, 2]], seed: 12 },
  circle:      { points: [[0, 0], [96, 40]], seed: 9 },
  bracket:     { points: [[0, 0], [0, 96]], seed: 3 },
  tick:        { points: [[0, 0], [36, 32]], seed: 5 },
  asterisk:    { points: [[0, 0], [28, 28]], seed: 21 },
  crossOut:    { points: [[0, 4], [140, 0]], seed: 8 },
};

const fileName = (type) => type.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

mkdirSync(out, { recursive: true });
for (const type of MARK_TYPES) {
  const { points, seed } = MARKS[type];
  const label = `${MARK_LABELS[type]}, a pencil mark`;
  for (const [variant, color] of Object.entries(COLOURS)) {
    const svg = markSVG(type, points, DEFAULT_SETTINGS, seed, { color })
      .replace("<svg ", `<svg role="img" aria-label="${label}" `)
      .replace(">\n", `>\n  <title>${label}</title>\n`);
    writeFileSync(join(out, `${fileName(type)}-${variant}.svg`), svg + "\n");
  }
}
