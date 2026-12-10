// Rock core: procedural rock mesh, fractal crack growth, Voronoi fracture and simple rigid bodies.
// Pure JS (no three.js, no DOM). Reuses the seeded rng and the recursive branch grower from DynamicPlants.
import { makeRng, v3 } from '../vendor/dynamic-plants/core/rng.js';
import { growRecursive } from '../vendor/dynamic-plants/core/tree.js';

export const STRIDE = 12;           // triangle soup vertex: px py pz  nx ny nz  u v  inner  qx qy qz
// q is the vertex's position on the undeformed, star-shaped rock. Cracks live in a cube map looked up by q's direction.
const TRI = STRIDE * 3;

/* ---------- 3D value noise ---------- */
function h3(x, y, z, s) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vn3(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(xi, yi, zi, s), h3(xi + 1, yi, zi, s), u), L(h3(xi, yi + 1, zi, s), h3(xi + 1, yi + 1, zi, s), u), v),
    L(L(h3(xi, yi, zi + 1, s), h3(xi + 1, yi, zi + 1, s), u), L(h3(xi, yi + 1, zi + 1, s), h3(xi + 1, yi + 1, zi + 1, s), u), v), w);
}
function fbm3(x, y, z, o, s) { let a = .5, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * vn3(x, y, z, s + i * 131); n += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return t / n; }
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

/* ---------- rock shape: a lumpy sphere chiselled by random planes, then roughened ----------
   The surface is r(direction) from the centre, so the rock is star-shaped: every surface point is
   identified by its direction. Cracks (a cube map) and the texture atlas both rely on that. */
export function makeShape(P) {
  const rng = makeRng((P.seed | 0) * 7919 + 13), planes = [];
  const nF = Math.round(P.facets);
  for (let i = 0; i < nF; i++) { const n = rng.unitVec(); planes.push([n[0], n[1], n[2], 1 - P.cut * rng.range(.12, .6)]); }
  const k = .02 + .3 * (1 - P.sharp), s = P.seed | 0;
  const sx = 1 + P.elong, sy = 1 - .6 * P.flat;
  const radius = (x, y, z) => {
    let r = 1 + P.lumps * 1.1 * (fbm3(x * 1.4 + 9.1, y * 1.4 + 3.7, z * 1.4 + 5.3, 3, s) - .5);
    for (const p of planes) { const d = x * p[0] + y * p[1] + z * p[2]; if (d > .05) r = smin(r, Math.min(3, p[3] / d), k); }
    r *= 1 + P.rough * (.45 * (fbm3(x * 4.2, y * 4.2, z * 4.2, 4, s + 50) - .5) + .12 * (fbm3(x * 15, y * 15, z * 15, 2, s + 90) - .5));
    return r;
  };
  // param(d): the star-shaped rock (every surface point is identified by its direction; cracks and the atlas rely on that)
  // point(d): the same point after the form's bend / taper, so arches and spires keep sphere topology
  const F = P.form || 'boulder', cv = P.curve ?? 1, mixf = (a, b, t) => a + (b - a) * t;
  const PS = { boulder: [sx, sy, 1], slab: [1.25 * sx, .42 * sy / cv, 1.1], spire: [.7, 2.6 * cv, .7], hoodoo: [.8, 2.1 * cv, .8], arch: [3, .62, .72], horn: [.62, 2.6, .62] }[F] || [sx, sy, 1];
  const param = (d) => { const r = radius(d[0], d[1], d[2]); return [d[0] * r * PS[0], d[1] * r * PS[1], d[2] * r * PS[2]]; };
  const deform = (q) => {
    if (F === 'spire') { const t = Math.min(1, Math.max(0, q[1] / (2 * PS[1]) + .5)), f = mixf(1.5, .38, Math.pow(t, 1.15)); return [q[0] * f + .3 * t * t, q[1], q[2] * f]; }
    if (F === 'hoodoo') { const t = Math.min(1, Math.max(0, q[1] / (2 * PS[1]) + .5)), f = .95 - .5 * Math.exp(-(((t - .45) / .2) ** 2)) + .55 * Math.exp(-(((t - .82) / .13) ** 2)); return [q[0] * f, q[1], q[2] * f]; }
    if (F === 'arch') { const Rc = PS[0] / Math.min(2.2, 1.72 * cv), th = q[0] / Rc, rr = Rc + q[1]; return [rr * Math.sin(th), rr * Math.cos(th), q[2]]; }
    if (F === 'horn') { const t = Math.min(1, Math.max(0, q[1] / (2 * PS[1]) + .5)), f = mixf(1.5, .22, t), Rc = PS[1] / Math.min(1.5, .62 * cv), th = (q[1] + PS[1]) / Rc, rr = Rc - q[0] * f; return [Rc - rr * Math.cos(th), rr * Math.sin(th), q[2] * f]; }
    return q;
  };
  const point = (d) => deform(param(d));
  return { radius, point, param };
}

