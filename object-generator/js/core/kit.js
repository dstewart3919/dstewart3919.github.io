// Geometry kit: every object is a list of closed parts, built from a handful of primitives (chamfered boxes, lathes,
// sweeps, extrusions, pads, sheets). Pure JS: no three.js, no DOM. Units are metres, y is up, the front faces +z.
// Parts come out as triangle soup in the layout the rock-smasher slicer uses, so anything built here can be cut and broken.
import { makeRng, v3 } from '../../vendor/dynamic-plants/core/rng.js';
import earcut from '../../vendor/earcut/earcut.js';
import { matOf } from './materials.js';
import { cutOf, moreRows } from './styles.js';

export { makeRng, v3 };
export const STRIDE = 12;   // px py pz  nx ny nz  u v  inner  cr cg cb   (inner: 0 = outside, more = a cut face; c: vertex colour, used by foliage)
export const TRI = STRIDE * 3;
export const TAU = Math.PI * 2, D2R = Math.PI / 180;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Fill an outline (and its holes) with triangles. */
export function triangulate(pts, outer, holes) {
  let S = 0; for (const v of outer) S = Math.max(S, Math.abs(pts[v][0]), Math.abs(pts[v][1])); const e = S * 2e-5, jit = (n) => (((n * 0.6180339) % 1) - .5) * e;   // a hair of jitter: earcut would drop points that line up, leaving gaps
  const flat = [], ids = [], starts = []; for (const [i, L] of [outer, ...holes].entries()) { if (i) starts.push(ids.length); for (const v of L) { flat.push(pts[v][0] + jit(ids.length * 2 + 1), pts[v][1] + jit(ids.length * 2 + 2)); ids.push(v); } }
  const t = earcut(flat, starts, 2).map((i) => ids[i]); let A = 0; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [pts[t[i]], pts[t[i + 1]], pts[t[i + 2]]]; A += (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); } if (A < 0) t.reverse();
  return t.length ? t : null;
}

/* ---------- 3D value noise (same hash as the rock generator) ---------- */
function h3(x, y, z, s) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
export function noise3(x, y, z, s = 1) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  return lerp(lerp(lerp(h3(xi, yi, zi, s), h3(xi + 1, yi, zi, s), u), lerp(h3(xi, yi + 1, zi, s), h3(xi + 1, yi + 1, zi, s), u), v), lerp(lerp(h3(xi, yi, zi + 1, s), h3(xi + 1, yi, zi + 1, s), u), lerp(h3(xi, yi + 1, zi + 1, s), h3(xi + 1, yi + 1, zi + 1, s), u), v), w);
}
export function fbm3(x, y, z, o = 4, s = 1) { let a = .5, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * noise3(x, y, z, s + i * 131); n += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return t / n; }

/* ---------- 3x4 transforms ---------- */
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export function mat(pos = [0, 0, 0], r = [0, 0, 0], s = 1) {   // r in degrees, applied x then y then z about the origin
  const [a, b, c] = r.map((x) => x * D2R), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c), S = Array.isArray(s) ? s : [s, s, s];
  const m = [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa, sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa, -sb, cb * sa, cb * ca];
  return [m[0] * S[0], m[1] * S[1], m[2] * S[2], pos[0], m[3] * S[0], m[4] * S[1], m[5] * S[2], pos[1], m[6] * S[0], m[7] * S[1], m[8] * S[2], pos[2]];
}
export const mul = (A, B) => { const o = new Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = A[r * 4] * B[c] + A[r * 4 + 1] * B[4 + c] + A[r * 4 + 2] * B[8 + c] + (c === 3 ? A[r * 4 + 3] : 0); return o; };
export const xf = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3], M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7], M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11]];
export const xd = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[4] * p[0] + M[5] * p[1] + M[6] * p[2], M[8] * p[0] + M[9] * p[1] + M[10] * p[2]];

/* ---------- curves ---------- */
/** Catmull-Rom through the points, n steps per span. */
export function curve(P, n = 6, closed = false) {
  const N = P.length, out = [], g = (i) => (closed ? P[(i + N) % N] : P[clamp(i, 0, N - 1)]), spans = closed ? N : N - 1;
  for (let i = 0; i < spans; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; out.push(b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); } }
  if (!closed) out.push(P[N - 1].slice()); return out;
}
/** Round off a coarse line for close-ups: k steps per span, bending only at corners the maker meant to be smooth (under about 42 degrees). */
export function refine(P, k, closed = false) {
  const n = P.length; if (n < 3 || k < 2) return P; const sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a), D = [], W = [], spans = closed ? n : n - 1; for (let i = 0; i < spans; i++) { const d = sub(P[(i + 1) % n], P[i]), l = len(d); W.push(l * l * l); D.push(l > 1e-9 ? d.map((v) => v / l) : null); }
  const tan = P.map((_, i) => { const a = D[closed ? (i + n - 1) % n : i - 1], b = D[i]; if (!a || !b) return null; const c = a.reduce((s, v, q) => s + v * b[q], 0); if (c < .743 || c > .99995) return null; const wa = W[closed ? (i + n - 1) % n : i - 1], wb = W[i], t = a.map((v, q) => v * wa + b[q] * wb), l = len(t);   /* long straight runs stay straight */ return t.map((v) => v / l); }), out = [];
  for (let i = 0; i < spans; i++) { const a = P[i], b = P[(i + 1) % n], d = D[i]; out.push(a); if (!d) { for (let j = 1; j < k; j++) out.push(a.slice()); continue; } const L = len(sub(b, a)), u = tan[i] || d, v = tan[(i + 1) % n] || d; for (let j = 1; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2; out.push(a.map((x, q) => h0 * x + h1 * L * u[q] + h2 * b[q] + h3 * L * v[q])); } }
  if (!closed) out.push(P[n - 1]); return out;
}
export const arc = (cx, cy, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * D2R; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
/** Rounded rectangle outline centred on 0, counter-clockwise. */
export function rrect(w, h, r, n = 4) { r = Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5); const X = w / 2 - r, Y = h / 2 - r; return r <= 1e-4 ? [[w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]] : [...arc(X, -Y, r, -90, 0, n), ...arc(X, Y, r, 0, 90, n), ...arc(-X, Y, r, 90, 180, n), ...arc(-X, -Y, r, 180, 270, n)]; }
export const ring = (r, n, a0 = 0, ry = r) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + a0 * D2R; return [Math.cos(a) * r, Math.sin(a) * ry]; });
export const star = (n, R, r, a0 = 90) => Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU + a0 * D2R, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });
const polyArea = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
/** Move a closed outline inward by d (mitred, clamped at sharp corners). */
export function inset(P, d) {
  const n = P.length, sg = polyArea(P) > 0 ? 1 : -1;
  return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1], n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2]; let mx = n1[0] + n2[0], my = n1[1] + n2[1]; const q = Math.max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] + mx / q * d * sg, p[1] + my / q * d * sg]; });
}

