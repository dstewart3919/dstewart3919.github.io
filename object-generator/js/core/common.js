// Joinery shared by many objects: legs, cabinets, drawers, handles, books, candles.
import { makeRng, v3, lerp, clamp, curve, rrect, TAU, D2R, smooth, ring } from './kit.js';

const lin = (c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
export const hex = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
export const pick = (r, a) => a[Math.floor(r() * a.length)];
/** Paint the part just made in its own vertex colour (saves a material for every coloured bit). */
export function dye(part, c) { if (!part) return part; const k = typeof c === 'string' ? hex(c) : c; for (let i = 9; i < part.soup.length; i += 12) { part.soup[i] = k[0]; part.soup[i + 1] = k[1]; part.soup[i + 2] = k[2]; } return part; }

/** A random turned spindle: beads, coves and a vase bulge, h tall and r at its widest. */
export function spindle(r, h, R, plain = 0) {
  const P = [[.52, 0], [.6, .02], [.6, .05]]; let y = .07; const n = 3 + Math.floor(r() * 3), V = [];
  for (let i = 0; i < n; i++) V.push([r() < .5 ? 'bulb' : r() < .5 ? 'ring' : 'taper', .5 + r()]); const tot = V.reduce((s, v) => s + v[1] * (v[0] === 'ring' ? .35 : 1), 0), span = .86 - y;
  for (const [t, w] of V) { const L = span * w * (t === 'ring' ? .35 : 1) / tot; if (plain) { P.push([.6, y], [.66, y + L]); } else if (t === 'bulb') P.push([.42, y], [.62, y + L * .18], [.95, y + L * .42], [.72, y + L * .68], [.45, y + L * .92]); else if (t === 'ring') P.push([.5, y], [.86, y + L * .3], [.86, y + L * .6], [.5, y + L * .95]); else P.push([.5, y], [.62, y + L * .5], [.8, y + L * .95]); y += L; }
  P.push([.62, .88], [.9, .91], [.9, .94], [.7, .955], [.8, 1]); return P.map(([a, b]) => [a * R, b * h]);
}
const smoothProf = (P, k) => { const out = [[0, P[0][1]]]; for (const q of curve(P.map(([a, b]) => [a, b]), k.div(3))) out.push([Math.max(.001, q[0]), q[1]]); out.push([0, P[P.length - 1][1]]); return out; };
export const turn = (k, slot, P, pos, o) => k.lathe(slot, smoothProf(P, k), pos, o);

export const LEGS = ['tapered', 'square', 'turned', 'dowel', 'hairpin', 'cabriole', 'tube'];
/** Four legs under a w x d frame of height h. */
export function legs(k, slot, w, d, h, style = 'tapered', o = {}) {
  const t = o.t || clamp(h * .075, .022, .075), X = w / 2 - t * .55 - (o.in || 0), Z = d / 2 - t * .55 - (o.in || 0), y = o.y || 0, prof = style === 'turned' ? spindle(k.r, h * .82, t * .62) : null;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * X, z = sz * Z;
    if (style === 'square') k.box(slot, [t, h, t], [x, y, z]);
    else if (style === 'tapered') k.bar(slot, [x + sx * t * .1, y, z + sz * t * .1], [x, y + h, z], [t * .58, t * .58], { e: [t, t], flat: true });
    else if (style === 'turned') { turn(k, slot, prof, [x, y, z]); k.box(slot, [t * 1.05, h * .18, t * 1.05], [x, y + h * .82, z]); }
    else if (style === 'dowel') { const s = h * .16; k.bar(slot, [x + sx * s, y, z + sz * s], [x - sx * t * .3, y + h, z - sz * t * .3], [t * .6, t * .6], { e: [t, t], flat: true, b: t * .22 }); }
    else if (style === 'hairpin') { const q = t * .9; for (const s of [-1, 1]) k.tube(slot, [[x - sx * q * (s < 0 ? 1.6 : 0), y + h, z - sz * q * (s < 0 ? 0 : 1.6)], [x + sx * .002, y + .02, z + sz * .002], [x + sx * .004, y + .006, z + sz * .004]], .0055, { sides: 8 }); k.box(slot, [q * 2.6, .005, q * 2.6], [x - sx * q * .7, y + h - .005, z - sz * q * .7]); }
    else if (style === 'cabriole') { const c = [[.35, 1], [.95, .86], [.8, .6], [.15, .3], [.1, .12], [.75, .02]].map(([a, b]) => [x + sx * (a - .5) * t * .9, y + b * h * .985 + h * .006, z + sz * (a - .5) * t * .9]); k.tube(slot, c, (q) => t * (q < .25 ? lerp(.55, .62, q * 4) : q < .85 ? lerp(.62, .26, (q - .25) / .6) : lerp(.26, .42, (q - .85) / .15)), { smooth: 5, sides: 10 }); k.cyl(slot, t * .5, h * .04, [x + sx * .27 * t, y, z + sz * .27 * t], { r2: t * .36 }); }
    else k.tube(slot, [[x, y, z], [x, y + h, z]], t * .3);
  }
  if (style === 'tube') for (const sx of [-1, 1]) k.tube(slot, [[sx * X, y + h * .3, -Z], [sx * X, y + h * .3, Z]], t * .22);
}
/** Knob, bar pull, cup or ring on a drawer front or door at pos, facing +z. */
export function handle(k, slot, pos, style = 'knob', w = .1, vertical = false) {
  if (k.lod > 1) return; const [x, y, z] = pos;
  if (style === 'knob') k.lathe(slot, [[0, 0], [.006, 0], [.005, .012], [.013, .018], [.0145, .024], [.011, .03], [0, .032]], pos, { r: [90, 0, 0] });
  else if (style === 'bar') { const a = w / 2, P = (s, q) => (vertical ? [x, y + s, z + q] : [x + s, y, z + q]); k.tube(slot, [P(-a, .026), P(a, .026)], .0048); for (const s of [-.75, .75]) k.tube(slot, [P(s * a, 0), P(s * a, .026)], .0038); }
  else if (style === 'cup') k.ball(slot, [w * .42, .022, .024], [x, y, z], { cut: [0, .5], seg: 16, r: [0, 0, 0] });
  else { k.cyl(slot, .012, .005, pos, { r: [90, 0, 0] }); k.torus(slot, .018, .0024, [x, y - .018, z + .007], { r: [80, 0, 0] }); }
}
/** A drawer front or door panel, w x h, whose back sits at pos. */
export function front(k, slot, w, h, pos, style = 'flat', o = {}) {
  const [x, y, z] = pos, t = o.t || .018, f = o.f || Math.min(.055, w * .2, h * .26);
  if (style === 'flat' || w < .09 || h < .07) { k.box(slot, [w, h, t], [x, y - h / 2, z + t / 2]); return; }
  for (const s of [-1, 1]) { k.box(slot, [f, h, t], [x + s * (w / 2 - f / 2), y - h / 2, z + t / 2]); k.box(slot, [w - 2 * f, f, t], [x, y + s * (h / 2 - f / 2) - f / 2, z + t / 2]); }
  const iw = w - 2 * f + .004, ih = h - 2 * f + .004; if (style === 'glass') { k.box(o.glass || 'glass', [iw, ih, .004], [x, y - ih / 2, z + t * .5]); if (o.bars) { k.box(slot, [.012, ih, t * .7], [x, y - ih / 2, z + t * .5]); k.box(slot, [iw, .012, t * .7], [x, y - .006, z + t * .5]); } }
  else if (style === 'raised') { k.box(slot, [iw, ih, t * .5], [x, y - ih / 2, z + t * .25]); k.extrude(slot, rrect(iw - .02, ih - .02, .002, 1), t * .45, [x, y, z + t * .72], { b: .006 }); }
  else if (style === 'louvre') { const n = Math.max(2, k.div(Math.round(ih / .03))); for (let i = 0; i < n; i++) k.box(slot, [iw, ih / n * 1.1, .006], [x, y - ih / 2 + (i + .5) * ih / n, z + t * .5], { c: true, r: [-32, 0, 0], b: .001 }); }
  else k.box(slot, [iw, ih, t * .5], [x, y - ih / 2, z + t * .25]);
}
/** Open box: sides, top, bottom, back and shelves. front faces +z; pos is the middle of its base. */
export function carcass(k, slot, w, h, d, pos = [0, 0, 0], o = {}) {
  const t = o.t || .02, [x, y, z] = pos, bs = o.back || slot; for (const s of [-1, 1]) k.box(slot, [t, h, d], [x + s * (w / 2 - t / 2), y, z]); k.box(slot, [w - 2 * t, t, d], [x, y + (o.toe || 0), z]); if (o.top !== false) k.box(slot, [w - 2 * t, t, d], [x, y + h - t, z]);
  if (o.back !== null) k.box(bs, [w - 2 * t, h - (o.toe || 0) - (o.top === false ? t : 2 * t), .008], [x, y + (o.toe || 0) + t, z - d / 2 + .006]); const ys = []; const n = o.shelves || 0, H = h - (o.toe || 0) - 2 * t; for (let i = 1; i <= n; i++) { const yy = y + (o.toe || 0) + t + H * i / (n + 1); k.box(slot, [w - 2 * t, t * .9, d - .012], [x, yy - t * .45, z + .004]); ys.push(yy + t * .45); } return [y + (o.toe || 0) + t, ...ys];
}
/** A grid of drawer fronts filling w x h, bottom-left at (x0, y0), front plane z. */
export function drawers(k, slot, hs, x0, y0, z, w, h, rows, cols, style, hstyle, o = {}) {
  const g = .004; let y = y0; const ws = o.grow ? Array.from({ length: rows }, (_, i) => 1 + (rows - 1 - i) * .22) : Array(rows).fill(1), tot = ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < rows; i++) { const H = h * ws[i] / tot, nc = i === rows - 1 && o.split ? cols * 2 : cols, W = w / nc; for (let j = 0; j < nc; j++) { const cx = x0 + W * (j + .5), cy = y + H / 2; front(k, slot, W - g, H - g, [cx, cy, z], style, { t: o.t }); const n = W > .55 ? [-.26, .26] : [0]; for (const s of n) handle(k, hs, [cx + s * W, cy, z + (o.t || .018)], hstyle, Math.min(.13, W * .5)); } y += H; }
}
export function doors(k, slot, hs, x0, y0, z, w, h, n, style, hstyle, o = {}) { const g = .004, W = w / n; for (let j = 0; j < n; j++) { const cx = x0 + W * (j + .5); front(k, slot, W - g, h - g, [cx, y0 + h / 2, z], style, o); const s = n === 1 ? 1 : j % 2 ? -1 : 1; handle(k, hs, [cx + s * (W / 2 - .032), y0 + h * (o.hy ?? .5), z + (o.t || .018)], hstyle, .12, true); } }

