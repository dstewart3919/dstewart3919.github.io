// Geometry for the lens lab. Units are metres, y is up, the street runs away along -z.
// Vertex layout: position 3, normal 3, colour 3, material 4 (roughness, metal, glow, surface type)
const TYPE = { plain: 0, facade: 1, road: 2, paving: 3, wood: 4, leaf: 5, glow: 6, wax: 7, chart: 8, coffee: 9, leather: 10, paint: 11, lens: 12 };

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Mesh {
  constructor() { this.v = []; this.i = []; this.n = 0; this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.st = []; this.mat([1, 1, 1]); }
  mat(c, rough = 0.6, metal = 0, glow = 0, type = 0) { this.c = c; this.p = [rough, metal, glow, type]; return this; }
  push() { this.st.push(this.m.slice()); return this; }
  pop() { this.m = this.st.pop(); return this; }
  mul(b) { const a = this.m, o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; for (let r = 0; r < 3; r++) o[9 + r] = a[r * 3] * b[9] + a[r * 3 + 1] * b[10] + a[r * 3 + 2] * b[11] + a[9 + r]; this.m = o; return this; }
  move(x, y, z) { return this.mul([1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z]); }
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, 0, s, 0, 1, 0, -s, 0, c, 0, 0, 0]); }
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([1, 0, 0, 0, c, -s, 0, s, c, 0, 0, 0]); }
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, -s, 0, s, c, 0, 0, 0, 1, 0, 0, 0]); }
  vert(p, n) {
    const m = this.m, q = this.p;
    this.v.push(m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[9], m[3] * p[0] + m[4] * p[1] + m[5] * p[2] + m[10], m[6] * p[0] + m[7] * p[1] + m[8] * p[2] + m[11],
      m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[3] * n[0] + m[4] * n[1] + m[5] * n[2], m[6] * n[0] + m[7] * n[1] + m[8] * n[2],
      this.c[0], this.c[1], this.c[2], q[0], q[1], q[2], q[3]);
    return this.n++;
  }
  quad(a, b, c, d) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
    const k = [a, b, c, d].map(p => this.vert(p, n)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  box(x, y, z, w, h, d) {
    const a = x - w / 2, b = x + w / 2, e = y - h / 2, f = y + h / 2, g = z - d / 2, k = z + d / 2;
    this.quad([a, e, k], [b, e, k], [b, f, k], [a, f, k]); this.quad([b, e, g], [a, e, g], [a, f, g], [b, f, g]);
    this.quad([b, e, k], [b, e, g], [b, f, g], [b, f, k]); this.quad([a, e, g], [a, e, k], [a, f, k], [a, f, g]);
    this.quad([a, f, k], [b, f, k], [b, f, g], [a, f, g]); this.quad([a, e, g], [b, e, g], [b, e, k], [a, e, k]);
  }
  rbox(x, y, z, w, h, d, r, n = 6) { // rounded box
    const H = [w / 2 - r, h / 2 - r, d / 2 - r];
    for (let f = 0; f < 6; f++) {
      const ax = f >> 1, s = f & 1 ? 1 : -1, b = this.n;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
        const e = [0, 0, 0], map = t => { const k = t * 2 - 1; return k; }; e[ax] = s; e[(ax + 1) % 3] = map(i / n) * s; e[(ax + 2) % 3] = map(j / n);
        // concentrate rows at the rounded edges
        const full = [w / 2, h / 2, d / 2], p = e.map((q, k) => { if (k === ax) return q * full[k]; const a = Math.abs(q), t = a < 0.5 ? a * 2 * (full[k] - r) / full[k] : ((full[k] - r) + (a - 0.5) * 2 * r) / full[k]; return Math.sign(q) * t * full[k]; });
        const inn = p.map((q, k) => Math.max(-H[k], Math.min(H[k], q))), dv = p.map((q, k) => q - inn[k]), l = Math.hypot(...dv) || 1, nn = dv.map(q => q / l);
        this.vert([x + inn[0] + nn[0] * r, y + inn[1] + nn[1] * r, z + inn[2] + nn[2] * r], nn);
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = b + i * (n + 1) + j; this.i.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); }
    }
  }
  lathe(pr, seg = 28) { // profile [radius, height] turned round the y axis; sharp corners stay sharp
    for (let k = 0; k < pr.length - 1; k++) {
      const [r0, y0] = pr[k], [r1, y1] = pr[k + 1], nr = [y1 - y0, r0 - r1], l = Math.hypot(...nr) || 1, n0 = [nr[0] / l, nr[1] / l];
      const mix = (o) => { if (!o) return n0; const m = [o[0] + n0[0], o[1] + n0[1]], q = Math.hypot(...m); return o[0] * n0[0] + o[1] * n0[1] > 0.72 ? [m[0] / q, m[1] / q] : n0; };
      const seg0 = (a, b) => { if (!a || !b) return null; const v = [b[1] - a[1], a[0] - b[0]], q = Math.hypot(...v); return q ? [v[0] / q, v[1] / q] : null; };
      const na = mix(seg0(pr[k - 1], pr[k])), nb = mix(seg0(pr[k + 1], pr[k + 2])), b = this.n;
      for (let s = 0; s <= seg; s++) { const a = s / seg * 6.283185, c = Math.cos(a), t = Math.sin(a); this.vert([r0 * c, y0, r0 * t], [na[0] * c, na[1], na[0] * t]); this.vert([r1 * c, y1, r1 * t], [nb[0] * c, nb[1], nb[0] * t]); }
      for (let s = 0; s < seg; s++) { const a = b + s * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
  }
  ball(x, y, z, r, seg = 12) { this.push().move(x, y, z); const p = []; const n = Math.max(6, seg / 2 | 0); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; p.push([Math.max(1e-4, r * Math.cos(a)), r * Math.sin(a)]); } this.lathe(p, seg); this.pop(); }
  tube(pts, r, seg = 5) {
    const b = this.n;
    pts.forEach((p, i) => {
      const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = Math.hypot(...d) || 1; d.forEach((v, k) => d[k] = v / l);
      const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let a = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const la = Math.hypot(...a); a = a.map(v => v / la);
      const c = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], R = typeof r === 'function' ? r(i / (pts.length - 1)) : r;
      for (let s = 0; s <= seg; s++) { const t = s / seg * 6.283185, n = [0, 1, 2].map(k => a[k] * Math.cos(t) + c[k] * Math.sin(t)); this.vert([p[0] + n[0] * R, p[1] + n[1] * R, p[2] + n[2] * R], n); }
    });
    for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < seg; s++) { const a = b + i * (seg + 1) + s; this.i.push(a, a + seg + 1, a + seg + 2, a, a + seg + 2, a + 1); }
  }
}

