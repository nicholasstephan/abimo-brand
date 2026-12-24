# @abimo/brand

Abimo's brand as plain files: the design tokens, the self-hosted fonts and
the logos. Abimo Desk (the app) and the Abimo website both install it as a
dependency straight from git, so they draw from one source.

**The brand guidelines** are [`guidelines/index.html`](guidelines/index.html):
naming, logo, colour, type, voice, motion, the Companion, the pencil
marks and cards. Open it straight
from disk; it loads only this package's own files.

There is **no build step, and none may ever be added.** The package is
installed from git as committed, so every file it ships is committed as-is.
A change is made to the files themselves. The logos are the only generated
files, and their output is committed too (see below).

## Install

```sh
npm i github:nicholasstephan/abimo-brand
```

which writes `"@abimo/brand": "github:nicholasstephan/abimo-brand"` into
`package.json`. Every Abimo product follows `main`; there are no release
tags. The lockfile records the commit installed, so take the latest brand
with:

```sh
npm update @abimo/brand
```

## Use

```css
@import "@abimo/brand/tokens.css";   /* colours, elevation, type, spacing, radii, motion */
@import "@abimo/brand/fonts.css";    /* @font-face for Inter and Caveat */
```

Set `data-theme="light"` or `data-theme="dark"` on `<html>`; light is the
default. Then use the custom properties (`var(--surface)`, `var(--ink)`,
`var(--accent)`, `var(--space-4)`, …). The fonts are used by name:
`font-family: "Inter"` for type, `"Caveat"` (600 or 700) for the hand.

Logos are files: `@abimo/brand/logo/mark-light.svg`, and so on. Pick the
`-light` file on a light surface and `-dark` on a dark one. `mark-mono.svg`
and `lockup-mono.svg` take `currentColor`, for one-colour use (inline it so it inherits the
colour).

## Pencil marks

The hand-drawn marks Abimo uses to point things out: arrows, rings,
underlines and the like, drawn as a pencil would and paired with Caveat
notes. They are made in code, not stored as pictures, so one style
serves every product: an annotation tool, a drawn walkthrough, a page.

`marks/marks.js` is the generator: a plain ES module with no DOM access
and no dependencies. A mark is drawn from a type, its points, the
settings and a seed, and comes back as SVG path data, one path per
pencil stroke, in the order a hand draws them. The same four always give
the same mark; a new seed redraws it a little differently.

```js
import { drawMark, markSVG, pointsFromDrag } from "@abimo/brand/marks/marks.js";

const mark = drawMark("arrow", [[40, 200], [180, 120]], {}, 7);
// { type, strokes: [{ role, d, length }, …], bounds: { x, y, w, h } }

const svg = markSVG("circle", [[0, 0], [80, 44]], { color: "ink" }, 3);
// a standalone <svg> string, cropped to the mark
```

Points are `[x, y]` pairs in your own units (px on screen). There are
eight marks, and each reads its points one of three ways (`MARK_POINTS`):

| Mark | Points |
|---|---|
| `arrow` | `[A, B]`: from A, head at B. |
| `curvedArrow` | `[A, B, C]`: from A, head at B, bent toward C. Without C it bows upward, as a drag would. |
| `underline` | `[A, B]`: from A to B. |
| `circle` | `[A, B]`: a ring around the box with corners A and B. |
| `bracket` | `[A, B]`: from A to B, with turned-in ends; drawn downward, the ends turn right. |
| `tick` | `[A, B]`: a tick filling the box A–B. |
| `asterisk` | `[A, B]`: three strokes in the box A–B. |
| `crossOut` | `[A, B]`: struck through from A to B and back. |

`pointsFromDrag(type, a, b)` gives the points a drag from `a` to `b`
places, for a drawing tool.

The settings, and their defaults (`DEFAULT_SETTINGS`). Leave one out to
get its default; out-of-range values are clamped (`normalizeSettings`).

| Setting | Default | What it does |
|---|---|---|
| `strokeWidth` | 1.75 | Line width, px. |
| `wobble` | 0.35 | Hand tremor and bow, 0–1. |
| `overshoot` | 0.3 | How far strokes run past their ends, 0–1. |
| `headSize` | 11 | Arrowhead barb length, px. |
| `headAngle` | 30 | Degrees between barb and shaft. |
| `color` | `"accent"` | `"accent"` for `var(--accent)`, `"ink"` for `var(--ink-secondary)`. |
| `speed` | 700 | Draw-on speed, px per second. |
| `noteSize` | 26 | Caveat note size, px. |
| `noteTilt` | -2 | Caveat note tilt, degrees. |

`marks/draw.js` puts marks on a page. It needs `tokens.css` for the
colours and `fonts.css` for Caveat.

```js
import { drawMarkOn, placeNote, drawScene } from "@abimo/brand/marks/draw.js";

await drawMarkOn(svgOrElement, { type: "underline", points: [[0, 40], [200, 42]], seed: 1 }, settings);
await placeNote(svgOrElement, { text: "start here", x: 120, y: 20 }, settings);
await drawScene(svgOrElement, [note, arrow], settings);   // one after another
```

