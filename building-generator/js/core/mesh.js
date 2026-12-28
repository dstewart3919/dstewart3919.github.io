// Low-poly mesh builder. Pure JS, no three.js. Geometry is collected per node and per material slot.
// UVs are stored in tiles of the slot's material, worked out from metres, so relief and joints keep their real size.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const TAU = Math.PI * 2;

/* ---------- footprints: points [x, z], front-left first, going right along the front (viewed from outside, u runs left to right) ---------- */
export const rect = (w, d, cx = 0, cz = 0) => [[cx - w / 2, cz + d / 2], [cx + w / 2, cz + d / 2], [cx + w / 2, cz - d / 2], [cx - w / 2, cz - d / 2]];
export const ngon = (r, n, cx = 0, cz = 0, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; });
export const chamfer = (w, d, c) => [[-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, -d / 2 + c], [w / 2 - c, -d / 2], [-w / 2 + c, -d / 2], [-w / 2, -d / 2 + c], [-w / 2, d / 2 - c]];
export const cross4 = (w, d, c) => [[-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2 - c, d / 2 - c], [w / 2, d / 2 - c], [w / 2, -d / 2 + c], [w / 2 - c, -d / 2 + c], [w / 2 - c, -d / 2], [-w / 2 + c, -d / 2], [-w / 2 + c, -d / 2 + c], [-w / 2, -d / 2 + c], [-w / 2, d / 2 - c], [-w / 2 + c, d / 2 - c]];
export const lshape = (w, d, a, b) => [[-w / 2, d / 2], [w / 2 - a, d / 2], [w / 2 - a, d / 2 - b], [w / 2, d / 2 - b], [w / 2, -d / 2], [-w / 2, -d / 2]];
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };   // negative for our winding
const isConvex = (p) => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = p[(i + 2) % p.length]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 1e-6) return false; } return true; };
/* move every edge out by d (negative: in), with mitred corners */
export function offset(p, d) {
  const n = p.length; return p.map((c, i) => {
    const a = p[(i + n - 1) % n], b = p[(i + 1) % n], n1 = eN(a, c), n2 = eN(c, b), k = d / Math.max(.2, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [c[0] + (n1[0] + n2[0]) * k, c[1] + (n1[1] + n2[1]) * k];
  });
}
const eN = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; };   // outward normal of an edge
function triangulate(p) {                             // ear clipping for a simple polygon; returns index triples
  const id = p.map((_, i) => i), out = [], sg = Math.sign(area(p)) || 1; let guard = 500;
  const T = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sg;
  while (id.length > 3 && guard--) {
    let cut = false;
    for (let i = 0; i < id.length; i++) {
      const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (T(p[a], p[b], p[c]) <= 1e-9) continue;
      let ok = true; for (const q of id) if (q !== a && q !== b && q !== c && T(p[a], p[b], p[q]) >= 0 && T(p[b], p[c], p[q]) >= 0 && T(p[c], p[a], p[q]) >= 0) { ok = false; break; }
      if (ok) { out.push([a, b, c]); id.splice(i, 1); cut = true; break; }
    }
    if (!cut) break;
  }
  if (id.length === 3) out.push([id[0], id[1], id[2]]); return out;
}

