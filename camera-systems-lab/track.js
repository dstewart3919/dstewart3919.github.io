// Circuit: plan, elevation, racing line, speed profile, and every mesh that sits around it.
// Units are metres. World axes: +X east, +Y up, +Z south. s is distance along the centreline.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fallsTerrain, fallsKeepClear, buildFalls, FALLS } from './falls.js';

export const W = 11;                          // road width
const CP = [[-300, 0], [-100, 0], [100, 0], [205, -6], [258, -50], [266, -130], [236, -200], [248, -276], [298, -336], [292, -414],
  [220, -452], [110, -452], [0, -442], [-110, -434], [-196, -428], [-236, -416], [-250, -392], [-238, -368], [-206, -360], [-150, -352],
  [-112, -318], [-116, -262], [-160, -206], [-240, -168], [-336, -142], [-408, -96], [-420, -36], [-382, -3]];
// elevation keys (s, y); the kicker at s≈1290 throws the car off the crest
const PROF = [[0, 0], [380, 0], [520, 1.5], [700, 9], [900, 17], [1060, 21], [1180, 23.0], [1230, 23.7], [1262, 25.3], [1282, 27.35], [1291, 28.3],
  [1296, 28.1], [1302, 27.5], [1400, 15.6], [1450, 11.4], [1500, 9.4], [1560, 9.0], [1660, 7.6], [1790, 9.6], [1950, 5.0], [2150, 1.0]];
export const JUMP_S = 1286, HAIRPIN_S = 1545, VTOP = 56, ALAT = 11.5, AACC = 6, ABRK = 10;

const cl = (x, a, b) => x < a ? a : x > b ? b : x;
const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

function catmull(P, nPer = 60, alpha = .5) {
  const N = P.length, out = [];
  const tj = (ti, a, b) => ti + Math.pow(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), 1e-6), alpha);
  for (let i = 0; i < N; i++) {
    const p0 = P[(i - 1 + N) % N], p1 = P[i], p2 = P[(i + 1) % N], p3 = P[(i + 2) % N];
    const t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
    for (let k = 0; k < nPer; k++) {
      const t = t1 + (t2 - t1) * k / nPer;
      const L = (a, b, ta, tb) => [(tb - t) / (tb - ta) * a[0] + (t - ta) / (tb - ta) * b[0], (tb - t) / (tb - ta) * a[1] + (t - ta) / (tb - ta) * b[1]];
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  return out;
}
function smoothC(a, k) {                       // box filter on a closed loop, width k
  const n = a.length, o = new Float64Array(n), h = k >> 1; let acc = 0;
  for (let j = -h; j <= h; j++) acc += a[((j % n) + n) % n];
  for (let i = 0; i < n; i++) { o[i] = acc / (2 * h + 1); acc += a[(i + h + 1) % n] - a[((i - h) % n + n) % n]; }
  return o;
}
function pchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  return x => {
    let k = 0; while (k < n - 2 && x > xs[k + 1]) k++;
    const t = (x - xs[k]) / h[k], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h[k] * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h[k] * m[k + 1];
  };
}