Each appends to the `<svg>` it is given (or to an overlay `<svg>` it
makes inside any other element, in that element's px), with round caps
and joins, and draws the strokes on in a hand's order, timed by `speed`
and the motion tokens. Each returns a promise that resolves with the
mark's `<g>` once it is down. Under `prefers-reduced-motion` everything
is shown whole at once and the promises resolve straight away.

For slides, documents and anything not built in code, each mark is also a
file in `marks/svg/`: `arrow-light.svg`, `arrow-dark.svg`, `arrow-mono.svg`,
and the same for `curved-arrow`, `underline`, `circle`, `bracket`, `tick`,
`asterisk` and `cross-out`. They are drawn with the default settings and a
fixed seed each. The `-light` and `-dark` files carry that theme's accent
from `tokens.css` as a fixed colour; `-mono` takes `currentColor` (inline it
so it inherits). Regenerate them with `npm run marks` (or
`node scripts/marks.mjs`) after changing `marks.js` or the accent; the output
is deterministic, so a rerun on unchanged sources leaves `git status` clean.
Commit what it writes, and never edit the files by hand.

## Files

| File | What it is |
|---|---|
| `tokens.css` | The brand tokens, light and dark: surfaces, ink, line, accent, status colours, shadows, focus ring, font stacks, display text sizes, spacing, radii, motion. Values and names are the app's own (`design/tokens.css`), so the app can import this and drop its copies, except that `--ink-tertiary` (both themes) was raised to meet WCAG AA text contrast (4.5:1), the light `--accent-surface` was set to the sunken well's lightness (words on it are ink, never orange), and `--accent-line`, the wash's hairline, was added. The app layers its desktop density (`--control-height`, the 11–17px UI text sizes) and its chrome-only tokens on top. |
| `fonts.css` | `@font-face` rules for the fonts below, with relative URLs. |
| `fonts/inter/` | Inter 4.1 variable, roman and italic (woff2), from the rsms/inter release, with `OFL.txt`. |
| `fonts/caveat/` | Caveat 600 and 700 (woff2, latin and latin-ext subsets), from Fontsource 5.3.0, with `OFL.txt` from google/fonts. |
| `logo/mark-{light,dark}.svg` | The mark: a bowl and a tangent stem with an orange core. |
| `logo/mark-mono.svg` | The mark in `currentColor`. |
| `logo/tile-{light,dark}.svg` | The mark knocked out of a rounded square (the app icon / file tile). |
| `logo/wordmark-{light,dark}.svg` | The drawn wordmark, "abimo". |
| `logo/lockup-{light,dark}.svg` | The "abimo Desk" lockup: the wordmark, then *Desk* in Inter Light outlined to paths, its cap height matched to the b's ascender. |
| `logo/lockup-mono.svg` | The lockup in `currentColor`. |
| `marks/marks.js` | The pencil-mark generator: points, settings and a seed in, SVG path data out. No DOM, no dependencies. |
| `marks/draw.js` | Draws pencil marks and Caveat notes into a page's SVG, with the draw-on motion. |
| `marks/marks.test.js` | Tests for `marks.js` (`npm test`, Node's built-in runner), including fixtures from the lab the marks were tuned in. |
| `marks/svg/<mark>-{light,dark,mono}.svg` | Each of the eight pencil marks as a standalone SVG: the light or dark accent, or `currentColor`. |
| `scripts/logos.mjs` | Writes everything in `logo/` (`npm run logos`). |
| `package-lock.json` | Pins the one dev dependency, `fontkit`, which `scripts/logos.mjs` uses to read Inter's outlines. Nothing that ships depends on it. |
| `scripts/marks.mjs` | Writes everything in `marks/svg/` (`npm run marks`). |
| `guidelines/index.html` | The brand guidelines: the reference for anything made for Abimo. One self-contained page that uses only this package's files (`../tokens.css`, `../fonts.css`, `../logo/`, `../marks/svg/`), reads its colour swatches from `tokens.css` at runtime, and works from `file://`. |
| `LICENSE` | The MIT licence, for the code and tokens (see Licences). |
| `TRADEMARKS.md` | The terms for the Abimo name and the logos: trademarks, all rights reserved. |

## Regenerate the logos

```sh
node scripts/logos.mjs     # or: npm run logos
```

It writes `logo/` from the brand board's geometry (the `#mark` and `#tile`
symbols and `drawnWord()` in `ideas.html`, which stays in the archive repo
under `design/abimo brand/`) and the theme colours from `tokens.css`. The output is deterministic: run on unchanged sources, it
leaves `git status` clean. Commit what it writes.

The lockup's *Desk* is outlined from `fonts/inter/InterVariable.woff2` with
[fontkit](https://github.com/foliojs/fontkit), a dev dependency, so run
`npm install` once before regenerating. It is a tool for the script only:
the package ships no code that needs it, and nothing is built on install.

## Licences

- **Code and tokens**: MIT (`LICENSE`), © Nicholas Stephan. That covers
  `tokens.css`, `fonts.css`, `marks/` (with the generated `marks/svg/`),
  `scripts/` and the code of `guidelines/`.
- **Fonts**: Inter and Caveat are under the SIL Open Font License 1.1. The
  licence text sits beside each family (`fonts/*/OFL.txt`).
- **Logos and the Abimo name**: the mark, the tile, the wordmark, the
  lockup (everything in `logo/`) and the name "Abimo" are trademarks, all
  rights reserved, and are **not** under the MIT licence. They may be used
  unaltered to refer to Abimo or link to it; not altered, not to suggest
  endorsement, and not in another product's name or logo. The terms are in
  [`TRADEMARKS.md`](TRADEMARKS.md).

`package.json` gives `"license": "MIT AND OFL-1.1"`: the two licences the
shipped files carry. The trademark terms sit beside them, not inside them.
