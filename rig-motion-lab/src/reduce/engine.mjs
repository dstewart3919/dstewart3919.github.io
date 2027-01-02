// The slimmer's engine, shared by the command line (Node) and the Lab's Slim button (a browser worker). Plain arrays in, plain arrays out:
// no files, no page. Simplify each mesh, MEASURE the result against the original, back off until it passes.
// Simplification: meshoptimizer (vendor/, MIT), which moves no vertex: it only drops triangles and re-uses existing corners, so skin weights,
// texture layout and paint stay exactly as authored. The inspector shares no code with it: a tree of the triangles, thousands of points on
// both surfaces, exact distance to the other surface, and how far shading, texture, colour, bone weights and posed shape drift there.
import { half } from './mirror.mjs';
import { MeshoptSimplifier as M } from './vendor/meshopt_simplifier.mjs';
const RAYSTACK = new Int32Array(4096);
export const ready = M.ready;
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- closest point on a triangle mesh
export class Tree {
  /** made is a tree that was built elsewhere (its plain arrays), so workers don't build it again */
  constructor(V, I, made) {
    if (made) { Object.assign(this, made, { V, I }); return; }
    this.V = V; this.I = I; const n = I.length / 3, C = this.C = new Float32Array(n * 3), o = this.o = new Uint32Array(n), N = this.N = new Float32Array(n * 3);
    for (let t = 0; t < n; t++) {
      o[t] = t; const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; for (let k = 0; k < 3; k++) C[t * 3 + k] = (V[a + k] + V[b + k] + V[c + k]) / 3;
      const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2]; N[t * 3] = uy * vz - uz * vy; N[t * 3 + 1] = uz * vx - ux * vz; N[t * 3 + 2] = ux * vy - uy * vx;
    }
    this.box = new Float32Array(n * 6 + 12); this.kid = new Int32Array(n * 2 + 4); this.n = 0; if (n) this.build(0, n);
  }
  build(s, e, deep = 0) {
    const id = this.n++, B = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30], cb = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30];
    for (let i = s; i < e; i++) { const t = this.o[i]; for (let k = 0; k < 3; k++) { for (let j = 0; j < 3; j++) { const x = this.V[this.I[t * 3 + j] * 3 + k]; if (x < B[k]) B[k] = x; if (x > B[k + 3]) B[k + 3] = x; } const c = this.C[t * 3 + k]; if (c < cb[k]) cb[k] = c; if (c > cb[k + 3]) cb[k + 3] = c; } }
    for (let k = 0; k < 6; k++) this.box[id * 6 + k] = B[k] + (k < 3 ? -1 : 1) * 1e-7 * Math.abs(B[k]); if (e - s <= 6) { this.kid[id * 2] = -1 - s; this.kid[id * 2 + 1] = e; return id; }
    let ax = 0; for (let k = 1; k < 3; k++) if (cb[k + 3] - cb[k] > cb[ax + 3] - cb[ax]) ax = k; const m = (cb[ax] + cb[ax + 3]) / 2; let i = s, j = e - 1; const o = this.o;
    while (i <= j) { if (this.C[o[i] * 3 + ax] < m) i++; else { const t = o[i]; o[i] = o[j]; o[j--] = t; } } if (i === s || i === e || deep > 40) i = (s + e) >> 1;
    const a = this.build(s, i, deep + 1), b = this.build(i, e, deep + 1); this.kid[id * 2] = a; this.kid[id * 2 + 1] = b; return id;
  }
  boxd(i, x, y, z) { const b = this.box, k = i * 6; let d = Math.max(b[k] - x, 0, x - b[k + 3]), r = d * d; d = Math.max(b[k + 1] - y, 0, y - b[k + 4]); r += d * d; d = Math.max(b[k + 2] - z, 0, z - b[k + 5]); return r + d * d; }
  arrays() { return { C: this.C, o: this.o, N: this.N, box: this.box, kid: this.kid, n: this.n }; }
  // does a ray from a point hit anything? (skip: a triangle to ignore; pass[t]: see-through triangles). Returns the hit distance or Infinity; any=true stops at the first hit
  ray(x, y, z, dx, dy, dz, any = true, pass = null, max = 1e30) {
    if (!this.n) return Infinity; const st = RAYSTACK, V = this.V, I = this.I, B = this.box, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 1, best = max; st[0] = 0; this.hit = -1;
    while (sp) {
      const i = st[--sp], k = i * 6; let a = (B[k] - x) * ix, b = (B[k + 3] - x) * ix, lo = Math.min(a, b), hi = Math.max(a, b); a = (B[k + 1] - y) * iy; b = (B[k + 4] - y) * iy; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); a = (B[k + 2] - z) * iz; b = (B[k + 5] - z) * iz; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); if (!(hi >= Math.max(lo, 0)) || lo > best) continue;
      const l = this.kid[i * 2], r = this.kid[i * 2 + 1]; if (l >= 0) { st[sp++] = l; st[sp++] = r; continue; }
      for (let q = -1 - l; q < r; q++) {
        const t = this.o[q]; if (pass && pass[t]) continue; const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ax = V[a], ay = V[a + 1], az = V[a + 2], ux = V[b] - ax, uy = V[b + 1] - ay, uz = V[b + 2] - az, vx = V[c] - ax, vy = V[c + 1] - ay, vz = V[c + 2] - az, px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-30 || this.front && det < 0 || this.way && !this.ds[t] && det * this.way > 0) continue;
        const f = 1 / det, sx = x - ax, sy = y - ay, sz = z - az, u = (sx * px + sy * py + sz * pz) * f; if (u < -1e-6 || u > 1.000001) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * f; if (v < -1e-6 || u + v > 1.000001) continue; const w = (vx * qx + vy * qy + vz * qz) * f; if (w <= 0 || w >= best) continue; best = w; this.hit = t; if (any) return w;
      }
    }
    return best >= max ? Infinity : best;
  }
  // nearest point; nx.. (optional): only triangles that face the same way, so a thin plate's back is never taken for its front
  near(x, y, z, nx, ny, nz, max2 = 1e30) {
    const st = [0], V = this.V, I = this.I, r = this.r || (this.r = { d: 0, t: 0, u: 0, v: 0, w: 0 }); r.d = max2; r.t = -1; if (!this.n) return r;
    while (st.length) {
      const i = st.pop(); if (this.boxd(i, x, y, z) >= r.d) continue; const a = this.kid[i * 2], b = this.kid[i * 2 + 1];
      if (a >= 0) { const da = this.boxd(a, x, y, z), db = this.boxd(b, x, y, z); if (da < db) st.push(b, a); else st.push(a, b); continue; }
      for (let q = -1 - a; q < b; q++) { const t = this.o[q]; if (nx !== undefined && this.N[t * 3] * nx + this.N[t * 3 + 1] * ny + this.N[t * 3 + 2] * nz < 0) continue; this.tri(t, x, y, z, V, I, r); }
    }
    return r;
  }
  // every triangle within a distance (facing the same way when a normal is given): fn(triangle, u, v, w)
  within(x, y, z, nx, ny, nz, rad2, fn) {
    if (!this.n) return; const st = [0], V = this.V, I = this.I, r = { d: 0, t: 0, u: 0, v: 0, w: 0 }; while (st.length) {
      const i = st.pop(); if (this.boxd(i, x, y, z) >= rad2) continue; const a = this.kid[i * 2], b = this.kid[i * 2 + 1]; if (a >= 0) { st.push(a, b); continue; }
      for (let q = -1 - a; q < b; q++) { const t = this.o[q]; if (nx !== undefined && this.N[t * 3] * nx + this.N[t * 3 + 1] * ny + this.N[t * 3 + 2] * nz < 0) continue; r.d = rad2; r.t = -1; this.tri(t, x, y, z, V, I, r); if (r.t >= 0) fn(r); }
    }
  }
  tri(t, x, y, z, V, I, r) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ax = V[a], ay = V[a + 1], az = V[a + 2], e1x = V[b] - ax, e1y = V[b + 1] - ay, e1z = V[b + 2] - az, e2x = V[c] - ax, e2y = V[c + 1] - ay, e2z = V[c + 2] - az, px = x - ax, py = y - ay, pz = z - az;
    const d1 = e1x * px + e1y * py + e1z * pz, d2 = e2x * px + e2y * py + e2z * pz, a11 = e1x * e1x + e1y * e1y + e1z * e1z, a12 = e1x * e2x + e1y * e2y + e1z * e2z, a22 = e2x * e2x + e2y * e2y + e2z * e2z, d3 = d1 - a11, d4 = d2 - a12, d5 = d1 - a12, d6 = d2 - a22; let v, w;
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d1 <= 0 && d2 <= 0) v = w = 0; else if (d3 >= 0 && d4 <= d3) { v = 1; w = 0; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3 || 1); w = 0; } else if (d6 >= 0 && d5 <= d6) { v = 0; w = 1; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { w = d2 / (d2 - d6 || 1); v = 0; }
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6) || 1); v = 1 - w; } else { const q = va + vb + vc; if (!(Math.abs(q) > 0)) return; v = vb / q; w = vc / q; }
    const qx = px - e1x * v - e2x * w, qy = py - e1y * v - e2y * w, qz = pz - e1z * v - e2z * w, d = qx * qx + qy * qy + qz * qz; if (d < r.d) { r.d = d; r.t = t; r.u = 1 - v - w; r.v = v; r.w = w; }
  }
}
export function samples(V, I, n, rand) {      // points spread over the surface by area: triangle and weights
  const m = I.length / 3, A = new Float64Array(m); let s = 0; for (let t = 0; t < m; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2]; s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); A[t] = s; }
  const out = []; let t = 0; for (let i = 0; i < n; i++) { const x = (i + rand()) / n * s; while (t < m - 1 && A[t] < x) t++; let u = rand(), v = rand(); if (u + v > 1) { u = 1 - u; v = 1 - v; } out.push([t, 1 - u - v, u, v]); } return out;
}
const pct = (a, p) => { if (!a.length) return 0; a.sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };
/** The look from outside, backs of triangles not drawn (as viewers do): wherever the original showed its surface, the new one must show it there too, or a thin
 * groove has torn open. A miss only counts when the original has nothing like it within two tolerances either (that is just an outline moving by a hair) */