/* ------------------------------------------------------------------ the track as sampled arrays */
export function buildTrack() {
  const pts = catmull(CP);
  const cum = [0]; for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[cum.length - 1], n = Math.round(L), ds = L / n;
  const X = new Float64Array(n), Z = new Float64Array(n);
  for (let i = 0, j = 0; i < n; i++) {
    const s = i * ds; while (cum[j + 1] < s) j++;
    const a = pts[j], b = pts[(j + 1) % pts.length], t = (s - cum[j]) / (cum[j + 1] - cum[j]);
    X[i] = a[0] + (b[0] - a[0]) * t; Z[i] = a[1] + (b[1] - a[1]) * t;
  }
  const idx = i => ((i % n) + n) % n;
  const th = new Float64Array(n), dth = new Float64Array(n);
  for (let i = 0; i < n; i++) th[i] = Math.atan2(Z[idx(i + 1)] - Z[idx(i - 1)], X[idx(i + 1)] - X[idx(i - 1)]);
  for (let i = 0; i < n; i++) dth[i] = -wrapA(th[idx(i + 1)] - th[idx(i - 1)]) / (2 * ds);    // + = left turn
  const kL = smoothC(dth, 7), kS = smoothC(smoothC(kL, 61), 41);
  // elevation
  const ks = [PROF[PROF.length - 1][0] - L, ...PROF.map(p => p[0]), PROF[0][0] + L], ky = [PROF[PROF.length - 1][1], ...PROF.map(p => p[1]), PROF[0][1]];
  const fy = pchip(ks, ky), Y = new Float64Array(n);
  for (let i = 0; i < n; i++) Y[i] = fy(i * ds);
  const slope = new Float64Array(n), ypp = new Float64Array(n);
  for (let i = 0; i < n; i++) slope[i] = (Y[idx(i + 1)] - Y[idx(i - 1)]) / (2 * ds);
  for (let i = 0; i < n; i++) ypp[i] = (slope[idx(i + 1)] - slope[idx(i - 1)]) / (2 * ds);
  // frames, banking, racing line
  const off = new Float64Array(n), bank = new Float64Array(n);
  const LX = new Float64Array(n), LZ = new Float64Array(n);           // flat left
  for (let i = 0; i < n; i++) {
    off[i] = cl(kS[i] * 260, -3.3, 3.3); bank[i] = .07 * Math.tanh(kS[i] * 25);
    const tx = Math.cos(th[i]), tz = Math.sin(th[i]); LX[i] = tz; LZ[i] = -tx;
  }
  // driven path and its curvature -> speed profile
  const DX = new Float64Array(n), DZ = new Float64Array(n), DY = new Float64Array(n);
  for (let i = 0; i < n; i++) { DX[i] = X[i] + LX[i] * off[i] * Math.cos(bank[i]); DZ[i] = Z[i] + LZ[i] * off[i] * Math.cos(bank[i]); DY[i] = Y[i] - off[i] * Math.sin(bank[i]); }
  const thD = new Float64Array(n), kD0 = new Float64Array(n), dDds = new Float64Array(n);
  for (let i = 0; i < n; i++) { const dx = DX[idx(i + 1)] - DX[idx(i - 1)], dz = DZ[idx(i + 1)] - DZ[idx(i - 1)]; thD[i] = Math.atan2(dz, dx); dDds[i] = Math.hypot(dx, dz) / (2 * ds); }
  for (let i = 0; i < n; i++) kD0[i] = -wrapA(thD[idx(i + 1)] - thD[idx(i - 1)]) / (2 * ds * dDds[i]);
  const kD = smoothC(kD0, 21);
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) { v[i] = Math.min(VTOP, Math.sqrt(ALAT / Math.max(Math.abs(kD[i]), 1e-6))); const s = i * ds; if (s > 1150 && s < 1420) v[i] = Math.min(v[i], 40); }
  for (let it = 0; it < 3; it++) {
    for (let i = 1; i < 2 * n; i++) { const a = idx(i - 1), b = idx(i); v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 2 * AACC * ds * dDds[a])); }
    for (let i = 2 * n; i > 0; i--) { const a = idx(i), b = idx(i - 1); v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 2 * ABRK * ds * dDds[b])); }
  }
  const acc = new Float64Array(n);                                      // longitudinal acceleration of the profile
  for (let i = 0; i < n; i++) acc[i] = (v[idx(i + 1)] ** 2 - v[idx(i - 1)] ** 2) / (4 * ds * dDds[i]);
  const T = { n, L, ds, X, Z, Y, th, kL, kS, slope, ypp, off, bank, LX, LZ, DX, DY, DZ, thD, kD, dDds, v, acc, idx };
  // spatial hash of centreline samples for nearest queries
  const CELL = 24, grid = new Map(), key = (gx, gz) => gx * 73856093 ^ gz * 19349663;
  for (let i = 0; i < n; i++) { const k = key(Math.floor(X[i] / CELL), Math.floor(Z[i] / CELL)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
  T.nearest = (x, z, r = 2) => {                                        // -> {i, d (signed, + = left), dist}
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL); let best = -1, bd = 1e18;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const l = grid.get(key(gx + a, gz + b)); if (!l) continue; for (const i of l) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } }
    if (best < 0) return null;
    return { i: best, dist: Math.sqrt(bd), d: (x - X[best]) * LX[best] + (z - Z[best]) * LZ[best] };
  };
  // continuous lookups
  T.f = (arr, s) => { const u = ((s / ds) % n + n) % n, i = Math.floor(u), t = u - i; return arr[i] + (arr[idx(i + 1)] - arr[i]) * t; };
  T.ang = (arr, s) => { const u = ((s / ds) % n + n) % n, i = Math.floor(u), t = u - i; return arr[i] + wrapA(arr[idx(i + 1)] - arr[i]) * t; };
  T.wrap = s => ((s % L) + L) % L;
  // point on the banked road surface at lateral offset d (+ left) and height h above it
  T.surf = (s, d, h, out) => {
    const x = T.f(X, s), z = T.f(Z, s), y = T.f(Y, s), b = T.f(bank, s), th0 = T.ang(th, s);
    const lx = Math.sin(th0), lz = -Math.cos(th0), cb = Math.cos(b), sb = Math.sin(b);
    return out.set(x + lx * d * cb + lx * sb * h, y - d * sb + cb * h, z + lz * d * cb + lz * sb * h);
  };
  // fly-on-rail path: lateral swing and height as smooth functions of s
  T.railLat = s => 15 * Math.sin(2 * Math.PI * s / 540 + .7) + 6 * Math.sin(2 * Math.PI * s / 230 + 2.1);
  T.railH = s => 10.5 + 7 * Math.sin(2 * Math.PI * s / 410) + 4 * Math.sin(2 * Math.PI * s / 170 + 1);
  T.rail = (s, out) => T.surf(s, T.railLat(s), T.railH(s), out);
  return T;
}

