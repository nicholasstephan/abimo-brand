// Abimo pencil marks — the generator (@abimo/brand/marks/marks.js).
//
// A plain ES module with no DOM access and no dependencies; it runs
// the same in a browser, a worker or Node. To put a mark on a page and
// draw it on, see ./draw.js.
// Every mark is drawn from
// points (an arrow from A to B, a ring around the box A–B, …), a
// settings object and a seed, and comes back as SVG path data, one
// path per pencil stroke, in the order a hand would draw them.
// The same type, points, settings and seed always give the same mark.
//
//   drawMark(type, points, settings, seed)
//     -> { type, strokes: [{ role, d, length }], bounds: { x, y, w, h } }
//   markSVG(type, points, settings, seed, { color })  -> standalone <svg> string
//   pointsFromDrag(type, a, b)                       -> the points a drag from a to b places
//
// Points are [x, y] pairs in the caller's units (px on screen).

export const MARK_TYPES = [
  "arrow", "curvedArrow", "underline", "circle",
  "bracket", "tick", "asterisk", "crossOut",
];

export const MARK_LABELS = {
  arrow: "Arrow",
  curvedArrow: "Curved arrow",
  underline: "Underline",
  circle: "Circle",
  bracket: "Bracket",
  tick: "Tick",
  asterisk: "Asterisk",
  crossOut: "Cross out",
};

// What each mark's points mean.
//  line: [A, B]            — from A to B
//  curve: [A, B, C]        — from A to B, bent toward the control point C
//  box: [A, B]             — around / inside the box with corners A and B
export const MARK_POINTS = {
  arrow: "line", curvedArrow: "curve", underline: "line", circle: "box",
  bracket: "line", tick: "box", asterisk: "box", crossOut: "line",
};

export const DEFAULT_SETTINGS = Object.freeze({
  strokeWidth: 1.75, // px
  wobble: 0.35,      // 0–1, hand tremor and bow
  overshoot: 0.3,    // 0–1, how far strokes run past their ends
  headSize: 11,      // px, arrowhead barb length
  headAngle: 30,     // degrees between barb and shaft
  color: "accent",   // "accent" | "ink"  (var(--accent) | var(--ink-secondary))
  speed: 700,        // px per second, draw-on
  noteSize: 26,      // px, Caveat notes
  noteTilt: -2,      // degrees
});

const RANGES = {
  strokeWidth: [0.5, 6], wobble: [0, 1], overshoot: [0, 1],
  headSize: [3, 40], headAngle: [10, 75], speed: [50, 5000],
  noteSize: [10, 96], noteTilt: [-15, 15],
};

export function normalizeSettings(settings) {
  const s = { ...DEFAULT_SETTINGS };
  if (settings && typeof settings === "object") {
    for (const k of Object.keys(RANGES)) {
      const v = Number(settings[k]);
      if (Number.isFinite(v)) s[k] = Math.min(RANGES[k][1], Math.max(RANGES[k][0], v));
    }
    if (settings.color === "ink" || settings.color === "accent") s.color = settings.color;
  }
  return s;
}

// ---------------------------------------------------------------- seeds