const FACES = [(a, b) => [1, b, -a], (a, b) => [-1, b, a], (a, b) => [a, 1, -b], (a, b) => [a, -1, b], (a, b) => [a, b, 1], (a, b) => [-a, b, -1]];
export const ATLAS_PAD = .02;
/* indexed cube-sphere mesh with atlas UVs (3 x 2 cells, one per cube face). P.size = the rock's largest dimension. */
export function generateRock(P) {
  const n = Math.max(4, Math.round(P.detail)), shape = makeShape(P), per = (n + 1) * (n + 1), V = per * 6;
  const position = new Float32Array(V * 3), normal = new Float32Array(V * 3), param = new Float32Array(V * 3), uv = new Float32Array(V * 2), index = new Uint32Array(6 * n * n * 6);
  const e = .6 * (Math.PI / 2) / n;   // normal probe matched to the grid, so detail finer than the mesh cannot flip normals
  let ii = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let f = 0; f < 6; f++) {
    const cx = f % 3, cy = (f / 3) | 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const a = Math.tan((i / n * 2 - 1) * Math.PI / 4), b = Math.tan((j / n * 2 - 1) * Math.PI / 4);
      const d = v3.norm(FACES[f](a, b)), p = shape.point(d), k = f * per + j * (n + 1) + i;
      const t1 = v3.perp(d), t2 = v3.cross(d, t1);
      const du = v3.sub(shape.point(v3.norm(v3.add(d, v3.mul(t1, e)))), shape.point(v3.norm(v3.sub(d, v3.mul(t1, e)))));
      const dv = v3.sub(shape.point(v3.norm(v3.add(d, v3.mul(t2, e)))), shape.point(v3.norm(v3.sub(d, v3.mul(t2, e)))));
      position.set(p, k * 3); normal.set(v3.norm(v3.cross(du, dv)), k * 3); param.set(shape.param(d), k * 3);
      uv[k * 2] = (cx + ATLAS_PAD + (i / n) * (1 - 2 * ATLAS_PAD)) / 3; uv[k * 2 + 1] = (cy + ATLAS_PAD + (j / n) * (1 - 2 * ATLAS_PAD)) / 2;
      for (let c = 0; c < 3; c++) { if (p[c] < lo[c]) lo[c] = p[c]; if (p[c] > hi[c]) hi[c] = p[c]; }
    }
    // winding: make the face's middle triangle agree with the surface normal, then keep that order for the whole face
    const o = f * per, m0 = o + (n >> 1) * (n + 1) + (n >> 1), at = (k) => [position[k * 3], position[k * 3 + 1], position[k * 3 + 2]], A = at(m0), B = at(m0 + 1), C = at(m0 + n + 1);
    const flip = v3.dot(v3.cross(v3.sub(B, A), v3.sub(C, A)), [normal[m0 * 3], normal[m0 * 3 + 1], normal[m0 * 3 + 2]]) < 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = o + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      if (flip) { index[ii++] = a; index[ii++] = c; index[ii++] = b; index[ii++] = b; index[ii++] = c; index[ii++] = d; }
      else { index[ii++] = a; index[ii++] = b; index[ii++] = c; index[ii++] = b; index[ii++] = d; index[ii++] = c; }
    }
  }
  // centre on the bounding box and scale so the largest dimension is P.size
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), k = P.size / ext, mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  for (let i = 0; i < V; i++) for (let c = 0; c < 3; c++) { position[i * 3 + c] = (position[i * 3 + c] - mid[c]) * k; param[i * 3 + c] *= k; }
  return { position, normal, param, uv, index, minY: (lo[1] - mid[1]) * k, height: (hi[1] - lo[1]) * k, maxR: ext * k * .6 };
}
export function toSoup(g) {
  const nTri = g.index.length / 3, s = new Float32Array(nTri * TRI);
  for (let i = 0; i < g.index.length; i++) { const v = g.index[i], o = i * STRIDE; s[o] = g.position[v * 3]; s[o + 1] = g.position[v * 3 + 1]; s[o + 2] = g.position[v * 3 + 2]; s[o + 3] = g.normal[v * 3]; s[o + 4] = g.normal[v * 3 + 1]; s[o + 5] = g.normal[v * 3 + 2]; s[o + 6] = g.uv[v * 2]; s[o + 7] = g.uv[v * 2 + 1]; s[o + 9] = g.param[v * 3]; s[o + 10] = g.param[v * 3 + 1]; s[o + 11] = g.param[v * 3 + 2]; }
  return { soup: s, nTri };
}