export function tears(P, T0, T1, count, rand) {
  const { V, I0, tol } = P, at = [], pin = []; let looks = 0;
  
    const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30]; for (let i = 0; i < T0.box.length && i < 6; i++) (i < 3 ? lo : hi)[i % 3] = T0.box[i]; const R = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 1.1, near = tol * 6; T0.front = T1.front = true;
    for (const [t, u, v, w] of samples(V, I0, count, rand)) {
      const a = I0[t * 3] * 3, b = I0[t * 3 + 1] * 3, c = I0[t * 3 + 2] * 3; let nx = T0.N[t * 3], ny = T0.N[t * 3 + 1], nz = T0.N[t * 3 + 2]; const l = Math.hypot(nx, ny, nz); if (!l) continue; nx /= l; ny /= l; nz /= l;
      let dx = nx + (rand() - .5) * 2.2, dy = ny + (rand() - .5) * 2.2, dz = nz + (rand() - .5) * 2.2; const m = Math.hypot(dx, dy, dz) || 1; dx /= m; dy /= m; dz /= m; if (dx * nx + dy * ny + dz * nz < .2) continue; const x = V[a] * u + V[b] * v + V[c] * w + dx * R, y = V[a + 1] * u + V[b + 1] * v + V[c + 1] * w + dy * R, z = V[a + 2] * u + V[b + 2] * v + V[c + 2] * w + dz * R;
      const t0 = T0.ray(x, y, z, -dx, -dy, -dz, false); if (Math.abs(t0 - R) > tol) continue; looks++; const t1 = T1.ray(x, y, z, -dx, -dy, -dz, false); if (Math.abs(t1 - t0) < near) continue;
      let e = [dy, -dx, 0]; if (Math.abs(dz) > .8) e = [0, dz, -dy]; const q = Math.hypot(...e); e = e.map(k => k / q * tol * 2); const f = [dy * e[2] - dz * e[1], dz * e[0] - dx * e[2], dx * e[1] - dy * e[0]]; let same = false; for (const [g, h] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) { const s = T0.ray(x + e[0] * g + f[0] * h, y + e[1] * g + f[1] * h, z + e[2] * g + f[2] * h, -dx, -dy, -dz, false); if (s === t1 || Math.abs(s - t1) < near) { same = true; break; } } if (same) continue; at.push(x - dx * R, y - dy * R, z - dz * R); pin.push(I0[t * 3], I0[t * 3 + 1], I0[t * 3 + 2]);
    } T0.front = T1.front = false; return { looks, at, pin };
}
/** V1, X1: places and attributes of the new mesh's corners, when they were moved (else they are the old ones) */
export function inspect(P, I0, I1, tol, job = {}, V1 = P.V, X1 = P.X) {
  const V = P.V, X = P.X, S = P.S, rand = rng(7), T1 = new Tree(V1, I1), n = Math.round(Math.min(job.samples || 24000, Math.max(3000, I0.length))), D = [], R = P.groups.map(() => []), p = [0, 0, 0], nn = [0, 0, 0], far = (tol * 60) ** 2, ng = P.groups.findIndex(g => g.name === 'NORMAL'), no = ng >= 0 ? P.groups[ng].at : -1;
  let gone = 0; const rad2 = (tol * 1.2) ** 2;
  for (const [t, u, v, w] of samples(V, I0, n, rand)) {
    const a = I0[t * 3], b = I0[t * 3 + 1], c = I0[t * 3 + 2]; for (let k = 0; k < 3; k++) { p[k] = V[a * 3 + k] * u + V[b * 3 + k] * v + V[c * 3 + k] * w; }
    { const ux = V[b * 3] - V[a * 3], uy = V[b * 3 + 1] - V[a * 3 + 1], uz = V[b * 3 + 2] - V[a * 3 + 2], vx = V[c * 3] - V[a * 3], vy = V[c * 3 + 1] - V[a * 3 + 1], vz = V[c * 3 + 2] - V[a * 3 + 2]; nn[0] = uy * vz - uz * vy; nn[1] = uz * vx - ux * vz; nn[2] = ux * vy - uy * vx; }
    let r = T1.near(p[0], p[1], p[2], nn[0], nn[1], nn[2], far); if (r.t < 0) { gone++; D.push(1e3 * tol); continue; }
    const d = Math.sqrt(r.d); D.push(d); const A = I1[r.t * 3], B = I1[r.t * 3 + 1], C = I1[r.t * 3 + 2];
    const dev = (g, gi, A, B, C, r) => {
      let s = 0; if (gi === ng) { let q = 0, l0 = 0, l1 = 0; for (let k = 0; k < 3; k++) { const x = X[a * S + no + k] * u + X[b * S + no + k] * v + X[c * S + no + k] * w, y = X1[A * S + no + k] * r.u + X1[B * S + no + k] * r.v + X1[C * S + no + k] * r.w; q += x * y; l0 += x * x; l1 += y * y; } s = l0 && l1 ? Math.acos(Math.min(1, q / Math.sqrt(l0 * l1))) * 57.3 : 0; }
      else { for (let k = g.at; k < g.at + g.dim; k++) { const e = X[a * S + k] * u + X[b * S + k] * v + X[c * S + k] * w - X1[A * S + k] * r.u - X1[B * S + k] * r.v - X1[C * S + k] * r.w; s += e * e; } s = Math.sqrt(s); }
      return s;
    };
    const S1 = P.groups.map((g, gi) => dev(g, gi, A, B, C, r)); if (P.groups.some((g, gi) => S1[gi] > g.p95)) T1.within(p[0], p[1], p[2], nn[0], nn[1], nn[2], rad2, h => { const A = I1[h.t * 3], B = I1[h.t * 3 + 1], C = I1[h.t * 3 + 2]; P.groups.forEach((g, gi) => { if (S1[gi] > g.p95) S1[gi] = Math.min(S1[gi], dev(g, gi, A, B, C, h)); }); });      // layered plates: any surface within tolerance that carries the right paint will do
    S1.forEach((s, gi) => R[gi].push(s));
  }
  // every old corner, taken a little inside its triangle (so a colour edge is never read from the wrong side): catches a spike, a scar or a stripe one
  // vertex wide. Whatever is off there is reported by vertex, and the next try keeps exactly those vertices.
  const DV = [], RV = P.groups.map(() => []), pin = [], m = I0.length / 3, step = Math.max(1, Math.ceil(m * 3 / (job.corners || 150000)));
  for (let q = 0; q < m * 3; q += step) {
    const t = Math.floor(q / 3) * 3, j = q % 3, a = I0[t + j], b = I0[t + (j + 1) % 3], c = I0[t + (j + 2) % 3]; for (let k = 0; k < 3; k++) p[k] = V[a * 3 + k] * .8 + (V[b * 3 + k] + V[c * 3 + k]) * .1;
    const r = T1.near(p[0], p[1], p[2]), d = Math.sqrt(r.d); DV.push(d); let off = d > tol * 1.6;
    P.groups.forEach((g, gi) => { if (g.name !== 'COLOR' && g.name !== 'DETAIL' && g.name !== 'REGION') return; const dv = r => { const A = I1[r.t * 3], B = I1[r.t * 3 + 1], C = I1[r.t * 3 + 2]; let s = 0; for (let k = g.at; k < g.at + g.dim; k++) { const e = X[a * S + k] * .8 + (X[b * S + k] + X[c * S + k]) * .1 - X1[A * S + k] * r.u - X1[B * S + k] * r.v - X1[C * S + k] * r.w; s += e * e; } return Math.sqrt(s); }; let s = dv(r); if (s > g.p99) T1.within(p[0], p[1], p[2], undefined, 0, 0, rad2, h => { s = Math.min(s, dv(h)); }); RV[gi].push(s); if (s > g.p99 * 1.5) off = true; });
    if (off) pin.push(a, b, c);
  }
  // the other way: new surface that was never there
  const T0 = P.T0 || (P.T0 = new Tree(V, I0)), DB = []; for (const [t, u, v, w] of samples(V1, I1, Math.round(n / 2), rand)) { const a = I1[t * 3] * 3, b = I1[t * 3 + 1] * 3, c = I1[t * 3 + 2] * 3, r = T0.near(V1[a] * u + V1[b] * v + V1[c] * w, V1[a + 1] * u + V1[b + 1] * v + V1[c + 1] * w, V1[a + 2] * u + V1[b + 2] * v + V1[c + 2] * w); DB.push(Math.sqrt(r.d)); }
  const k0 = P.look === false ? { looks: 0, at: [], pin: [] } : tears(P, T0, T1, Math.round(Math.min(90000, Math.max(n, I0.length / 8))), rand); for (const x of k0.pin) pin.push(x);
  const o = { d99: Math.max(pct(D, .99), pct(DV, .99), pct(DB, .99)) / tol, pin, dmax: Math.max(pct(D, .9995), pct(DV, 1), pct(DB, 1)) / tol, bad: [] };
  if (o.d99 > 1) o.bad.push('shape'); if (o.dmax > 3) o.bad.push('spot'); o.tears = k0.looks ? k0.at.length / 3 / k0.looks : 0; if (o.tears > (P.tear || 1.5e-4)) o.bad.push('tear'); P.groups.forEach((g, i) => { const a = pct(R[i], .95), b = pct(R[i], .99), c = Math.max(pct(R[i], .998), pct(RV[i], .9995)); o[g.name] = [a, b, c]; if (a > g.p95 || b > g.p99 || c > g.p99 * 2) o.bad.push(g.name); }); return o;
}
export const area = (V, I) => { let s = 0; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2]; s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); } return s; };