const COVERS = ['#7d2f2a', '#2f4a63', '#3f5d45', '#a5793b', '#4a3550', '#22262b', '#8a5a3c', '#b9ae96', '#1f4d57', '#93402f', '#5f6b3a', '#c9b27c'];
/** One book lying or standing: pos is the middle of its base, spine toward +z. */
export function book(k, w, h, d, pos, o = {}) { // w thickness, h height, d depth
  const c = o.color || pick(k.r, COVERS), t = Math.min(.003, w * .15); k.at(pos, o.r, () => { if (k.lod) { dye(k.box('cover:#ffffff', [w, h - .002, d], [0, 0, 0], { b: .001 }), c); if (k.lod < 2) k.box('pages', [w - 2 * t, h - .003, d - t * 2], [0, .003, -t], { b: 0 }); return; } const q = .003; dye(k.extrude('cover:#ffffff', [[-w / 2, -d / 2], [-w / 2 + t, -d / 2], [-w / 2 + t, d / 2 - t], [w / 2 - t, d / 2 - t], [w / 2 - t, -d / 2], [w / 2, -d / 2], [w / 2, d / 2 - .002], [w / 2 - .002, d / 2], [-w / 2 + .002, d / 2], [-w / 2, d / 2 - .002]].map(([x, z]) => [x, -z]), h, [0, h / 2, 0], { up: true, b: .0006 }), c); k.box('pages', [w - 2 * t, h - 2 * q, d - t - q], [0, q, -t / 2 + q / 2 - .0005], { b: 0, grain: 1 }); if (k.r() < .7 && w > .014) for (const y of [.82, .74]) k.box('brass', [w + .0006, h * .012, .004], [0, h * y, d / 2 - .0016], { b: 0 }); }); }