/* ---------- fracture: clip a closed triangle soup by a plane and cap the cut ---------- */
// keeps the side n.p <= d. Returns the same object when nothing is cut away, null when nothing is left.
export function clipSoup(m, nx, ny, nz, d) {
  const src = m.soup, nTri = m.nTri, nV = nTri * 3, dist = new Float32Array(nV); let pos = 0, neg = 0;
  for (let i = 0; i < nV; i++) { const o = i * STRIDE, t = src[o] * nx + src[o + 1] * ny + src[o + 2] * nz - d; dist[i] = t; if (t > 1e-7) pos++; else neg++; }
  if (!pos) return m; if (!neg) return null;
  let out = new Float32Array(Math.min(nTri * 3, nTri + 4096) * TRI), on = 0; const edges = [];
  const need = (k) => { if (on + k > out.length) { const b = new Float32Array(Math.max(out.length * 2, on + k)); b.set(out); out = b; } };
  const P = [new Float32Array(STRIDE), new Float32Array(STRIDE), new Float32Array(STRIDE), new Float32Array(STRIDE)];
  for (let t = 0; t < nTri; t++) {
    const b = t * 3, d0 = dist[b], d1 = dist[b + 1], d2 = dist[b + 2];
    const in0 = d0 <= 1e-7, in1 = d1 <= 1e-7, in2 = d2 <= 1e-7;
    if (in0 && in1 && in2) { need(TRI); out.set(src.subarray(t * TRI, t * TRI + TRI), on); on += TRI; continue; }
    if (!in0 && !in1 && !in2) continue;
    let np = 0;
    for (let e = 0; e < 3; e++) {
      const i0 = b + e, i1 = b + (e + 1) % 3, da = dist[i0], db = dist[i1], ia = da <= 1e-7, ib = db <= 1e-7, oa = i0 * STRIDE, ob = i1 * STRIDE;
      if (ia) { P[np].set(src.subarray(oa, oa + STRIDE)); np++; }
      if (ia !== ib) { const k = da / (da - db), q = P[np]; for (let c = 0; c < STRIDE; c++) q[c] = src[oa + c] + (src[ob + c] - src[oa + c]) * k; edges.push(q[0], q[1], q[2], q[9], q[10], q[11]); np++; }
    }
    need(TRI * 2);
    out.set(P[0], on); out.set(P[1], on + STRIDE); out.set(P[2], on + 2 * STRIDE); on += TRI;
    if (np === 4) { out.set(P[0], on); out.set(P[2], on + STRIDE); out.set(P[3], on + 2 * STRIDE); on += TRI; }
  }
  // cap each cut loop with a fan from its length-weighted centre. Loops are found by joining edges that share an
  // end point, so a cut through two separate limbs (an arch) gets two caps instead of a web between them.
  const ne = edges.length / 12;
  if (ne >= 3) {
    const par = new Int32Array(ne * 2), ids = new Map(); let nid = 0;
    const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const idOf = (o) => { const key = Math.round(edges[o] * 2e4) + ',' + Math.round(edges[o + 1] * 2e4) + ',' + Math.round(edges[o + 2] * 2e4); let i = ids.get(key); if (i === undefined) { i = nid++; par[i] = i; ids.set(key, i); } return i; };
    const ea = new Int32Array(ne);
    for (let i = 0; i < ne; i++) { const a = idOf(i * 12), b = idOf(i * 12 + 6); ea[i] = a; par[find(a)] = find(b); }
    const loops = new Map();
    for (let i = 0; i < ne; i++) { const r = find(ea[i]); let L = loops.get(r); if (!L) loops.set(r, L = { c: [0, 0, 0, 0, 0, 0], W: 0, e: [] }); const o = i * 12, l = Math.hypot(edges[o + 6] - edges[o], edges[o + 7] - edges[o + 1], edges[o + 8] - edges[o + 2]); for (let c = 0; c < 6; c++) L.c[c] += (edges[o + c] + edges[o + 6 + c]) * l; L.W += 2 * l; L.e.push(i); }
    for (const L of loops.values()) {
      if (L.e.length < 3 || L.W <= 0) continue; const C = L.c.map((x) => x / L.W); need(L.e.length * TRI);
      for (const i of L.e) {
        const o = i * 12; let A = edges.slice(o, o + 6), B = edges.slice(o + 6, o + 12);
        const ux = A[0] - C[0], uy = A[1] - C[1], uz = A[2] - C[2], wx = B[0] - C[0], wy = B[1] - C[1], wz = B[2] - C[2];
        const s = (uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz;
        if (Math.abs(s) < 1e-12) continue;
        if (s < 0) { const q = A; A = B; B = q; }
        for (const p of [C, A, B]) { out[on] = p[0]; out[on + 1] = p[1]; out[on + 2] = p[2]; out[on + 3] = nx; out[on + 4] = ny; out[on + 5] = nz; out[on + 6] = 0; out[on + 7] = 0; out[on + 8] = 1; out[on + 9] = p[3]; out[on + 10] = p[4]; out[on + 11] = p[5]; on += STRIDE; }
      }
    }
  }
  if (!on) return null;
  return { soup: out.slice(0, on), nTri: on / TRI };
}
/* split a soup into its connected parts (a Voronoi cell can cut an arch into two separate lumps) */
export function splitParts(m) {
  const nV = m.nTri * 3, s = m.soup, ids = new Map(), vid = new Int32Array(nV), par = []; 
  for (let i = 0; i < nV; i++) { const o = i * STRIDE, key = Math.round(s[o] * 2e4) + ',' + Math.round(s[o + 1] * 2e4) + ',' + Math.round(s[o + 2] * 2e4); let k = ids.get(key); if (k === undefined) { k = par.length; par.push(k); ids.set(key, k); } vid[i] = k; }
  const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < m.nTri; t++) { const a = find(vid[t * 3]); par[find(vid[t * 3 + 1])] = a; par[find(vid[t * 3 + 2])] = a; }
  const groups = new Map(); for (let t = 0; t < m.nTri; t++) { const r = find(vid[t * 3]); let g = groups.get(r); if (!g) groups.set(r, g = []); g.push(t); }
  if (groups.size === 1) return [m];
  return [...groups.values()].map((g) => { const o = new Float32Array(g.length * TRI); g.forEach((t, j) => o.set(s.subarray(t * TRI, t * TRI + TRI), j * TRI)); return { soup: o, nTri: g.length }; });
}
/* Voronoi cells of `sites`, each intersected with the mesh */
export function fracture(m, sites) {
  const cells = [];
  for (let i = 0; i < sites.length; i++) {
    let c = m; const a = sites[i];
    for (let j = 0; j < sites.length && c; j++) {
      if (j === i) continue; const b = sites[j], n = v3.sub(b, a), l = v3.len(n); if (l < 1e-6) continue;
      c = clipSoup(c, n[0] / l, n[1] / l, n[2] / l, (v3.dot(b, b) - v3.dot(a, a)) / (2 * l));
    }
    if (c) for (const part of splitParts(c)) if (part.nTri >= 4) cells.push(part);
  }
  return cells;
}