/** Corners that the engine moved to a better place: what they carry there. Shading, texture place and paint come from the engine's own best fit; bone weights
 * and poses are read off the full mesh at that place; marks that can't be averaged (regions, details) stay the corner's own.
 * -> { id: which corners, V, X: theirs now, from: 3 corners of the full mesh each, w: and their shares } */
export function follow(P, V1, X1, I1) {
  const { V, X, S, groups } = P, T = P.T0 || (P.T0 = new Tree(V, P.I0)), seen = new Uint8Array(V.length / 3), id = [], from = [], w = [], G = n => groups.find(g => g.name === n), N = G('NORMAL'), B = G('BONES');
  for (const i of I1) {
    if (seen[i]) continue; seen[i] = 1; let same = true; for (let k = 0; k < 3; k++) if (V1[i * 3 + k] !== V[i * 3 + k]) same = false; if (same) for (let k = i * S; k < i * S + S; k++) if (X1[k] !== X[k]) { same = false; break; } if (same) continue;
    // a corner thrown off the surface (the best fit has no good answer in thin or folded places) goes back to where it was
    if (Math.sqrt(T.near(V1[i * 3], V1[i * 3 + 1], V1[i * 3 + 2]).d) > .9 * P.tol) { for (let k = 0; k < 3; k++) V1[i * 3 + k] = V[i * 3 + k]; for (let k = i * S; k < i * S + S; k++) X1[k] = X[k]; continue; }
    const o = i * S, nn = N ? [X[o + N.at], X[o + N.at + 1], X[o + N.at + 2]] : [], r = T.near(V1[i * 3], V1[i * 3 + 1], V1[i * 3 + 2], ...nn); let q = r.t < 0 ? [i, i, i] : [P.I0[r.t * 3], P.I0[r.t * 3 + 1], P.I0[r.t * 3 + 2]], u = r.t < 0 ? [1, 0, 0] : [r.u, r.v, r.w];
    const at = k => X[q[0] * S + k] * u[0] + X[q[1] * S + k] * u[1] + X[q[2] * S + k] * u[2];
    let tri = r.t;
    if (B) { // a corner of a part that moves as one keeps to that part: a place on a neighbour that touches it, or on the joint between them, won't do
      const far = v => { let d = 0; for (let k = B.at; k < B.at + B.dim; k++) d += (X[v * S + k] - X[o + k]) ** 2; return d; }, stiff = P.R && P.R[i], lim = stiff ? 1e-6 : .0225; if (Math.max(far(q[0]), far(q[1]), far(q[2])) > lim) {
        let best = 1e30; tri = -1; const own = q0 => far(q0) <= lim, reach = 4 * ((V1[i * 3] - V[i * 3]) ** 2 + (V1[i * 3 + 1] - V[i * 3 + 1]) ** 2 + (V1[i * 3 + 2] - V[i * 3 + 2]) ** 2) + 1e-20; T.within(V1[i * 3], V1[i * 3 + 1], V1[i * 3 + 2], undefined, 0, 0, reach, h => { if (h.d < best && own(P.I0[h.t * 3]) && own(P.I0[h.t * 3 + 1]) && own(P.I0[h.t * 3 + 2])) { best = h.d; tri = h.t; q = [P.I0[h.t * 3], P.I0[h.t * 3 + 1], P.I0[h.t * 3 + 2]]; u = [h.u, h.v, h.w]; } }); if (tri < 0) { q = [i, i, i]; u = [1, 0, 0]; }
      } }
    // how far the corner stands off that triangle: in a pose it stands off the posed triangle by as much
    const cr = f => { const e = [0, 1, 2].map(k => f(1, k) - f(0, k)), g = [0, 1, 2].map(k => f(2, k) - f(0, k)), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); }; let off = 0; if (tri >= 0) { const m = cr((c, k) => V[q[c] * 3 + k]); for (let k = 0; k < 3; k++) off += (V1[i * 3 + k] - V[q[0] * 3 + k] * u[0] - V[q[1] * 3 + k] * u[1] - V[q[2] * 3 + k] * u[2]) * m[k]; }
    for (const g of groups) {
      if (g.name === 'NORMAL') { const k = o + g.at, l = Math.hypot(X1[k], X1[k + 1], X1[k + 2]); for (let j = 0; j < 3; j++) X1[k + j] = l > 1e-6 ? X1[k + j] / l : X[k + j]; }
      else if (g.name === 'COLOR') for (let k = o + g.at; k < o + g.at + g.dim; k++) X1[k] = Math.max(0, X1[k]);
      else if (g.name === 'BONES') for (let k = g.at; k < g.at + g.dim; k++) X1[o + k] = at(k);
      else if (/^pose/i.test(g.name)) { const m = off ? cr((c, k) => X[q[c] * S + g.at + k]) : [0, 0, 0]; for (let k = 0; k < 3; k++) X1[o + g.at + k] = at(g.at + k) + m[k] * off / P.tol; }
      else if (g.name !== 'UV') for (let k = o + g.at; k < o + g.at + g.dim; k++) X1[k] = X[k];
    }
    id.push(i); from.push(...q); w.push(...u);
  }
  const m = id.length, v = new Float32Array(m * 3), x = new Float32Array(m * S); id.forEach((i, k) => { for (let j = 0; j < 3; j++) v[k * 3 + j] = V1[i * 3 + j]; for (let j = 0; j < S; j++) x[k * S + j] = X1[i * S + j]; }); return { id: Uint32Array.from(id), V: v, X: x, from: Uint32Array.from(from), w: Float32Array.from(w) };
}
/** all corners with the moved ones in place */
const placed = (V, m, n = 3, d = 'V') => { if (!m) return V; const o = V.slice(); for (let k = 0; k < m.id.length; k++) for (let j = 0; j < n; j++) o[m.id[k] * n + j] = m[d][k * n + j]; return o; };
/** A reduced mesh's attributes { NAME: { d, n } } with its moved corners filled in (POSITION stays in the space the engine worked in). */
export function dress(A, m, groups, S, onto = A) {      // onto: attributes other parts of the same mesh were already dressed into
  if (!m) return onto; const B = { ...onto }, G = n => groups.find(g => g.name === n), put = (k, g, div = 1) => { if (!A[k] || !g) return; const d = Float32Array.from(onto[k].d), n = A[k].n; for (let i = 0; i < m.id.length; i++) for (let j = 0; j < n; j++) d[m.id[i] * n + j] = m.X[i * S + g.at + j] / div; B[k] = { d, n }; };
  B.POSITION = { d: placed(onto.POSITION.d, m), n: 3 }; put('NORMAL', G('NORMAL')); put('TEXCOORD_0', G('UV'), (G('UV') || {}).scale || 1); put('COLOR_0', G('COLOR')); if (B.COLOR_0 && B.COLOR_0 !== A.COLOR_0) { let hi = 1; for (const x of A.COLOR_0.d) if (x > hi) hi = x; const d = B.COLOR_0.d; for (let i = 0; i < d.length; i++) if (d[i] > hi) d[i] = hi; }
  if (A.JOINTS_0) { const J = Float32Array.from(onto.JOINTS_0.d), W = Float32Array.from(onto.WEIGHTS_0.d); for (let i = 0; i < m.id.length; i++) { const s = new Map(); let t = 0; for (let c = 0; c < 3; c++) { const v = m.from[i * 3 + c], k = m.w[i * 3 + c]; if (!k) continue; let q = 0; for (let j = 0; j < 4; j++) q += A.WEIGHTS_0.d[v * 4 + j]; for (let j = 0; j < 4; j++) { const w = A.WEIGHTS_0.d[v * 4 + j] * k / (q || 1); if (w) s.set(A.JOINTS_0.d[v * 4 + j], (s.get(A.JOINTS_0.d[v * 4 + j]) || 0) + w); } } const e = [...s].sort((a, b) => b[1] - a[1]).slice(0, 4); for (const x of e) t += x[1]; for (let j = 0; j < 4; j++) { J[m.id[i] * 4 + j] = e[j] ? e[j][0] : 0; W[m.id[i] * 4 + j] = e[j] ? e[j][1] / t : 0; } } B.JOINTS_0 = { d: J, n: 4 }; B.WEIGHTS_0 = { d: W, n: 4 }; }
  return B;
}
/** One try: simplify `I` with this step and these attribute weights, then inspect against the full mesh. Runs here or on a worker. */
export function attempt(P, job, { I, lock, e, boost, target }) {
  const { V, X, S, I0, groups, tol } = P, ext = M.getScale(V, 3), W = []; groups.forEach((g, i) => { if (g.sim) for (let k = 0; k < g.dim; k++) W.push(g.w * boost[i] * tol / ext); });
  const goal = Math.min(target || 0, I.length), flags = ['ErrorAbsolute', ...(job.flags || [])]; let I1, V1 = V, X1 = X, moved = null;
  if (P.move) { V1 = V.slice(); X1 = X.slice(); const i = I.slice(), [n] = M.simplifyWithUpdate(i, V1, 3, X1, S, W, lock, goal, e, flags); I1 = i.slice(0, n); if (P.plane) for (let v = 0; v < P.plane.mid.length; v++) if (P.plane.mid[v]) V1[v * 3 + P.plane.ax] = P.plane.c; if (n < I0.length) moved = follow(P, V1, X1, I1); } else [I1] = M.simplifyWithAttributes(I, V, 3, X, S, W, lock, goal, e, flags);
  if (I1.length >= I0.length) return { I: I1, same: true, bad: ['nothing to take'], pin: [] };
  const r = I1.length ? inspect(P, I0, I1, tol, job, V1, X1) : { bad: ['empty'], pin: [] }; r.area = I1.length ? area(V1, I1) / (P.A0 || (P.A0 = area(V, I0))) : 0; if (r.area < .98 && !P.loose) r.bad.push('area'); return { ...r, I: I1, moved };
}
/** The first, nearly exact cut of a very dense mesh (or of one spatial piece of it, whose rim is locked). */
export function firstCut(P, { I, lock, target }) { const ext = M.getScale(P.V, 3), W = []; for (const g of P.groups) if (g.sim) for (let k = 0; k < g.dim; k++) W.push(g.w * .5 * P.tol / ext); return M.simplifyWithAttributes(I, P.V, 3, P.X, P.S, W, lock, target, .15 * P.tol, ['ErrorAbsolute', 'Sparse'])[0]; }
/** many more looks at the chosen result (seed: another set of rays), for the last small tears */
export function lookOver(P, { I, moved, count, seed }) { const T0 = P.T0 || (P.T0 = new Tree(P.V, P.I0)); return tears(P, T0, new Tree(placed(P.V, moved), I), count, rng(seed)); }
const inline = { size: 1, async load() { }, async run(P, job, kind, a) { return kind === 'cut' ? firstCut(P, a) : kind === 'over' ? lookOver(P, a) : attempt(P, job, a); } };
/** Reduce every mesh of a job: { prims: [{ V, I, X, stride, groups, L, tol, start, target, keep, loose }], weld, samples, flags, min }. pool: see pool.mjs (more cores). say: progress text. */
export async function reduceAll(job, pool = inline, say = () => { }) {
  await M.ready; const out = [], own = new Map(), q = job.weld || 1e-6, shared = new Set(), key = (V, i) => Math.round(V[i * 3] / q) + ',' + Math.round(V[i * 3 + 1] / q) + ',' + Math.round(V[i * 3 + 2] / q);
  // vertices that also belong to another mesh of the model are locked, so no crack opens between two materials
  if (job.prims.length > 1) job.prims.forEach((p, pi) => { const s = new Uint8Array(p.V.length / 3); for (const i of p.I) if (!s[i]) { s[i] = 1; const k = key(p.V, i), o = own.get(k); if (o === undefined) own.set(k, pi); else if (o !== pi) shared.add(k); } });
  own.clear();
  for (const p of job.prims) {
    const t0 = Date.now(), { V, tol } = p, I0 = p.I, n = V.length / 3, lock = Uint8Array.from(p.L), P = { V, X: p.X, S: p.stride, I0, groups: p.groups, tol, loose: p.loose, look: p.look, tear: p.tear, move: p.move, plane: p.plane, R: p.R }, N = Math.max(1, pool.size), tries = [], boost = P.groups.map(() => 1), target = p.target ? Math.floor(p.target) * 3 : 0; let best = null, I = I0;
    if (shared.size) for (let i = 0; i < n; i++) if (shared.has(key(V, i))) lock[i] = 1; const lock0 = lock.slice();
    if (p.mirror && !p.keep && I0.length >= 1200) { const ext = M.getScale(V, 3), h = half(P, ext); if (h) { const [r] = await reduceAll({ ...job, prims: [{ ...p, I: h.I, L: lock, plane: h.plane, mirror: false, target: p.target ? Math.ceil(p.target / 2) : 0 }] }, pool, say), w = r.ok ? h.whole(r) : { ...r, I: I0 }; out.push({ ...w, from: I0.length / 3, to: w.I.length / 3, mirrored: true, ms: Date.now() - t0 }); continue; } }
    if (I0.length >= 3 * (job.min || 60) && !p.keep) {
      const big = I0.length > 150000 && N > 1; if (big) { P.T0 = new Tree(V, I0); await pool.load(P, job); } const crew = big ? pool : inline, wide = big ? N : 1, dense = 3 * (job.dense || 600000);
      if (I0.length > dense) { I = await cut(P, I0, lock, dense, crew, wide); tries.push(['first cut', I.length / 3, ((Date.now() - t0) / 1000).toFixed(1) + ' s']); say(`first cut: ${I0.length / 3} to ${I.length / 3} triangles`); }
      let e = (p.start || 1) * (p.move ? 1.4 : 1) * tol, spots = 0, pinned = 0, fail = null;
      for (let k = 0; k < (job.rounds || (p.move ? 15 : 11)); k++) {
        // several steps at once when there are cores for it: the coarsest that passes wins
        const E = Array.from({ length: wide }, (_, i) => e * .62 ** i), R = await Promise.all(E.map(x => crew.run(P, job, 'try', { I, lock, e: x, boost, target }))); let w = R.findIndex(r => !r.bad.length);
        R.forEach((r, i) => { if (w < 0 || i <= w) tries.push([+(E[i] / tol).toFixed(2), r.I.length / 3, r.bad.join('+') || 'ok']); }); say(`${(I0.length / 3).toLocaleString('en')} triangles: trying ${(R[Math.max(0, w)].I.length / 3).toLocaleString('en')}`);
        if (w >= 0 && best && R[w].I.length >= best.I.length) break;
        if (w >= 0) { best = { ...R[w], e: E[w] }; if (!big || w === 0 && !fail || best.I.length <= target * 1.02 || k > 5) break; fail = w ? R[w - 1] : fail; if (!fail || fail.bad.some(b => b === 'shape' || b === 'area' || b === 'empty' || b.startsWith('pose'))) break; }      // one more look between the last pass and the first fail, with the failing paint or shading held tighter
        const r = best ? fail : R[R.length - 1], x = best ? best.e * 1.45 : E[E.length - 1]; if (r.same) { if (!best && wide > 1 && e > .02 * tol) { e *= .62 ** wide; continue; } break; }
        const has = b => r.bad.includes(b), only = !(has('spot') && spots++) && !has('shape') && !has('area') && !has('empty') && r.pin.length && r.pin.length < I0.length * .05; if (only) { for (const i of r.pin) lock[i] = 1; pinned++; }
        const geo = r.bad.some(b => b.startsWith('pose') || b === 'shape' || b === 'spot' || b === 'area' || b === 'empty'); P.groups.forEach((g, i) => { if (has(g.name)) boost[i] *= Math.min(4, Math.max(1.5, 1.2 * Math.max(r[g.name][0] / g.p95, r[g.name][1] / g.p99, r[g.name][2] / g.p99 / 2))); });
        if (best) { e = x; fail = null; best.again = (best.again || 0) + 1; if (best.again > 1) break; continue; } e = x * (only ? .97 : geo ? (p.move && wide < 2 ? .75 : .62) : .85); if (wide > 1 && !only) e *= 1.3;
      }
    }
    // mend: the few places where a groove tore open keep their triangles
    if (best && I0.length > 60000 && P.look !== false) for (let k = 0; k < 3; k++) {
      const crew = I0.length > 150000 && N > 1 ? pool : inline, m = crew === inline ? 1 : N, Q = await Promise.all(Array.from({ length: m }, (_, i) => crew.run(P, job, 'over', { I: best.I, moved: best.moved, count: Math.round(Math.min(900000, I0.length) / m), seed: 501 + k * 31 + i }))), at = Q.flatMap(q => q.at), looks = Q.reduce((s, q) => s + q.looks, 0); best.tears = at.length / 3 / Math.max(1, looks); if (!at.length) break; if (k === 2) { tries.push(['tears left', at.length / 3]); break; }
      const c = tol * 5, cell = new Map(), key = (x, y, z) => x + ',' + y + ',' + z; for (let i = 0; i < at.length; i += 3) { const q = key(Math.floor(at[i] / c), Math.floor(at[i + 1] / c), Math.floor(at[i + 2] / c)); if (!cell.has(q)) cell.set(q, []); cell.get(q).push(i); } let held = 0;
      for (const v of new Set(I)) { if (lock[v]) continue; const a = Math.floor(V[v * 3] / c), b = Math.floor(V[v * 3 + 1] / c), d = Math.floor(V[v * 3 + 2] / c); near: for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of cell.get(key(a + x, b + y, d + z)) || []) if (Math.hypot(V[v * 3] - at[i], V[v * 3 + 1] - at[i + 1], V[v * 3 + 2] - at[i + 2]) < c) { lock[v] = 1; held++; break near; } }
      const r = await crew.run(P, job, 'try', { I, lock, e: best.e, boost, target }); say(`mending ${at.length / 3} tiny gaps`); tries.push(['mend', r.I.length / 3, `${at.length / 3} gaps, ${held} corners held` + (r.bad.length ? ', refused: ' + r.bad.join('+') : '')]); if (r.bad.length) break; best = { ...r, e: best.e };
    }
    // small meshes: corners left in place as a second opinion, the lighter one wins; big ones only when moving found nothing
    if (p.move && !p.keep && I0.length >= 3 * (job.min || 60) && (!best || I0.length < 90000)) { const [q] = await reduceAll({ ...job, prims: [{ ...p, L: lock0, move: false, mirror: false }] }, pool, () => { }); if (q.ok && (!best || q.to * 3 < best.I.length)) { out.push({ ...q, tries: [...tries, ['in place', q.to, 'better']], ms: Date.now() - t0 }); continue; } }
    const Z = best ? best.I : I0, c = best && { ...best }; if (c) for (const k of ['I', 'pin', 'e', 'again', 'bad', 'moved']) delete c[k]; out.push({ I: Z, moved: best ? best.moved : null, from: I0.length / 3, to: Z.length / 3, ok: !!best, tries, check: c, ms: Date.now() - t0 });
  }
  return out;
}
/** First cut; with several workers the mesh is split into slabs along its longest side, each slab's rim locked, all cut at once. */
async function cut(P, I0, lock, goal, crew, wide) {
  const nT = I0.length / 3; if (wide < 2 || nT < 1500000) return crew.run(P, {}, 'cut', { I: I0, lock, target: goal });
  const V = P.V, lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30]; for (let i = 0; i < V.length; i++) { const k = i % 3; if (V[i] < lo[k]) lo[k] = V[i]; if (V[i] > hi[k]) hi[k] = V[i]; } let ax = 0; for (let k = 1; k < 3; k++) if (hi[k] - lo[k] > hi[ax] - lo[ax]) ax = k;
  const H = new Uint32Array(4096), bin = t => Math.min(4095, Math.max(0, Math.floor(((V[I0[t * 3] * 3 + ax] + V[I0[t * 3 + 1] * 3 + ax] + V[I0[t * 3 + 2] * 3 + ax]) / 3 - lo[ax]) / (hi[ax] - lo[ax]) * 4096))), parts = wide * 2, cutAt = new Uint8Array(4096); for (let t = 0; t < nT; t++) H[bin(t)]++; for (let b = 0, s = 0; b < 4096; b++) { cutAt[b] = Math.min(parts - 1, Math.floor(s / nT * parts)); s += H[b]; }
  // a vertex (by place: seams count as one) used by two slabs is locked
  const rm = M.generatePositionRemap(V, 3), of = new Int16Array(V.length / 3).fill(-1), L = Uint8Array.from(lock), cnt = new Uint32Array(parts), pt = new Uint8Array(nT), rim = new Uint8Array(V.length / 3); for (let t = 0; t < nT; t++) { const p = pt[t] = cutAt[bin(t)]; cnt[p]++; for (let k = 0; k < 3; k++) { const v = rm[I0[t * 3 + k]]; if (of[v] < 0) of[v] = p; else if (of[v] !== p) rim[v] = 1; } } for (let i = 0; i < L.length; i++) if (rim[rm[i]]) L[i] = 1;
  const S = Array.from(cnt, c => new Uint32Array(c * 3)), w = new Uint32Array(parts); for (let t = 0; t < nT; t++) { const p = pt[t], a = S[p], k = w[p]; a[k] = I0[t * 3]; a[k + 1] = I0[t * 3 + 1]; a[k + 2] = I0[t * 3 + 2]; w[p] += 3; }
  const R = await Promise.all(S.map(I => crew.run(P, {}, 'cut', { I, lock: L, target: Math.floor(goal / parts / 3) * 3 }))), n = R.reduce((a, r) => a + r.length, 0), out = new Uint32Array(n); let o = 0; for (const r of R) { out.set(r, o); o += r.length; } return out;
}