export function seedFrom(value) {
  if (typeof value === "number" && Number.isFinite(value)) return Math.floor(Math.abs(value)) >>> 0;
  const str = String(value ?? "");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function randomSeed() {
  return Math.floor(Math.random() * 1e6) + 1;
}

// mulberry32
function prng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- vectors

const TAU = Math.PI * 2;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const norm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const perp = (v) => [-v[1], v[0]];
const rot = (v, t) => { const c = Math.cos(t), s = Math.sin(t); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---------------------------------------------------------------- geometry

function segAt(s, t) {
  if (s.k === "L") return lerp(s.a, s.b, t);
  const u = 1 - t; // quadratic
  return [
    u * u * s.a[0] + 2 * u * t * s.c[0] + t * t * s.b[0],
    u * u * s.a[1] + 2 * u * t * s.c[1] + t * t * s.b[1],
  ];
}

function segLen(s) {
  if (s.k === "L") return dist(s.a, s.b);
  let L = 0, p = s.a;
  for (let i = 1; i <= 16; i++) { const q = segAt(s, i / 16); L += dist(p, q); p = q; }
  return L;
}

// Sample a chain of segments into a dense polyline.
function sampleSegs(segs, step) {
  const total = segs.reduce((n, s) => n + segLen(s), 0);
  const st = step || clamp(total / 48, 2.5, 7);
  const pts = [];
  segs.forEach((s, i) => {
    const n = Math.max(2, Math.ceil(segLen(s) / st));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) pts.push(segAt(s, k / n));
  });
  return pts;
}

function polyLen(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
  return L;
}

function pointBack(pts, d) {
  let acc = 0;
  for (let i = pts.length - 1; i > 0; i--) {
    acc += dist(pts[i], pts[i - 1]);
    if (acc >= d) return pts[i - 1];
  }
  return pts[0];
}

// Give a clean polyline a hand: a smooth low-frequency wobble across
// the stroke, a slight bow, and optional overshoot past either end.
// It always draws the same number of random values, so the result
// depends only on the seed and the geometry.
function handify(base, rand, o) {
  const ph = [rand() * TAU, rand() * TAU, rand() * TAU];
  const fj = 0.85 + rand() * 0.3;
  const bowR = rand() * 2 - 1;
  const flickS = (rand() - 0.5) * 0.5;
  const flickE = (rand() - 0.5) * 0.5;

  const n = base.length;
  const cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + dist(base[i - 1], base[i]));
  const L = cum[n - 1] || 1;
  const bow = (o.bow || 0) * bowR;

  const out = base.map((p, i) => {
    const t = cum[i] / L;
    const prev = base[Math.max(0, i - 1)];
    const next = base[Math.min(n - 1, i + 1)];
    const nn = perp(norm(sub(next, prev)));
    const f = fj * L;
    const noise =
      0.62 * Math.sin((TAU * t * f) / 140 + ph[0]) +
      0.28 * Math.sin((TAU * t * f) / 60 + ph[1]) +
      0.10 * Math.sin((TAU * t * f) / 22 + ph[2]);
    const env = 0.4 + 0.6 * Math.sin(Math.PI * t);
    const off = (o.amp || 0) * env * noise + bow * Math.sin(Math.PI * t);
    return add(p, mul(nn, off));
  });

  if (n >= 2 && o.overStart > 0.05) {
    const t0 = norm(sub(out[0], out[Math.min(2, n - 1)]));
    out.unshift(add(out[0], mul(rot(t0, flickS), o.overStart)));
  }
  if (n >= 2 && o.overEnd > 0.05) {
    const m = out.length;
    const t1 = norm(sub(out[m - 1], out[Math.max(0, m - 3)]));
    out.push(add(out[m - 1], mul(rot(t1, flickE), o.overEnd)));
  }
  return out;
}

// Catmull-Rom through the points, as cubic Béziers.
const fmt = (x) => { const v = Math.round(x * 100) / 100; return Object.is(v, -0) ? "0" : String(v); };