const LAMP_Z0 = -5, LAMP_DZ = 16, LAMP_N = 10; // the shader lights the street from the same numbers
const CANDLE = [0.755, 0.872, -0.09];

function leaves(M, R, x, y, z, rx, ry, n, size, cols) {
  for (let k = 0; k < n; k++) {
    let a, b, c; do { a = R() * 2 - 1; b = R() * 2 - 1; c = R() * 2 - 1; } while (a * a + b * b + c * c > 1);
    const f = 0.55 + 0.45 * Math.hypot(a, b, c), px = x + a * rx * f * 1.15, py = y + b * ry * f * 1.15, pz = z + c * rx * f * 1.15, s = size * (0.6 + R() * 0.7);
    const t = R() * 6.28, u = R() * 1.6 - 0.8, d = [Math.cos(t) * Math.cos(u) * s, Math.sin(u) * s, Math.sin(t) * Math.cos(u) * s], w = [-Math.sin(t) * s * 0.36, (R() - 0.5) * s * 0.3, Math.cos(t) * s * 0.36];
    const col = cols[R() * cols.length | 0]; M.mat(col.map(v => v * (0.7 + R() * 0.5)), 0.5, 0, 0, TYPE.leaf);
    const nn = [a * 0.7, b * 0.7 + 0.45, c * 0.7], P = [[px - d[0], py - d[1], pz - d[2]], [px + w[0], py + w[1] - s * 0.05, pz + w[2]], [px + d[0], py + d[1], pz + d[2]], [px - w[0], py - w[1] - s * 0.05, pz - w[2]]], id = P.map(p => M.vert(p, nn));
    M.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
  }
}