export function bookRow(k, x0, x1, y, z, H, D) { let x = x0; const r = k.r; while (x < x1 - .015) { const w = Math.min(.014 + r() * .034, x1 - x), h = H * (.66 + r() * .3), d = Math.min(D, .12 + r() * .08); const lean = x + w > x1 - .09 && r() < .4 ? 7 : 0; if (lean) { book(k, w, h, d, [x + w / 2 + h * .06, y + .002, z], { r: [0, 0, lean] }); break; } book(k, w, h, d, [x + w / 2, y, z]); x += w + .0008; if (r() < .06) x += .03; } }

/* ---------- things from DynamicPlants ---------- */
/** Upholstery button, piping and simple candle, used here and there. */
export function candle(k, pos, r, h, lit = true, o = {}) { const w = o.wax || 'wax'; k.lathe(w, [[0, 0], [r, 0], [r, h * .96], [r * .92, h], [r * .5, h - r * .25], [0, h - r * .3]], pos, { mod: (a, t, R) => R * (1 + (t > .5 ? .03 * Math.sin(a * 5 + k.seed) : 0)) }); const y = pos[1] + h - r * .3; k.tube('blackplastic', [[pos[0], y - .002, pos[2]], [pos[0] + r * .06, y + .011, pos[2]]], .0009, { sides: 5 }); if (lit) flame(k, [pos[0] + r * .06, y + .006, pos[2]], clamp(r * 1.6, .016, .034)); }
export function flame(k, pos, h) { k.lathe('flame', [[0, 0], [h * .13, h * .08], [h * .22, h * .28], [h * .17, h * .55], [h * .06, h * .85], [0, h]], pos, { uv: 'unit', loose: true, seg: k.lod ? 6 : 10 }); k.light([pos[0], pos[1] + h * .6, pos[2]], '#ffb060', Math.min(1, h * 12), h * .3); }
export { v3, makeRng, lerp, clamp, curve, rrect, TAU, D2R, smooth, ring };