const DIRS = (() => { const d = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) d.push(v3.norm([x, y, z])); const r = makeRng(5); for (let i = 0; i < 22; i++) d.push(r.unitVec()); return d; })();
/* volume, centre of mass, size and ground-contact points of a closed soup */
export function measure(m) {
  const s = m.soup; let vol = 0, cx = 0, cy = 0, cz = 0;
  for (let t = 0; t < m.nTri; t++) {
    const o = t * TRI, p = o + STRIDE, r = p + STRIDE, ax = s[o], ay = s[o + 1], az = s[o + 2], bx = s[p], by = s[p + 1], bz = s[p + 2], qx = s[r], qy = s[r + 1], qz = s[r + 2];
    const v = (ax * (by * qz - bz * qy) + ay * (bz * qx - bx * qz) + az * (bx * qy - by * qx)) / 6;
    vol += v; cx += v * (ax + bx + qx) * .25; cy += v * (ay + by + qy) * .25; cz += v * (az + bz + qz) * .25;
  }
  let com;
  if (Math.abs(vol) > 1e-12) com = [cx / vol, cy / vol, cz / vol];
  else { com = [0, 0, 0]; for (let i = 0; i < m.nTri * 3; i++) { com[0] += s[i * STRIDE]; com[1] += s[i * STRIDE + 1]; com[2] += s[i * STRIDE + 2]; } com = v3.mul(com, 1 / (m.nTri * 3)); }
  const best = DIRS.map(() => -1e9), bi = DIRS.map(() => 0); let rad = 0;
  for (let i = 0; i < m.nTri * 3; i++) {
    const o = i * STRIDE, x = s[o] - com[0], y = s[o + 1] - com[1], z = s[o + 2] - com[2]; rad = Math.max(rad, x * x + y * y + z * z);
    for (let k = 0; k < DIRS.length; k++) { const d = x * DIRS[k][0] + y * DIRS[k][1] + z * DIRS[k][2]; if (d > best[k]) { best[k] = d; bi[k] = i; } }
  }
  const supports = [...new Set(bi)].map((i) => [s[i * STRIDE] - com[0], s[i * STRIDE + 1] - com[1], s[i * STRIDE + 2] - com[2]]);
  vol = Math.abs(vol);
  return { vol, com, rad: Math.sqrt(rad), req: Math.cbrt(Math.max(vol, 1e-9) * .2387), supports };
}
/* fracture sites inside a piece: most cluster round the hit so shards are small there and big far away */
export function pickSites(m, com, hit, count, seed, focus = .6) {
  const rng = makeRng(seed), sites = [];
  for (let i = 0; i < count; i++) {
    const o = Math.floor(rng() * m.nTri * 3) * STRIDE, t = Math.cbrt(rng()) * .85;
    let q = [com[0] + (m.soup[o] - com[0]) * t, com[1] + (m.soup[o + 1] - com[1]) * t, com[2] + (m.soup[o + 2] - com[2]) * t];
    if (i === 0) q = v3.lerp(hit, com, .12); else if (rng() < focus) q = v3.lerp(hit, q, rng.range(.15, .5));
    sites.push(q);
  }
  return sites;
}