function filmCamera(M) { // a made-up rangefinder, lens facing +z, sitting on y = 0
  const chrome = [0.86, 0.86, 0.84], blk = [0.035, 0.035, 0.038];
  M.mat(blk, 0.55, 0, 0, TYPE.leather).rbox(0, 0.036, 0, 0.138, 0.046, 0.033, 0.0145);
  M.mat(chrome, 0.2, 1).rbox(0, 0.0675, 0, 0.1385, 0.021, 0.0335, 0.0085); M.rbox(0, 0.0065, 0, 0.1385, 0.0155, 0.0335, 0.0062);
  M.rbox(0.0, 0.082, -0.001, 0.05, 0.013, 0.026, 0.004); // finder hump
  M.mat([0.02, 0.022, 0.03], 0.04, 0, 0, TYPE.lens).box(0.0405, 0.069, 0.0166, 0.017, 0.0105, 0.0016); M.box(-0.047, 0.069, 0.0166, 0.01, 0.008, 0.0016); M.box(0.004, 0.069, 0.0166, 0.013, 0.007, 0.0016);
  M.mat(chrome, 0.16, 1); const cyl = (x, y, z, r, h) => { M.push().move(x, y, z); M.lathe([[0.0001, 0], [r, 0], [r, h - 0.0008], [r - 0.0008, h], [0.0001, h]], 26); M.pop(); };
  cyl(-0.05, 0.078, 0, 0.0088, 0.0065); cyl(0.047, 0.078, 0, 0.0098, 0.008); cyl(0.0265, 0.078, 0.004, 0.0044, 0.0055); cyl(0.0265, 0.0835, 0.004, 0.0026, 0.0026);
  M.mat([0.05, 0.05, 0.05], 0.4, 0.4).box(0, 0.0893, -0.001, 0.0185, 0.0016, 0.018);
  // knurling on the two dials
  M.mat([0.6, 0.6, 0.58], 0.3, 1); for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283; M.push().move(0.047 + Math.cos(a) * 0.0099, 0.0815, Math.sin(a) * 0.0099).rotY(-a); M.box(0, 0, 0, 0.0008, 0.0055, 0.0011); M.pop(); }
  // lens, turned round z
  M.push().move(-0.006, 0.037, 0.0165).rotX(Math.PI / 2);
  M.mat(chrome, 0.22, 1).lathe([[0.0305, -0.001], [0.0305, 0.004], [0.0292, 0.005], [0.0292, 0.0085]], 48);
  M.mat(blk, 0.35, 0.25).lathe([[0.0292, 0.0085], [0.031, 0.0092], [0.031, 0.0205], [0.029, 0.0215]], 48);
  M.mat(chrome, 0.18, 1).lathe([[0.029, 0.0215], [0.029, 0.0245], [0.0275, 0.0252]], 48);
  M.mat(blk, 0.35, 0.25).lathe([[0.0275, 0.0252], [0.0282, 0.026], [0.0282, 0.0335], [0.0268, 0.0342], [0.0268, 0.04], [0.0255, 0.041], [0.0235, 0.041], [0.0225, 0.037], [0.0195, 0.0345], [0.0178, 0.0335]], 48);
  M.mat([0.012, 0.013, 0.022], 0.03, 0, 0, TYPE.lens); const gl = []; for (let k = 0; k <= 9; k++) { const a = k / 9; gl.push([0.0178 * (1 - a) + 0.0001, 0.0335 + 0.0052 * (1 - (1 - a) * (1 - a))]); } M.lathe(gl, 40);
  M.mat([0.42, 0.42, 0.42], 0.4, 0.6); for (let k = 0; k < 44; k++) { const a = k / 44 * 6.283; M.push().rotY(-a).move(0.0311, 0.0148, 0); M.box(0, 0, 0, 0.0009, 0.0095, 0.002); M.pop(); }
  M.mat([0.9, 0.9, 0.88], 0.5); for (let k = 0; k < 26; k++) { const a = -2.6 + k * 0.08; M.push().rotY(-a).move(0.0283, 0.0298 + (k % 4 ? 0.0014 : 0), 0); M.box(0, 0, 0, 0.0005, k % 4 ? 0.0024 : 0.0048, 0.0005); M.pop(); }
  M.mat([0.8, 0.03, 0.03], 0.35).ball(0, 0.0065, 0.0296, 0.0014, 8); M.pop();
  M.mat([0.8, 0.03, 0.03], 0.35); M.push().move(-0.055, 0.0502, 0.0168).rotX(Math.PI / 2); M.lathe([[0.0001, 0.0009], [0.0033, 0.0007], [0.0033, -0.001]].reverse(), 18); M.pop();
  M.mat(chrome, 0.2, 1); for (const s of [-1, 1]) { M.push().move(s * 0.0705, 0.0665, 0.002).rotZ(Math.PI / 2); const t = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.283; t.push([Math.cos(a) * 0.0045, 0, Math.sin(a) * 0.0045]); } M.tube(t, 0.0007, 5); M.pop(); }
}