/* a collision solid is two matching rings of corners. dent: how far it is from convex, 0 for a clean one */
function dent(h) { const n = h.length / 2, c = [0, 1, 2].map((k) => h.reduce((s, v) => s + v[k], 0) / h.length), F = [h.slice(0, n), h.slice(n)]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([h[i], h[j], h[n + j], h[n + i]]); } let w = 0, R = 0; for (const p of h) R = Math.max(R, Math.hypot(...sub(p, c))); for (const f of F) { let q = [0, 0, 0]; for (let i = 1; i < f.length - 1; i++) { const x = cross(sub(f[i], f[0]), sub(f[i + 1], f[0])); q = [q[0] + x[0], q[1] + x[1], q[2] + x[2]]; } const l = Math.hypot(...q), m = [0, 1, 2].map((k) => f.reduce((s, v) => s + v[k], 0) / f.length), d = (p) => ((p[0] - m[0]) * q[0] + (p[1] - m[1]) * q[1] + (p[2] - m[2]) * q[2]) / l; if (l < 1e-6) continue; const sg = d(c) > 0 ? -1 : 1; for (const p of h) w = Math.max(w, sg * d(p)); } return w / (R || 1); }
/* corners listed in a crossed order, or four base corners and a peak, are put into rings */
function tidy(h) { const L = h.length, best = L % 2 ? [9, h] : [dent(h), h]; if (best[0] < .1) return h; const C = []; if (L === 8) for (const o of [[0, 1, 3, 2, 4, 5, 7, 6], [0, 1, 3, 2, 6, 7, 5, 4]]) C.push(o.map((i) => h[i])); if (L > 4 && L < 8) { const top = h.slice(4), near = (p) => top.reduce((a, b) => (Math.hypot(...sub(a, p)) <= Math.hypot(...sub(b, p)) + 1e-9 ? a : b)); for (const o of [[0, 1, 2, 3], [0, 1, 3, 2]]) { const b = o.map((i) => h[i]); C.push([...b, ...b.map(near)]); } } for (const c of C) { const d = dent(c); if (d < best[0] - .02) { best[0] = d; best[1] = c; } } return best[1]; }

