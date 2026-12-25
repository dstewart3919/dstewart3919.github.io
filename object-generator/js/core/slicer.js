// Cutting and breaking closed triangle soups. Started from rock-smasher's clipSoup and fracture; the caps are now
// triangulated with holes, so a cut through a hollow vase or a pipe shows its wall, and each cap carries metre UVs that
// follow the part's grain (end grain across it, long grain along it).
import { STRIDE, TRI, triangulate, v3, makeRng } from './kit.js';
import { convexHull, roughenFaces } from '../../vendor/rock-smasher/rock.js';

const Q = 4e4, key = (x, y, z) => Math.round(x * Q) + ',' + Math.round(y * Q) + ',' + Math.round(z * Q);
/** Keep the side n.p <= d. part: { soup, nTri, grain, mid, open }. Returns the same part if untouched, null if nothing is left. */
export function clip(m, n, d) {
  const src = m.soup, nV = m.nTri * 3, D = new Float32Array(nV); let pos = 0, neg = 0; for (let i = 0; i < nV; i++) { const o = i * STRIDE, t = src[o] * n[0] + src[o + 1] * n[1] + src[o + 2] * n[2] - d; D[i] = Math.abs(t) < 1e-7 ? -1e-7 : t; if (t > 1e-7) pos++; else neg++; }
  if (!pos) return m; if (!neg) return null;
  const out = [], seg = [], push = (v) => { for (let c = 0; c < STRIDE; c++) out.push(v[c]); };
  for (let t = 0; t < m.nTri; t++) {
    const b = t * 3, a0 = D[b] <= 0, a1 = D[b + 1] <= 0, a2 = D[b + 2] <= 0; if (a0 && a1 && a2) { for (let c = 0; c < TRI; c++) out.push(src[t * TRI + c]); continue; } if (!a0 && !a1 && !a2) continue;
    const poly = []; let A = null, B = null; for (let e = 0; e < 3; e++) { const i = b + e, j = b + (e + 1) % 3, ia = D[i] <= 0, ib = D[j] <= 0, oi = i * STRIDE, oj = j * STRIDE; if (ia) poly.push(src.subarray(oi, oi + STRIDE)); if (ia !== ib) { const lo = ia ? oi : oj, hi = ia ? oj : oi, da = ia ? D[i] : D[j], db = ia ? D[j] : D[i], k = da / (da - db), q = new Float32Array(STRIDE); for (let c = 0; c < STRIDE; c++) q[c] = src[lo + c] + (src[hi + c] - src[lo + c]) * k; poly.push(q); if (ia) A = q; else B = q; } }
    for (let q = 1; q + 1 < poly.length; q++) { push(poly[0]); push(poly[q]); push(poly[q + 1]); } if (A && B && !m.open) seg.push([B, A]);
  }
  if (seg.length > 2) cap(out, seg, n, m);
  const soup = Float32Array.from(out); return soup.length ? { ...m, soup, nTri: soup.length / TRI, ...(m.skin ? { skin: m.skin.map((s) => clip(s, n, d)).filter(Boolean) } : {}) } : null;
}
function cap(out, seg, n, m) {
  const from = new Map(), pts = new Map(); for (const [a, b] of seg) { const ka = key(a[0], a[1], a[2]), kb = key(b[0], b[1], b[2]); if (ka === kb) continue; pts.set(ka, a); pts.set(kb, b); let L = from.get(ka); if (!L) from.set(ka, L = []); L.push(kb); }
  // walk the directed edges into closed loops
  const g = m.grain || [0, 1, 0], along = Math.abs(v3.dot(n, g)), end = along > .72; let V = v3.sub(g, v3.mul(n, v3.dot(g, n))); if (v3.len(V) < .05) V = v3.perp(n); V = v3.norm(V); const U = v3.cross(V, n), o = m.mid || [0, 0, 0], loops = [];
  for (const k0 of [...from.keys()]) { while (from.get(k0)?.length) { const L = []; let k = k0, guard = 0; while (guard++ < 2e5) { const N = from.get(k); if (!N || !N.length) break; L.push(k); k = N.pop(); if (k === k0) break; } if (L.length >= 3) loops.push(L.map((q) => { const p = pts.get(q), r = v3.sub([p[0], p[1], p[2]], o); return [v3.dot(r, U), v3.dot(r, V), p]; })); } }
  if (!loops.length) return; const area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }, inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const all = loops.map((P) => ({ P, a: area(P) })).filter((l) => Math.abs(l.a) > 1e-10), sg = Math.sign(all.reduce((s, l) => s + l.a, 0)) || 1, outer = all.filter((l) => l.a * sg > 0).map((l) => ({ ...l, holes: [] })); for (const h of all) if (h.a * sg < 0) { let best = null; for (const q of outer) if (inside(h.P[0], q.P) && (!best || Math.abs(q.a) < Math.abs(best.a))) best = q; best?.holes.push(h.P); }
  const inner = end ? 1 : .6; for (const l of outer) { const P = [], ids = [l.P, ...l.holes].map((L) => L.map((p) => (P.push(p), P.length - 1))), T = triangulate(P, ids[0], ids.slice(1)); if (!T) continue; for (let i = 0; i < T.length; i += 3) { const a = P[T[i]], b = P[T[i + 1]], c = P[T[i + 2]], w = v3.dot(v3.cross(v3.sub(b[2], a[2]), v3.sub(c[2], a[2])), n) < 0 ? [a, c, b] : [a, b, c]; for (const p of w) out.push(p[2][0], p[2][1], p[2][2], n[0], n[1], n[2], p[0], p[1], inner, 1, 1, 1); } }
}
/** Split a soup into its connected lumps. */
export function lumps(m) {
  const nV = m.nTri * 3, s = m.soup, ids = new Map(), id = new Int32Array(nV), par = []; for (let i = 0; i < nV; i++) { const o = i * STRIDE, k = key(s[o], s[o + 1], s[o + 2]); let q = ids.get(k); if (q === undefined) { q = par.length; par.push(q); ids.set(k, q); } id[i] = q; }
  const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }; for (let t = 0; t < m.nTri; t++) { const a = find(id[t * 3]); par[find(id[t * 3 + 1])] = a; par[find(id[t * 3 + 2])] = a; }
  const G = new Map(); for (let t = 0; t < m.nTri; t++) { const r = find(id[t * 3]); let g = G.get(r); if (!g) G.set(r, g = []); g.push(t); } if (G.size < 2) return [m]; const L = [...G.values()].map((g) => { const o = new Float32Array(g.length * TRI); g.forEach((t, j) => o.set(s.subarray(t * TRI, t * TRI + TRI), j * TRI)); return { ...m, soup: o, nTri: g.length }; }); return m.skin?.length ? share(L, m.skin) : L;
}
/* stickers on a part that fell into lumps: each triangle goes with the lump it lies on */
function share(L, skin) {
  const mid = (s, o) => [0, 1, 2].map((c) => (s[o + c] + s[o + 12 + c] + s[o + 24 + c]) / 3), near = (l, p) => { let b = 1e9; const s = l.soup; for (let t = 0; t < l.nTri; t++) for (let k = 0; k < 4; k++) { const o = t * TRI, q = k < 3 ? [s[o + k * STRIDE], s[o + k * STRIDE + 1], s[o + k * STRIDE + 2]] : mid(s, o), d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < b) b = d; } return b; };
  const out = L.map((l) => ({ ...l, skin: [] })); for (const k of skin) { const T = L.map(() => []); for (let t = 0; t < k.nTri; t++) { const p = mid(k.soup, t * TRI); let bi = 0, bd = 1e9; L.forEach((l, i) => { const d = near(l, p); if (d < bd) { bd = d; bi = i; } }); T[bi].push(t); } T.forEach((g, i) => { if (!g.length) return; const o = new Float32Array(g.length * TRI); g.forEach((t, j) => o.set(k.soup.subarray(t * TRI, t * TRI + TRI), j * TRI)); out[i].skin.push({ ...k, soup: o, nTri: g.length }); }); } return out;
}
/** Voronoi pieces of a part. along > 1 stretches the cells along the grain, so wood breaks into splinters. */
export function shatter(m, sites, { along = 1, rough = 0, scale = 1 } = {}) {
  const g = m.grain, st = along > 1 && g, S = (p, k) => { const t = v3.dot(p, g) * (k - 1); return [p[0] + g[0] * t, p[1] + g[1] * t, p[2] + g[2] * t]; }, P = st ? sites.map((p) => S(p, 1 / along)) : sites, out = [];
  for (let i = 0; i < P.length; i++) { let c = m; for (let j = 0; j < P.length && c; j++) { if (i === j) continue; let n = v3.sub(P[j], P[i]); const l = v3.len(n); if (l < 1e-6) continue; let d = (v3.dot(P[j], P[j]) - v3.dot(P[i], P[i])) / 2; if (st) n = S(n, 1 / along); const L = v3.len(n); c = clip(c, v3.mul(n, 1 / L), d / L); } if (c) for (const q of lumps(c)) if (q.nTri >= 4) out.push(q); }
  if (rough > 0 && !m.open) return out.map((c) => rougher(c, scale, rough)); return out;
}
/* rock-smasher's rough break faces, for solid lumps: they mark faces with uv v = 2, so ours are put back afterwards */
function rougher(c, scale, amount) {
  if (c.nTri > 900) return c; const n = c.nTri; const s = c.soup.slice(); let any = false; for (let i = 0; i < n * 3; i++) if (s[i * STRIDE + 8] > .5) { s[i * STRIDE + 8] = 1; s[i * STRIDE + 7] = 0; any = true; } if (!any) return c;
  let r; try { r = roughenFaces({ soup: s, nTri: n }, scale, amount); } catch { return c; } const S = r.soup, g = c.grain || [0, 1, 0], o = c.mid || [0, 0, 0]; if (!S.every(Number.isFinite)) return c;
  for (let t = 0; t < r.nTri; t++) for (let k = 0; k < 3; k++) { const i = (t * 3 + k) * STRIDE; if (S[i + 8] < .9) continue; const nn = [S[i + 3], S[i + 4], S[i + 5]], end = Math.abs(v3.dot(nn, g)) > .72, V = v3.norm(v3.sub(g, v3.mul(nn, v3.dot(g, nn)))), U = v3.cross(V, nn), p = v3.sub([S[i], S[i + 1], S[i + 2]], o); S[i + 6] = v3.dot(p, U); S[i + 7] = v3.dot(p, V); S[i + 8] = end ? 1 : .6; S[i + 9] = S[i + 10] = S[i + 11] = 1; }
  return { ...c, soup: S, nTri: r.nTri };
}
/** Break sites: most round the hit, so shards are small there and big further off. */
export function sitesFor(m, com, hit, n, rng, focus = .6) { const S = []; for (let i = 0; i < n; i++) { const o = Math.floor(rng() * m.nTri * 3) * STRIDE, t = Math.cbrt(rng()) * .92; let q = [0, 1, 2].map((c) => com[c] + (m.soup[o + c] - com[c]) * t); if (i === 0) q = v3.lerp(hit, com, .06); else if (rng() < focus) q = v3.lerp(hit, q, rng.range(.12, .5)); S.push(q); } return S; }