function buildCity() {
  const M = new Mesh(), E = [], R = rng(77), emit = (p, r, c, f = 0) => E.push([p[0], p[1], p[2], r, c[0], c[1], c[2], f]);
  M.mat([0.05, 0.05, 0.055], 0.5, 0, 0, TYPE.road).quad([-9, 0, 30], [-1.2, 0, 30], [-1.2, 0, -400], [-9, 0, -400]);
  const slab = (x0, x1) => { M.mat([0.24, 0.23, 0.22], 0.75, 0, 0, TYPE.paving).quad([x0, 0.14, 30], [x1, 0.14, 30], [x1, 0.14, -172], [x0, 0.14, -172]); const e = x0 < -5 ? x1 : x0; M.mat([0.3, 0.3, 0.3], 0.7).quad([e, 0, x0 < -5 ? 30 : -172], [e, 0, x0 < -5 ? -172 : 30], [e, 0.14, x0 < -5 ? -172 : 30], [e, 0.14, x0 < -5 ? 30 : -172]); };
  slab(-1.2, 4.3); slab(-12.3, -9);
  const walls = [[0.42, 0.17, 0.11], [0.62, 0.53, 0.42], [0.5, 0.42, 0.34], [0.24, 0.3, 0.31], [0.55, 0.32, 0.17], [0.38, 0.12, 0.1], [0.66, 0.6, 0.54]], awn = [[0.5, 0.05, 0.05], [0.04, 0.2, 0.16], [0.62, 0.5, 0.3], [0.05, 0.1, 0.24]];
  for (const side of [1, -1]) {
    const X = side > 0 ? 4.2 : -12.2; let z = 22;
    while (z > -168) {
      const w = 8.4 + Math.floor(R() * 3) * 2.1, h = 4 + 3.1 * (2 + Math.floor(R() * 5)), d = 12, cz = z - w / 2, cx = X + side * d / 2, c = walls[R() * walls.length | 0], seed = R() * 0.9 + 0.05;
      M.mat(c, seed, R() < 0.5 ? 0.2 : 0.8, 0.45, TYPE.facade).box(cx, h / 2, cz, d, h, w);
      M.mat(c.map(v => v * 0.8 + 0.12), 0.75).box(cx - side * 0.14, h + 0.12, cz, d + 0.3, 0.42, w + 0.1); M.box(cx - side * 0.07, h - 0.45, cz, d + 0.14, 0.18, w);
      M.box(cx - side * 0.08, 4.02, cz, d + 0.2, 0.24, w);
      if (R() < 0.62) { const a = awn[R() * awn.length | 0], n = Math.max(1, Math.floor(w / 4.2)); for (let k = 0; k < n; k++) { const zz = z - (k + 0.5) * w / n, W = w / n * 0.82, x0 = X - side * 0.02, x1 = X - side * 1.25; M.mat(a, 0.85); const q = [[x0, 3.35, zz + W / 2], [x1, 2.7, zz + W / 2], [x1, 2.7, zz - W / 2], [x0, 3.35, zz - W / 2]]; side > 0 ? M.quad(...q.reverse()) : M.quad(...q); M.quad([x1, 2.7, zz + W / 2], [x1, 2.45, zz + W / 2], [x1, 2.45, zz - W / 2], [x1, 2.7, zz - W / 2]); } }
      z -= w;
    }
  }
  for (let k = 0; k < 46; k++) { const x = -150 + k * 6.4 + R() * 3, mid = Math.abs(x + 5) < 26, h = mid ? 6 + R() * 5 : 14 + R() * 46, z = -205 - R() * 120, w = 9 + R() * 9; M.mat(walls[R() * 7 | 0].map(v => v * 0.6), R() * 0.9 + 0.05, 0.5, 0.42, TYPE.facade).box(x, h / 2, z, w, h, 12); for (let j = 0; j < 4; j++) emit([x + (R() - 0.5) * w * 0.8, 3 + R() * (h - 4), z + 6.4], 0.34, R() < 0.7 ? [130, 88, 44] : [80, 110, 150]); }
  // globe street lamps
  for (let k = 0; k < LAMP_N; k++) for (const [x, off] of [[-0.85, 0], [-9.35, 8]]) {
    const z = LAMP_Z0 - k * LAMP_DZ - off; M.push().move(x, 0.14, z);
    M.mat([0.03, 0.045, 0.04], 0.45, 0.4).lathe([[0.16, 0], [0.16, 0.12], [0.1, 0.2], [0.075, 0.7], [0.06, 0.74], [0.045, 0.9], [0.038, 3.2], [0.07, 3.26], [0.04, 3.34], [0.09, 3.46], [0.1, 3.5]], 14);
    M.mat([1, 0.72, 0.4], 0.5, 0, 26, TYPE.glow).ball(0, 3.67, 0, 0.19, 18); M.mat([0.03, 0.045, 0.04], 0.45, 0.4).lathe([[0.1, 3.82], [0.11, 3.86], [0.03, 3.94], [0.0001, 4.02]], 12); M.pop();
    emit([x, 3.81, z], 0.19, [62, 41, 20], 1);
  }
  // strings of bulbs over the street
  const strand = (a, b, sag, step) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round(L / step), P = []; for (let k = 0; k <= n; k++) { const t = k / n; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } M.mat([0.02, 0.02, 0.02], 0.8).tube(P, 0.008, 4); for (let k = 1; k < n; k++) { const p = P[k]; M.mat([1, 0.66, 0.3], 0.5, 0, 30, TYPE.glow).ball(p[0], p[1] - 0.07, p[2], 0.042, 8); M.mat([0.02, 0.02, 0.02], 0.7).box(p[0], p[1] - 0.02, p[2], 0.025, 0.05, 0.025); emit([p[0], p[1] - 0.07, p[2]], 0.05, [84, 50, 20]); } };
  [-3.5, -9, -15, -22, -30, -40, -52].forEach((z, k) => strand([-12.2, 5.7 + (k % 2) * 0.5, z - 1.2], [4.2, 5.4 + (k % 3) * 0.3, z + 0.8], 0.9, 0.85));
  strand([4.1, 3.7, 3], [-0.85, 3.6, -5], 0.35, 0.6); strand([-0.85, 3.6, -5], [4.1, 3.8, -12], 0.4, 0.6);
  // trees
  const gr = [[0.1, 0.19, 0.045], [0.14, 0.22, 0.05], [0.2, 0.22, 0.05], [0.07, 0.15, 0.05]];
  [[-0.55, -13], [-0.55, -29], [-0.55, -45], [-9.7, -6], [-9.7, -21], [-9.7, -37], [-9.7, -53]].forEach(([x, z], k) => { M.mat([0.13, 0.09, 0.065], 0.9).tube([[x, 0.1, z], [x + 0.05, 1.4, z], [x - 0.05, 2.6, z + 0.05], [x + 0.1, 4, z - 0.1]], t => 0.12 * (1 - t * 0.6), 8); leaves(M, R, x, 4.5, z, 1.7, 1.55, k < 5 ? 620 : 360, k < 5 ? 0.15 : 0.2, gr); for (let j = 0; j < 9; j++) emit([x + (R() - 0.5) * 2.6, 4.3 + (R() - 0.5) * 2.2, z + (R() - 0.5) * 2.6], 0.02, [-1, 90, 0]); });
  // neon and shop signs
  const neon = (x, y, z, c, kind, s = 1) => {
    M.push().move(x, y, z); M.mat([0.03, 0.03, 0.035], 0.5).box(0, 0, 0, 1.0 * s, 1.0 * s, 0.09); M.box(x > 0 ? 0.62 * s : -0.62 * s, 0.3 * s, 0, 0.3 * s, 0.05, 0.05); M.mat(c, 0.4, 0, 4.2, TYPE.glow);
    for (const f of [1, -1]) {
      const Z = 0.075 * f, ring = (r, a0 = 0, a1 = 6.283, ox = 0, oy = 0) => { const P = []; for (let k = 0; k <= 22; k++) { const a = a0 + (a1 - a0) * k / 22; P.push([ox + Math.cos(a) * r * s, oy + Math.sin(a) * r * s, Z]); } M.tube(P, 0.018 * s, 6); }, ln = (...p) => M.tube(p.map(q => [q[0] * s, q[1] * s, Z]), 0.018 * s, 6);
      if (kind === 0) { ring(0.4); ring(0.26); } if (kind === 1) { ln([-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4], [-0.4, -0.4]); ln([-0.2, -0.2], [0.2, -0.2]); ln([-0.2, 0], [0.2, 0]); ln([-0.2, 0.2], [0.2, 0.2]); }
      if (kind === 2) { ln([-0.28, 0.32], [0.28, 0.32], [0, -0.02], [-0.28, 0.32]); ln([0, -0.02], [0, -0.32]); ln([-0.18, -0.33], [0.18, -0.33]); } if (kind === 3) { ln([-0.36, 0], [0.3, 0]); ln([0.05, 0.25], [0.33, 0], [0.05, -0.25]); }
      if (kind === 4) { ring(0.26, 3.14, 6.283, -0.04, 0.02); ln([-0.3, 0.02], [0.22, 0.02]); ring(0.1, -1.6, 1.6, 0.21, -0.08); ln([-0.12, 0.14], [-0.12, 0.32]); ln([0.04, 0.14], [0.04, 0.32]); }
    } M.pop(); const q = c.map(v => v * 70); [[-0.3, 0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, -0.3]].forEach(o => emit([x + o[0] * s, y + o[1] * s, z + 0.12], 0.03 * s, q));
  };
  neon(3.4, 4.7, -7, [1, 0.12, 0.1], 4, 1.1); neon(3.4, 5, -17, [0.1, 0.75, 0.85], 0, 1.2); neon(3.4, 4.6, -26, [1, 0.16, 0.5], 2, 1.2); neon(3.4, 5.2, -39, [0.2, 0.9, 0.35], 1, 1.4); neon(3.4, 5, -58, [1, 0.55, 0.12], 0, 1.6);
  neon(-11.4, 4.8, -11, [0.95, 0.2, 0.55], 1, 1.2); neon(-11.4, 5.1, -19, [1, 0.6, 0.15], 4, 1.3); neon(-11.4, 4.7, -31, [0.15, 0.6, 1], 3, 1.4); neon(-11.4, 5.4, -46, [1, 0.14, 0.12], 0, 1.6); neon(-11.4, 5, -64, [0.25, 0.9, 0.7], 2, 1.7);
  // traffic lights
  for (const [x, z] of [[-1.5, -49], [-8.7, -50]]) { M.push().move(x, 0, z); M.mat([0.05, 0.05, 0.05], 0.5, 0.3).lathe([[0.07, 0], [0.05, 0.3], [0.045, 3]], 10); M.rbox(0, 3.35, 0, 0.32, 0.95, 0.26, 0.05, 3); M.pop(); }
  // café tables
  const table = (x, z) => { M.push().move(x, 0.14, z); M.mat([0.33, 0.17, 0.08], 0.34, 0, 0, TYPE.wood).lathe([[0.0001, 0.582], [0.4, 0.582], [0.41, 0.59], [0.41, 0.604], [0.402, 0.612], [0.0001, 0.612]], 56); M.mat([0.03, 0.03, 0.035], 0.45, 0.5).lathe([[0.23, 0], [0.23, 0.015], [0.05, 0.045], [0.03, 0.08], [0.03, 0.56], [0.12, 0.58]], 20); M.pop(); };
  table(1, 0); table(2.7, -2.3); table(1.4, -4.6);
  const stool = (x, z) => { M.push().move(x, 0.14, z); M.mat([0.32, 0.05, 0.04], 0.55).lathe([[0.0001, 0.42], [0.16, 0.42], [0.175, 0.435], [0.175, 0.46], [0.15, 0.475], [0.0001, 0.48]], 22); M.mat([0.55, 0.55, 0.55], 0.3, 1); for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.78; M.tube([[Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12], [Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19]], 0.011, 6); } M.pop(); };
  stool(0.45, -0.55); stool(1.7, -0.45); stool(2.2, -2.7); stool(3.2, -2); stool(1, -5.1);
  // things on the front table
  const T = 0.752; M.push().move(1.0, T, 0.0).rotY(0.3); filmCamera(M); M.pop();
  const cup = (x, y, z) => { M.push().move(x, y, z); M.mat([0.82, 0.8, 0.76], 0.18).lathe([[0.0001, 0.004], [0.034, 0.003], [0.062, 0.011], [0.064, 0.013], [0.036, 0.007], [0.0001, 0.007]], 40); M.lathe([[0.02, 0.007], [0.022, 0.01], [0.032, 0.025], [0.0385, 0.052], [0.039, 0.0545], [0.0372, 0.0545], [0.036, 0.046]], 36); M.mat([0.055, 0.024, 0.01], 0.1, 0, 0, TYPE.coffee).lathe([[0.0362, 0.0462], [0.0001, 0.0462]], 30); M.mat([0.82, 0.8, 0.76], 0.18); const P = []; for (let k = 0; k <= 10; k++) { const a = -1.35 + k * 0.27; P.push([0.035 + Math.cos(a) * 0.018, 0.034 + Math.sin(a) * 0.014, 0]); } M.tube(P, 0.0032, 8); M.pop(); };
  cup(1.185, T, 0.06); cup(2.8, T, -2.2); M.mat([0.85, 0.85, 0.83], 0.2, 1).push().move(1.175, T + 0.0125, 0.105).rotY(0.4); M.tube([[-0.05, 0.001, 0], [0.02, 0.002, 0], [0.045, 0.001, 0]], t => 0.0018 + (t > 0.7 ? 0.005 : 0), 6); M.pop();
  const candle = (x, z, e) => { M.push().move(x, T, z); M.mat([0.16, 0.06, 0.02], 0.12, 0, 0.1, TYPE.wax).lathe([[0.0001, 0.001], [0.033, 0.001], [0.036, 0.008], [0.037, 0.072], [0.0345, 0.074], [0.034, 0.05]], 30); M.mat([0.95, 0.82, 0.6], 0.5, 0, 0.5, TYPE.wax).lathe([[0.034, 0.058], [0.0001, 0.056]], 20); M.mat([0.02, 0.02, 0.02], 0.9).tube([[0, 0.055, 0], [0.001, 0.066, 0]], 0.0009, 4); M.mat([1, 0.62, 0.22], 0.5, 0, 22, TYPE.glow).lathe([[0.0001, 0.064], [0.0035, 0.069], [0.0048, 0.077], [0.0036, 0.088], [0.0014, 0.1], [0.0001, 0.107]], 12); M.pop(); emit([x, T + 0.082, z], e, [90, 52, 18], 0.4); };
  candle(CANDLE[0], CANDLE[2], 0.006); candle(2.6, -2.45, 0.008); candle(1.35, -4.6, 0.008);
  M.push().move(0.83, T, -0.2); M.mat([0.02, 0.06, 0.03], 0.06, 0, 0, TYPE.lens).lathe([[0.0001, 0], [0.033, 0], [0.036, 0.004], [0.036, 0.13], [0.03, 0.155], [0.0145, 0.185], [0.0135, 0.235], [0.0155, 0.237], [0.0155, 0.246], [0.0125, 0.247]], 32); M.mat([0.8, 0.74, 0.6], 0.7).lathe([[0.0364, 0.035], [0.0364, 0.105]], 32); M.pop();
  // planter near the camera, for foreground blur
  M.mat([0.4, 0.16, 0.09], 0.85).push().move(1.72, 0.14, 0.5); M.lathe([[0.0001, 0], [0.12, 0], [0.17, 0.36], [0.185, 0.36], [0.185, 0.41], [0.16, 0.41], [0.155, 0.37], [0.0001, 0.37]], 26); M.pop(); leaves(M, R, 1.7, 0.92, 0.5, 0.33, 0.42, 420, 0.085, gr);
  return { mesh: M, emitters: E };
}