/* ---------- lettering: strokes on a 4 x 6 grid ---------- */
const GL = { A: '0004,0426,2644,4440,0242', B: '0006,0636,3645,4544,4433,3303,3342,4241,4130,3000', C: '4536,3616,1605,0501,0110,1030,3041', D: '0006,0626,2644,4442,4220,2000', E: '4000,0006,0646,0333', F: '0006,0646,0333', G: '4536,3616,1605,0501,0110,1030,3041,4143,4323', H: '0006,4046,0343', I: '1030,2026,1636', J: '0110,1030,3041,4146', K: '0006,0346,0340', L: '0600,0040', M: '0006,0623,2346,4640', N: '0006,0640,4046', O: '1030,3041,4145,4536,3616,1605,0501,0110', P: '0006,0636,3645,4544,4433,3303', Q: '1030,3041,4145,4536,3616,1605,0501,0110,2240', R: '0006,0636,3645,4544,4433,3303,2340', S: '4536,3616,1605,0504,0413,1333,3342,4241,4130,3010,1001', T: '0646,2620', U: '0601,0110,1030,3041,4146', V: '0620,2046', W: '0610,1023,2330,3046', X: '0046,0640', Y: '0623,2346,2320', Z: '0646,4600,0040', 0: '1030,3041,4145,4536,3616,1605,0501,0110,0145', 1: '1526,2620,1030', 2: '0516,1636,3645,4544,4400,0040', 3: '0516,1636,3645,4544,4433,3313,3342,4241,4130,3010,1001', 4: '3036,3602,0242', 5: '4606,0603,0333,3342,4241,4130,3000', 6: '4536,3616,1605,0501,0110,1030,3041,4142,4233,3303', 7: '0646,4610', 8: '1333,3344,4445,4536,3616,1605,0504,0413,1302,0201,0110,1030,3041,4142,4233', 9: '0110,1030,3041,4145,4536,3616,1605,0504,0413,1343', '-': '0343', '!': '2622,2021', '&': '4004,0415,1526,2635,3534,3401,0110,1020,2042', '.': '2021' };