/** Triangles that show up in pictures from `dirs` directions all round (`part` of `of` of them), as a viewer would draw them. Finds what a deep opening shows. */
export function snap({ V, I, glass, ds, dirs, res, eps, seed, part = 0, of = 1 }) {
  const n = I.length / 3, nV = V.length / 3, seen = new Uint8Array(n), Z = new Float32Array(res * res), S = new Float32Array(nV * 3), g = Math.PI * (3 - Math.sqrt(5)), c = [0, 0, 0], lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30]; for (const i of I) for (let k = 0; k < 3; k++) { const x = V[i * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } for (let k = 0; k < 3; k++) c[k] = (lo[k] + hi[k]) / 2; let any = false; for (let t = 0; t < n && !any; t++) any = !!glass[t];
  for (let q = part; q < dirs; q += of) {
    const y = 1 - (q + .5) * 2 / dirs, r = Math.sqrt(1 - y * y), d = [Math.cos(g * q + seed) * r, y, Math.sin(g * q + seed) * r], a = Math.abs(d[1]) < .9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]], l = Math.hypot(...a), u = a.map(x => x / l), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; let R = 1e-12; for (let i = 0; i < nV; i++) { const X = V[i * 3] - c[0], Y = V[i * 3 + 1] - c[1], W = V[i * 3 + 2] - c[2], A = X * u[0] + Y * u[1] + W * u[2], B = X * v[0] + Y * v[1] + W * v[2]; S[i * 3] = A; S[i * 3 + 1] = B; S[i * 3 + 2] = X * d[0] + Y * d[1] + W * d[2]; } for (const i of I) R = Math.max(R, Math.abs(S[i * 3]), Math.abs(S[i * 3 + 1])); const k = (res / 2 - 1) / R, h = res / 2; Z.fill(-1e30);
    for (let pass = 0; pass < 2; pass++) for (let t = 0; t < n; t++) {
      if (pass ? seen[t] : glass[t]) continue; const i = I[t * 3] * 3, j = I[t * 3 + 1] * 3, m = I[t * 3 + 2] * 3, ax = S[i] * k + h, ay = S[i + 1] * k + h, bx = S[j] * k + h, by = S[j + 1] * k + h, cx = S[m] * k + h, cy = S[m + 1] * k + h, D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9 || D < 0 && !ds[t]) continue; const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5)), x1 = Math.min(res - 1, Math.floor(Math.max(ax, bx, cx) - .5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5)), y1 = Math.min(res - 1, Math.floor(Math.max(ay, by, cy) - .5)); if (x1 < x0 || y1 < y0) continue;
      const az = S[i + 2], zb = S[j + 2] - az, zc = S[m + 2] - az, vx = (cy - ay) / D, vy = -(cx - ax) / D, wx = -(by - ay) / D, wy = (bx - ax) / D; row: for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) { const px = X + .5 - ax, py = Y + .5 - ay, b = px * vx + py * vy, e = px * wx + py * wy; if (b < 0 || e < 0 || b + e > 1) continue; const z = az + b * zb + e * zc, o = Y * res + X; if (pass) { if (z >= Z[o] - eps) { seen[t] = 1; break row; } } else if (z > Z[o]) Z[o] = z; }
    }
  }
  return seen;
}
/** Which triangles (of this part of the list) can be seen from outside in this pose. */
let kept = null;
export function look({ V, I, glass, ds, seen, unit, eps, dirs, seed, part, of, big, quick }) {
  const n = I.length / 3, D = [], turn = seed * 1.7, g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < dirs; i++) { const y = 1 - (i + .5) * 2 / dirs, r = Math.sqrt(1 - y * y); D.push([Math.cos(g * i + turn) * r + 1e-9, y + 1e-9, Math.sin(g * i + turn) * r + 1e-9]); }
  const T = kept && big && kept.seed === seed && kept.n === n ? kept.T : new Tree(V, I); kept = big ? { seed, n, T } : null; T.ds = ds; T.way = 1;      // (a back that is not drawn hides nothing)
   const rand = rng(seed + part * 997), out = new Uint8Array(n), PT = [[.34, .33, .33], [.9, .05, .05], [.05, .9, .05], [.05, .05, .9], [.48, .48, .04], [.04, .48, .48], [.48, .04, .48]]; let j0 = 0; const B = 2048;
  for (let t0 = part * B; t0 < n; t0 += of * B) for (let t = t0; t < Math.min(n, t0 + B); t++) {
    if (seen[t]) { out[t] = 1; continue; } const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; let nx = T.N[t * 3], ny = T.N[t * 3 + 1], nz = T.N[t * 3 + 2]; const l = Math.hypot(nx, ny, nz); if (!l) continue; nx /= l; ny /= l; nz /= l; const ar = l / 2 / unit, m = ar < .04 ? 1 : ar < .3 || quick ? 4 : Math.min(24, PT.length + Math.floor(ar) * 2); let ok = false;
    for (let s = 0; s < m && !ok; s++) {
      let u, v, w; if (s < PT.length) [u, v, w] = PT[s]; else { u = rand(); v = rand(); if (u + v > 1) { u = 1 - u; v = 1 - v; } w = 1 - u - v; } const x = V[a] * u + V[b] * v + V[c] * w, y = V[a + 1] * u + V[b + 1] * v + V[c + 1] * w, z = V[a + 2] * u + V[b + 2] * v + V[c + 2] * w;
      // tiny triangles share the work: each looks in a quarter of the directions, its neighbours in the others (two rings round anything seen are kept)
      const few = m === 1 || s >= 10, q = few ? dirs >> 2 : dirs; for (let j = -1; j < q && !ok; j++) { const jj = j < 0 ? j0 : few ? j * 4 + ((t + s) & 3) : j, d = D[jj], k = d[0] * nx + d[1] * ny + d[2] * nz; if (Math.abs(k) < .04) continue; const e = k > 0 ? eps : -eps; if (T.ray(x + nx * e, y + ny * e, z + nz * e, d[0], d[1], d[2], true, glass) === Infinity) { ok = true; j0 = jj; } }
    }
    if (ok) out[t] = 1;
  }
  return out;
}
/** Triangles nobody can see from outside, in any of the given poses. meshes: [{ I, glass, skip }] over one vertex array per pose: poses = [V, ...].
 *  A point is seen when any ray from it, on either side, gets away; glass lets rays through. Anything next to something visible stays, and at the end
 *  `peek` looks at the model from thousands of outside points before and after: any difference puts the triangles back. Returns one keep-mask per mesh. */