function buildCar() { // one car, nose towards -z, centred on x and z
  const M = new Mesh(), seg = 16, ring = (z, w, y0, y1, r) => { const P = []; for (let k = 0; k < seg; k++) { const a = (k + 0.5) / seg * 6.283185, c = Math.cos(a), s = Math.sin(a), e = 0.42, sx = Math.sign(c) * Math.pow(Math.abs(c), e * r), sy = Math.sign(s) * Math.pow(Math.abs(s), e * r); P.push([sx * w / 2, (y0 + y1) / 2 + sy * (y1 - y0) / 2, z]); } return P; };
  const loft = (S) => { const base = M.n, N = S.length; const nrm = (i, k) => { const a = S[Math.min(i + 1, N - 1)][k], b = S[Math.max(i - 1, 0)][k], c = S[i][(k + 1) % seg], d = S[i][(k + seg - 1) % seg], u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(q => -q / l); }; S.forEach((r, i) => r.forEach((p, k) => M.vert(p, nrm(i, k)))); for (let i = 0; i < N - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * seg + k, b = base + i * seg + (k + 1) % seg; M.i.push(a, a + seg, b + seg, a, b + seg, b); } for (const e of [0, N - 1]) { const c = M.vert([0, S[e].reduce((s, p) => s + p[1], 0) / seg, S[e][0][2]], [0, 0, e ? 1 : -1]); for (let k = 0; k < seg; k++) M.i.push(c, base + e * seg + k, base + e * seg + (k + 1) % seg); } };
  M.mat([1, 1, 1], 0.28, 0.35, 0, TYPE.paint); loft([[-2.15, 1.5, 0.35, 0.62], [-2.05, 1.68, 0.28, 0.72], [-1.5, 1.78, 0.25, 0.84], [-0.8, 1.8, 0.25, 0.92], [0.6, 1.8, 0.25, 0.95], [1.5, 1.78, 0.26, 0.95], [2, 1.7, 0.3, 0.92], [2.12, 1.55, 0.38, 0.84]].map(q => ring(q[0], q[1], q[2], q[3], 1)));
  M.mat([0.015, 0.018, 0.022], 0.05, 0, 0, TYPE.lens); loft([[-0.95, 1.5, 0.82, 0.92], [-0.35, 1.45, 0.82, 1.32], [0.2, 1.42, 0.82, 1.42], [0.9, 1.4, 0.82, 1.39], [1.65, 1.42, 0.82, 0.98]].map(q => ring(q[0], q[1], q[2], q[3], 1.1)));
  M.mat([1, 1, 1], 0.28, 0.35, 0, TYPE.paint); loft([[-0.25, 1.1, 1.31, 1.36], [0.2, 1.2, 1.36, 1.44], [0.85, 1.18, 1.35, 1.42], [1.05, 1.1, 1.29, 1.35]].map(q => ring(q[0], q[1], q[2], q[3], 1.2)));
  for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.32]) { M.push().move(x, 0.32, z).rotZ(x > 0 ? -Math.PI / 2 : Math.PI / 2); M.mat([0.02, 0.02, 0.02], 0.85).lathe([[0.32, -0.1], [0.32, 0.08], [0.29, 0.11], [0.21, 0.11]], 22); M.mat([0.6, 0.6, 0.62], 0.25, 1).lathe([[0.21, 0.11], [0.19, 0.07], [0.05, 0.09], [0.0001, 0.1]], 14); M.pop(); }
  M.mat([1, 0.94, 0.82], 0.4, 0, 40, TYPE.glow); for (const x of [-0.6, 0.6]) M.rbox(x, 0.61, -2.13, 0.3, 0.12, 0.14, 0.05, 3);
  M.mat([1, 0.05, 0.03], 0.4, 0, 11, TYPE.glow); for (const x of [-0.62, 0.62]) M.rbox(x, 0.74, 2.1, 0.36, 0.1, 0.12, 0.045, 3);
  return M;
}

