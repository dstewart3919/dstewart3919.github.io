// Shared pieces for the large types in parking, retail, city3 and big: open parking decks, spiral ramps, trees, trucks, glazing, sign boxes. Pure JS.
import { rect, ngon, TAU, M, TN, TONE, FRAME, elev as elev0, win, water, flatQ, car, CARS, up, seg, plain, sign, door, glassDoor } from './kit.js';
import { parkMats } from './buildings.js';
export { parkMats };
/* facade material; rooms behind the glass default to about 5 m wide, so large windows are not black holes */
export const elev = (label, wall, tile, o = {}) => elev0(label, wall, tile, { ...o, rooms: o.rooms || [Math.max(1, Math.round(tile[0] / 5)), Math.max(1, Math.round(tile[1] / 5))] });
export const FH = 3.1, SL = .28, PH = 1.05;   // garage floor height, slab depth, edge wall height

/* everyday materials and surfaces the large types share */
export const steelwork = (m, c = [.62, .64, .65], rust = 0) => { m.mat('steel', M.steel(c, rust)); m.mats.steel.label = 'Steelwork'; };
export const tarmac = (m, w, d, x = 0, z = 0) => { m.mat('ground1', { def: 'street', label: 'Tarmac', P: { plain: true }, tile: [7, 7], seed: 3 }); m.cap('ground1', rect(w, d, x, z), .02); };
export const lawn = (m, w, d, x = 0, z = 0, y = .05) => { m.mat('green', M.lib('lawn', 3, null, .06, 'Lawns')); m.cap('green', rect(w, d, x, z), y); };
export const blink = (m, x, y, z, s = .8) => m.light(x, y, z, [1, .1, .06], s, 'blink');
export const accent = (first, key = 'color', label = 'Accent colour') => TN(key, label, [first, ...['navy', 'barn', 'green', 'mustard', 'charcoal', 'blue'].filter((v) => v !== first)]);
export const parked = (v) => ['cars', 'Parked cars', 0, 1, .05, v];

/* one length of edge wall round a deck. Points run left to right from outside; heights may differ, for ramps */
function edgeWall(m, a, b, ya, yb, u = 0) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) return; const n = [(b[1] - a[1]) / l * .18, -(b[0] - a[0]) / l * .18], p = [a[0] + n[0], a[1] + n[1]], q = [b[0] + n[0], b[1] + n[1]];
  m.poly('span', [[a[0], ya - SL, a[1]], [b[0], yb - SL, b[1]], [b[0], yb + PH, b[1]], [a[0], ya + PH, a[1]]], [[u, 0], [u + l, 0], [u + l, PH + SL], [u, PH + SL]]);
  m.poly('soffit2', [[q[0], yb, q[1]], [p[0], ya, p[1]], [p[0], ya + PH, p[1]], [q[0], yb + PH, q[1]]], [[0, 0], [l, 0], [l, PH], [0, PH]]);
  m.poly('soffit2', [[a[0], ya + PH, a[1]], [b[0], yb + PH, b[1]], [q[0], yb + PH, q[1]], [p[0], ya + PH, p[1]]], [[0, 0], [l, 0], [l, .18], [0, .18]]);
}
/* a stack of open parking decks, w a whole number of 7.5 m bays, d of 16 m aisles.
   gaps: [{ e: edge number, a, b: metres along the edge, l: only this level }] leaves room for ramps and bridges */