export async function hidden(poses, meshes, { size, dirs = 40, say = () => { }, pool = null } = {}) {
  await M.ready;
  // clips often return to the same pose: of all poses only the clearly different ones are looked at (compared by distances between the model's own points)
  if (poses.length > 3) { const V = poses[0], N = V.length / 3, r = rng(3), A = Array.from({ length: 700 }, () => [Math.floor(r() * N), Math.floor(r() * N)]), sig = V => A.map(([a, b]) => Math.hypot(V[a * 3] - V[b * 3], V[a * 3 + 1] - V[b * 3 + 1], V[a * 3 + 2] - V[b * 3 + 2])), S = poses.map(sig), use = [0], near = S.map(() => Infinity); while (use.length < 14) { const l = S[use[use.length - 1]]; let far = -1; S.forEach((s, i) => { let d = 0; for (let k = 0; k < s.length; k++) d += Math.abs(s[k] - l[k]); near[i] = Math.min(near[i], d / s.length); if (far < 0 || near[i] > near[far]) far = i; }); if (near[far] < size * 2e-4) break; use.push(far); } poses = use.map(i => poses[i]); }
  const off = [0]; for (const m of meshes) off.push(off[off.length - 1] + m.I.length / 3); const n = off[off.length - 1], I = new Uint32Array(n * 3), glass = new Uint8Array(n), ds = new Uint8Array(n), seen = new Uint8Array(n); meshes.forEach((m, k) => { I.set(m.I, off[k] * 3); if (m.glass) glass.fill(1, off[k], off[k + 1]); if (m.double || m.glass) ds.fill(1, off[k], off[k + 1]); if (m.skip) seen.fill(1, off[k], off[k + 1]); });
  const eps = size * 3e-5, unit = (size * .012) ** 2;
  const N = pool ? pool.size * 4 : 1, big = pool && n > 60000;
  for (let pi = 0; pi < poses.length; pi++) {
    { const a = { V: poses[pi], I, glass, ds, dirs: n > 300000 ? 36 : pi ? 80 : 240, res: n > 300000 ? 640 : 512, eps: size * 2e-4, seed: pi * .7 }; if (big) for (const s of await Promise.all(Array.from({ length: pool.size }, (_, i) => pool.run(null, null, 'snap', { ...a, part: i, of: pool.size })))) for (let t = 0; t < n; t++) seen[t] |= s[t]; else { const s = snap(a); for (let t = 0; t < n; t++) seen[t] |= s[t]; } }
    const a = { V: poses[pi], I, glass, ds, unit, eps, dirs: pi > 1 ? 16 : dirs, quick: pi > 1, seed: 11 + pi, big }; if (big) { const P = await Promise.all(Array.from({ length: N }, (_, i) => pool.run(null, null, 'see', { ...a, seen, part: i, of: N }))); for (const s of P) for (let t = 0; t < n; t++) seen[t] |= s[t]; } else seen.set(look({ ...a, seen, part: 0, of: 1 }));
    say(`looking for hidden parts: pose ${pi + 1} of ${poses.length}`);
  }
  // neighbours of visible triangles stay (by place, so seams count)
  const V0 = poses[0], rm = M.generatePositionRemap(V0, 3), keep = Uint8Array.from(seen); for (let ring = 0; ring < (n > 200000 ? 2 : 1); ring++) { const near = new Uint8Array(V0.length / 3); for (let t = 0; t < n; t++) if (keep[t]) for (let k = 0; k < 3; k++) near[rm[I[t * 3 + k]]] = 1; for (let t = 0; t < n; t++) if (!keep[t] && (near[rm[I[t * 3]]] || near[rm[I[t * 3 + 1]]] || near[rm[I[t * 3 + 2]]])) keep[t] = 1; }
  // the look from outside
  const TA = []; let back = 0; for (let round = 0; round < 4; round++) {
    let bad = 0; const cutI = () => { let c = 0; for (let t = 0; t < n; t++) c += keep[t]; const J = new Uint32Array(c * 3), G = new Uint8Array(c), E = new Uint8Array(c); c = 0; for (let t = 0; t < n; t++) if (keep[t]) { J.set(I.subarray(t * 3, t * 3 + 3), c * 3); E[c] = ds[t]; G[c++] = glass[t]; } return [J, G, E]; }, [J, G, E] = cutI(); if (J.length === I.length) break;
    poses.forEach((V, pi) => {
      const A = poses.length < 4 ? TA[pi] || (TA[pi] = new Tree(V, I)) : new Tree(V, I), B = new Tree(V, J); A.ds = ds; B.ds = E; A.way = B.way = -1; const r = rng(101 + round * 7 + pi), lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30]; for (const i of I) for (let k = 0; k < 3; k++) { const x = V[i * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } const R = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
      for (let i = 0; i < Math.max(2500, 50000 / poses.length); i++) { const z = r() * 2 - 1, f = r() * 6.2832, q = Math.sqrt(1 - z * z), o = [(lo[0] + hi[0]) / 2 + q * Math.cos(f) * R, (lo[1] + hi[1]) / 2 + q * Math.sin(f) * R, (lo[2] + hi[2]) / 2 + z * R], d = [0, 1, 2].map(k => lo[k] + (hi[k] - lo[k]) * r() - o[k]); for (const [ga, gb] of [[null, null], [glass, G]]) { const a = A.ray(...o, ...d, false, ga), h = A.hit, b = B.ray(...o, ...d, false, gb); if (Math.abs(a - b) > 1e-4 && h >= 0) { if (!keep[h]) { keep[h] = 1; bad++; } } } }
    }); back += bad; if (!bad) break;
  }
  return { keep: meshes.map((m, k) => keep.slice(off[k], off[k + 1])), hidden: n - keep.reduce((a, b) => a + b, 0), back };
}