function buildChart() { // a lens test bay: wall chart, depth posts, point lights
  const M = new Mesh(), E = [];
  M.mat([0.5, 0.5, 0.5], 0.9, 0, 0, TYPE.chart).quad([-9, -3.4, -5], [9, -3.4, -5], [9, 6.6, -5], [-9, 6.6, -5]);
  M.mat([0.05, 0.05, 0.055], 0.5).quad([-9, 0, 6], [9, 0, 6], [9, 0, -5], [-9, 0, -5]);
  const cols = [[0.75, 0.09, 0.07], [0.8, 0.42, 0.05], [0.75, 0.68, 0.1], [0.12, 0.5, 0.16], [0.06, 0.32, 0.6], [0.35, 0.12, 0.5], [0.7, 0.7, 0.7]];
  cols.forEach((c, k) => { const z = 0.9 - k * 0.78, x = -0.62 + k * 0.24; M.push().move(x, 0, z); M.mat([0.6, 0.6, 0.6], 0.3, 1).lathe([[0.09, 0], [0.09, 0.012], [0.008, 0.02], [0.008, 1.18]], 16); M.mat(c, 0.28).ball(0, 1.26, 0, 0.085, 26); M.pop(); });
  for (let j = 0; j < 7; j++) for (let i = 0; i < 11; i++) { const x = (i - 5) * 0.82, y = 1.6 + (j - 3) * 0.82; M.mat([1, 0.97, 0.92], 0.5, 0, 34, TYPE.glow).ball(x, y, -4.97, 0.013, 8); E.push([x, y, -4.95, 0.016, 150, 142, 130, (i === 8 && j === 5) ? 1 : 0]); }
  return { mesh: M, emitters: E };
}
