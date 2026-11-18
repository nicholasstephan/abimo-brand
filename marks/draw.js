// Abimo pencil marks — putting them on a page (@abimo/brand/marks/draw.js).
//
// A small browser helper over ./marks.js. It appends a mark's strokes
// to an SVG and draws them on like a pencil, stroke by stroke in the
// order a hand draws them, at the settings' `speed` (px per second).
// Notes are set in Caveat and written on left to right. Under
// prefers-reduced-motion everything is shown whole at once.
//
//   drawMarkOn(target, { type, points, seed }, settings, { delay })
//     -> Promise<SVGGElement>   resolves when the last stroke is down
//   placeNote(target, { text, x, y }, settings, { delay })
//     -> Promise<SVGGElement>   resolves when the note is written
//   drawScene(target, items, settings)
//     -> Promise<SVGGElement[]> marks and notes one after another
//
// `target` is an <svg> (or a <g> inside one), or any other element, in
// which case an overlay <svg> filling it is made once and reused; its
// units are the element's px from its top left. The element should be
// positioned (relative, absolute, …) for the overlay to sit on it.
//
// Colour is var(--accent), or var(--ink-secondary) when settings.color
// is "ink", so load @abimo/brand/tokens.css; notes need fonts.css for
// Caveat. Timings follow the motion tokens (--dur-fast between strokes,
// --dur-med between marks, --dur-slow as the shortest note,
// --ease-standard), with the token values as fallbacks.
//
// This is lifted from the pencil-marks lab, where the person tuned it.

import { drawMark, normalizeSettings } from "./marks.js";

const SVGNS = "http://www.w3.org/2000/svg";

function el(name, attrs, parent) {
  const n = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (parent) parent.appendChild(n);
  return n;
}

function tokenMs(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return fallback;
  return v.endsWith("ms") ? n : v.endsWith("s") ? n * 1000 : n;
}

function motion() {
  const ease = getComputedStyle(document.documentElement).getPropertyValue("--ease-standard").trim();
  return {
    fast: tokenMs("--dur-fast", 120), // pencil lift between strokes
    med: tokenMs("--dur-med", 200),   // pause between marks
    slow: tokenMs("--dur-slow", 320), // shortest note write
    ease: ease || "cubic-bezier(.2, 0, .2, 1)",
  };
}

/** True when the reader asked for reduced motion: marks are then shown whole. */
export function prefersReducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The CSS colour a settings object names. */
export function markColor(settings) {
  return normalizeSettings(settings).color === "ink" ? "var(--ink-secondary)" : "var(--accent)";
}

/**
 * The <svg> (or <g>) to draw into. An <svg> or SVG group is used as it
 * is; any other element gets one overlay <svg>, made once and reused.
 */
export function surfaceFor(target) {
  if (!target) throw new Error("pencil marks: no target element");
  if (target.namespaceURI === SVGNS) return target;
  let svg = target.querySelector(":scope > svg[data-pencil-marks]");
  if (!svg) {
    svg = el("svg", { "data-pencil-marks": "", "aria-hidden": "true" });
    svg.style.cssText =
      "position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none";
    target.appendChild(svg);
  }
  return svg;
}

const animated = (node) => typeof node.animate === "function" && !prefersReducedMotion();

const settle = (anim) => (anim && anim.finished ? anim.finished.catch(() => {}) : Promise.resolve());

/**
 * Append a mark and draw it on. Resolves with its <g> once the last
 * stroke is down (at once under reduced motion). The <g> is in the
 * SVG straight away, hidden until its strokes start.
 */
export function drawMarkOn(target, mark, settings, opts = {}) {
  const s = normalizeSettings(settings);
  const drawn = drawMark(mark.type, mark.points, s, mark.seed);
  const g = el("g", {
    class: "pencil-mark",
    "data-type": drawn.type,
    fill: "none",
    "stroke-width": s.strokeWidth,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }, surfaceFor(target));
  g.style.stroke = markColor(s);

  const paths = drawn.strokes.map((st) => {
    const p = el("path", { d: st.d, pathLength: 1, "data-role": st.role }, g);
    p.dataset.len = String(st.length);
    return p;
  });

  if (!paths.length || !animated(paths[0])) return Promise.resolve(g);

  // In the order the strokes come: shaft, then head; arm by arm.
  const m = motion();
  const speed = Math.max(50, s.speed);
  let t = Math.max(0, Number(opts.delay) || 0);
  let last = null;
  for (const p of paths) {
    const dur = Math.max(m.fast, (Number(p.dataset.len) / speed) * 1000);
    last = p.animate(
      [
        { strokeDasharray: "1 2", strokeDashoffset: 1.001, opacity: 0, offset: 0 },
        { strokeDasharray: "1 2", strokeDashoffset: 1, opacity: 1, offset: 0.001 },
        { strokeDasharray: "1 2", strokeDashoffset: 0, opacity: 1, offset: 1 },
      ],
      { duration: dur, delay: t, easing: m.ease, fill: "backwards" },
    );
    t += dur + m.fast;
  }
  return settle(last).then(() => g);
}

/**
 * Place a Caveat note centred on (x, y), at settings.noteSize and tilted
 * by settings.noteTilt, and write it on left to right. Resolves with its
 * <g> once written (at once under reduced motion).
 */
export function placeNote(target, note, settings, opts = {}) {
  const s = normalizeSettings(settings);
  const text = String(note.text ?? "");
  const x = Number(note.x) || 0, y = Number(note.y) || 0;
  const g = el("g", { class: "pencil-note", transform: `rotate(${s.noteTilt} ${x} ${y})` }, surfaceFor(target));
  g.style.fill = markColor(s);
  const t = el("text", {
    x, y,
    "text-anchor": "middle",
    "dominant-baseline": "central",
    "font-size": s.noteSize,
    "font-weight": 600,
  }, g);
  t.style.fontFamily = '"Caveat", cursive';
  t.textContent = text || " ";

  if (!animated(t)) return Promise.resolve(g);

  const m = motion();
  const speed = Math.max(50, s.speed);
  const width = (text.length || 6) * s.noteSize * 0.45;
  const dur = Math.max(m.slow, (width / speed) * 1000 * 1.4);
  const anim = t.animate(
    [{ clipPath: "inset(0 100% 0 0)", opacity: 0.2 }, { clipPath: "inset(0 0% 0 0)", opacity: 1 }],
    { duration: dur, delay: Math.max(0, Number(opts.delay) || 0), easing: m.ease, fill: "backwards" },
  );
  return settle(anim).then(() => g);
}

/**
 * Draw several marks and notes in turn, as a hand would: each item
 * starts after the one before is down, with a short pause between.
 * An item is a mark ({ type, points, seed }) or a note ({ text, x, y }).
 * Resolves with their <g>s, in the order given.
 */
export async function drawScene(target, items, settings) {
  const out = [];
  const pause = prefersReducedMotion() ? 0 : motion().med;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const opts = { delay: i === 0 ? 0 : pause };
    out.push(await ("text" in it ? placeNote(target, it, settings, opts) : drawMarkOn(target, it, settings, opts)));
  }
  return out;
}