/* ------------------------------------------------------------------ noise */
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export function fbm(x, y, o = 4) { let a = .5, t = 0, f = 1, nn = 0; for (let i = 0; i < o; i++) { t += a * vnoise(x * f + i * 17.1, y * f - i * 9.3); nn += a; a *= .5; f *= 2.03; } return t / nn; }
function rand(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ------------------------------------------------------------------ meshes */
function ribbon(T, cols, uvFn, s0 = 0, s1 = null) {                       // cols: [[d, h], ...] across, sampled every metre
  const n = T.n, i0 = Math.round(s0 / T.ds), i1 = s1 == null ? n : Math.round(s1 / T.ds), rows = i1 - i0 + 1, C = cols.length;
  const pos = new Float32Array(rows * C * 3), uv = new Float32Array(rows * C * 2), ind = [], p = new THREE.Vector3();
  for (let r = 0; r < rows; r++) {
    const s = (i0 + r) * T.ds;
    for (let c = 0; c < C; c++) {
      const [d, h] = typeof cols[c] === 'function' ? cols[c](s) : cols[c];
      T.surf(s, d, h, p); const k = r * C + c; pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
      const t = uvFn(s, c, p, d); uv[k * 2] = t[0]; uv[k * 2 + 1] = t[1];
    }
  }
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < C - 1; c++) { const a = r * C + c, b = a + 1, d = a + C, e = d + 1; ind.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { g.setIndex(ind.reverse()); g.computeVertexNormals(); }
  return g;
}

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildScene(T, M, opts = {}) {
  const root = new THREE.Group(), dyn = {}, half = W / 2, n = T.n, L = T.L;
  const tile = L / Math.round(L / W);                                    // whole number of road tiles round the lap
  // road surface (parallax material from the Parallax Texture Generator)
  const road = new THREE.Mesh(ribbon(T, [[half, 0], [0, .03], [-half, 0]], (s, c) => [[0, .5, 1][c], s / tile]), M.road);
  road.receiveShadow = true; root.add(road);
  // gravel strips, then a grass embankment down to the terrain
  const gUV = (s, c, p) => [p.x / 1.6, p.z / 1.6];
  for (const sg of [1, -1]) {
    const gr = new THREE.Mesh(ribbon(T, [[sg * half, -.01], [sg * (half + 1.7), -.06]], gUV), M.gravel); gr.receiveShadow = true; root.add(gr);
    const em = new THREE.Mesh(ribbon(T, [[sg * (half + 1.7), -.06], [sg * (half + 4.2), -.38], [sg * (half + 7.5), -.85]], (s, c, p) => [p.x, p.z]), M.grass); em.receiveShadow = true; root.add(em);
  }
  // kerbs on the inside of corners (and outside at the exits), red and white
  const kerbTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#c8201c'; g.fillRect(0, 0, w, h); g.fillStyle = '#efece4'; g.fillRect(0, h / 2, w, h / 2); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2, w, 3); });
  kerbTex.wrapS = kerbTex.wrapT = THREE.RepeatWrapping;
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: .55 });
  const kerbG = [];
  let i = 0;
  while (i < n) {
    if (Math.abs(T.kS[i]) > .011) {
      let j = i; while (j < n - 1 && Math.abs(T.kS[j]) > .011) j++;
      const sg = Math.sign(T.kS[i]), a = Math.max(0, (i - 12) * T.ds), b = Math.min((n - 1) * T.ds, (j + 12) * T.ds);
      if (b - a > 20) {
        kerbG.push(ribbon(T, [[sg * (half - .95), .005], [sg * (half - .75), .055], [sg * (half + .25), .07], [sg * (half + .45), .0]], (s, c) => [[0, .2, .8, 1][c], s / 2.6], a, b));
        const ex = Math.min((n - 1) * T.ds, b + 30);                       // exit kerb on the outside
        kerbG.push(ribbon(T, [[-sg * (half + .45), .0], [-sg * (half + .25), .07], [-sg * (half - .75), .055], [-sg * (half - .95), .005]], (s, c) => [[0, .2, .8, 1][c], s / 2.6], Math.max(a, b - 45), ex));
      }
      i = j + 1;
    } else i++;
  }
  const kerbs = new THREE.Mesh(mergeGeometries(kerbG), kerbMat); kerbs.receiveShadow = true; root.add(kerbs);

  /* ---- terrain: one grid, 5.5 m cells round the circuit and stretching to mountains 7 km out.
     Natural hills are pulled down to sit just under the road and its banks. */
  const CX = -60, CZ = -225, G = 300, A = 825, B = 772000, crest = new THREE.Vector3(); T.surf(1290, 0, 0, crest);
  const axis = u => A * u + Math.sign(u) * B * Math.max(0, Math.abs(u) - .8) ** 3;
  const hNat = (x, z) => {
    const r = Math.hypot(x - CX, z - CZ);
    return 22 * (fbm(x / 380, z / 380, 4) - .5) + 52 * (1 - Math.exp(-r * r / (2 * 620 * 620))) + 21 * Math.exp(-((x - crest.x) ** 2 + (z - crest.z) ** 2) / (2 * 150 * 150))
      + 260 * ss(900, 3200, r) * fbm(x / 2600 + 5, z / 2600 - 2, 4) + 2;
  };
  const hNat0 = hNat, hFalls = (x, z) => fallsTerrain(x, z, hNat0(x, z), fbm);   // the waterfalls' plateau, pool and channels in the infield
  const pad = (x, z) => ss(25, 0, Math.max(-275 - x, x - 135, 0)) * ss(25, 0, Math.max(6 - z, z - 50, 0));   // flat ground for the grandstand and dolly
  const heightAt = (x, z) => {
    let h = hFalls(x, z); const nn = T.nearest(x, z, 3), pw = pad(x, z);
    if (pw > 0) h = h * (1 - pw) - .9 * pw;
    if (!nn) return h;
    const yr = T.Y[nn.i] - Math.abs(nn.d) * Math.abs(Math.sin(T.bank[nn.i])) * .5, w = ss(half + 6.5, half + 42, nn.dist);
    return h * w + (yr - .95) * (1 - w);
  };
  const NV = (G + 1) * (G + 1), tPos = new Float32Array(NV * 3), tUV = new Float32Array(NV * 2);
  for (let zi = 0; zi <= G; zi++) for (let xi = 0; xi <= G; xi++) {
    const x = CX + axis(xi / G * 2 - 1), z = CZ + axis(zi / G * 2 - 1), k = zi * (G + 1) + xi;
    tPos[k * 3] = x; tPos[k * 3 + 1] = heightAt(x, z); tPos[k * 3 + 2] = z; tUV[k * 2] = x; tUV[k * 2 + 1] = z;
  }
  const tInd = new Uint32Array(G * G * 6); let ti = 0;
  for (let zi = 0; zi < G; zi++) for (let xi = 0; xi < G; xi++) { const a = zi * (G + 1) + xi, b = a + 1, c = a + G + 1, d = c + 1; tInd.set([a, c, b, b, c, d], ti); ti += 6; }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(tUV, 2)); tg.setIndex(new THREE.BufferAttribute(tInd, 1)); tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, M.grass); terrain.receiveShadow = true; root.add(terrain);
  T.ground = heightAt;
  const railSurf = T.rail;                                              // keep the flying camera clear of the ground
  T.rail = (s, out) => { railSurf(s, out); const g = heightAt(out.x, out.z) + 2.4; if (out.y < g) out.y = g; return out; };

  /* ---- world camera sites (also used to keep trees away) */
  const tv = [], R = rand(11);
  for (let s = 60, side = 1, k = 0; s < L - 40; s += 150 + R() * 70, side = -side, k++) {
    let sd = side; if (Math.abs(T.kS[Math.round(s)]) > .008) sd = -Math.sign(T.kS[Math.round(s)]);   // outside of corners
    const d = sd * (half + 15 + R() * 8), base = new THREE.Vector3(); T.surf(s, d, 0, base); base.y = T.ground(base.x, base.z);
    tv.push({ s, d, base, h: 5 + R() * 4, id: k });
  }
  T.tv = tv;
  const dollyA = new THREE.Vector3(), dollyB = new THREE.Vector3(), dS0 = 40, dS1 = 420, dD = -(half + 8.5);
  T.surf(dS0, dD, 0, dollyA); T.surf(dS1, dD, 0, dollyB); dollyA.y = dollyB.y = Math.max(T.ground(dollyA.x, dollyA.z), T.ground(dollyB.x, dollyB.z));
  T.dolly = { a: dollyA, b: dollyB, s0: dS0, s1: dS1, d: dD, h: 1.45 };

  /* ---- trees: conifers and broadleaves, scattered in groves away from the road, the rail and the camera sites */
  const colorize = (p, c) => { const a = new Float32Array(p.attributes.position.count * 3); for (let q = 0; q < a.length; q += 3) { a[q] = c[0]; a[q + 1] = c[1]; a[q + 2] = c[2]; } p.setAttribute('color', new THREE.BufferAttribute(a, 3)); return p; };
  const conGeo = (() => {
    const parts = [colorize(new THREE.CylinderGeometry(.18, .26, 2.4, 5).translate(0, 1.2, 0), [.30, .2, .12])];
    for (let k = 0; k < 3; k++) parts.push(colorize(new THREE.ConeGeometry(2.4 - k * .6, 3.9 - k * .5, 7).translate(0, 2.6 + k * 2.3, 0), [.1 + k * .012, .22 + k * .025, .09 + k * .008]));
    return mergeGeometries(parts.map(p => p.toNonIndexed()));
  })();
  const leafGeo = (() => {
    const parts = [colorize(new THREE.CylinderGeometry(.2, .32, 3.2, 5).translate(0, 1.6, 0), [.32, .22, .14])], R2 = rand(5);
    for (let k = 0; k < 4; k++) { const r = 1.7 + R2() * 1.1; parts.push(colorize(new THREE.IcosahedronGeometry(r, 0).translate((R2() - .5) * 2.4, 4.2 + R2() * 2.2, (R2() - .5) * 2.4), [.16 + .03 * k, .3 + .02 * k, .1])); }
    return mergeGeometries(parts.map(p => (p.index ? p.toNonIndexed() : p)));
  })();
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true });
  const conT = [], leafT = [], RT = rand(23), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), tp = new THREE.Vector3();
  const tvXZ = tv.map(c => c.base), maxTrees = opts.trees || 2200;
  for (let z = CZ - 640; z < CZ + 640; z += 11) for (let x = CX - 640; x < CX + 640; x += 11) {
    const px = x + (RT() - .5) * 9, pz = z + (RT() - .5) * 9, grove = fbm(px / 140 + 3, pz / 140 - 7, 3);
    if (grove < .5 && RT() > .03) continue;
    if (RT() > .2 + (grove - .5) * 2) continue;
    const nn = T.nearest(px, pz, 3);
    if (nn) {
      if (nn.dist < half + 13) continue;
      const sr = nn.i * T.ds, lat = T.railLat(sr);
      if (Math.abs(nn.d - lat) < 11 && T.railH(sr) < 21) continue;
      if (Math.abs(nn.d) < 60 && sr > 20 && sr < 440 && nn.d < 0) continue;        // keep the grandstand side open
    }
    if (tvXZ.some(b => (b.x - px) ** 2 + (b.z - pz) ** 2 < 14 * 14)) continue;
    if (fallsKeepClear(px, pz)) continue;
    const y = T.ground(px, pz) - .3, s = .75 + RT() * .7, con = RT() < .58;
    q.setFromAxisAngle(tp.set(0, 1, 0), RT() * 6.283); sc.set(s * (.85 + RT() * .3), s * (.8 + RT() * .5), s * (.85 + RT() * .3));
    m4.compose(tp.set(px, y, pz), q, sc); (con ? conT : leafT).push(m4.clone());
  }
  const keep = maxTrees / Math.max(1, conT.length + leafT.length);       // thin evenly if there are too many
  if (keep < 1) for (const list of [conT, leafT]) for (let k = list.length - 1; k >= 0; k--) if (RT() > keep) list.splice(k, 1);
  for (const [geo, list] of [[conGeo, conT], [leafGeo, leafT]]) {
    const im = new THREE.InstancedMesh(geo, treeMat, list.length), col = new THREE.Color();
    list.forEach((mm, k) => { im.setMatrixAt(k, mm); const t = RT(); im.setColorAt(k, col.setRGB(.8 + t * .35, .85 + RT() * .3, .75 + t * .3)); });
    im.castShadow = true; im.receiveShadow = false; root.add(im);
  }
  T.treeCount = conT.length + leafT.length;

  /* ---- trackside furniture */
  const white = new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: .6 }), dark = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: .7 }),
    steel = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: .8, roughness: .35 }), red = new THREE.MeshStandardMaterial({ color: 0xb8231c, roughness: .55 });
  const inst = (geo, mat, mats, cast = true) => { const im = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((mm, k) => im.setMatrixAt(k, mm)); im.castShadow = cast; im.receiveShadow = true; root.add(im); return im; };
  const frameAt = (s, d, h, yawExtra = 0) => { const p = new THREE.Vector3(); T.surf(s, d, h, p); const th0 = T.ang(T.th, s); return new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -th0 + yawExtra), new THREE.Vector3(1, 1, 1)); };
  // marker posts every 50 m
  const postM = []; for (let s = 0; s < L; s += 50) for (const sg of [1, -1]) postM.push(frameAt(s, sg * (half + 2.3), .55));
  inst(new THREE.BoxGeometry(.14, 1.1, .14), white, postM);
  inst(new THREE.BoxGeometry(.15, .18, .15).translate(0, .42, 0), red, postM, false);
  // armco on the outside of the fast bits, posts every 2.5 m
  const outside = (a, b) => { let k = 0; for (let s = a; s < b; s++) k += T.kS[Math.round(s / T.ds) % n]; return k > 0 ? -1 : 1; };
  const armRanges = [[440, 640], [880, 1060], [1490, 1640], [2040, 2290]].map(([a, b]) => [a, b, outside(a, b)]).concat([[1150, 1300, 1], [1150, 1300, -1]]);
  const armG = [], armPosts = [];
  for (const [a, b, sg] of armRanges) {
    armG.push(ribbon(T, [[sg * (half + 3.4), .45], [sg * (half + 3.4), .62], [sg * (half + 3.35), .7], [sg * (half + 3.4), .78]], (s, c) => [c / 3, s / 4], a, b));
    for (let s = a; s < b; s += 2.5) armPosts.push(frameAt(s, sg * (half + 3.55), .35));
  }
  const armM = new THREE.Mesh(mergeGeometries(armG), new THREE.MeshStandardMaterial({ color: 0xc9cdd1, metalness: .75, roughness: .32, side: THREE.DoubleSide }));
  armM.castShadow = true; armM.receiveShadow = true; root.add(armM);
  inst(new THREE.BoxGeometry(.1, .75, .1), steel, armPosts);
  // tyre wall at the hairpin
  const hpOut = outside(1500, 1600), tyres = []; for (let s = 1505; s < 1600; s += .9) for (let k = 0; k < 3; k++) tyres.push(frameAt(s, hpOut * (half + 9 + (k % 2) * .2), .25 + k * .34));
  inst(new THREE.CylinderGeometry(.34, .34, .3, 12).rotateX(Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x111214, roughness: .9 }), tyres);
  // distance boards before the heavy stops
  const boardTex = {};
  const mkBoard = (txt) => boardTex[txt] || (boardTex[txt] = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b1d21'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#1b1d21'; g.font = '700 60px "Barlow Semi Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3); }));
  for (const s0 of [470, 1520, 2190]) for (const [dd, txt] of [[300, '300'], [200, '200'], [100, '100']]) {
    const sg = outside(s0, s0 + 60), s = s0 - dd, face = new THREE.MeshStandardMaterial({ map: mkBoard(txt), roughness: .6 });
    const bm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, .05), [white, white, white, white, face, dark]);
    bm.applyMatrix4(frameAt(s, sg * (half + 4.4), 1.55)); bm.rotateY(-Math.PI / 2); bm.castShadow = true; root.add(bm);
    const p = new THREE.Mesh(new THREE.BoxGeometry(.1, 1, .1), steel); p.applyMatrix4(frameAt(s, sg * (half + 4.4), .5)); root.add(p);
  }
  // start / finish gantry
  {
    const g = new THREE.Group(), chk = canvasTex(256, 32, (c, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f0'; c.fillRect(x * 16, y * 16, 16, 16); } });
    chk.wrapS = THREE.RepeatWrapping; chk.repeat.set(4, 1);
    for (const sg of [1, -1]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(.7, 7.6, .7).translate(0, 3.8, 0), dark); pil.position.set(0, 0, sg * (half + 1.3)); pil.castShadow = true; g.add(pil); }
    const chkM = new THREE.MeshStandardMaterial({ map: chk, roughness: .5 });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.1, W + 3.3), [chkM, chkM, dark, dark, dark, dark]);
    beam.position.y = 7.2; beam.castShadow = true; g.add(beam);
    g.applyMatrix4(frameAt(30, 0, 0)); root.add(g);
    const lineTex = chk.clone(); lineTex.repeat.set(1, 4); lineTex.needsUpdate = true;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(.6, W - .4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: lineTex, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
    line.applyMatrix4(frameAt(30, 0, .04)); line.receiveShadow = true; root.add(line);
  }
  // grandstand along the main straight, behind the dolly rail
  {
    const crowd = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#3a3f46'; g.fillRect(0, 0, w, h); const R3 = rand(4), pal = ['#d9d4c7', '#b5442f', '#2d5d8a', '#e2b33c', '#5c7a3c', '#efefef', '#20242a']; for (let k = 0; k < 1300; k++) { g.fillStyle = pal[Math.floor(R3() * pal.length)]; g.fillRect(R3() * w, R3() * h, 3, 4); } });
    crowd.wrapS = THREE.RepeatWrapping; crowd.repeat.set(5, 1);
    const st = new THREE.Group(), len = 190;
    const crowdM = new THREE.MeshStandardMaterial({ map: crowd, roughness: .9 });
    for (let k = 0; k < 7; k++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(len, .55, 1.6), [white, white, crowdM, white, white, crowdM]);
      step.position.set(0, .3 + k * .55, k * 1.4); step.castShadow = true; step.receiveShadow = true; st.add(step);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 4, .25, 12).translate(0, 7.6, 4.5), dark); roof.castShadow = true; st.add(roof);
    for (let x = -len / 2; x <= len / 2; x += 19) { const c = new THREE.Mesh(new THREE.BoxGeometry(.4, 7.6, .4).translate(x, 3.8, 9.6), steel); st.add(c); }
    const p = new THREE.Vector3(); T.surf(215, -(half + 25), 0, p); st.position.set(p.x, T.ground(p.x, p.z), p.z); root.add(st);
  }
  // dolly rail: two rails on sleepers along the straight, and the cart that rides it
  {
    const len = dollyA.distanceTo(dollyB), dir = dollyB.clone().sub(dollyA).normalize(), mid = dollyA.clone().add(dollyB).multiplyScalar(.5), yaw = Math.atan2(dir.x, dir.z);
    const rails = new THREE.Group();
    for (const o of [-.45, .45]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, len), steel); r.position.set(o, .16, 0); rails.add(r); }
    const sl = []; for (let z = -len / 2; z < len / 2; z += 1.2) sl.push(new THREE.Matrix4().makeTranslation(0, .06, z));
    const slm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, .1, .22), new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: .9 }), sl.length); sl.forEach((mm, k) => slm.setMatrixAt(k, mm)); rails.add(slm);
    rails.position.copy(mid); rails.rotation.y = yaw; root.add(rails);
    const cart = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(1.3, .35, 1.6).translate(0, .42, 0), dark), mast = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1, 8).translate(0, 1.05, 0), steel);
    const head = cameraHead(); head.position.y = 1.45; cart.add(body, mast, head); cart.userData.head = head; cart.rotation.y = yaw; root.add(cart); dyn.dollyCart = cart;
  }
  // camera towers for the TV positions, each with a head that pans to the car
  dyn.tvHeads = [];
  for (const c of tv) {
    const g = new THREE.Group(), hgt = c.h;
    for (const [x, z] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, hgt, 6).translate(x, hgt / 2, z), steel); g.add(p); }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.9, .12, 1.9).translate(0, hgt - .25, 0), dark); g.add(deck);
    for (let y = 1.2; y < hgt - .5; y += 1.6) { const br = new THREE.Mesh(new THREE.BoxGeometry(1.5, .05, .05).translate(0, y, .7), steel); g.add(br); }
    const head = cameraHead(); head.position.y = hgt + .25; g.add(head);
    g.position.copy(c.base); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); root.add(g);
    c.eye = c.base.clone().add(new THREE.Vector3(0, hgt + .45, 0)); dyn.tvHeads.push(head);
  }
  // the flying camera pod (fly on rail), the drone and the helicopter, so other views can see them
  dyn.pod = flyingPod(); root.add(dyn.pod);
  dyn.drone = droneModel(); root.add(dyn.drone);
  dyn.heli = heliModel(); root.add(dyn.heli);
  // rail line for rig view
  const rp = [], tmp = new THREE.Vector3(); for (let s = 0; s <= L; s += 4) { T.rail(s, tmp); rp.push(tmp.clone()); }
  dyn.railLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(rp), new THREE.LineDashedMaterial({ color: 0xffd23f, dashSize: 3, gapSize: 2, transparent: true, opacity: .9, depthTest: true }));
  dyn.railLine.computeLineDistances(); dyn.railLine.visible = false; dyn.railLine.layers.set(1); root.add(dyn.railLine);
  /* ---- the waterfalls in the infield (falls.js), and the tower that frames the car against them: on the grandstand side of the main straight,
     level with the middle fall, so the car crosses the frame with the falls behind it */
  const falls = buildFalls(T, { rock: M.rock, fbm }, opts.env); root.add(falls.root);
  { const mid = T.falls[1], nn = T.nearest(mid.base.x, mid.base.z, 6) || T.nearest(mid.base.x, 0, 6), sF = nn ? nn.i * T.ds : 370, eye = new THREE.Vector3();
    T.surf(sF, -(half + 34), 0, eye); eye.y = T.ground(eye.x, eye.z) + 4; T.fallsCam = { s: sF, eye }; }
  return { root, dyn, tile, falls };
}