export function decks(m, o) {
  const { w, d, lv, R, cars = 0, roof = true, gaps = [], y0 = 0, base = true, lamps = true, posts = true, edges = true, limit = 420 } = o, nx = Math.round(w / 7.5), na = Math.round(d / 16), q = rect(w, d);
  if (base) flatQ(m, 'ground0', -w / 2, -d / 2, w / 2, d / 2, y0 + .03);
  for (let l = 1; l <= lv; l++) {
    const y = y0 + l * FH, open = l === lv && roof; flatQ(m, open ? 'deck' : 'deckin', -w / 2, -d / 2, w / 2, d / 2, y); m.cap('soffit', q, y - SL, true); m.hull(q, y - SL, y);
    if (m.lod < 2) for (let b = 1; b < nx; b++) m.box('soffit', -w / 2 + b * 7.5, y - SL - .4, 0, .4, .4, d - .4, { top: null, bottom: 'soffit' });
    if (edges) for (let e = 0; e < 4; e++) {
      const a = q[e], b = q[(e + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), P = (t) => [a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L], G = gaps.filter((g) => g.e === e && (g.l == null || g.l === l)).sort((u, v) => u.a - v.a); let t = 0;
      for (const g of [...G, { a: L, b: L }]) { edgeWall(m, P(t), P(g.a), y, y, t); if (g.b > g.a) m.wall('soffit', P(g.a), P(g.b), y - SL, y); t = g.b; }
    }
    if (!m.lod && lamps) for (let i = 0; i < nx; i++) for (let k = 0; k < na; k++) if (k === 0 || k === na - 1) m.box('lampin', -w / 2 + (i + .5) * 7.5, y - SL - .1, -d / 2 + 8 + 16 * k, 1.3, .08, .16, { top: null, bottom: 'lampin' });
  }
  if (posts) for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { if (m.lod > 1 && i > 0 && i < nx && j > 0 && j < na) continue; const x = -w / 2 + i * 7.5 + (i === 0 ? .35 : i === nx ? -.35 : 0), z = -d / 2 + j * 16 + (j === 0 ? .35 : j === na ? -.35 : 0); for (let l = 0; l < lv; l++) m.box('col', x, y0 + l * FH + (l ? 0 : .03), z, .55, FH - SL, .55, { top: null }); m.hull(rect(.55, .55, x, z), y0, y0 + lv * FH); }
  if (cars > 0) { const S = []; for (let l = base ? 0 : 1; l <= lv; l++) { const top = l === lv; if (top && !roof) continue; for (let k = 0; k < na; k++) for (const s of [-1, 1]) { const edge = (k === 0 && s < 0) || (k === na - 1 && s > 0); for (let i = 0; i < nx * 3; i++) if (top || edge || i < 2 || i > nx * 3 - 3) S.push([l, k, s, i, top]); } } const p = cars * Math.min(1, limit / (S.length * cars)); for (const [l, k, s, i, top] of S) if (R() < p && !(m.lod > 1 && !top)) car(m, -w / 2 + (i + .5) * 2.5, y0 + l * FH + .03, -d / 2 + 16 * k + 8 + s * 5.2, s > 0 ? TAU / 2 : 0, CARS, R); }
  if (roof && m.lod < 2) for (let i = 1; i < nx; i += 2) for (let k = 0; k < na; k++) roofLamp(m, -w / 2 + i * 7.5, y0 + lv * FH, -d / 2 + 8 + 16 * k);
}
export function garageMats(m, P, seed) { parkMats(m, { face: 'concrete', tone: 'concrete', lines: 'white', ...P }, seed); m.mat('lampin', M.glow([1, .93, .78])); m.mats.lampin.label = 'Ceiling lights'; m.mat('ramp', { ...M.concrete(TONE.concrete, 7, { pw: 1, ph: .3, ties: false, stain: .3 }), label: 'Ramp' }); }
function roofLamp(m, x, y, z, h = 5) { m.mat('pole', M.steel([.3, .31, .32], 0)); m.mat('lamp', M.glow([1, .92, .75])); m.cyl('pole', x, y, z, .09, h, 5, { top: null }); m.box('pole', x, y + h, z, 2.2, .12, .3); for (const s of [-1, 1]) { m.box('lamp', x + s * .85, y + h - .04, z, .4, .04, .24, { top: null, bottom: 'lamp' }); m.light(x + s * .85, y + h - .1, z, [1, .85, .6], .35); } }
/* spiral ramp, one turn a floor. It starts at angle a0 and passes that side again at every floor, where the outer wall opens by +-gap */
export function helix(m, { cx = 0, cz = 0, r0, r1, y0 = 0, turns, a0 = 0, fh = FH, gap = .45, slot = 'ramp', wall = true, dir = 1, drum = true }) {
  const n = seg(m, 24, 14, 8), N = Math.round(turns * n), P = (r, i) => { const a = a0 + dir * i / n * TAU; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; }, Y = (i) => y0 + i / n * fh, near = (i) => { const f = (i + .5) / n % 1; return Math.min(f, 1 - f) * TAU < gap; };
  for (let i = 0; i < N; i++) {
    const j = dir > 0 ? [i, i + 1] : [i + 1, i], [p, q] = j, A = P(r1, p), B = P(r1, q), C = P(r0, q), D = P(r0, p), a = Y(p), b = Y(q), L = (r1 + r0) / 2 * TAU / n, w = r1 - r0, v = (y, k) => [k[0], y, k[1]];
    m.poly(slot, [v(a, A), v(b, B), v(b, C), v(a, D)], [[p * L, 0], [q * L, 0], [q * L, w], [p * L, w]]); m.poly('soffit', [v(b - SL, B), v(a - SL, A), v(a - SL, D), v(b - SL, C)], [[q * L, 0], [p * L, 0], [p * L, w], [q * L, w]]);
    if (wall) { if (!near(i)) edgeWall(m, A, B, a, b, p * L * 1.2); else m.poly('soffit', [v(a - SL, A), v(b - SL, B), v(b, B), v(a, A)], [[0, 0], [L, 0], [L, SL], [0, SL]]); edgeWall(m, C, D, b, a, p * L * .6); }
    else m.poly('soffit', [v(a - SL, A), v(b - SL, B), v(b, B), v(a, A)], [[0, 0], [L, 0], [L, SL], [0, SL]]);
    if (!m.lod && i % 3 === 0) { const e = Math.min(i + 3, N), h = [P(r1, i), P(r1, e), P(r0, e), P(r0, i)], y = [Y(i), Y(e), Y(e), Y(i)]; m.hulls.push([...h.map((k, t) => m.tx([k[0], y[t] - SL, k[1]])), ...h.map((k, t) => m.tx([k[0], y[t], k[1]]))]); }
  }
  const H = Y(N); if (drum) for (let k = 0; k < 6; k++) { const a = a0 + (k + .5) / 6 * TAU; for (const r of r1 - r0 > 5 ? [r0 + .35, r1 - .4] : [r0 + .35]) { const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, t = turns - 1 + ((((dir > 0 ? a - a0 : a0 - a) / TAU) % 1) + 1) % 1; m.cyl('col', x, 0, z, .28, y0 + t * fh - SL + .02, seg(m, 8, 6, 5), { top: null }); m.hullC(x, z, .28, 0, y0 + t * fh - SL); } } return H;
}
/* glass stair and lift tower: front glazed, coloured panel with a letter at the top */
export function stairTower(m, id, x, z, h, c, text, o = {}) {
  const w = o.w || 5, d = o.d || 5.4, lv = Math.round(h / FH), H = h + 3.6, q = rect(w, d, x, z), g = Array.from({ length: lv + 1 }, (_, i) => win(w / 2, i * FH + 1.6 + (i ? 0 : .2), w - 1, FH - .35, i + 1, { nx: 3, ny: 2, rev: .1, fw: .05, fc: FRAME.silver, fm: .6, bl: 0, lit: 1, sash: false, sill: false }));
  m.mat(id, elev('Stair tower front', plain(c, { ro: .5 }), [w, H], { items: [{ ...g[0] }, ...g.slice(1), glassDoor(w / 2, 1.9, 2.3, TONE.silver), sign(w / 2, h + 2.6, 1.7, 1.7, text, [.95, .95, .93], { tc: up(c, .8), em: 1.4, ts: .95 })].filter((i) => i.t !== 'win' || i.cy > 2), rooms: [1, lv + 1], roomD: 3, litK: 3, base: true, seed: o.seed || 1 })); m.mat('stairs', elev('Stair tower sides', { kind: 'concrete', col: TONE.concrete, pw: 2.7, ph: FH / 2 }, [d, FH * 2], { dirt: .6 })); m.mat('trim', M.trim(TONE.concrete)); m.mat('roof', M.roofing(2));
  m.wall(id, q[0], q[1], 0, H, 0, 0, w); m.walls('stairs', q, 0, H, { skip: (i) => i === 0 }); m.parapet('trim', 'roof', q, H, .4, .2); m.hull(q, 0, H);
}

/* ---------- things that stand around ---------- */
export function tree(m, x, z, h, R) {
  m.mat('trunk', { ...M.wood([.3, .23, .17], 'pole', [1, 3]), label: 'Tree trunks' }); m.mat('leaf', { ...M.lib('meadow', 2.4, { flowers: 0, density: 1 }, .16, 'Leaves') }); const n = seg(m, 8, 6, 5), a = R() * 6; if (m.lod < 2) m.cyl('trunk', x, 0, z, h * .035 + .05, h * .5, 5, { top: null });
  const blob = (r, y, X, Z, k) => m.lathe('leaf', [[0, y - r * k * .8], [r * .75, y - r * k * .5], [r, y], [r * .72, y + r * k * .6], [0, y + r * k * .95]], n, { cx: X, cz: Z, a0: a, a1: a + TAU }); blob(h * .28, h * .62, x, z, 1.25); if (!m.lod) blob(h * .19, h * .5, x + Math.sin(a) * h * .16, z + Math.cos(a) * h * .16, 1.1); m.hullC(x, z, .15, 0, h * .4); m.hullC(x, z, h * .2, h * .4, h * .85);
}
export function palm(m, x, z, h, R) {
  m.mat('trunk', { ...M.wood([.42, .34, .25], 'pole', [1, 3]), label: 'Tree trunks' }); m.mat('frond', { ...M.paint([.2, .34, .13], { seams: false, rust: 0 }, [2, 2]), label: 'Palm leaves', two: true }); m.cyl('trunk', x, 0, z, .24, h, seg(m, 7, 5, 4), { r1: .15 }); const n = seg(m, 9, 7, 5), t = R() * 6; for (let i = 0; i < n; i++) { const a = t + i / n * TAU, s = Math.sin(a), c = Math.cos(a), L = 2.6 + R() * .6, w = .42, e = [[0, 0, w * .5], [L * .5, .55, w], [L, -.75, .06]]; for (let k = 1; k < 3; k++) { const [r0, y0, w0] = e[k - 1], [r1, y1, w1] = e[k], p = (r, y, q) => [x + s * r + c * q, h + y, z + c * r - s * q]; m.quad('frond', p(r0, y0, -w0), p(r0, y0, w0), p(r1, y1, w1), p(r1, y1, -w1)); } } m.hullC(x, z, .2, 0, h);
}
export const planter = (m, x, z, w, d, h = .6) => { m.mat('hedge', M.lib('meadow', 1.8, { flowers: .2, density: 1 }, .12, 'Planting')); m.mat('kerb', M.trim(TONE.concrete)); m.box('kerb', x, 0, z, w, .35, d); m.box('hedge', x, .3, z, w - .3, h, d - .3); m.hull(rect(w, d, x, z), 0, h + .3); };
/* articulated lorry, nose toward +z after the turn */
export function truck(m, x, z, ry, c, k = 0, o = {}) {
  m.mat('trail' + k, elev('Trailer sides', { kind: 'ribbed', col: c, pitch: .4, dep: .02 }, [12.6, 2.8], { items: [{ t: 'panel', cx: 6.3, cy: 1.5, w: 7, h: 1.3, dh: .005, wall: plain(up(c, 1.4), { ro: .3 }) }], dirt: .4 })); m.mat('trdoor', elev('Trailer doors', plain([.8, .8, .79], { m: .3 }), [2.5, 2.8], { items: [door(1.25, 2.3, 2.7, { rows: 1, cols: 1, c: [.78, .78, .77], fc: TONE.silver, rev: .02 })], dirt: .4 })); m.mat('cab' + k, M.paint(up(c, .9), { rust: 0, seams: false, m: .3 }, [3, 3])); m.mats['cab' + k].label = 'Lorry cabs'; m.mat('dark', M.steel([.07, .07, .08], 0)); m.mats.dark.label = 'Tyres'; m.mat('trim', M.trim());
  m.at(x, o.y || .05, z, ry, () => { const q = rect(2.5, 12.6, 0, -2); m.wall('trdoor', q[2], q[3], 1.1, 3.9, 0, 0, 2.5); m.wall('trdoor', q[0], q[1], 1.1, 3.9, 0, 0, 2.5); m.wall('trail' + k, q[1], q[2], 1.1, 3.9, 0, 0, 12.6); m.wall('trail' + k, q[3], q[0], 1.1, 3.9, 0, 0, 12.6); m.cap('trim', q, 3.9); m.cap('dark', q, 1.1, true); m.hull(q, .2, 3.9); if (o.cab !== false) { const f = [[6.9, .5], [6.9, 1.6], [6.5, 2.9], [6, 3.2], [4.7, 3.3], [4.7, .5]].map((p) => [p[0], p[1]]); for (let i = 1; i < 5; i++) { const a = f[i - 1], b = f[i]; m.quad(i === 2 ? 'dark' : 'cab' + k, [-1.2, a[1], a[0]], [1.2, a[1], a[0]], [1.2, b[1], b[0]], [-1.2, b[1], b[0]]); } m.quad('cab' + k, [1.2, .5, 4.7], [-1.2, .5, 4.7], [-1.2, 3.3, 4.7], [1.2, 3.3, 4.7]); for (const s of [1, -1]) { const p = f.map((v) => [s * 1.2, v[1], v[0]]); m.poly('cab' + k, s > 0 ? p : p.reverse(), p.map((v) => [v[2], v[1]])); } m.hull(rect(2.4, 2.2, 0, 5.8), .3, 3.2); } if (m.lod < 2) for (const zz of o.cab === false ? [-7, -5.8] : [-7, -5.8, 3.6, 5.8]) m.box('dark', 0, 0, zz, 2.3, .95, .95); else m.box('dark', 0, 0, -6, 2, .9, 3); });
}
/* a sheet of glazing, one pane module w by h */
export const glaz = (m, id, label, w, h, o = {}) => m.mat(id, elev(label, plain(o.fc || TONE.silver, { m: .6 }), [w, h], { items: [win(w / 2, h / 2, w - (o.gap || .16), h - (o.gap || .16), 1, { nx: o.nx || 2, ny: o.ny || 2, rev: .08, fw: .06, fc: o.fc || FRAME.silver, fm: .6, bl: 0, lit: o.lit == null ? 1 : o.lit, sash: false, sill: false, st: .15, ...(o.tint ? { tint: o.tint } : {}) }), ...(o.items || [])], bands: o.bands || [], litK: o.litK || 3, roomD: o.roomD || 14, rooms: o.rooms, refl: o.refl || .16, base: o.base, seed: o.seed || 1, tint: o.tint }));
/* wall that shows a whole number of tiles, w metres each */
export const face = (m, slot, a, b, y0, y1, w) => m.wall(slot, a, b, y0, y1, 0, 0, Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / w)) * w);
/* lettering on a flat box. back: letters on both sides */
export function signBox(m, id, text, w, h, c, x, y, z, ry = 0, o = {}) {
  m.mat(id, elev(o.label || 'Sign', plain(c, { ro: .35 }), [w, h], { items: [sign(w / 2, h / 2, w - .15, h - .2, text, c, { em: 2.2, dh: .06, ts: .8, ...o })], dirt: .15 })); m.mat('signb', M.paint(TONE.charcoal, { rust: 0, seams: false }, [3, 3])); m.mats.signb.label = 'Sign frames'; m.at(x, y, z, ry, () => { const q = rect(w, o.d || .35); m.wall(id, q[0], q[1], 0, h, 0, 0, w); if (o.back) m.wall(id, q[2], q[3], 0, h, 0, 0, w); m.walls('signb', q, 0, h, { skip: (e) => !e || (o.back && e === 2) }); m.cap('signb', q, h); m.cap('signb', q, 0, true); m.hull(q, 0, h); }); m.light(...[x, y + h / 2, z], [1, .85, .7], Math.min(3, w * .12));
}
/* roadside sign on two posts, or one fat one */
export function totem(m, id, text, c, x, z, H, w, h, ry = 0) { m.mat('pole', M.steel([.3, .31, .32], 0)); signBox(m, id, text, w, h, c, x, H - h, z, ry, { back: true, d: .6, label: 'Roadside sign' }); m.at(x, 0, z, ry, () => { for (const s of [-1, 1]) m.box('pole', s * w * .32, 0, 0, .35, H - h, .35, { top: null }); m.hull(rect(w * .7, .4), 0, H - h); }); }
/* flat canopy on posts */
export function canopy(m, slot, x, y, z, w, d, t = .4, nx = 2, nz = 2, r = .16) { m.box(slot, x, y, z, w, t, d, { bottom: slot }); m.hull(rect(w, d, x, z), y, y + t); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const X = x + (nx === 1 ? 0 : (i / (nx - 1) - .5) * (w - 1.2)), Z = z + (nz === 1 ? 0 : (k / (nz - 1) - .5) * (d - 1.2)); m.cyl('steel', X, 0, Z, r, y, seg(m, 8, 6, 5), { top: null }); m.hullC(X, Z, r, 0, y); } }
export function pool(m, poly, h = .5, edge = 'trim', foam = 0) { water(m, foam); m.mat('waterp', { def: 'water', label: 'Pool water', P: { col: [.12, .46, .54] }, tile: [14, 14], seed: 5 }); m.sweep(edge, poly, [[.35, 0], [.35, h], [-.05, h], [-.05, h - .2]]); m.cap(foam ? 'waterf' : 'waterp', poly, h - .16); m.hull(poly, 0, h); }
export function fountain(m, x, z, r) { pool(m, ngon(r, seg(m, 24, 14, 8), x, z)); m.lathe('trim', [[r * .12, .2], [r * .08, 1.4], [r * .4, 1.7], [r * .42, 1.95], [r * .36, 1.9], [.05, 1.8]], seg(m, 16, 10, 6), { cx: x, cz: z }); water(m, 1); if (m.lod < 2) m.lathe('waterf', [[r * .3, 1.95], [r * .12, 2.6], [.12, r * .5 + 2], [0, r * .5 + 2.2]], 8, { cx: x, cz: z }); }