export class Mesh {
  constructor(lod = 0) { this.lod = lod; this.mats = {}; this.parts = new Map(); this.hulls = this.hullList(); this.inside = 'floors'; this.fh = 3.4; this.lights = []; this.smoke = []; this.fits = []; this.nodes = { '': { pivot: [0, 0, 0] } }; this.node = ''; this.stack = []; this.M = null; this.solid = true; }
  /* collision solids remember what they are made of, for when the building is broken open: floors, solid or hollow */
  hullList() { const L = [], me = this; Object.defineProperty(L, 'push', { value: (...h) => { for (let p of h) { p = tidy(p); p.kind = me.inside; p.fh = me.fh; L[L.length] = p; } return L.length; } }); return L; }
  /* materials are shared: the same name twice keeps the first definition */
  mat(name, spec) { if (!this.mats[name]) this.mats[name] = spec; return name; }
  has(name) { return !!this.mats[name]; }
  /* transforms: move, turn about y, scale */
  at(x, y, z, ry, fn, s = 1) { const p = this.M, c = Math.cos(ry) * s, n = Math.sin(ry) * s; const m = (v) => { const q = [v[0] * c + v[2] * n + x, v[1] * s + y, -v[0] * n + v[2] * c + z]; return p ? p(q) : q; }; this.M = m; fn(); this.M = p; }
  tx(v) { return this.M ? this.M(v) : v; }
  inNode(name, pivot, axis, fn) { const o = this.node; this.nodes[name] = { pivot: this.tx(pivot), axis }; this.node = name; fn(); this.node = o; }
  part(slot) { const k = this.node + '|' + slot; let p = this.parts.get(k); if (!p) { if (!this.mats[slot]) throw new Error('No material called ' + slot); p = { node: this.node, slot, pos: [], nrm: [], uv: [], idx: [] }; this.parts.set(k, p); } return p; }
  /* polygon with corner UVs in metres (converted to tiles); normal from the first three corners unless given */
  poly(slot, pts, uvs, nrms) {
    const p = this.part(slot), t = this.mats[slot].tile, b = p.pos.length / 3, q = pts.map((v) => this.tx(v)); let n = null; if (!nrms) { n = cross(sub(q[1], q[0]), sub(q[2], q[0])); if (Math.hypot(...n) < 1e-9 && q[3]) n = cross(sub(q[2], q[0]), sub(q[3], q[0])); n = norm(n); }
    const o = nrms && this.tx([0, 0, 0]);
    for (let i = 0; i < q.length; i++) { p.pos.push(...q[i]); p.nrm.push(...(nrms ? norm(sub(this.tx(nrms[i]), o)) : n)); p.uv.push(uvs[i][0] / t[0], uvs[i][1] / t[1]); }
    for (let i = 2; i < q.length; i++) p.idx.push(b, b + i - 1, b + i);
  }
  quad(slot, a, b, c, d, u0 = 0, v0 = 0, u1, v1) { if (u1 == null) u1 = u0 + Math.hypot(...sub(b, a)); if (v1 == null) v1 = v0 + Math.hypot(...sub(d, a)); this.poly(slot, [a, b, c, d], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
  /* one wall from a to b (left to right from outside) */
  wall(slot, a, b, y0, y1, u0 = 0, v0 = 0, u1) { this.quad(slot, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], u0, v0, u1, v0 + y1 - y0); }
  /* walls around a footprint. bay: snap each side to whole bays so windows never get cut at a corner */
  walls(slot, poly, y0, y1, { bay = 0, v0 = 0, run = false, skip = null } = {}) { let u = 0; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = bay ? Math.max(1, Math.round(l / bay)) * bay : l; if (l > 1e-4 && !(skip && skip(i))) this.wall(slot, a, b, y0, y1, u, v0, u + k); if (run) u += k; }); }
  cap(slot, poly, y, down = false) { for (const t of triangulate(poly)) { const p = t.map((i) => poly[i]), o = down ? p.reverse() : p; const q = o.map((v) => [v[0], y, v[1]]), n = cross(sub(q[1], q[0]), sub(q[2], q[0])); if ((n[1] < 0) !== down) q.reverse(); this.poly(slot, q, q.map((v) => [v[0], -v[2]])); } }
  prism(slot, poly, y0, y1, { top = slot, bottom = null, bay = 0, v0 = 0 } = {}) { this.walls(slot, poly, y0, y1, { bay, v0 }); if (top) this.cap(top, poly, y1); if (bottom) this.cap(bottom, poly, y0, true); }
  box(slot, cx, y0, cz, w, h, d, o = {}) { this.prism(slot, rect(w, d, cx, cz), y0, y0 + h, o); }
  /* sweep a profile [[out, y], ...] (bottom to top) around a footprint: cornices, parapets, kerbs, gutters */
  sweep(slot, poly, prof) { let v = 0; for (let k = 1; k < prof.length; k++) { const a = offset(poly, prof[k - 1][0]), b = offset(poly, prof[k][0]), l = Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]); a.forEach((p, i) => { const j = (i + 1) % a.length, L = Math.hypot(a[j][0] - p[0], a[j][1] - p[1]); this.quad(slot, [p[0], prof[k - 1][1], p[1]], [a[j][0], prof[k - 1][1], a[j][1]], [b[j][0], prof[k][1], b[j][1]], [b[i][0], prof[k][1], b[i][1]], 0, v, L, v + l); }); v += l; } }
  /* parapet with coping, inner face and roof surface */
  parapet(slot, roof, poly, y, h = .9, t = .3) { this.sweep(slot, poly, [[.04, y], [.04, y + h - .1], [.1, y + h - .1], [.1, y + h], [-t, y + h], [-t, y + .02]]); if (roof) this.cap(roof, offset(poly, -t), y + .04); }
  /* surface of revolution, profile [[r, y], ...] bottom to top. around: how many whole tiles go round; vfit: map the height to this many metres */
  lathe(slot, prof, n, { cx = 0, cz = 0, around = 0, v0 = 0, flat = false, vfit = 0, a0 = 0, a1 = TAU, capTop = null, capBottom = null } = {}) {
    const t = this.mats[slot].tile; let L = 0; const vs = prof.map((p, i) => { if (i) L += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]); return L; }), rm = Math.max(...prof.map((p) => p[0])), tu = (around || Math.max(1, Math.round(TAU * rm / t[0]))) * t[0], ks = vfit ? vfit / L : 1;
    for (let k = 1; k < prof.length; k++) {
      const [r0, y0] = prof[k - 1], [r1, y1] = prof[k], sl = norm([y1 - y0, r0 - r1, 0]);
      const nA = k > 1 && !flat ? avgN(prof, k - 1) : sl, nB = k < prof.length - 1 && !flat ? avgN(prof, k) : sl;
      for (let i = 0; i < n; i++) {
        const f0 = i / n, f1 = (i + 1) / n, A = a0 + (a1 - a0) * f0, C = a0 + (a1 - a0) * f1, sa = Math.sin(A), ca = Math.cos(A), sc = Math.sin(C), cc = Math.cos(C), am = (A + C) / 2;
        const P = (r, y, s, c) => [cx + s * r, y, cz + c * r], N = (q, s, c) => [s * q[0], q[1], c * q[0]], fl = flat ? [Math.sin(am), Math.cos(am)] : null, w = (a1 - a0) / TAU;
        const pts = [P(r0, y0, sa, ca), P(r0, y0, sc, cc), P(r1, y1, sc, cc), P(r1, y1, sa, ca)], uv = [[f0 * tu * w, v0 + vs[k - 1] * ks], [f1 * tu * w, v0 + vs[k - 1] * ks], [f1 * tu * w, v0 + vs[k] * ks], [f0 * tu * w, v0 + vs[k] * ks]], nn = [N(nA, fl ? fl[0] : sa, fl ? fl[1] : ca), N(nA, fl ? fl[0] : sc, fl ? fl[1] : cc), N(nB, fl ? fl[0] : sc, fl ? fl[1] : cc), N(nB, fl ? fl[0] : sa, fl ? fl[1] : ca)];
        const keep = r0 < 1e-4 ? [0, 2, 3] : r1 < 1e-4 ? [0, 1, 2] : [0, 1, 2, 3]; this.poly(slot, keep.map((q) => pts[q]), keep.map((q) => uv[q]), keep.map((q) => nn[q]));
      }
    }
    const ring = (r) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; });
    if (capTop) this.cap(capTop, ring(prof[prof.length - 1][0]), prof[prof.length - 1][1]); if (capBottom) this.cap(capBottom, ring(prof[0][0]), prof[0][1], true);
  }
  cyl(slot, cx, y0, cz, r, h, n = 10, o = {}) { this.lathe(slot, [[r, y0], [o.r1 == null ? r : o.r1, y0 + h]], n, { cx, cz, capTop: o.top === undefined ? slot : o.top, ...o }); }
  /* straight member between two points: 'box' 4 sides, 'tri' 3 sides, 'angle' an L of two flat strips */
  beam(slot, a, b, w, kind = 'box', up = [0, 1, 0]) {
    const d = norm(sub(b, a)), L = Math.hypot(...sub(b, a)); let s = cross(d, up); if (Math.hypot(...s) < .05) s = cross(d, [1, 0, 0]); s = norm(s); const t = norm(cross(s, d)), h = w / 2, P = (o, x, y) => [o[0] + s[0] * x + t[0] * y, o[1] + s[1] * x + t[1] * y, o[2] + s[2] * x + t[2] * y];
    const c = kind === 'tri' ? [[-h, -h * .6], [h, -h * .6], [0, h]] : kind === 'angle' ? null : [[-h, -h], [h, -h], [h, h], [-h, h]];
    if (!c) { for (const [x0, y0, x1, y1] of [[-h, h, h, h], [h, h, h, -h]]) { const q = [P(a, x0, y0), P(a, x1, y1), P(b, x1, y1), P(b, x0, y0)]; this.quad(slot, q[0], q[1], q[2], q[3], 0, 0, w, L); this.quad(slot, q[3], q[2], q[1], q[0], 0, 0, w, L); } return; }
    c.forEach((p, i) => { const q = c[(i + 1) % c.length]; this.quad(slot, P(a, ...q), P(a, ...p), P(b, ...p), P(b, ...q), i * w, 0, i * w + w, L); });
    if (kind === 'box' && w >= .12 && !this.lod) { this.quad(slot, P(a, h, -h), P(a, h, h), P(a, -h, h), P(a, -h, -h)); this.quad(slot, P(b, -h, -h), P(b, -h, h), P(b, h, h), P(b, h, -h)); }
  }
  tube(slot, pts, r, n = 3) { for (let i = 1; i < pts.length; i++) this.beam(slot, pts[i - 1], pts[i], r * 2, n === 3 ? 'tri' : 'box'); }
  /* hanging wire between two points */
  wire(slot, a, b, sag, r, seg = 8) { if (this.lod > 1) seg = Math.max(3, seg >> 1); const p = []; for (let i = 0; i <= seg; i++) { const t = i / seg; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } this.tube(slot, p, r); }
  /* cut-out card (railing, lattice) along a line; w and h in metres, snapped to whole tiles */
  card(slot, a, b, y0, y1, yb0 = y0) { const t = this.mats[slot].tile, l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / t[0])) * t[0]; this.poly(slot, [[a[0], y0, a[1]], [b[0], yb0, b[1]], [b[0], yb0 + y1 - y0, b[1]], [a[0], y1, a[1]]], [[0, 0], [k, 0], [k, t[1]], [0, t[1]]]); }
  rails(slot, poly, y, h = 1.1, skip = null) { poly.forEach((a, i) => { if (!(skip && skip(i))) this.card(slot, a, poly[(i + 1) % poly.length], y, y + h); }); }
  /* collision volumes, engine style: convex prisms */
  hull(poly, y0, y1) { if (this.lod) return; const add = (p) => this.hulls.push([...p.map((v) => this.tx([v[0], y0, v[1]])), ...p.map((v) => this.tx([v[0], y1, v[1]]))]); if (isConvex(poly)) add(poly); else for (const t of triangulate(poly)) add(t.map((i) => poly[i])); }
  hullC(cx, cz, r0, y0, y1, r1 = r0) { if (this.lod) return; this.hulls.push([...ngon(r0, 8, cx, cz).map((v) => this.tx([v[0], y0, v[1]])), ...ngon(r1, 8, cx, cz).map((v) => this.tx([v[0], y1, v[1]]))]); }
  /* small parts for close views, built later by fittings.js: points and directions are turned into model space here */
  fit(o) { if (this.lod || this.node) return; const z = this.tx([0, 0, 0]), r = { ...o }; for (const k of ['a', 'b']) if (o[k]) r[k] = this.tx(o[k]); if (o.pts) r.pts = o.pts.map((p) => this.tx(p)); if (o.out) r.out = norm(sub(this.tx(o.out), z)); this.fits.push(r); }
  light(x, y, z, color, size, kind = 'steady') { this.lights.push({ p: this.tx([x, y, z]), color, size, kind }); }
  plume(x, y, z, r, h, tone = 1) { this.smoke.push({ p: this.tx([x, y, z]), r, h, tone }); }
  finish() {
    const weld = (p) => { const n = p.pos.length / 3, seen = new Map(), re = new Array(n), P = [], N = [], T = [], f = (v) => Math.round(v * 1e4); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => f(p.pos[i * 3 + q])).join() + '|' + [0, 1, 2].map((q) => f(p.nrm[i * 3 + q])).join() + '|' + f(p.uv[i * 2]) + ',' + f(p.uv[i * 2 + 1]); let j = seen.get(k); if (j === undefined) { j = P.length / 3; seen.set(k, j); P.push(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]); N.push(p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]); T.push(p.uv[i * 2], p.uv[i * 2 + 1]); } re[i] = j; } const I = []; for (let i = 0; i < p.idx.length; i += 3) { const a = re[p.idx[i]], b = re[p.idx[i + 1]], c = re[p.idx[i + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); } p.pos = P; p.nrm = N; p.uv = T; p.idx = I; return p; };
    const parts = [...this.parts.values()].map(weld).filter((p) => p.idx.length).map((p) => ({ node: p.node, slot: p.slot, position: new Float32Array(p.pos), normal: new Float32Array(p.nrm), uv: new Float32Array(p.uv), index: p.pos.length / 3 > 65535 ? new Uint32Array(p.idx) : new Uint16Array(p.idx) }));
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of parts) if (!/water/.test(p.slot)) for (let i = 0; i < p.position.length; i++) { const k = i % 3, v = p.position[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const used = {}; for (const p of parts) used[p.slot] = this.mats[p.slot];
    return { parts, mats: used, nodes: this.nodes, hulls: [...this.hulls], hullInfo: this.hulls.map((h) => [h.kind, h.fh, Math.min(...h.map((v) => v[1]))]), lights: this.lights, smoke: this.smoke, fits: this.fits, bounds: { min: lo, max: hi }, tris: parts.reduce((s, p) => s + p.index.length / 3, 0), verts: parts.reduce((s, p) => s + p.position.length / 3, 0) };
  }
}
function avgN(p, k) { const f = (a, b) => norm([b[1] - a[1], a[0] - b[0], 0]), a = f(p[k - 1], p[k]), b = f(p[k], p[k + 1]); if (a[0] * b[0] + a[1] * b[1] < .7) return b === a ? a : norm([a[0] + b[0], a[1] + b[1], 0]); return norm([a[0] + b[0], a[1] + b[1], 0]); }
