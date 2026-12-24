// Shared pieces for the types in city2, homes2, industry2, transport and landmarks2. Pure JS.
import { rect, ngon, offset, TAU } from './mesh.js';
import { M, TONE, FRAME, rngOf, wallOf } from './style.js';
import { gableRoof, hipRoof, roofKit, cornice, car, ROOFS } from './buildings.js';
import { elev, win, water, flatQ, lampPost, lot, CARS, WEAR, RUST, YN, TN, PCs } from './more.js';
import { PC } from './infra.js';
export { rect, ngon, offset, TAU, M, TONE, FRAME, rngOf, wallOf, gableRoof, hipRoof, roofKit, cornice, car, ROOFS, elev, win, water, flatQ, lampPost, lot, CARS, WEAR, RUST, YN, TN, PCs, PC };
export const up = (c, k) => c.map((v) => Math.min(.94, v * k)), seg = (m, a, b, c) => [a, b, c][m.lod], bt = (m) => (m.lod ? 'tri' : 'box');
export const door = (cx, w = 1.1, h = 2.2, o = {}) => ({ t: 'door', cx, cy: h / 2, w, h, n: w > 1.5 ? 2 : 1, rows: 3, cols: w > 1.5 ? 1 : 2, c: TONE.charcoal, fc: FRAME.white, rev: .12, ...o });
export const glassDoor = (cx, w = 2, h = 2.5, c = TONE.charcoal) => ({ t: 'door', cx, cy: h / 2, w, h, n: w > 1.4 ? 2 : 1, full: true, c, fc: c, m: .5, rev: .14 });
export const sign = (cx, cy, w, h, text, c, o = {}) => ({ t: 'sign', cx, cy, w, h, c, tc: [.95, .94, .9], dh: .08, em: 1, text: String(text).toUpperCase(), ts: .8, ...o });
export const roll = (cx, w, h, o = {}) => ({ t: 'roll', cx, cy: h / 2, w, h, c: TONE.white, fc: TONE.charcoal, p: .1, haz: true, ...o });
export const louv = (cx, cy, w, h, c = TONE.grey, p = .14) => ({ t: 'louv', cx, cy, w, h, c, p });
export const panel = (cx, cy, w, h, wall, dh = .03) => ({ t: 'panel', cx, cy, w, h, dh, wall });
export const plain = (c, o = {}) => ({ kind: 'plain', col: c, ...o });
export const footing = (h = .6, c = TONE.granite) => ({ y0: 0, y1: h, dh: .06, wall: { kind: 'stone', col: c, bw: .9, bh: h / 2 } });
export const top = (h, k = .25, c = null) => ({ y0: h - k, y1: h, dh: .08, ...(c ? { wall: plain(c) } : {}) });
/* n windows spread over a width, at each of the heights ys. skip(i, f): leave one out */
export const wins = (L, n, ys, w, h, o = {}, skip = null) => { const it = []; ys.forEach((y, f) => { for (let i = 0; i < n; i++) if (!(skip && skip(i, f))) it.push(win((i + .5) * L / n, y, w, h, f * n + i + 1, { sill: true, sash: h > w, ...o })); }); return it; };
/* usual stock: trim and a flat roof */
export const stock = (m, c = TONE.limestone, seed = 1, kind) => { m.mat('trim', { ...M.trim(c), P: { wall: plain(c, { ro: .6 }), dirt: .4 } }); m.mat('roof', M.roofing(seed, kind)); };
/* a box building: its own front, back and sides. Lists are fittings in metres from the lower left, seen from outside */
export function shell(m, id, w, d, h, o) {
  const { x = 0, z = 0, y = 0, wall, front = [], back = [], side = [], left, bands = [], cols, dirt = .4, seed = 1, label = 'Walls', roof = true, ph = .6, base = true, cor = 0, roomD = 5, rooms = 0, litK } = o;
  const f = (k, L, items) => { m.mat(id + k, elev(`${label}, ${{ F: 'front', B: 'back', S: 'sides', L: 'left side' }[k]}`, wall, [L, h], { items, bands, cols: cols ? cols(L) : [], base: base && y < .5, dirt, seed: seed + L, rooms: [rooms || Math.max(1, Math.round(L / 4)), Math.max(1, Math.round(h / 3.6))], roomD, litK })); return id + k; };
  const q = rect(w, d, x, z); m.wall(f('F', w, front), q[0], q[1], y, y + h, 0, 0, w); m.wall(f('S', d, side), q[1], q[2], y, y + h, 0, 0, d); m.wall(f('B', w, back), q[2], q[3], y, y + h, 0, 0, w); m.wall(left ? f('L', d, left) : id + 'S', q[3], q[0], y, y + h, 0, 0, d); m.hull(q, y, y + h);
  if (roof) { if (cor) cornice(m, q, y + h, cor); m.parapet('trim', 'roof', q, y + h, ph, .28); } return q;
}
/* a building with a pitched roof. ridge 'x': along the front, 'z': gable to the front */
export function gabled(m, id, w, d, h, rise, o) {
  const { ridge = 'x', x = 0, z = 0, y = 0, wall, front = [], back = [], side = [], left = side, bands = [], cols, dirt = .4, seed = 1, label = 'Walls', roof = 'tiles', trim = 'trim', ov = .45, base = true, roomD = 4, hull = true, litK } = o, X = ridge === 'x', L = X ? w : d, W = X ? d : w;
  const long = (k, items) => { m.mat(id + k, elev(`${label}, ${k === 'P' ? (X ? 'front' : 'right side') : X ? 'back' : 'left side'}`, wall, [L, h], { items, bands, cols: cols ? cols(L) : [], base: base && y < .8, dirt, seed: seed + 1, rooms: [Math.max(1, Math.round(L / 3.4)), Math.max(1, Math.round(h / 3))], roomD, litK })); return id + k; }, end = (k, items) => { m.mat(id + k, elev(`${label}, ${k === 'E' ? (X ? 'right end' : 'back gable') : X ? 'left end' : 'front gable'}`, wall, [W, h + rise], { items, bands, base: base && y < .8, dirt, seed: seed + 2, rooms: [Math.max(1, Math.round(W / 3.4)), Math.max(1, Math.round((h + rise) / 3))], roomD, litK })); return id + k; };
  m.at(x, y, z, X ? 0 : TAU / 4, () => {
    const q = rect(L, W), l2 = L / 2, w2 = W / 2; m.wall(long('P', X ? front : side), q[0], q[1], 0, h, 0, 0, L); m.wall(long('N', X ? back : left), q[2], q[3], 0, h, 0, 0, L); const uv = [[0, 0], [W, 0], [W, h], [w2, h + rise], [0, h]];
    m.poly(end('E', X ? side : back), [[l2, 0, w2], [l2, 0, -w2], [l2, h, -w2], [l2, h + rise, 0], [l2, h, w2]], uv); m.poly(end('W', X ? left : front), [[-l2, 0, -w2], [-l2, 0, w2], [-l2, h, w2], [-l2, h + rise, 0], [-l2, h, -w2]], uv); gableRoof(m, roof, trim, L, W, h, rise, ov);
    if (hull) { m.hull(q, 0, h); if (!m.lod) m.hulls.push([[-l2, h, w2], [-l2, h, -w2], [-l2, h + rise, 0], [l2, h, w2], [l2, h, -w2], [l2, h + rise, 0]].map((v) => m.tx(v))); }
  });
}
/* a profile [[x, y], ...] pulled from z0 to z1. Points run anticlockwise as seen from the front, so faces look outward */
export function extrude(m, slot, prof, z0, z1) { let v = 0; for (let i = 1; i < prof.length; i++) { const a = prof[i - 1], b = prof[i], l = Math.hypot(a[0] - b[0], a[1] - b[1]); m.quad(slot, [a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], 0, v, Math.abs(z1 - z0), v + l); v += l; } }
/* the same profile closed off: a flat face looking along +z or -z */
export function endCap(m, slot, prof, z, s = 1) { const x0 = Math.min(...prof.map((p) => p[0])); const p = s > 0 ? prof : [...prof].reverse(); m.poly(slot, p.map((v) => [v[0], v[1], z]), p.map((v) => [s > 0 ? v[0] - x0 : -v[0] - x0, v[1]])); }
export const arc = (r, a0, a1, n, cx = 0, cy = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
export const domeProf = (r, y, n, k = 1, a1 = Math.PI / 2, r1 = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * a1; return [i === n && !r1 && a1 > 1.57 ? 0 : Math.cos(a) * r, y + Math.sin(a) * r * k]; });
export const ball = (r, y, n) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [i === 0 || i === n ? 0 : Math.sin(a) * r, y - Math.cos(a) * r]; });
/* steps going down toward +z from (x, z) */
export function steps(m, slot, x, z, w, h, n, run = .34) { if (m.lod) n = Math.max(1, n >> 1), run *= 2; for (let i = 0; i < n; i++) m.box(slot, x, 0, z + (i + .5) * run, w, h * (1 - (i + 1) / (n + 1)), run + .01); }
export function flag(m, x, y, z, H, c, w = 2.4) { m.mat('pole', M.steel([.75, .76, .77], 0)); m.mat('flag', { ...M.paint(c, { seams: false, rust: 0, skin: 'weave' }, [2, 2]), label: 'Flag', two: true }); m.cyl('pole', x, y, z, .06, H, 5); const p = [0, .33, .66, 1].map((t) => [x + .06 + t * w, y + H - .2 - t * .18, z + Math.sin(t * 5) * .22]), h = w * .6; for (let i = 1; i < 4; i++) m.poly('flag', [[p[i - 1][0], p[i - 1][1] - h, p[i - 1][2]], [p[i][0], p[i][1] - h, p[i][2]], p[i], p[i - 1]], [[(i - 1) * w / 3, 0], [i * w / 3, 0], [i * w / 3, h], [(i - 1) * w / 3, h]]); }
/* four-legged or square lattice tower from half-width r0 at y0 to r1 at y1 */
export function lattice(m, slot, x, z, y0, y1, r0, r1, n, leg = .2, br = .1, cross = true) {
  if (m.lod) n = Math.max(1, n >> m.lod); const R = (t) => r0 + (r1 - r0) * t, K = [[-1, 1], [1, 1], [1, -1], [-1, -1]], P = (k, t) => [x + K[k][0] * R(t), y0 + (y1 - y0) * t, z + K[k][1] * R(t)];
  for (let k = 0; k < 4; k++) { m.beam(slot, P(k, 0), P(k, 1), leg, bt(m)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, j = (k + 1) % 4; m.beam(slot, P(k, a), P(j, b), br, 'tri'); if (cross && !m.lod) m.beam(slot, P(j, a), P(k, b), br, 'tri'); if (m.lod < 2) m.beam(slot, P(k, b), P(j, b), br, 'tri'); } }
  m.hull(rect(r0 * 2, r0 * 2, x, z), y0, (y0 + y1) / 2); m.hull(rect(r1 * 2 + (r0 - r1), r1 * 2 + (r0 - r1), x, z), (y0 + y1) / 2, y1);
}
/* flat truss girder between two points, h deep, in the vertical plane through them */
export function truss(m, slot, a, b, h, n, t = .14, br = .09) { if (m.lod) n = Math.max(2, n >> m.lod); const P = (k, y) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + y, a[2] + (b[2] - a[2]) * k]; m.beam(slot, P(0, 0), P(1, 0), t, bt(m)); m.beam(slot, P(0, h), P(1, h), t, bt(m)); for (let i = 0; i < n; i++) { m.beam(slot, P(i / n, 0), P((i + .5) / n, h), br, 'tri'); m.beam(slot, P((i + .5) / n, h), P((i + 1) / n, 0), br, 'tri'); } }
export const paving = (m, w, d, x = 0, z = 0, id = 'slabs', t = 3, y = .03) => { m.mat('pave', M.lib(id, t, null, .045, 'Paving')); m.cap('pave', rect(w, d, x, z), y); };
/* a line of railway track along x or z on ballast, with steel rails you can see from the side */
export function track(m, L, x, z, ax = 'x', y = .02) { m.mat('ballast', M.lib('gravel', 2.5, { size: 30 }, .055, 'Ballast')); m.mat('sleeper', M.wood([.33, .28, .24], 'pole', [.3, 2.6])); m.mat('railst', M.steel([.42, .36, .32], .5)); m.mats.railst.label = 'Rails'; m.at(x, y, z, ax === 'x' ? 0 : TAU / 4, () => { m.prism('ballast', rect(L, 3.4), 0, .18); if (m.lod < 2) { const n = Math.round(L / (m.lod ? 2.6 : 1.1)); for (let i = 0; i < n; i++) m.box('sleeper', (i + .5) * L / n - L / 2, .18, 0, .26, .1, 2.5); } for (const s of [-.72, .72]) m.box('railst', 0, .24, s, L, .18, .09); }); }
export const FL = (a, b, v) => ['floors', 'Floors', a, b, 1, v];