/* ---------- mass, inertia and a convex hull ---------- */
const DIR = Array.from({ length: 74 }, (_, i) => { const y = 1 - 2 * (i + .5) / 74, r = Math.sqrt(1 - y * y), a = i * 2.39996323; return [Math.cos(a) * r, y, Math.sin(a) * r]; }); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (a || b || c) DIR.push(v3.norm([a, b, c]));
export function measure(m) {
  const s = m.soup, nV = m.nTri * 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < nV; i++) for (let c = 0; c < 3; c++) { const x = s[i * STRIDE + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; }
  const o = v3.mul(v3.add(lo, hi), .5), ext = v3.sub(hi, lo); let V = 0, A = 0; const C = [0, 0, 0], X = new Float64Array(6);   // X: xx yy zz xy yz zx about o
  for (let t = 0; t < m.nTri; t++) { const i = t * TRI, a = [s[i] - o[0], s[i + 1] - o[1], s[i + 2] - o[2]], b = [s[i + 12] - o[0], s[i + 13] - o[1], s[i + 14] - o[2]], c = [s[i + 24] - o[0], s[i + 25] - o[1], s[i + 26] - o[2]], v = v3.dot(a, v3.cross(b, c)) / 6; V += v; A += v3.len(v3.cross(v3.sub(b, a), v3.sub(c, a))) / 2; const u = v3.add(v3.add(a, b), c); for (let k = 0; k < 3; k++) { C[k] += v * u[k] / 4; X[k] += v / 20 * (a[k] * a[k] + b[k] * b[k] + c[k] * c[k] + u[k] * u[k]); const q = (k + 1) % 3; X[3 + k] += v / 20 * (a[k] * a[q] + b[k] * b[q] + c[k] * c[q] + u[k] * u[q]); } }
  let com, I; const box = ext[0] * ext[1] * ext[2]; if (m.open || V < box * 1e-4 || V <= 0) { V = m.open ? A * .0006 : Math.max(V, A * .0004, 1e-9); com = o; I = [ext[1] ** 2 + ext[2] ** 2, ext[0] ** 2 + ext[2] ** 2, ext[0] ** 2 + ext[1] ** 2, 0, 0, 0].map((x) => x / 12); }
  else { const c = v3.mul(C, 1 / V), q = [X[0] / V - c[0] * c[0], X[1] / V - c[1] * c[1], X[2] / V - c[2] * c[2]]; com = v3.add(o, c); I = [q[1] + q[2], q[0] + q[2], q[0] + q[1], -(X[3] / V - c[0] * c[1]), -(X[4] / V - c[1] * c[2]), -(X[5] / V - c[2] * c[0])]; const f = 1e-5 + (ext[0] ** 2 + ext[1] ** 2 + ext[2] ** 2) * 1e-3; for (let k = 0; k < 3; k++) I[k] = Math.max(I[k], f); }   // I per unit mass, about com
  const bi = new Int32Array(DIR.length), bd = new Float64Array(DIR.length).fill(-1e9), step = nV > 6000 ? 3 : 1; for (let i = 0; i < nV; i += step) { const x = s[i * STRIDE], y = s[i * STRIDE + 1], z = s[i * STRIDE + 2]; for (let k = 0; k < DIR.length; k++) { const d = x * DIR[k][0] + y * DIR[k][1] + z * DIR[k][2]; if (d > bd[k]) { bd[k] = d; bi[k] = i; } } }
  const seen = new Set(), P = []; for (const i of bi) { const k = key(s[i * STRIDE], s[i * STRIDE + 1], s[i * STRIDE + 2]); if (!seen.has(k)) { seen.add(k); P.push([s[i * STRIDE], s[i * STRIDE + 1], s[i * STRIDE + 2]]); } }
  let H = null; if (P.length >= 4 && Math.min(...ext) > 4e-4) { const loc = P.map((p) => v3.sub(p, o)); H = convexHull(loc); if (H) { const N = [], D = [], seenN = []; for (let k = 0; k < H.d.length; k++) { const n = [H.n[k * 3], H.n[k * 3 + 1], H.n[k * 3 + 2]]; let dd = H.d[k] + v3.dot(n, o); if (seenN.some((q) => v3.dot(q, n) > .9995)) continue; seenN.push(n); N.push(n); D.push(dd); } H = { n: N, d: D, v: H.v.map((p) => v3.add(p, o)) }; } }
  if (!H) { const v = []; for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) v.push([a ? hi[0] : lo[0], b ? hi[1] : lo[1], c ? hi[2] : lo[2]]); H = { n: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], d: [hi[0], -lo[0], hi[1], -lo[1], hi[2], -lo[2]], v }; }
  return { vol: V, com, I, lo, hi, size: v3.len(ext), hull: H, rad: Math.max(...H.v.map((p) => v3.dist(p, com))) };
}
/** Do two hulls touch, with this much slack? (separating axes from both hulls' faces) */
export function touch(a, b, slack) {
  for (let c = 0; c < 3; c++) if (a.lo[c] > b.hi[c] + slack || b.lo[c] > a.hi[c] + slack) return false;
  for (const [p, q] of [[a.hull, b.hull], [b.hull, a.hull]]) for (let k = 0; k < p.n.length; k++) { const n = p.n[k]; let mn = 1e9; for (const v of q.v) { const t = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; if (t < mn) mn = t; } if (mn > p.d[k] + slack) return false; } return true;
}
/** Push a dent into thin metal: long triangles near the hit are split first, then the surface gives way. */
export function dent(m, hit, dir, R, depth) {
  let s = m.soup, n = m.nTri; const L = R * .3; for (let pass = 0; pass < 3; pass++) { const out = []; let cut = false; const near = (p, q) => { const d = v3.sub(q, p), t = Math.max(0, Math.min(1, v3.dot(v3.sub(hit, p), d) / (v3.dot(d, d) || 1))); return v3.dist(hit, v3.add(p, v3.mul(d, t))) < R * 1.15; };
    for (let t = 0; t < n; t++) { const v = [0, 1, 2].map((k) => s.subarray(t * TRI + k * STRIDE, t * TRI + (k + 1) * STRIDE)), M = [0, 1, 2].map((k) => { const a = v[k], b = v[(k + 1) % 3], A = [a[0], a[1], a[2]], B = [b[0], b[1], b[2]]; if (v3.dist(A, B) < L || !near(A, B)) return null; const q = new Float32Array(STRIDE); for (let c = 0; c < STRIDE; c++) q[c] = (a[c] + b[c]) / 2; return q; }), f = M.filter(Boolean).length; if (!f) { out.push(...v); continue; } cut = true; if (f === 3) out.push(v[0], M[0], M[2], M[0], v[1], M[1], M[2], M[1], v[2], M[0], M[1], M[2]); else if (f === 1) { const k = M.findIndex(Boolean); out.push(v[k], M[k], v[(k + 2) % 3], M[k], v[(k + 1) % 3], v[(k + 2) % 3]); } else { const k = M.findIndex((x) => !x), a = v[(k + 1) % 3], b = v[(k + 2) % 3], c = v[k], p = M[(k + 1) % 3], q = M[(k + 2) % 3]; out.push(p, b, q, a, p, q, a, q, c); } }
    if (!cut || out.length > 60000) break; const S = new Float32Array(out.length * STRIDE); out.forEach((v, i) => S.set(v, i * STRIDE)); s = S; n = out.length / 3; }
  s = s.slice(); const moved = new Uint8Array(n); for (let i = 0; i < n * 3; i++) { const o = i * STRIDE, d = Math.hypot(s[o] - hit[0], s[o + 1] - hit[1], s[o + 2] - hit[2]); if (d >= R) continue; const f = (1 - (d / R) ** 2) ** 2 * depth; s[o] += dir[0] * f; s[o + 1] += dir[1] * f; s[o + 2] += dir[2] * f; moved[(i / 3) | 0] = 1; }
  const N = new Map(), fn = []; for (let t = 0; t < n; t++) { const i = t * TRI, a = [s[i], s[i + 1], s[i + 2]], b = [s[i + 12], s[i + 13], s[i + 14]], c = [s[i + 24], s[i + 25], s[i + 26]], f = v3.cross(v3.sub(b, a), v3.sub(c, a)); fn.push(f); for (const p of [a, b, c]) { const k = key(...p); let L2 = N.get(k); if (!L2) N.set(k, L2 = []); L2.push(t); } }
  for (let t = 0; t < n; t++) if (moved[t]) for (let k = 0; k < 3; k++) { const o = (t * 3 + k) * STRIDE, A = v3.norm(fn[t]); let q = [0, 0, 0]; for (const u of N.get(key(s[o], s[o + 1], s[o + 2]))) if (v3.dot(v3.norm(fn[u]), A) > .55) q = v3.add(q, fn[u]); q = v3.norm(q); s[o + 3] = q[0]; s[o + 4] = q[1]; s[o + 5] = q[2]; }
  return { ...m, soup: s, nTri: n };
}
export { makeRng };
