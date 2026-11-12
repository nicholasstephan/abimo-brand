# @abimo/brand

Abimo's brand as plain files: the design tokens, the self-hosted fonts and
the logos. Abimo Desk (the app) and the Abimo website both install it as a
dependency straight from git, so they draw from one source.

**The brand guidelines** are [`guidelines/index.html`](guidelines/index.html):
naming, logo, colour, type, voice, motion and the Companion. Open it straight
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
`package.json`. Pin a release with a tag:

```sh
npm i github:nicholasstephan/abimo-brand#v0.1.0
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
takes `currentColor`, for one-colour use (inline it so it inherits the
colour).

## Files

| File | What it is |
|---|---|
| `tokens.css` | The brand tokens, light and dark: surfaces, ink, line, accent, status colours, shadows, focus ring, font stacks, display text sizes, spacing, radii, motion. Values and names are the app's own (`design/tokens.css`), so the app can import this and drop its copies. The app layers its desktop density (`--control-height`, the 11–17px UI text sizes) and its chrome-only tokens on top. |
| `fonts.css` | `@font-face` rules for the fonts below, with relative URLs. |
| `fonts/inter/` | Inter 4.1 variable, roman and italic (woff2), from the rsms/inter release, with `OFL.txt`. |
| `fonts/caveat/` | Caveat 600 and 700 (woff2, latin and latin-ext subsets), from Fontsource 5.3.0, with `OFL.txt` from google/fonts. |
| `logo/mark-{light,dark}.svg` | The mark: a bowl and a tangent stem with an orange core. |
| `logo/mark-mono.svg` | The mark in `currentColor`. |
| `logo/tile-{light,dark}.svg` | The mark knocked out of a rounded square (the app icon / file tile). |
| `logo/wordmark-{light,dark}.svg` | The drawn wordmark, "abimo". |
| `scripts/logos.mjs` | Writes everything in `logo/`. |
| `guidelines/index.html` | The brand guidelines: the reference for anything made for Abimo. One self-contained page that uses only this package's files (`../tokens.css`, `../fonts.css`, `../logo/`), reads its colour swatches from `tokens.css` at runtime, and works from `file://`. Rules still awaiting the owner are tagged *proposed*. |

## Regenerate the logos

```sh
node scripts/logos.mjs     # or: npm run logos
```

It writes `logo/` from the brand board's geometry (the `#mark` and `#tile`
symbols and `drawnWord()` in `ideas.html`, which stays in the archive repo
under `design/abimo brand/`) and the theme colours from `tokens.css`. The output is deterministic: run on unchanged sources, it
leaves `git status` clean. Commit what it writes.

## To do

- The **"abimo Desk" lockup** (the wordmark with *Desk* in Inter Light, cap
  height matched to the b's ascender). It needs Inter's glyphs outlined to
  paths so the SVG doesn't depend on an installed font, so it isn't here yet.

## Licences

- **Fonts**: Inter and Caveat are under the SIL Open Font License 1.1. The
  licence text sits beside each family (`fonts/*/OFL.txt`).
- **Logos and the Abimo name**: Abimo's marks. Licence: **TBD**, to be decided
  by the owner.