/* where a part's texture starts: from its place, not from a random stream, so every detail level agrees */
const steady = (slot, lo, hi, M) => { const m = xf(M, [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]); let h = 7; for (let i = 0; i < slot.length; i++) h = (Math.imul(h, 31) + slot.charCodeAt(i)) | 0; for (const x of m) h = (Math.imul(h ^ Math.round(x * 40), 374761393)) | 0; h ^= h >>> 15; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export class Kit {
  constructor({ seed = 1, lod = 0, mats = {}, preview = false, hi = false } = {}) {
    this.seed = seed; this.r = makeRng(seed * 7919 + 13); this.lod = lod; this.mats = mats; this.parts = []; this.lights = []; this.surfaces = []; this.M = ID; this.tol = .0004 * (hi ? .22 : [1, 5, 22][lod]); this.fine = lod === 0; this.hi = hi;   // hi: the close-up version, rounder curves with the same parts
  }
  /** Run fn with everything it builds moved, turned (degrees) and scaled. */
  at(pos, r, fn, s = 1) { const M = this.M; this.M = mul(M, mat(pos, r || [0, 0, 0], s)); fn(this); this.M = M; }
  seg(r, min = 8) { const n = Math.PI / Math.acos(1 - Math.min(.7, this.tol / Math.max(1e-4, r))); return clamp(Math.round(n / 2) * 2, this.lod ? Math.max(5, min >> this.lod) : min, this.hi ? 96 : [48, 20, 10][this.lod]); }
  div(n) { return Math.max(1, Math.round(this.hi ? n * 1.8 : n / [1, 2.2, 4.5][this.lod])); }
  tile(slot) { return matOf(this.mats[slot] || slot).tile; }
  light(pos, color = '#ffd9a0', power = 1, r = .05) { this.lights.push({ pos: xf(this.M, pos), color, power, r }); }
  /** A flat place other things can stand on: centre of the surface and its size. */
  surface(pos, size, clear = .4) { const s = Math.hypot(this.M[0], this.M[4], this.M[8]); this.surfaces.push({ pos: xf(this.M, pos), size: size.map((v) => v * s), clear: clear * s, yaw: Math.atan2(-this.M[8], this.M[0]) }); }

  /* Turn positions + triangles into a finished part. uv: array of per-corner pairs, or null for box projection in metres. */
  emit(slot, P, T, o = {}) {
    const M = o.m ? mul(this.M, o.m) : this.M, n = T.length / 3; if (!n) return null;
    // signed volume: closed parts always end up facing outward, whatever order the primitive used
    let flip = false; if (!o.open) { let vol = 0; const c = P[0]; for (let i = 0; i < T.length; i += 3) { const a = v3.sub(P[T[i]], c), b = v3.sub(P[T[i + 1]], c), d = v3.sub(P[T[i + 2]], c); vol += v3.dot(a, v3.cross(b, d)); } flip = vol < 0; }
    const det = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[1] * (M[4] * M[10] - M[6] * M[8]) + M[2] * (M[4] * M[9] - M[5] * M[8]); if (det < 0) flip = !flip;
    // grain runs along the longest side unless told otherwise
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of P) for (let c = 0; c < 3; c++) { if (p[c] < lo[c]) lo[c] = p[c]; if (p[c] > hi[c]) hi[c] = p[c]; }
    const ext = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]; let g = o.grain; if (g === undefined) g = ext[0] >= ext[1] && ext[0] >= ext[2] ? 0 : ext[1] >= ext[2] ? 1 : 2;
    const wp = P.map((p) => xf(M, p)), fn = new Float64Array(n * 3), ar = new Float64Array(n), keep = [];
    for (let t = 0; t < n; t++) { const a = wp[T[t * 3]], b = wp[T[t * 3 + (flip ? 2 : 1)]], c = wp[T[t * 3 + (flip ? 1 : 2)]], k = v3.cross(v3.sub(b, a), v3.sub(c, a)), l = v3.len(k); if (l < 1e-13 && (v3.dist(a, b) < 2e-5 || v3.dist(b, c) < 2e-5 || v3.dist(a, c) < 2e-5)) continue; ar[t] = l; if (l < 1e-13) { fn[t * 3 + 1] = 1; keep.push(t); continue; } fn[t * 3] = k[0] / l; fn[t * 3 + 1] = k[1] / l; fn[t * 3 + 2] = k[2] / l; keep.push(t); }
    if (!keep.length) return null;
    // crease normals, weighted by face area: broad faces stay flat and the narrow bevels carry the highlight
    const key = new Map(), vid = new Int32Array(P.length); let nv = 0; wp.forEach((p, i) => { const k = Math.round(p[0] * 2e4) + ',' + Math.round(p[1] * 2e4) + ',' + Math.round(p[2] * 2e4); let v = key.get(k); if (v === undefined) key.set(k, v = nv++); vid[i] = v; });
    const at = Array.from({ length: nv }, () => []); for (const t of keep) for (let c = 0; c < 3; c++) at[vid[T[t * 3 + c]]].push(t);
    const cs = Math.cos((o.crease ?? 48) * D2R), soup = new Float32Array(keep.length * TRI), org = steady(slot, lo, hi, M) * 7, orgU = o.uv ? 0 : org, orgV = o.uv ? 0 : org * 1.7; let w = 0;
    const lm = flip !== (det < 0) ? -1 : 1;
    for (const t of keep) {
      const id = flip ? [0, 2, 1] : [0, 1, 2]; let ua, va;
      if (!o.uv) { // box projection in the part's own space, so the grain follows the part and not the world
        const a = P[T[t * 3]], b = P[T[t * 3 + 1]], c = P[T[t * 3 + 2]], k = v3.cross(v3.sub(b, a), v3.sub(c, a)).map(Math.abs), ax = k[0] >= k[1] && k[0] >= k[2] ? 0 : k[1] >= k[2] ? 1 : 2; va = g === ax ? (ax + 1) % 3 : g; ua = 3 - ax - va;
      }
      for (const c of id) {
        const vi = T[t * 3 + c], p = wp[vi]; let nx = 0, ny = 0, nz = 0;
        if (o.normal) { const q = v3.norm(xd(M, [o.normal[vi * 3], o.normal[vi * 3 + 1], o.normal[vi * 3 + 2]])); nx = q[0]; ny = q[1]; nz = q[2]; }
        else for (const q of at[vid[vi]]) if (fn[q * 3] * fn[t * 3] + fn[q * 3 + 1] * fn[t * 3 + 1] + fn[q * 3 + 2] * fn[t * 3 + 2] >= cs) { nx += fn[q * 3] * ar[q]; ny += fn[q * 3 + 1] * ar[q]; nz += fn[q * 3 + 2] * ar[q]; }
        const l = Math.hypot(nx, ny, nz) || 1; soup[w] = p[0]; soup[w + 1] = p[1]; soup[w + 2] = p[2]; soup[w + 3] = nx / l; soup[w + 4] = ny / l; soup[w + 5] = nz / l;
        if (o.uv) { soup[w + 6] = o.uv[(t * 3 + c) * 2]; soup[w + 7] = o.uv[(t * 3 + c) * 2 + 1]; } else { soup[w + 6] = P[vi][ua] + orgU; soup[w + 7] = P[vi][va] + orgV; }
        if (o.color) { soup[w + 9] = o.color[vi * 3]; soup[w + 10] = o.color[vi * 3 + 1]; soup[w + 11] = o.color[vi * 3 + 2]; } else soup[w + 9] = soup[w + 10] = soup[w + 11] = 1;
        w += STRIDE;
      }
    }
    const ax = [0, 0, 0]; ax[g] = 1; const mid = xf(M, [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]);
    const part = { slot, soup, nTri: keep.length, grain: v3.norm(xd(M, ax)), mid, open: !!o.open, loose: !!o.loose, size: Math.hypot(...v3.sub(xf(M, hi), xf(M, lo))) }; void lm;
    this.parts.push(part); return part;
  }

  /* ---------- boxes ---------- */
  /** Chamfered box standing on pos (o.c: centred). o.b bevel, o.r turn, o.t [x,z] scale of the top, o.o [x,z] shift of the top. */
  box(slot, s, pos = [0, 0, 0], o = {}) {
    const [w, h, d] = s, cn = this.style?.corner && this.style.cornerOn.has(slot) ? this.style.corner : '', b = this.lod > 1 ? 0 : Math.min(cn === 'square' ? .0006 : cn === 'rounded' && Math.min(w, h, d) > .012 ? Math.max(o.b ?? 0, Math.min(w, h, d) * .16) : o.b ?? .0035, w * .3, h * .3, d * .3), y0 = o.c ? -h / 2 : 0, t = o.t || [1, 1], sh = o.o || [0, 0], P = [], T = [];
    const put = (x, y, z) => { const f = (y - y0) / h, k = [lerp(1, t[0], f), lerp(1, t[1], f)]; P.push([x * k[0] + sh[0] * f, y, z * k[1] + sh[1] * f]); return P.length - 1; }, V = {};
    for (const X of [-1, 1]) for (const Y of [-1, 1]) for (const Z of [-1, 1]) { const x = X * w / 2, y = Y > 0 ? y0 + h : y0, z = Z * d / 2; V[[X, Y, Z]] = b > 1e-5 ? [put(x, y - Y * b, z - Z * b), put(x - X * b, y, z - Z * b), put(x - X * b, y - Y * b, z)] : Array(3).fill(put(x, y, z)); }
    const mid = [sh[0] / 2, y0 + h / 2, sh[1] / 2], tri = (a, c, e) => { const A = P[a], B = P[c], C = P[e], n = v3.cross(v3.sub(B, A), v3.sub(C, A)); if (v3.dot(n, n) < 1e-24) return; v3.dot(n, v3.sub(A, mid)) >= 0 ? T.push(a, c, e) : T.push(a, e, c); }, quad = (a, c, e, f) => { tri(a, c, e); tri(a, e, f); };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const c = (u, v) => { const q = [0, 0, 0]; q[a] = s; q[(a + 1) % 3] = u; q[(a + 2) % 3] = v; return V[q][a]; }; quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)); }
    if (b > 1e-5) {
      for (let a = 0; a < 3; a++) for (const u of [-1, 1]) for (const v of [-1, 1]) { const q = (s) => { const k = [0, 0, 0]; k[a] = s; k[(a + 1) % 3] = u; k[(a + 2) % 3] = v; return V[k]; }, A = q(-1), B = q(1); quad(A[(a + 1) % 3], B[(a + 1) % 3], B[(a + 2) % 3], A[(a + 2) % 3]); }
      for (const k in V) tri(...V[k]);
    }
    return this.emit(slot, P, T, { ...o, m: mat(pos, o.r) });
  }
  /** A bar from A to B with cross-section [w, d] (o.e: section at B). o.flat keeps both ends level, for splayed legs. */
  bar(slot, A, B, s, o = {}) {
    const L = v3.dist(A, B), e = o.e || s;
    if (o.flat) { const h = B[1] - A[1]; return this.box(slot, [s[0], h, s[1]], A, { ...o, t: [e[0] / s[0], e[1] / s[1]], o: [B[0] - A[0], B[2] - A[2]] }); }
    const d = v3.norm(v3.sub(B, A)); let up = o.up || (Math.abs(d[1]) > .95 ? [0, 0, 1] : [0, 1, 0]); const x = v3.norm(v3.cross(d, up)), z = v3.cross(x, d);
    const m = [x[0], d[0], z[0], A[0], x[1], d[1], z[1], A[1], x[2], d[2], z[2], A[2]], M = this.M; this.M = mul(M, m); const p = this.box(slot, [s[0], L, s[1]], [0, 0, 0], { grain: 1, ...o, t: [e[0] / s[0], e[1] / s[1]], r: undefined }); this.M = M; return p;
  }
  /** Rounded-rectangle block with chamfered top and bottom: table tops, appliances, phones. radius = corner radius seen from above. */
  slab(slot, s, radius, pos = [0, 0, 0], o = {}) { const n = this.div(o.n || 6), cn = this.style?.corner && this.style.cornerOn.has(slot) ? this.style.corner : ''; if (cn) { const m = Math.min(s[0], s[2]); radius = cn === 'square' ? Math.min(radius, .0015) : Math.min(m * .49, Math.max(radius * 2.2, m * .16)); o = { ...o, b: cn === 'square' ? .0006 : Math.max(o.b ?? .003, Math.min(s[1] * .3, m * .08)) }; } return this.extrude(slot, rrect(s[0], s[2], radius, n), s[1], [pos[0], pos[1] + (o.c ? 0 : s[1] / 2), pos[2]], { b: .003, ...o, r: o.r, up: true, grain: o.grain ?? (s[0] >= s[2] ? 0 : 2) }); }

  /* ---------- extrusions ---------- */
  /** Outline in x/y pushed through z (centred), or lying flat with o.up. o.holes, o.b bevel, o.t scale of the far end. */
  extrude(slot, poly, depth, pos = [0, 0, 0], o = {}) {
    if (polyArea(poly) < 0) poly = poly.slice().reverse();
    const holes = (o.holes || []).map((h) => (polyArea(h) > 0 ? h.slice().reverse() : h)), b = this.lod > 1 ? 0 : Math.min(o.b ?? .002, depth * .35), P = [], T = [], pre = [], h2 = depth / 2, L = [[-h2, b], [-h2 + b, 0], [h2 - b, 0], [h2, b]], lv = b > 1e-5 ? L : [L[0], L[3]], loops = [poly, ...holes], tp = o.t ?? 1;
    const base = []; loops.forEach((lp, li) => { base.push(P.length); for (const [z, ins] of lv) { const q = ins > 0 ? inset(lp, li ? -ins : ins) : lp, k = lerp(1, tp, (z + h2) / depth); for (const p of q) P.push(o.up ? [p[0] * k, z, -p[1] * k] : [p[0] * k, p[1] * k, z]); } });
    const uv = [], unit = o.uv === 'unit', lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const p of poly) for (let c = 0; c < 2; c++) { lo[c] = Math.min(lo[c], p[c]); hi[c] = Math.max(hi[c], p[c]); }
    loops.forEach((lp, li) => { const n = lp.length, bs = base[li]; for (let k = 0; k + 1 < lv.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = bs + k * n + i, c = bs + k * n + j, d = a + n, e = c + n; T.push(a, c, e, a, e, d); } });
    // flat ends
    const flat = [], idx = loops.map((lp) => lp.map((p) => (flat.push(p), flat.length - 1))), tris = triangulate(flat, idx[0], idx.slice(1)) || fan(idx[0]);
    const where = []; loops.forEach((lp, li) => lp.forEach((_, i) => where.push([base[li], lp.length, i])));
    for (let i = 0; i < tris.length; i += 3) { const v = [0, 1, 2].map((c) => where[tris[i + c]]), top = v.map(([bs, n, k]) => bs + (lv.length - 1) * n + k), bot = v.map(([bs, , k]) => bs + k); T.push(top[0], top[1], top[2], bot[0], bot[2], bot[1]); }
    if (unit) { for (const i of T) { const p = P[i], y = o.up ? -p[2] : p[1]; uv.push((p[0] - lo[0]) / (hi[0] - lo[0]), (y - lo[1]) / (hi[1] - lo[1])); } }
    void pre; return this.emit(slot, P, T, { ...o, m: mat(pos, o.r), uv: unit ? uv : null });
  }

  /* ---------- turned shapes ---------- */
  /** Revolve [[r, y], ...] round y. Start and end on the axis for a solid, or o.loop for a ring. o.mod(angle, t, r, y) -> r reshapes it. */
  lathe(slot, prof, pos = [0, 0, 0], o = {}) {
    const bs = this.style; if (bs?.cut && !o.loop && !o.mod && !o.uv && !o.seg && (o.loose || bs.cutOn.has(slot))) { const c = cutOf(bs.cut, this.lod, this.hi); if (c) { if (c.rows && this.lod < 2) { const H = Math.max(...prof.map((q) => q[1])) - Math.min(...prof.map((q) => q[1])), R = Math.max(...prof.map((q) => q[0])); prof = moreRows(prof, c.rows > 1 ? R * Math.PI / 9 / (this.hi ? 8 : this.lod ? 3 : 5) : Math.max(H, R) / (this.hi ? 28 : this.lod ? 6 : 11)); } const R = Math.max(...prof.map((q) => q[0])); o = { ...o, crease: c.crease, ...(c.seg ? { seg: c.seg } : {}), ...(c.mod ? { mod: (a, t, r, y) => r * c.mod(a, y, R) } : { a0: 22.5 }) }; } }
    if (!o.loop) { const e = prof.length - 1; prof = prof.map((q, i) => ((i === 0 || i === e) && q[0] < .0021 ? [0, q[1]] : q)); if (prof[0][0] > 0) prof = [[0, prof[0][1]], ...prof]; const z = prof[prof.length - 1]; if (z[0] > 0) prof = [...prof, [0, z[1]]]; }   // solids always close on the axis
    if (this.hi && !o.loop && prof.length < 40) prof = refine(prof, 3).map(([r, y]) => [Math.max(0, r), y]);
    const Rm = Math.max(...prof.map((p) => p[0])), seg = o.seg || this.seg(Rm, o.min || 10), n = prof.length, P = [], T = [], uv = [], tile = this.tile(slot), Yr = prof.reduce((q, z) => [Math.min(q[0], z[1]), Math.max(q[1], z[1])], [1e9, -1e9]), gen = matOf(this.mats[slot] || slot).gen || '', spun = !o.uv && gen === 'metal' && Rm > .022 && Yr[1] - Yr[0] < Rm * 7, sw = spun || (!o.uv && Yr[1] - Yr[0] < Rm * .6 && /^p?wood$|fwood/.test(gen)), tu = tile[sw ? 1 : 0], turns = Math.max(1, Math.round(TAU * Rm / tu)), S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const len = S[n - 1] || 1, unit = o.uv === 'unit', a0 = (o.a0 || 0) * D2R, org = this.r() * 3;
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = j / seg * TAU + a0; let [r, y] = prof[i]; if (o.mod && r > 1e-6) { const q = o.mod(a, S[i] / len, r, y); if (Array.isArray(q)) { r = q[0]; y = q[1]; } else r = q; } P.push([Math.cos(a) * r, y, Math.sin(a) * r * (o.oval || 1)]); }
    const rows = o.loop ? n : n - 1;
    for (let i = 0; i < rows; i++) {
      const i2 = (i + 1) % n, A = prof[i], B = prof[i2], flat = !unit && !spun && Math.abs(A[1] - B[1]) < .25 * Math.abs(A[0] - B[0]) && !o.wrap, za = A[0] < 1e-6, zb = B[0] < 1e-6;
      for (let j = 0; j < seg; j++) {
        const k = (j + 1) % seg, a = i * seg + j, b = i * seg + k, c = i2 * seg + j, d = i2 * seg + k, U = (v, jj) => { const ii = (v / seg) | 0; if (flat) return [P[v][0] + org, P[v][2] + org]; const f = jj / seg, s = o.loop && ii === 0 && i ? len + Math.hypot(A[0] - B[0], A[1] - B[1]) : S[ii]; return unit ? [f, s / len] : sw ? [s + org, f * turns * tu] : [f * turns * tu, s + org]; };   // discs and rims: the grain runs round, as it does on anything of metal wide enough to have been spun
        const add = (x, jx, y, jy, z, jz) => { T.push(x, y, z); uv.push(...U(x, jx), ...U(y, jy), ...U(z, jz)); };
        if (!za) add(a, j, c, j, b, j + 1); if (!zb) add(b, j + 1, c, j, d, j + 1);
      }
    }
    return this.emit(slot, P, T, { crease: Math.max(42, 360 / seg + 6), grain: 1, ...o, m: mat(pos, o.r), uv });
  }
  cyl(slot, r, h, pos = [0, 0, 0], o = {}) { const r2 = o.r2 ?? r, b = this.lod > 1 ? 0 : Math.min(o.b ?? .002, h * .3, r * .3, Math.max(r2, .001) * .3), y = o.c ? -h / 2 : 0; return this.lathe(slot, b > 1e-5 ? [[0, y], [r - b, y], [r, y + b], [r2, y + h - b], [r2 - b, y + h], [0, y + h]] : [[0, y], [r, y], [r2, y + h], [0, y + h]], pos, o); }
  /** Hollow vessel from its outer profile (base centre to rim), wall thickness t. */
  vessel(slot, outer, t, pos = [0, 0, 0], o = {}) {
    const top = outer[outer.length - 1], y0 = outer[0][1], fl = y0 + (o.floor ?? t * 1.4), inn = []; for (let i = outer.length - 1; i >= 0; i--) { const [r, y] = outer[i]; if (y < fl + 1e-4) break; inn.push([Math.max(.0008, r - t), y]); }
    const last = inn[inn.length - 1] || [top[0] - t, top[1]]; let rf = last[0]; for (let i = 1; i < outer.length; i++) if (outer[i][1] >= fl) { const a = outer[i - 1], b = outer[i], k = clamp((fl - a[1]) / Math.max(1e-6, b[1] - a[1]), 0, 1); rf = Math.max(.0008, lerp(a[0], b[0], k) - t); break; }
    return this.lathe(slot, [...(outer[0][0] > 1e-6 ? [[0, y0]] : []), ...outer, [top[0] - t * .3, top[1] + t * .35], [top[0] - t * .7, top[1] + t * .35], ...inn, [rf * .96, fl], [0, fl]], pos, { ...o, hollow: true });
  }
  /** Liquid or soil filling a vessel up to height y. */
  fill(slot, outer, t, y, pos = [0, 0, 0], o = {}) {
    const y0 = outer[0][1] + (o.floor ?? t * 1.4), P = [[0, y0 + .0004]]; let prev = null;
    for (const [r, yy] of outer) { const R = Math.max(.0006, r - t - .0004); if (yy <= y0) { prev = [R, yy]; continue; } if (!P[1]) { const k = prev ? (y0 - prev[1]) / Math.max(1e-6, yy - prev[1]) : 0; P.push([prev ? lerp(prev[0], R, k) : R, y0 + .0004]); } if (yy >= y) { const k = prev ? (y - prev[1]) / Math.max(1e-6, yy - prev[1]) : 1; P.push([prev ? lerp(prev[0], R, k) : R, y]); prev = null; break; } P.push([R, yy]); prev = [R, yy]; }
    if (prev) P.push([prev[0], y]); P.push([0, y]); return this.lathe(slot, P, pos, { ...o, loose: true });
  }
  torus(slot, R, r, pos = [0, 0, 0], o = {}) { const n = o.sides || Math.min(this.seg(r, 6), r < R * .25 ? (this.hi ? 16 : 12) : 64); return this.lathe(slot, ring(r, n).map(([x, y]) => [R + x * (o.flat || 1), y]).reverse(), pos, { loop: true, wrap: true, ...o }); }
  /** Superellipsoid. o.e: 1 = ellipsoid, small = boxy. o.noise lumps, o.f noise frequency. */
  ball(slot, r, pos = [0, 0, 0], o = {}) {
    const R = Array.isArray(r) ? r : [r, r, r], m = Math.max(...R), seg = o.seg || this.seg(m, 10), rows = Math.max(4, seg >> 1), e = o.e || 1, p = (x) => Math.sign(x) * Math.pow(Math.abs(x), e), P = [], T = [], uv = [], unit = o.uv === 'unit', tl = this.tile(slot), nu = Math.max(1, Math.round(TAU * m / tl[0])), a0 = o.cut ? o.cut[0] * Math.PI : 0, a1 = o.cut ? o.cut[1] * Math.PI : Math.PI;
    for (let i = 0; i <= rows; i++) { const f = a0 + (a1 - a0) * i / rows; for (let j = 0; j < seg; j++) { const a = j / seg * TAU; let q = [p(Math.sin(f)) * p(Math.cos(a)) * R[0], p(Math.cos(f)) * R[1], p(Math.sin(f)) * p(Math.sin(a)) * R[2]]; if (Math.sin(f) < 1e-6) { q[0] = q[2] = 0; } if (o.noise) { const k = 1 + o.noise * (fbm3(q[0] * (o.f || 8) + 9, q[1] * (o.f || 8), q[2] * (o.f || 8), 3, this.seed + (o.s || 0)) - .5) * 2; q = q.map((x) => x * k); } if (o.warp) q = o.warp(q); P.push(q); } }
    const U = (i, j) => (unit ? [1 - j / seg, 1 - i / rows] : [j / seg * nu * tl[0], -i / rows * Math.PI * m]);
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, a = i * seg + j, b = i * seg + k, c = a + seg, d = b + seg; if (i || a0 > 0) { T.push(a, b, c); uv.push(...U(i, j), ...U(i, j + 1), ...U(i + 1, j)); } if (i < rows - 1 || a1 < Math.PI) { T.push(b, d, c); uv.push(...U(i, j + 1), ...U(i + 1, j + 1), ...U(i + 1, j)); } }
    for (const [i, s] of [[0, 1], [rows, 0]]) if (s ? a0 > 0 : a1 < Math.PI) for (let j = 1; j < seg - 1; j++) { const t = [i * seg, i * seg + j + 1, i * seg + j]; if (!s) t.reverse(); T.push(...t); for (const v of t) uv.push(P[v][0], P[v][2]); }
    return this.emit(slot, P, T, { crease: 60, grain: 1, ...o, m: mat(pos, o.r), uv });
  }

  /* ---------- sweeps ---------- */
  /** Push a closed outline along a path. sc: number or fn(t) scale. o.closed joins the ends. o.up fixes the roll. o.twist in degrees. */
  sweep(slot, path, prof, o = {}) {
    if (this.hi && !o.fine && path.length < 40) path = refine(path, 2, !!o.closed);
    const n = path.length, m = prof.length, C = !!o.closed, P = [], T = [], uv = []; if (n < 2) return null; if (polyArea(prof) < 0) prof = prof.slice().reverse();
    const g = (i) => (C ? path[(i + n) % n] : path[clamp(i, 0, n - 1)]), Tn = path.map((_, i) => v3.norm(v3.sub(g(i + 1), g(i - 1)))), S = [0]; for (let i = 1; i <= n; i++) S.push(S[i - 1] + v3.dist(g(i - 1), g(i)));
    let N = o.up ? v3.norm(v3.sub(o.up, v3.mul(Tn[0], v3.dot(o.up, Tn[0])))) : v3.perp(Tn[0]); const Fr = [];
    for (let i = 0; i < n; i++) { if (o.up) { const q = v3.sub(o.up, v3.mul(Tn[i], v3.dot(o.up, Tn[i]))); if (v3.len(q) > .05) N = v3.norm(q); else N = v3.norm(v3.sub(N, v3.mul(Tn[i], v3.dot(N, Tn[i])))); } else if (i) { const ax = v3.cross(Tn[i - 1], Tn[i]), l = v3.len(ax); if (l > 1e-7) N = v3.rot(N, v3.mul(ax, 1 / l), Math.atan2(l, v3.dot(Tn[i - 1], Tn[i]))); N = v3.norm(v3.sub(N, v3.mul(Tn[i], v3.dot(N, Tn[i])))); } Fr.push(N); }
    let roll = 0; if (C && !o.up) { const N0 = v3.norm(v3.sub(Fr[n - 1], v3.mul(Tn[0], v3.dot(Fr[n - 1], Tn[0])))); roll = Math.atan2(v3.dot(v3.cross(N0, Fr[0]), Tn[0]), v3.dot(N0, Fr[0])); }
    const per = [0]; for (let j = 1; j <= m; j++) per.push(per[j - 1] + Math.hypot(prof[j % m][0] - prof[j - 1][0], prof[j % m][1] - prof[j - 1][1]));
    const sc = typeof o.s === 'function' ? o.s : () => o.s ?? 1, s0 = Math.max(...[sc(0), sc(.5)].flat()), tl = this.tile(slot), pu = per[m] * s0, nu = Math.max(1, Math.round(pu / tl[0])), ku = o.unitU ? 1 / per[m] : (pu > tl[0] * .6 ? nu * tl[0] / per[m] : s0), kv = o.unitU ? 1 / S[n - 1] : 1, org = o.unitU ? 0 : this.r() * 3;
    for (let i = 0; i < n; i++) { const t = C ? i / n : i / (n - 1), k = sc(t), a = (o.twist || 0) * D2R * t + roll * t, ca = Math.cos(a), sa = Math.sin(a), Nn = Fr[i], B = v3.cross(Tn[i], Nn), ks = Array.isArray(k) ? k : [k, k]; for (const [px, py] of prof) { const x = px * ks[0] * ca - py * ks[1] * sa, y = px * ks[0] * sa + py * ks[1] * ca; P.push([path[i][0] + B[0] * -x + Nn[0] * y, path[i][1] + B[1] * -x + Nn[1] * y, path[i][2] + B[2] * -x + Nn[2] * y]); } }
    const U = (i, j) => [per[j] * ku, S[i] * kv + org]; for (let i = 0; i < (C ? n : n - 1); i++) for (let j = 0; j < m; j++) { const i2 = (i + 1) % n, k = (j + 1) % m, a = i * m + j, b = i * m + k, c = i2 * m + j, d = i2 * m + k; T.push(a, b, c, b, d, c); uv.push(...U(i, j), ...U(i, j + 1), ...U(i + 1, j), ...U(i, j + 1), ...U(i + 1, j + 1), ...U(i + 1, j)); }
    if (!C) { const tr = triangulate(prof, prof.map((_, i) => i), []) || fan(prof.map((_, i) => i)); for (const [i, s] of [[0, 0], [n - 1, 1]]) for (let q = 0; q < tr.length; q += 3) { const t = [tr[q], tr[q + 1], tr[q + 2]]; if (s === 0) t.reverse(); T.push(...t.map((x) => i * m + x)); for (const x of t) uv.push(prof[x][0] * s0, prof[x][1] * s0); } }
    return this.emit(slot, P, T, { crease: 44, ...o, uv, grain: undefined });
  }
  /** Round tube along points. r: number, or fn(t). o.smooth: curve steps per span. Ends are slightly rounded. */
  tube(slot, pts, r, o = {}) {
    let path = o.smooth ? curve(pts, this.div(o.smooth), o.closed) : pts.slice(); if (this.hi && path.length < 40) path = refine(path, 3, !!o.closed); const R = typeof r === 'function' ? r : () => r, m = Math.max(R(0), R(.5), R(1)), sides = o.sides || this.seg(m, 6), sq = o.sq || 1;
    let s = (t) => R(t);
    if (!o.closed && this.lod < 2 && !o.sharp) { // rounded ends: two extra rings close to each end
      const n = path.length, L0 = v3.dist(path[0], path[1]), L1 = v3.dist(path[n - 1], path[n - 2]), e0 = Math.min(R(0) * .45, L0 * .3), e1 = Math.min(R(1) * .45, L1 * .3), a = v3.lerp(path[0], path[1], e0 / L0), b = v3.lerp(path[n - 1], path[n - 2], e1 / L1); path = [path[0], a, ...path.slice(1, -1), b, path[n - 1]]; const N = path.length; s = (t) => { const i = Math.round(t * (N - 1)); if (i === 0) return R(0) * .55; if (i === N - 1) return R(1) * .55; return R(clamp((i - 1) / Math.max(1, N - 3), 0, 1)); };
    }
    return this.sweep(slot, path, ring(1, sides, 0, sq), { crease: Math.max(44, 360 / sides + 6), ...o, s, fine: 1 });
  }
  helix(slot, R, r, h, turns, pos = [0, 0, 0], o = {}) { const n = Math.round(turns * this.div(o.n || 20)), p = []; for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU, q = typeof R === 'function' ? R(t) : R; p.push([pos[0] + Math.cos(a) * q, pos[1] + t * h, pos[2] + Math.sin(a) * q]); } return this.tube(slot, p, r, { sides: this.lod ? 5 : 8, ...o }); }

  /* ---------- soft shapes ---------- */
  /** Upholstered pad: a rounded box that bulges. o.puff bulge, o.rad edge radius, o.sag dip in the top, o.wr wrinkles. */
  pad(slot, s, pos = [0, 0, 0], o = {}) {
    const [w, h, d] = s, rad = Math.min(o.rad ?? h * .45, w / 2, h / 2, d / 2) * .999, N = this.div(o.n || 9), P = [], T = [], f = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]], H = [w / 2, h / 2, d / 2], puff = o.puff ?? .12, wr = o.wr || 0, seed = this.seed;
    for (const [ax, b, c, sg] of f) { const o0 = P.length; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const q = [0, 0, 0], e = (t) => { const x = t * 2 - 1; return Math.sign(x) * (1 - Math.pow(1 - Math.abs(x), 1.5)); }; q[ax] = sg * H[ax]; q[b] = e(i / N) * H[b]; q[c] = e(j / N) * H[c];
      const inn = q.map((x, k) => clamp(x, -(H[k] - rad), H[k] - rad)), dl = v3.sub(q, inn), l = v3.len(dl) || 1, p = v3.add(inn, v3.mul(dl, rad / l)), ux = p[0] / H[0], uz = p[2] / H[2], bl = Math.max(0, 1 - ux * ux) * Math.max(0, 1 - uz * uz);
      p[1] += Math.sign(p[1]) * Math.min(1, Math.abs(p[1]) / H[1] * 1.4) * bl * puff * h; if (o.sag && p[1] > 0) p[1] -= o.sag * h * Math.exp(-(ux * ux + uz * uz) * 3); if (o.side) { const by = Math.max(0, 1 - (p[1] / H[1]) ** 2) * o.side; p[0] += Math.sign(ux) * Math.abs(ux) ** 3 * by * (1 - uz * uz); p[2] += Math.sign(uz) * Math.abs(uz) ** 3 * by * (1 - ux * ux); }
      if (o.pinch) { const k = Math.abs(ux * uz) ** 3 * o.pinch; p[1] *= 1 - k * .6; p[0] *= 1 + k * .06; p[2] *= 1 + k * .06; } if (wr) { const n = (fbm3(p[0] * 9 + 5, p[1] * 9, p[2] * 9, 3, seed) - .5) * wr; for (let k = 0; k < 3; k++) p[k] += dl[k] / l * n; }
      P.push(o.warp ? o.warp(p) : p);
    } for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = o0 + i * (N + 1) + j, B = a + 1, C = a + N + 1, D = C + 1; if (sg > 0) T.push(a, C, B, B, C, D); else T.push(a, B, C, B, D, C); } }
    return this.emit(slot, P, T, { crease: 70, grain: w >= d ? 0 : 2, ...o, m: mat([pos[0], pos[1] + (o.c ? 0 : h / 2), pos[2]], o.r) });
  }
  /** Thin closed skin over a surface fn(u, v) -> point: cloth, blades, sails, panels. th: thickness. */
  sheet(slot, fn, nu, nv, th, o = {}) {
    nu = this.div(nu); nv = this.div(nv); const Q = [], N = [], P = [], T = [], uv = [], at = (i, j) => i * (nv + 1) + j;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) Q.push(fn(i / nu, j / nv));
    const f = (i, j) => Q[at(clamp(i, 0, nu), clamp(j, 0, nv))]; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) N.push(v3.norm(v3.cross(v3.sub(f(i + 1, j), f(i - 1, j)), v3.sub(f(i, j + 1), f(i, j - 1)))));
    const TH = typeof th === 'function' ? th : () => th; for (const s of [1, -1]) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const k = at(i, j); P.push(v3.add(Q[k], v3.mul(N[k], s * TH(i / nu, j / nv) / 2))); }
    const K = Q.length, unit = o.uv === 'unit', LU = [0], LV = [0]; for (let i = 1; i <= nu; i++) LU.push(LU[i - 1] + v3.dist(f(i, nv >> 1), f(i - 1, nv >> 1))); for (let j = 1; j <= nv; j++) LV.push(LV[j - 1] + v3.dist(f(nu >> 1, j), f(nu >> 1, j - 1)));
    const U = (v) => { const k = v % K, i = (k / (nv + 1)) | 0, j = k % (nv + 1); return unit ? [i / nu, j / nv] : [LU[i], LV[j]]; }, tri = (...t) => { T.push(...t); for (const v of t) uv.push(...U(v)); }, quad = (a, b, c, d) => { tri(a, b, c); tri(b, d, c); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1); quad(a, c, b, d); quad(K + a, K + b, K + c, K + d); }
    for (let i = 0; i < nu; i++) { quad(at(i, 0), K + at(i, 0), at(i + 1, 0), K + at(i + 1, 0)); quad(at(i, nv), at(i + 1, nv), K + at(i, nv), K + at(i + 1, nv)); } for (let j = 0; j < nv; j++) { quad(at(0, j), at(0, j + 1), K + at(0, j), K + at(0, j + 1)); quad(at(nu, j), K + at(nu, j), at(nu, j + 1), K + at(nu, j + 1)); }
    return this.emit(slot, P, T, { crease: 50, ...o, uv });
  }
  /** Stack of same-length outlines ([[x,y,z], ...] each), capped at both ends. */
  loft(slot, rows, o = {}) {
    if (this.hi && rows.length > 2 && rows.length < 40) { const m0 = rows[0].length, C = Array.from({ length: m0 }, (_, j) => refine(rows.map((q) => q[j]), 2)); rows = C[0].map((_, i) => C.map((c) => c[i])); }
    const m = rows[0].length, n = rows.length, P = rows.flat(), T = [], uv = [], S = [0], tl = this.tile(slot); for (let i = 1; i < n; i++) S.push(S[i - 1] + v3.dist(rows[i][0], rows[i - 1][0])); const mid = rows[n >> 1], per = [0]; for (let j = 1; j <= m; j++) per.push(per[j - 1] + v3.dist(mid[j % m], mid[j - 1])); const ku = per[m] > tl[0] * .6 ? Math.max(1, Math.round(per[m] / tl[0])) * tl[0] / per[m] : 1, U = (i, j) => [per[j] * ku, S[i]];
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m, a = i * m + j, b = i * m + k, c = a + m, d = b + m; T.push(a, b, c, b, d, c); uv.push(...U(i, j), ...U(i, j + 1), ...U(i + 1, j), ...U(i, j + 1), ...U(i + 1, j + 1), ...U(i + 1, j)); }
    for (const [i, s] of [[0, 0], [n - 1, 1]]) { const c = P.length, R = rows[i]; P.push(v3.mul(R.reduce((a, b) => v3.add(a, b), [0, 0, 0]), 1 / m)); for (let j = 0; j < m; j++) { const t = [c, i * m + j, i * m + (j + 1) % m]; if (!s) t.reverse(); T.push(...t); for (const v of t) uv.push(P[v][0], P[v][2]); } }
    return this.emit(slot, P, T, { crease: 46, grain: 1, ...o, uv });
  }

  /* ---------- extras ---------- */
  text(slot, str, h, pos = [0, 0, 0], o = {}) { // raised lettering, centred on pos, facing +z (or turned by o.r)
    str = String(str).toUpperCase(); const u = h / 6, adv = 5.6 * u, W = str.length * adv - 1.6 * u, w = o.w || h * .13, dp = o.d || h * .08;
    this.at(pos, o.r, () => { [...str].forEach((ch, i) => { const g = GL[ch]; if (!g) return; for (const s of g.split(',')) { const [a, b, c, d] = [...s].map(Number), A = [i * adv - W / 2 + a * u, b * u - h / 2, 0], B = [i * adv - W / 2 + c * u, d * u - h / 2, 0], e = v3.mul(v3.norm(v3.sub(B, A)), w * .35); this.bar(slot, v3.sub(A, e), v3.add(B, e), [w, dp], { up: [0, 0, 1], b: 0 }); } }); });
  }
  /** Take a finished mesh from another generator (plants, fruit, rocks): { position, index, normal?, uv?, color? }. */
  raw(slot, g, pos = [0, 0, 0], o = {}) {
    const P = [], T = Array.from(g.index); for (let i = 0; i < g.position.length; i += 3) P.push([g.position[i], g.position[i + 1], g.position[i + 2]]); let uv = null; if (g.uv) { uv = []; for (const i of T) uv.push(g.uv[i * 2] * (o.uvs || 1), g.uv[i * 2 + 1] * (o.uvs || 1)); }
    return this.emit(slot, P, T, { ...o, m: mat(pos, o.r, o.s ?? 1), uv: uv || (g.color ? T.flatMap(() => [0, 0]) : null), color: g.color, normal: g.normal });
  }
}
const fan = (idx) => { const t = []; for (let i = 1; i + 1 < idx.length; i++) t.push(idx[0], idx[i], idx[i + 1]); return t; };