/* ---------- cracks: a flattened recursive branch fractal (DynamicPlants' growRecursive) ---------- */
// returns 2D segments [ax, ay, bx, by, width 0..1] radiating from the origin, in units of `reach`
export function growCrack(seed, reach, arms = 5) {
  const nodes = growRecursive({ seed, levels: 2, stems: arms, stemSpread: reach * .01, lean: Math.PI / 2, stemLean: 0, treeType: 'deciduous', force: 0,
    lengths: [reach * .55, reach * .34, reach * .2, reach * .1], children: [3, 2, 1], angles: [0, 48, 42, 40], starts: [0, .25, .2, .2], gnarls: [.2, .3, .38, .4], sections: [7, 5, 3, 2] });
  const desc = new Float32Array(nodes.length).fill(1);
  for (let i = nodes.length - 1; i > 0; i--) if (nodes[i].parent >= 0) desc[nodes[i].parent] += desc[i];
  let top = 1; for (const c of nodes[0].children) top = Math.max(top, desc[c]);
  const segs = [];
  for (let i = 1; i < nodes.length; i++) { const n = nodes[i], p = nodes[n.parent]; segs.push([p.pos[0], p.pos[2], n.pos[0], n.pos[2], Math.min(1, .22 + .78 * Math.sqrt(desc[i] / top))]); }
  return segs;
}
// direction -> cube map face and texel coordinates (WebGL cube map convention)
function cubeST(x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); let f, sc, tc, ma;
  if (ax >= ay && ax >= az) { ma = ax; if (x > 0) { f = 0; sc = -z; tc = -y; } else { f = 1; sc = z; tc = -y; } }
  else if (ay >= az) { ma = ay; if (y > 0) { f = 2; sc = x; tc = z; } else { f = 3; sc = x; tc = -z; } }
  else { ma = az; if (z > 0) { f = 4; sc = x; tc = -y; } else { f = 5; sc = -x; tc = -y; } }
  return [f, (sc / ma + 1) * .5, (tc / ma + 1) * .5];
}
/* draw crack segments into the 6 faces (Uint8Array N*N each) of the damage cube map, round `hit` (rock space) */
export function stampCracks(faces, N, hit, segs, widthPx, strength, ch = 0, stride = 1) {
  const dir = v3.norm(hit), T = v3.perp(dir), B = v3.cross(dir, T), R = v3.len(hit), texel = R * 2 / N;
  for (const sg of segs) {
    const len = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]), steps = Math.max(1, Math.ceil(len / (texel * .5))), rad = Math.max(.6, widthPx * sg[4]), ir = Math.ceil(rad + 1);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, x = sg[0] + (sg[2] - sg[0]) * t, y = sg[1] + (sg[3] - sg[1]) * t;
      const [f, s, tt] = cubeST(hit[0] + T[0] * x + B[0] * y, hit[1] + T[1] * x + B[1] * y, hit[2] + T[2] * x + B[2] * y);
      const px = s * N - .5, py = tt * N - .5, x0 = Math.round(px), y0 = Math.round(py), F = faces[f];
      for (let j = -ir; j <= ir; j++) for (let i = -ir; i <= ir; i++) {
        const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
        const d = Math.hypot(X - px, Y - py) / rad; if (d >= 1.4) continue;
        const v = strength * 255 * Math.max(0, 1 - d * d * .51) | 0, o = (Y * N + X) * stride + ch; if (v > F[o]) F[o] = v;
      }
    }
  }
}