function cameraHead() {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(.32, .3, .55), new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: .5 }));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .42, 16).rotateX(Math.PI / 2).translate(0, 0, .45), new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: .3, metalness: .4 }));
  const tally = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6).translate(0, .18, .18), new THREE.MeshBasicMaterial({ color: 0x3a0c0a }));
  g.add(body, lens, tally); g.userData.tally = tally; return g;
}
function flyingPod() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: .45, metalness: .3 }), acc = new THREE.MeshStandardMaterial({ color: 0xffb020, roughness: .5 });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(.32, 16, 12), m));
  const arms = new THREE.Mesh(new THREE.BoxGeometry(1.7, .06, .12), m), arms2 = arms.clone(); arms2.rotation.y = Math.PI / 2; g.add(arms, arms2);
  for (const [x, z] of [[.85, 0], [-.85, 0], [0, .85], [0, -.85]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .02, 16), acc); r.position.set(x, .06, z); g.add(r); }
  const cam = cameraHead(); cam.scale.setScalar(.6); cam.position.y = -.32; g.add(cam); g.userData.head = cam;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
function droneModel() {
  const g = flyingPod(); g.scale.setScalar(.55); return g;
}
function heliModel() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: .4, metalness: .2 }), d = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: .5 });
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12).scale(1, .9, 1.5), m); g.add(cab);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(.18, .32, 5, 8).rotateX(Math.PI / 2).translate(0, .2, -3.4), m); g.add(boom);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.1, .7).translate(0, .7, -5.8), m); g.add(fin);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(9, .04, .26), d), rotor2 = rotor.clone(); rotor2.rotation.y = Math.PI / 2;
  const hub = new THREE.Group(); hub.add(rotor, rotor2); hub.position.y = 1.25; g.add(hub); g.userData.rotor = hub;
  for (const x of [-.7, .7]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 2.6).translate(x, -1.15, 0), d); g.add(sk); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