function pathD(p) {
  if (p.length < 2) return p.length ? `M${fmt(p[0][0])} ${fmt(p[0][1])}` : "";
  let d = `M${fmt(p[0][0])} ${fmt(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    const c1 = add(p1, mul(sub(p2, p0), 1 / 6));
    const c2 = sub(p2, mul(sub(p3, p1), 1 / 6));
    d += `C${fmt(c1[0])} ${fmt(c1[1])} ${fmt(c2[0])} ${fmt(c2[1])} ${fmt(p2[0])} ${fmt(p2[1])}`;
  }
  return d;
}

function box(a, b, minW, minH) {
  const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
  const w = Math.max(minW, Math.abs(b[0] - a[0])), h = Math.max(minH, Math.abs(b[1] - a[1]));
  return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2, w, h, cx, cy };
}

// ---------------------------------------------------------------- marks

export function pointsFromDrag(type, a, b) {
  if (type !== "curvedArrow") return [a.slice(), b.slice()];
  const L = dist(a, b);
  let n = perp(norm(sub(b, a)));
  if (n[1] > 0) n = mul(n, -1); // bow upward
  const c = add(lerp(a, b, 0.5), mul(n, L * 0.3));
  return [a.slice(), b.slice(), c];
}

export function drawMark(type, points, settings, seed = 1) {
  const s = normalizeSettings(settings);
  const rand = prng(seedFrom(seed));
  const P = (Array.isArray(points) ? points : []).map((p) => [Number(p && p[0]) || 0, Number(p && p[1]) || 0]);
  const a = P[0] || [0, 0];
  const b = P[1] || add(a, [1, 0]);

  const ov = s.overshoot * (3 + 2.5 * s.strokeWidth);
  const ampFor = (len) => s.wobble * Math.min(3.2, 0.8 + len * 0.012);
  const bowFor = (len) => len * 0.022 * (0.4 + s.wobble);

  const arrow = (curved) => {
    const c = P[2] || pointsFromDrag("curvedArrow", a, b)[2];
    const base = curved ? sampleSegs([{ k: "Q", a, c, b }]) : sampleSegs([{ k: "L", a, b }]);
    const len = polyLen(base);
    const shaft = handify(base, rand, {
      amp: ampFor(len), bow: bowFor(len) * (curved ? 0.4 : 1), overStart: ov, overEnd: 0,
    });
    const tipJ = [(rand() - 0.5) * s.wobble * 1.2, (rand() - 0.5) * s.wobble * 1.2];
    const j = [(rand() - 0.5) * 0.12, (rand() - 0.5) * 0.12, 0.9 + rand() * 0.18, 0.9 + rand() * 0.18];
    const end = shaft[shaft.length - 1];
    const hs = Math.min(s.headSize, Math.max(4, len * 0.6));
    const dir = norm(sub(end, pointBack(shaft, Math.max(4, Math.min(hs * 0.9, len * 0.4)))));
    const tip = add(end, tipJ);
    const ang = (s.headAngle * Math.PI) / 180;
    const l = add(tip, mul(rot(dir, Math.PI - ang + j[0]), hs * j[2]));
    const r = add(tip, mul(rot(dir, -(Math.PI - ang) + j[1]), hs * j[3]));
    const head = handify(sampleSegs([{ k: "L", a: l, b: tip }, { k: "L", a: tip, b: r }], 2), rand, {
      amp: ampFor(hs) * 0.35, bow: 0, overStart: 0, overEnd: ov * 0.35,
    });
    return [{ role: "shaft", pts: shaft }, { role: "head", pts: head }];
  };

  let strokes;
  switch (type) {
    case "arrow":
      strokes = arrow(false);
      break;

    case "curvedArrow":
      strokes = arrow(true);
      break;

    case "underline": {
      const base = sampleSegs([{ k: "L", a, b }]);
      const len = polyLen(base);
      strokes = [{ role: "line", pts: handify(base, rand, { amp: ampFor(len), bow: bowFor(len) * 0.6, overStart: ov * 0.5, overEnd: ov }) }];
      break;
    }

    case "circle": {
      const bx = box(a, b, 8, 8);
      const pad = 5 + 0.05 * Math.max(bx.w, bx.h);
      const rx = Math.max(12, bx.w / 2 + pad), ry = Math.max(10, bx.h / 2 + pad);
      const tilt = (rand() - 0.5) * 0.12;
      const start = -Math.PI / 3 + (rand() - 0.5) * 0.5; // upper right
      const sweep = -TAU * (1.05 + s.overshoot * 0.12 + rand() * 0.03); // anticlockwise, past the start
      const r0 = 0.97 - rand() * 0.02, r1 = 1.03 + rand() * 0.03;
      const circ = Math.PI * (rx + ry) * Math.abs(sweep / TAU);
      const n = Math.max(48, Math.ceil(circ / 5));
      const base = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, th = start + sweep * t, k = r0 + (r1 - r0) * t;
        const v = rot([rx * k * Math.cos(th), ry * k * Math.sin(th)], tilt);
        base.push([bx.cx + v[0], bx.cy + v[1]]);
      }
      strokes = [{ role: "ring", pts: handify(base, rand, { amp: ampFor(circ) * 0.9, bow: 0, overStart: 0, overEnd: 0 }) }];
      break;
    }

    case "bracket": {
      const L = Math.max(1, dist(a, b));
      const dir = norm(sub(b, a));
      const nrm = [dir[1], -dir[0]]; // ticks point to the right of a downward bracket
      const tick = clamp(L * 0.12, 6, 16);
      const r = tick * 0.55;
      const segs = [
        { k: "L", a: add(a, mul(nrm, tick)), b: add(a, mul(nrm, r)) },
        { k: "Q", a: add(a, mul(nrm, r)), c: a, b: add(a, mul(dir, Math.min(r, L / 2))) },
        { k: "L", a: add(a, mul(dir, Math.min(r, L / 2))), b: sub(b, mul(dir, Math.min(r, L / 2))) },
        { k: "Q", a: sub(b, mul(dir, Math.min(r, L / 2))), c: b, b: add(b, mul(nrm, r)) },
        { k: "L", a: add(b, mul(nrm, r)), b: add(b, mul(nrm, tick)) },
      ];
      const base = sampleSegs(segs);
      strokes = [{ role: "bracket", pts: handify(base, rand, { amp: ampFor(L), bow: bowFor(L) * 0.4, overStart: ov * 0.4, overEnd: ov * 0.6 }) }];
      break;
    }

    case "tick": {
      const bx = box(a, b, 12, 12);
      const p0 = [bx.x0, bx.y0 + 0.55 * bx.h];
      const p1 = [bx.x0 + 0.36 * bx.w, bx.y1];
      const p2 = [bx.x1, bx.y0];
      const c1 = add(lerp(p0, p1, 0.5), mul(perp(norm(sub(p1, p0))), -0.08 * dist(p0, p1)));
      const c2 = add(lerp(p1, p2, 0.5), mul(perp(norm(sub(p2, p1))), 0.06 * dist(p1, p2)));
      const base = sampleSegs([{ k: "Q", a: p0, c: c1, b: p1 }, { k: "Q", a: p1, c: c2, b: p2 }]);
      const len = polyLen(base);
      strokes = [{ role: "tick", pts: handify(base, rand, { amp: ampFor(len) * 0.8, bow: 0, overStart: 0, overEnd: ov }) }];
      break;
    }

    case "asterisk": {
      const bx = box(a, b, 8, 8);
      const r = Math.max(bx.w, bx.h) / 2;
      const base = (rand() - 0.5) * 0.25;
      strokes = [0, 1, 2].map((i) => {
        const th = Math.PI / 2 + (i * Math.PI) / 3 + base + (rand() - 0.5) * 0.12;
        const u = [Math.cos(th), Math.sin(th)];
        const off = [(rand() - 0.5) * r * 0.12, (rand() - 0.5) * r * 0.12];
        const c = add([bx.cx, bx.cy], off);
        let p = sub(c, mul(u, r * (0.9 + rand() * 0.15)));
        let q = add(c, mul(u, r * (0.9 + rand() * 0.15)));
        if (p[1] > q[1] + 0.01) [p, q] = [q, p]; // a hand draws downward
        const seg = sampleSegs([{ k: "L", a: p, b: q }], 2.5);
        return { role: `arm${i + 1}`, pts: handify(seg, rand, { amp: ampFor(2 * r) * 0.6, bow: bowFor(2 * r) * 0.3, overStart: 0, overEnd: ov * 0.5 }) };
      });
      break;
    }

    case "crossOut": {
      const L = Math.max(1, dist(a, b));
      const dir = norm(sub(b, a));
      const nrm = perp(dir);
      const h = clamp(L * 0.05, 2.5, 6) * (0.8 + rand() * 0.4);
      const back = add(b, mul(nrm, h));
      const end = add(add(a, mul(dir, L * 0.04)), mul(nrm, h * 0.9));
      const segs = [
        { k: "L", a, b },
        { k: "Q", a: b, c: add(add(b, mul(dir, h)), mul(nrm, h * 0.5)), b: back },
        { k: "L", a: back, b: end },
      ];
      const base = sampleSegs(segs);
      strokes = [{ role: "strike", pts: handify(base, rand, { amp: ampFor(L) * 0.8, bow: 0, overStart: ov * 0.5, overEnd: ov * 0.5 }) }];
      break;
    }

    default:
      throw new Error(`Unknown mark type: ${type}`);
  }

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const st of strokes) for (const p of st.pts) {
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
  }

  return {
    type,
    strokes: strokes.map((st) => ({ role: st.role, d: pathD(st.pts), length: polyLen(st.pts) })),
    bounds: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
  };
}

// A standalone SVG of one mark, cropped to it. The colour defaults to
// the brand custom property the settings name.
export function markSVG(type, points, settings, seed, opts = {}) {
  const s = normalizeSettings(settings);
  const m = drawMark(type, points, s, seed);
  const pad = s.strokeWidth * 2 + 2;
  const { x, y, w, h } = m.bounds;
  const color = opts.color || (s.color === "ink" ? "var(--ink-secondary)" : "var(--accent)");
  const vw = w + pad * 2, vh = h + pad * 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fmt(x - pad)} ${fmt(y - pad)} ${fmt(vw)} ${fmt(vh)}" ` +
    `width="${Math.ceil(vw)}" height="${Math.ceil(vh)}" fill="none" stroke="${color}" ` +
    `stroke-width="${s.strokeWidth}" stroke-linecap="round" stroke-linejoin="round">\n` +
    m.strokes.map((st) => `  <path data-role="${st.role}" d="${st.d}"/>`).join("\n") +
    `\n</svg>`
  );
}