/* ---------- rigid bodies: scalar inertia, contact points against the ground plane y = 0 ---------- */
const qrot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
export const quatRotate = qrot;
export function makeBody(meas, pos, q, density = 2600) {
  const mass = Math.max(meas.vol, 1e-7) * density;
  return { pos: pos.slice(), q: q.slice(), vel: [0, 0, 0], om: [0, 0, 0], invM: 1 / mass, invI: 1 / (.4 * mass * meas.req * meas.req), mass, req: meas.req, rad: meas.rad, supports: meas.supports, asleep: false, still: 0 };
}
export function applyImpulse(b, at, J) {
  const r = v3.sub(at, b.pos), t = v3.cross(r, J);
  b.vel = v3.add(b.vel, v3.mul(J, b.invM)); b.om = v3.add(b.om, v3.mul(t, b.invI)); b.asleep = false; b.still = 0;
}
export function stepBodies(bodies, dt, g = 9.81) {
  for (const b of bodies) {
    if (b.asleep) continue;
    b.vel[1] -= g * dt;
    let touching = false, pen = 0;
    const rw = b.supports.map((r) => qrot(b.q, r));
    for (let pass = 0; pass < 2; pass++) for (const r of rw) {
      const y = b.pos[1] + r[1]; if (y >= 0) continue; touching = true; if (-y > pen) pen = -y;
      const vx = b.vel[0] + b.om[1] * r[2] - b.om[2] * r[1], vy = b.vel[1] + b.om[2] * r[0] - b.om[0] * r[2], vz = b.vel[2] + b.om[0] * r[1] - b.om[1] * r[0];
      if (vy >= 0) continue;
      const jn = -(1 + (vy < -1.2 ? .22 : 0)) * vy / (b.invM + b.invI * (r[0] * r[0] + r[2] * r[2]));
      b.vel[1] += jn * b.invM; b.om[0] += -r[2] * jn * b.invI; b.om[2] += r[0] * jn * b.invI;
      const vt = Math.hypot(vx, vz); if (vt < 1e-5) continue;
      const tx = vx / vt, tz = vz / vt, cxr = [r[1] * tz, r[2] * tx - r[0] * tz, -r[1] * tx];
      const jt = Math.min(.7 * jn, vt / (b.invM + b.invI * (cxr[0] * cxr[0] + cxr[1] * cxr[1] + cxr[2] * cxr[2])));
      b.vel[0] -= tx * jt * b.invM; b.vel[2] -= tz * jt * b.invM; b.om[0] -= cxr[0] * jt * b.invI; b.om[1] -= cxr[1] * jt * b.invI; b.om[2] -= cxr[2] * jt * b.invI;
    }
    b.pos[0] += b.vel[0] * dt; b.pos[1] += b.vel[1] * dt + pen * .4; b.pos[2] += b.vel[2] * dt;
    const [ox, oy, oz] = b.om, [x, y, z, w] = b.q, h = .5 * dt;
    let q = [x + h * (ox * w + oy * z - oz * y), y + h * (oy * w + oz * x - ox * z), z + h * (oz * w + ox * y - oy * x), w - h * (ox * x + oy * y + oz * z)];
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; b.q = [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
    const kd = 1 - .15 * dt, ka = 1 - (touching ? 3.2 : .4) * dt;
    b.vel[0] *= kd; b.vel[2] *= kd; b.om[0] *= ka; b.om[1] *= ka; b.om[2] *= ka;
    if (touching && v3.len(b.vel) < .2 && v3.len(b.om) < .9) { b.still += dt; if (b.still > .5) { b.asleep = true; b.vel = [0, 0, 0]; b.om = [0, 0, 0]; } } else b.still = 0;
  }
  // keep loose pieces from sinking into each other: soft sphere separation
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const a = bodies[i], b = bodies[j]; if (a.asleep && b.asleep) continue; if (a.grace > 0 || b.grace > 0) continue;
    const d = v3.sub(b.pos, a.pos), l = v3.len(d), min = .62 * (a.req + b.req); if (l >= min || l < 1e-6) continue;
    const n = v3.mul(d, 1 / l), push = (min - l) * 6 * dt, wa = a.asleep ? 0 : a.invM, wb = b.asleep ? 0 : b.invM, ws = wa + wb; if (!ws) continue;
    a.pos = v3.sub(a.pos, v3.mul(n, push * wa / ws)); b.pos = v3.add(b.pos, v3.mul(n, push * wb / ws));
    const rv = v3.dot(v3.sub(b.vel, a.vel), n); if (rv < 0) { a.vel = v3.add(a.vel, v3.mul(n, rv * .5 * wa / ws)); b.vel = v3.sub(b.vel, v3.mul(n, rv * .5 * wb / ws)); }
  }
  for (const b of bodies) if (b.grace > 0) b.grace -= dt;
}
