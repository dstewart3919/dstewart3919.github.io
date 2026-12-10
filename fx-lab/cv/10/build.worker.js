const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };

// ../src_cv/cv/10/fields.js
var G = new Float64Array(3);
function fieldProject(shape, x, y, z, sx = x, sy = y, sz = z, maxSlide = Infinity) {
  const g = G;
  let px = sx, py = sy, pz = sz;
  let nx = 0, ny = 1, nz = 0;
  let prev = Infinity;
  for (let it = 0; it < 8; it++) {
    for (let k2 = 0; k2 < 24; k2++) {
      const f = shape.field(px, py, pz, g);
      const gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
      if (!(gg > 1e-14)) {
        px += 1e-3, py += 7e-4, pz += 5e-4;
        continue;
      }
      if (Math.abs(f) < 1e-8) break;
      let s = f / gg;
      const len2 = Math.abs(s) * Math.sqrt(gg);
      if (len2 > 0.15) s *= 0.15 / len2;
      px -= s * g[0], py -= s * g[1], pz -= s * g[2];
    }
    const gl = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1;
    nx = g[0] / gl, ny = g[1] / gl, nz = g[2] / gl;
    const rx = x - px, ry = y - py, rz = z - pz;
    const k = rx * nx + ry * ny + rz * nz;
    let tx = rx - nx * k, ty = ry - ny * k, tz = rz - nz * k;
    const tl = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (tl < 1e-7 || it === 7) break;
    const damp = (tl > prev ? 0.5 : 1) * Math.min(1, maxSlide / tl);
    prev = tl;
    px += tx * damp, py += ty * damp, pz += tz * damp;
  }
  return [px, py, pz, nx, ny, nz];
}
var H = (a, b, c) => {
  const l = Math.hypot(a, b, c);
  a /= l, b /= l, c /= l;
  return [1 - 2 * a * a, -2 * a * b, -2 * a * c, -2 * b * a, 1 - 2 * b * b, -2 * b * c, -2 * c * a, -2 * c * b, 1 - 2 * c * c];
};
var RY = (t) => [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)];
var pillow = {
  a: 0.86,
  b: 0.52,
  bounds: [0.86, 0.52, 0.86],
  // Measured on the mesh.
  area: 9.43,
  symmetries: {
    none: [],
    mirror: [H(1, 0, 0)],
    "2 planes": [H(1, 0, 0), H(0, 0, 1)],
    "3 planes": [H(1, 0, 0), H(0, 1, 0), H(0, 0, 1)],
    "4-fold": [H(1, 0, 0), H(1, 0, 1)],
    "8-fold": [H(1, 0, 0), H(1, 0, 1), H(0, 1, 0)]
  },
  // (G − 1)·min(a, b): G is a gauge whose unit ball holds the ball of radius min(a, b), so this is 1-Lipschitz.
  field(x, y, z, g) {
    const { a, b } = this;
    const m = Math.min(a, b);
    const X = Math.abs(x) / a, Y = Math.abs(y) / b, Z = Math.abs(z) / a;
    const X2 = X * X, Z22 = Z * Z;
    const X5 = X2 * X2 * X, Z5 = Z22 * Z22 * Z;
    const u = X5 * X + Z5 * Z;
    const us = Math.sqrt(u);
    const w = us + Y * Y * Y;
    if (!(w > 1e-300)) {
      g[0] = g[1] = g[2] = 0;
      return -m;
    }
    const Gv = Math.cbrt(w);
    const c = Gv / w * m;
    const cu = us > 1e-150 ? c / us : 0;
    g[0] = cu * X5 * Math.sign(x) / a;
    g[1] = c * Y * Y * Math.sign(y) / b;
    g[2] = cu * Z5 * Math.sign(z) / a;
    return (Gv - 1) * m;
  },
  sdf(x, y, z) {
    return this.field(x, y, z, G);
  },
  project(x, y, z) {
    return fieldProject(this, x, y, z);
  }
};
var twist = {
  R: 0.66,
  t: 0.3,
  rr: 0.06,
  bounds: [1.08, 0.42, 1.08],
  area: 9.07,
  symmetries: { none: [], "2-fold": [[1, 0, 0, 0, -1, 0, 0, 0, -1]] },
  // The section's distance, mirror symmetric about the a axis (iq's equilateral triangle, half side t).
  sec(a, b) {
    const k = Math.sqrt(3), t = this.t;
    let px = Math.abs(b) - t;
    let py = a + t / k;
    if (px + k * py > 0) {
      const qx = (px - k * py) / 2;
      py = (-k * px - py) / 2;
      px = qx;
    }
    px -= Math.max(-2 * t, Math.min(0, px));
    return -Math.sqrt(px * px + py * py) * Math.sign(py) - this.rr;
  },
  field(x, y, z, g) {
    const rho = Math.sqrt(x * x + z * z) || 1e-9;
    const th = Math.atan2(z, x) / 3;
    const c = Math.cos(th), sn = Math.sin(th);
    const s = rho - this.R;
    const a = s * c + y * sn, b = -s * sn + y * c;
    const e = 1e-5;
    const f = this.sec(a, b);
    const ga = (this.sec(a + e, b) - this.sec(a - e, b)) / (2 * e);
    const gb = (this.sec(a, b + e) - this.sec(a, b - e)) / (2 * e);
    const gs = ga * c - gb * sn, gy = ga * sn + gb * c;
    const gt = (ga * b - gb * a) / 3 / (rho * rho);
    g[0] = gs * x / rho - gt * z;
    g[1] = gy;
    g[2] = gs * z / rho + gt * x;
    return f;
  },
  // The twist stretches the field away from the axis: divide by its local slope, with a margin.
  sdf(x, y, z) {
    const f = this.field(x, y, z, G);
    return f / (1.1 * Math.max(1, Math.sqrt(G[0] * G[0] + G[1] * G[1] + G[2] * G[2])));
  },
  project(x, y, z) {
    return fieldProject(this, x, y, z);
  }
};
var blob = {
  // Grids are laid by rays from here (radialPoint): every lobe is in plain view of it.
  radial: [0, 0.02, 0],
  balls: [
    [0, -0.18, 0, 0.55],
    [0.36, 0.36, 0.06, 0.37],
    [-0.5, 0.06, 0.16, 0.31],
    [0.06, -0.22, -0.52, 0.34],
    [-0.2, 0.56, -0.2, 0.24]
  ].map((b) => b.map((v) => v * 1.12)),
  k: 0.13,
  bounds: [0.95, 0.94, 1],
  area: 8.06,
  symmetries: { none: [] },
  field(x, y, z, g) {
    const k = this.k, B = this.flat ??= this.balls.flat(), n = this.balls.length;
    const ds = this._d ??= new Float64Array(n * 4);
    let sum = 0, gx = 0, gy = 0, gz = 0, dmin = Infinity;
    for (let i = 0; i < n; i++) {
      const dx = x - B[i * 4], dy = y - B[i * 4 + 1], dz = z - B[i * 4 + 2];
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
      const d = l - B[i * 4 + 3];
      ds[i * 4] = d;
      ds[i * 4 + 1] = dx / l, ds[i * 4 + 2] = dy / l, ds[i * 4 + 3] = dz / l;
      if (d < dmin) dmin = d;
    }
    for (let i = 0; i < n; i++) {
      const e = (dmin - ds[i * 4]) / k;
      if (e < -18) continue;
      const w = Math.exp(e);
      sum += w;
      gx += w * ds[i * 4 + 1], gy += w * ds[i * 4 + 2], gz += w * ds[i * 4 + 3];
    }
    g[0] = gx / sum, g[1] = gy / sum, g[2] = gz / sum;
    return dmin - k * Math.log(sum);
  },
  sdf(x, y, z) {
    return this.field(x, y, z, G);
  },
  project(x, y, z) {
    return fieldProject(this, x, y, z);
  }
};
function torusKnot({ p, q, M = 2, hz, tube, scale: scale2, samples, period, ring, ringMin, symmetries }) {
  const A = q - p, B = p;
  const k = {
    hz,
    tube,
    scale: scale2,
    samples,
    // The tube grid's length count is a multiple of this, so the rotations map it onto itself.
    period,
    // Its count round the tube is a multiple of ring, at least ringMin.
    ring,
    ringMin,
    _c: [0, 0, 0],
    _d1: [0, 0, 0],
    _d2: [0, 0, 0],
    symmetries,
    get r() {
      return this.tube * this.scale;
    },
    get bounds() {
      return [(1 + M + this.tube) * this.scale, (this.hz + this.tube) * this.scale, (1 + M + this.tube) * this.scale];
    },
    area: 0,
    // Point, first and second derivative at t.
    curve(t, o, d1, d2) {
      const S = this.scale, hz2 = this.hz;
      const ca = Math.cos(A * t), sa = Math.sin(A * t), cb = Math.cos(B * t), sb = Math.sin(B * t), cq = Math.cos(q * t), sq = Math.sin(q * t);
      o[0] = (sa + M * sb) * S, o[1] = -hz2 * sq * S, o[2] = (ca - M * cb) * S;
      if (d1) d1[0] = (A * ca + M * B * cb) * S, d1[1] = -q * hz2 * cq * S, d1[2] = (-A * sa + M * B * sb) * S;
      if (d2) d2[0] = (-A * A * sa - M * B * B * sb) * S, d2[1] = q * q * hz2 * sq * S, d2[2] = (-A * A * ca + M * B * B * cb) * S;
      return o;
    },
    init() {
      if (this.pts) return;
      const N = this.samples;
      this.pts = new Float64Array(N * 3);
      const o = [0, 0, 0];
      for (let i = 0; i < N; i++) this.pts.set(this.curve(i / N * 2 * Math.PI, o), i * 3);
      let len2 = 0;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N * 3;
        len2 += Math.hypot(this.pts[j] - this.pts[i * 3], this.pts[j + 1] - this.pts[i * 3 + 1], this.pts[j + 2] - this.pts[i * 3 + 2]);
      }
      this.length = len2;
      this.gap = 0.55 * len2 / N;
    },
    // Cells near the tube list the samples that can be nearest to any point in them (within the centre's nearest
    // distance plus a cell diagonal); the others keep a distance bound.
    buildGrid() {
      const N = this.samples, P = this.pts;
      const c = this.cell = 0.04;
      const hd = c * 0.87;
      this.gmin = this.bounds.map((b) => -b - 0.08);
      const d = this.gdim = this.bounds.map((b) => Math.ceil((2 * b + 0.16) / c));
      const cells = d[0] * d[1] * d[2];
      const start = new Uint32Array(cells + 1);
      const bound = this.bound = new Float32Array(cells);
      const lists = [];
      const dd = new Float64Array(N);
      for (let k2 = 0, ci = 0; k2 < d[2]; k2++)
        for (let j = 0; j < d[1]; j++)
          for (let i = 0; i < d[0]; i++, ci++) {
            const x = this.gmin[0] + (i + 0.5) * c, y = this.gmin[1] + (j + 0.5) * c, z = this.gmin[2] + (k2 + 0.5) * c;
            let m = Infinity;
            for (let s = 0; s < N; s++) {
              const ex = P[s * 3] - x, ey = P[s * 3 + 1] - y, ez = P[s * 3 + 2] - z;
              dd[s] = ex * ex + ey * ey + ez * ez;
              if (dd[s] < m) m = dd[s];
            }
            m = Math.sqrt(m);
            bound[ci] = m - hd - this.gap;
            if (m - hd > this.r + 0.06) continue;
            const lim = (m + 2 * hd) ** 2;
            const l = [];
            for (let s = 0; s < N; s++) if (dd[s] <= lim) l.push(s);
            lists[ci] = l;
            start[ci + 1] = l.length;
          }
      for (let ci = 0; ci < cells; ci++) start[ci + 1] += start[ci];
      this.list = new Uint16Array(start[cells]);
      lists.forEach((l, ci) => l && this.list.set(l, start[ci]));
      this.grid = start;
    },
    // Nearest sample (−1 outside the cells near the tube, with a bound on the curve's distance in this.d2 instead);
    // its squared distance in this.d2.
    nearest(x, y, z) {
      if (!this.grid) this.buildGrid();
      const c = this.cell, m = this.gmin, d = this.gdim;
      const i = Math.floor((x - m[0]) / c), j = Math.floor((y - m[1]) / c), k2 = Math.floor((z - m[2]) / c);
      this.d2 = 0;
      if (i < 0 || j < 0 || k2 < 0 || i >= d[0] || j >= d[1] || k2 >= d[2]) return -1;
      const ci = i + d[0] * (j + d[1] * k2);
      const S = this.grid, L = this.list, P = this.pts;
      if (S[ci] === S[ci + 1]) return this.d2 = Math.max(0, this.bound[ci]) ** 2, -1;
      let best = -1, bd = Infinity;
      for (let e = S[ci]; e < S[ci + 1]; e++) {
        const s = L[e];
        const dx = P[s * 3] - x, dy = P[s * 3 + 1] - y, dz = P[s * 3 + 2] - z;
        const q2 = dx * dx + dy * dy + dz * dz;
        if (q2 < bd) bd = q2, best = s;
      }
      this.d2 = bd;
      return best;
    },
    sdf(x, y, z) {
      const i = this.nearest(x, y, z);
      if (i < 0) {
        if (this.d2 === 0) return Math.sqrt(this.bruteNearest(x, y, z, 6)) - 6 * this.gap - this.r;
        return Math.sqrt(this.d2) - this.r;
      }
      const d = Math.sqrt(this.d2);
      return d < this.r ? d - this.r : Math.max(0, d - this.gap - this.r);
    },
    // Nearest sample by brute force: its squared distance, and the index in this.far.
    bruteNearest(x, y, z, every = 1) {
      const P = this.pts;
      let bd = Infinity;
      for (let s = 0; s < this.samples; s += every) {
        const dd = (P[s * 3] - x) ** 2 + (P[s * 3 + 1] - y) ** 2 + (P[s * 3 + 2] - z) ** 2;
        if (dd < bd) bd = dd, this.far = s;
      }
      return bd;
    },
    closest(x, y, z) {
      let i = this.nearest(x, y, z);
      let dt = 2 * Math.PI / this.samples;
      let its = 5;
      if (i < 0) this.bruteNearest(x, y, z, 4), i = this.far, dt *= 4, its = 12;
      let t = i / this.samples * 2 * Math.PI;
      const c = this._c, d1 = this._d1, d2 = this._d2;
      for (let it = 0; it < its; it++) {
        this.curve(t, c, d1, d2);
        const ex = c[0] - x, ey = c[1] - y, ez = c[2] - z;
        const f = d1[0] * ex + d1[1] * ey + d1[2] * ez;
        const fp = d2[0] * ex + d2[1] * ey + d2[2] * ez + d1[0] * d1[0] + d1[1] * d1[1] + d1[2] * d1[2];
        const st = Math.max(-dt, Math.min(dt, f / (fp > 1e-9 ? fp : 1e-9)));
        t -= st;
        if (Math.abs(st) < 1e-9) break;
      }
      return this.curve(t, c);
    },
    // Closest point on the tube: c + r · (p − c) / |p − c|.
    project(x, y, z) {
      const c = this.closest(x, y, z);
      let dx = x - c[0], dy = y - c[1], dz = z - c[2];
      let l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l < 1e-9) dx = 0, dy = 1, dz = 0, l = 1;
      const nx = dx / l, ny = dy / l, nz = dz / l, r = this.r;
      return [c[0] + nx * r, c[1] + ny * r, c[2] + nz * r, nx, ny, nz];
    }
  };
  k.init();
  k.area = 2 * Math.PI * k.r * k.length;
  return k;
}
var Z2 = [-1, 0, 0, 0, -1, 0, 0, 0, 1];
var knot = torusKnot({ p: 2, q: 3, hz: 1.5, tube: 0.58, scale: 1 / 3.55, samples: 360, period: 6, ring: 2, ringMin: 6, symmetries: { none: [], "2-fold": [Z2], "3-fold": [RY(2 * Math.PI / 3)], "6-fold": [RY(2 * Math.PI / 3), Z2] } });
var knot25 = torusKnot({ p: 2, q: 5, M: 2.5, hz: 1.5, tube: 0.5, scale: 1 / 4, samples: 600, period: 10, ring: 10, ringMin: 10, symmetries: { none: [], "2-fold": [Z2], "5-fold": [RY(2 * Math.PI / 5)], "10-fold": [RY(2 * Math.PI / 5), Z2] } });
var SUZ_N = 96;
var SUZ_EXTENT = 1.12;
function halfToFloat(u) {
  const s = u & 32768 ? -1 : 1, e = u >> 10 & 31, m = u & 1023;
  if (e === 0) return s * m * 5960464477539063e-23;
  if (e === 31) return s * 1e3;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}
function loadSuzanneBin() {
  const url = new URL("../assets/suzanne-sdf-96.bin", __cvBase("10"));
  let buffer;
  if (typeof XMLHttpRequest !== "undefined") {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url.href, false);
    xhr.responseType = "arraybuffer";
    xhr.send();
    if (xhr.status !== 200 && xhr.status !== 0) throw new Error(`suzanne-sdf-96.bin: ${xhr.status}`);
    buffer = xhr.response;
  } else {
    const b = globalThis.process.getBuiltinModule("node:fs").readFileSync(url);
    buffer = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  }
  return Float32Array.from(new Uint16Array(buffer), halfToFloat);
}
function maxFilter(A, N, stride, r) {
  const out = new Float32Array(A.length);
  for (let idx = 0; idx < A.length; idx++) {
    const g = Math.floor(idx / stride) % N;
    let m = -Infinity;
    for (let d = Math.max(-r, -g); d <= Math.min(r, N - 1 - g); d++) m = Math.max(m, A[idx + d * stride]);
    out[idx] = m;
  }
  return out;
}
function blur3(A, N, sigma) {
  const R = Math.ceil(sigma * 3), kern = [];
  for (let x = -R; x <= R; x++) kern.push(Math.exp(-(x * x) / (2 * sigma * sigma)));
  let a = Float32Array.from(A), b = new Float32Array(A.length);
  for (const stride of [1, N, N * N]) {
    for (let idx = 0; idx < a.length; idx++) {
      const g = Math.floor(idx / stride) % N;
      let sum = 0, ws = 0;
      for (let x = Math.max(-R, -g); x <= Math.min(R, N - 1 - g); x++) {
        sum += a[idx + x * stride] * kern[x + R];
        ws += kern[x + R];
      }
      b[idx] = sum / ws;
    }
    [a, b] = [b, a];
  }
  return a;
}
function bspline(t, w, dw) {
  const t2 = t * t, t3 = t2 * t, u = 1 - t;
  w[0] = u * u * u / 6;
  w[1] = (3 * t3 - 6 * t2 + 4) / 6;
  w[2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
  w[3] = t3 / 6;
  dw[0] = -0.5 * u * u;
  dw[1] = 1.5 * t2 - 2 * t;
  dw[2] = -1.5 * t2 + t + 0.5;
  dw[3] = 0.5 * t2;
}
var _wx = [0, 0, 0, 0];
var _wy = [0, 0, 0, 0];
var _wz = [0, 0, 0, 0];
var _dx = [0, 0, 0, 0];
var _dy = [0, 0, 0, 0];
var _dz = [0, 0, 0, 0];
var suzanne = {
  minHalf: 0.062,
  puff: 6e-3,
  // Measured on the grid.
  bounds: [1, 0.72, 0.62],
  area: 5.41,
  symmetries: { none: [], mirror: [H(1, 0, 0)] },
  // Interlace grids are cast out along rays from here, so they don't bunch into her hollows.
  radial: [0, 0, 0],
  // Interlace and panels still stretch over her ears and snout: randomize leaves these out.
  // She keeps her face to the viewer, swaying rather than turning.
  faced: true,
  avoid: ["knotwork", "arabesque", "girih", "guilloche"],
  grid: null,
  scale: 1,
  build() {
    if (this.grid) return;
    const F = loadSuzanneBin(), N = SUZ_N, vox = 2 * SUZ_EXTENT / N;
    const D = F.map((v) => Math.max(-v, 0));
    const r = Math.round(0.1 / vox);
    const M = maxFilter(maxFilter(maxFilter(D, N, 1, r), N, N, r), N, N * N, r);
    const O = blur3(M.map((m) => Math.max(0, this.minHalf - m)), N, 1.5);
    this.adopt(F.map((v, i) => v - O[i] - this.puff));
  },
  // The grid, and its steepest difference, which bounds the spline's slope: dividing by it keeps the field ≤ the distance.
  adopt(grid) {
    const N = SUZ_N, vox = 2 * SUZ_EXTENT / N;
    let L = 0;
    for (let k = 0; k < N - 1; k++)
      for (let j = 0; j < N - 1; j++)
        for (let i = 0, o = N * (j + N * k); i < N - 1; i++, o++) {
          const g0 = grid[o];
          L = Math.max(L, Math.hypot(grid[o + 1] - g0, grid[o + N] - g0, grid[o + N * N] - g0));
        }
    this.grid = grid;
    this.scale = vox / L;
  },
  field(x, y, z, g) {
    if (!this.grid) this.build();
    const N = SUZ_N, E = SUZ_EXTENT, inv = N / (2 * E), Gd = this.grid;
    const lim = E * (1 - 1.5 / N);
    const cx = Math.max(-lim, Math.min(lim, x)), cy = Math.max(-lim, Math.min(lim, y)), cz = Math.max(-lim, Math.min(lim, z));
    const ox = x - cx, oy = y - cy, oz = z - cz;
    const out = Math.sqrt(ox * ox + oy * oy + oz * oz);
    const gx = (cx + E) * inv - 0.5, gy = (cy + E) * inv - 0.5, gz = (cz + E) * inv - 0.5;
    const ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz);
    bspline(gx - ix, _wx, _dx);
    bspline(gy - iy, _wy, _dy);
    bspline(gz - iz, _wz, _dz);
    let v = 0, vx = 0, vy = 0, vz = 0;
    for (let c = 0; c < 4; c++) {
      const k = Math.min(N - 1, Math.max(0, iz - 1 + c));
      for (let b = 0; b < 4; b++) {
        const j = Math.min(N - 1, Math.max(0, iy - 1 + b)), o = N * (j + N * k);
        for (let a = 0; a < 4; a++) {
          const f = Gd[o + Math.min(N - 1, Math.max(0, ix - 1 + a))];
          v += _wx[a] * _wy[b] * _wz[c] * f;
          vx += _dx[a] * _wy[b] * _wz[c] * f;
          vy += _wx[a] * _dy[b] * _wz[c] * f;
          vz += _wx[a] * _wy[b] * _dz[c] * f;
        }
      }
    }
    const s = this.scale;
    if (out > 0) {
      g[0] = ox / out, g[1] = oy / out, g[2] = oz / out;
      return v * s + out;
    }
    g[0] = vx * inv * s, g[1] = vy * inv * s, g[2] = vz * inv * s;
    return v * s;
  },
  sdf(x, y, z) {
    return this.field(x, y, z, G);
  },
  project(x, y, z) {
    return fieldProject(this, x, y, z);
  }
};
var GY_E = [
  [0, 1 / Math.SQRT2, -1 / Math.SQRT2],
  [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)],
  [2 / Math.sqrt(6), -1 / Math.sqrt(6), -1 / Math.sqrt(6)]
];
var gyroid = {
  k: 3.9,
  t: 0.09,
  ball: 0.92,
  round: 0.05,
  bounds: [0.92, 0.92, 0.92],
  // Measured on the mesh.
  area: 13.14,
  // Mostly air: random surface points are drawn from this near it, culled by the sdf before projecting.
  sparse: 0.1,
  symmetries: { none: [], "2-fold": [[1, 0, 0, 0, -1, 0, 0, 0, -1]], "3-fold": [RY(2 * Math.PI / 3)], "6-fold": [RY(2 * Math.PI / 3), [1, 0, 0, 0, -1, 0, 0, 0, -1]] },
  // The sheet's signed offset from the mid surface, G / |∇G|, and its gradient in g.
  mid(x, y, z, g) {
    const k = this.k, E = GY_E, c = Math.PI / 4;
    const X = c + k * (E[0][0] * x + E[1][0] * y + E[2][0] * z);
    const Y = c + k * (E[0][1] * x + E[1][1] * y + E[2][1] * z);
    const Z = c + k * (E[0][2] * x + E[1][2] * y + E[2][2] * z);
    const sx = Math.sin(X), cx = Math.cos(X), sy = Math.sin(Y), cy = Math.cos(Y), sz = Math.sin(Z), cz = Math.cos(Z);
    const G0 = sx * cy + sy * cz + sz * cx;
    const dx = cx * cy - sx * sz, dy = cy * cz - sx * sy, dz = cz * cx - sy * sz;
    const L2 = dx * dx + dy * dy + dz * dz + 1e-12, L = Math.sqrt(L2);
    const hx = (-sx * cy - cx * sz) * dx - cx * sy * dy - sx * cz * dz;
    const hy = -cx * sy * dx + (-sx * cy - sy * cz) * dy - cy * sz * dz;
    const hz = -sx * cz * dx - cy * sz * dy + (-sy * cz - sz * cx) * dz;
    const a = G0 / (L * L2);
    const ux = dx / L - a * hx, uy = dy / L - a * hy, uz = dz / L - a * hz;
    g[0] = E[0][0] * ux + E[0][1] * uy + E[0][2] * uz;
    g[1] = E[1][0] * ux + E[1][1] * uy + E[1][2] * uz;
    g[2] = E[2][0] * ux + E[2][1] * uy + E[2][2] * uz;
    return G0 / (k * L);
  },
  // Sheet ∩ ball, the corners rounded (hg_sdf's fOpIntersectionRound); t: the half thickness.
  sheet(x, y, z, g, t) {
    const f = this.mid(x, y, z, g);
    const sg = f < 0 ? -1 : 1;
    const s = f * sg - t;
    const l = Math.sqrt(x * x + y * y + z * z) || 1e-9;
    const b = l - this.ball;
    const rc = Math.min(this.round, t * 0.9);
    if (Math.max(s, b) < -rc) {
      if (s > b) g[0] *= sg, g[1] *= sg, g[2] *= sg;
      else g[0] = x / l, g[1] = y / l, g[2] = z / l;
      return Math.max(s, b);
    }
    const u = Math.max(s + rc, 0), v = Math.max(b + rc, 0), h = Math.sqrt(u * u + v * v);
    g[0] = (u * sg * g[0] + v * x / l) / h;
    g[1] = (u * sg * g[1] + v * y / l) / h;
    g[2] = (u * sg * g[2] + v * z / l) / h;
    return h - rc;
  },
  field(x, y, z, g) {
    return this.sheet(x, y, z, g, this.t);
  },
  // Away from the sheet G / |∇G| stretches: divide by its local slope, with a margin.
  sdf(x, y, z) {
    const f = this.field(x, y, z, G);
    return f / (1.1 * Math.max(1, Math.sqrt(G[0] * G[0] + G[1] * G[1] + G[2] * G[2])));
  },
  // Far from the sheet G / |∇G| can mislead (along the tunnel's axis its gradient runs along the axis): when the
  // landing misses, start from the nearest of a cloud of surface points instead.
  project(x, y, z) {
    const q = fieldProject(this, x, y, z);
    if (Math.abs(this.field(q[0], q[1], q[2], G)) < 1e-6) return q;
    const s = this.nearestSample(x, y, z);
    return fieldProject(this, x, y, z, s[0], s[1], s[2], 0.03);
  },
  nearestSample(x, y, z) {
    const C = 0.1, n = Math.ceil((2 * this.ball + 0.4) / C), o = -this.ball - 0.2;
    if (!this.cloud) {
      this.cloud = /* @__PURE__ */ new Map();
      const step = 0.035;
      for (let a = -this.ball; a <= this.ball; a += step)
        for (let b = -this.ball; b <= this.ball; b += step)
          for (let c = -this.ball; c <= this.ball; c += step) {
            if (Math.abs(this.field(a, b, c, G)) > step) continue;
            const q = fieldProject(this, a, b, c);
            if (Math.abs(this.field(q[0], q[1], q[2], G)) > 1e-6) continue;
            const k2 = Math.floor((q[0] - o) / C) + n * (Math.floor((q[1] - o) / C) + n * Math.floor((q[2] - o) / C));
            (this.cloud.get(k2) ?? this.cloud.set(k2, []).get(k2)).push(q);
          }
    }
    const i = Math.floor((x - o) / C), j = Math.floor((y - o) / C), k = Math.floor((z - o) / C);
    let best = null, bd = Infinity;
    for (let r = 1; r <= n && (!best || Math.sqrt(bd) > (r - 1) * C); r++)
      for (let a = i - r; a <= i + r; a++)
        for (let b = j - r; b <= j + r; b++)
          for (let c = k - r; c <= k + r; c++) {
            if (Math.max(Math.abs(a - i), Math.abs(b - j), Math.abs(c - k)) !== r && r > 1) continue;
            for (const q of this.cloud.get(a + n * (b + n * c)) ?? []) {
              const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2;
              if (d < bd) bd = d, best = q;
            }
          }
    return best ?? [x, y, z];
  },
  // A thicker sheet in the gyroid's own axes (x, y, z → the frame GY_E), so a coarse grid over it is mapped onto
  // itself by the symmetries; its points go back with toShape.
  framed(t) {
    const self2 = this, E = GY_E, g3 = new Float64Array(3);
    const toShape = (a, b, c) => [E[0][0] * a + E[0][1] * b + E[0][2] * c, E[1][0] * a + E[1][1] * b + E[1][2] * c, E[2][0] * a + E[2][1] * b + E[2][2] * c];
    return {
      bounds: this.bounds,
      toShape,
      field(a, b, c, g) {
        const [x, y, z] = toShape(a, b, c);
        const f = self2.sheet(x, y, z, g3, t);
        for (let i = 0; i < 3; i++) g[i] = E[0][i] * g3[0] + E[1][i] * g3[1] + E[2][i] * g3[2];
        return f;
      },
      sdf(a, b, c) {
        const [x, y, z] = toShape(a, b, c);
        return self2.sheet(x, y, z, g3, t) / (1.1 * Math.max(1, Math.hypot(g3[0], g3[1], g3[2])));
      },
      project(a, b, c) {
        return fieldProject(this, a, b, c);
      }
    };
  }
};
var PHI = (1 + Math.sqrt(5)) / 2;
var dodeca = (() => {
  const N = [];
  for (const s1 of [1, -1])
    for (const s2 of [1, -1]) {
      const l = Math.hypot(1, PHI);
      N.push([0, s1 / l, s2 * PHI / l], [s1 / l, s2 * PHI / l, 0], [s2 * PHI / l, 0, s1 / l]);
    }
  const dot7 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const adj = (i, j) => i !== j && dot7(N[i], N[j]) > 0.4;
  const solve3 = (a, b, c, h) => {
    const cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const bc = cr(b, c), ca = cr(c, a), ab = cr(a, b), det = dot7(a, bc);
    return [0, 1, 2].map((k) => h * (bc[k] + ca[k] + ab[k]) / det);
  };
  const V = [], VF = [];
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++)
      for (let k = j + 1; k < 12; k++)
        if (adj(i, j) && adj(j, k) && adj(i, k)) V.push(solve3(N[i], N[j], N[k], 1)), VF.push([i, j, k]);
  const Ed = [];
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++) {
      if (!adj(i, j)) continue;
      const ends = VF.map((f, v) => f.includes(i) && f.includes(j) ? v : -1).filter((v) => v >= 0);
      Ed.push([i, j, ends[0], ends[1]]);
    }
  const H2 = (n) => {
    const l = Math.hypot(n[0], n[1], n[2]);
    const [a, b, c] = n.map((v) => v / l);
    return [1 - 2 * a * a, -2 * a * b, -2 * a * c, -2 * b * a, 1 - 2 * b * b, -2 * b * c, -2 * c * a, -2 * c * b, 1 - 2 * c * c];
  };
  const axes2 = [];
  for (const [i, j] of Ed) {
    const m = [N[i][0] + N[j][0], N[i][1] + N[j][1], N[i][2] + N[j][2]];
    const l = Math.hypot(...m);
    const a = m.map((v) => v / l);
    if (!axes2.some((b) => Math.abs(dot7(a, b)) > 0.999)) axes2.push(a);
  }
  const kaleido = (axis, n) => {
    const l = Math.hypot(...axis);
    const ax = axis.map((v) => v / l);
    const m = axes2.filter((a) => Math.abs(dot7(a, ax)) < 1e-6);
    let best = null, bd = Infinity;
    for (const a of m)
      for (const b of m) {
        const d = Math.abs(Math.acos(Math.min(1, Math.abs(dot7(a, b)))) - Math.PI / n);
        if (a !== b && d < bd) bd = d, best = [H2(a), H2(b)];
      }
    return best;
  };
  return {
    inner: 0.66,
    rr: 0.17,
    normals: N,
    corners: V,
    radial: [0, 0, 0],
    symmetries: {
      none: [],
      mirror: [H2([1, 0, 0])],
      "2 planes": [H2([1, 0, 0]), H2([0, 0, 1])],
      "3 planes": [H2([1, 0, 0]), H2([0, 1, 0]), H2([0, 0, 1])],
      "3-fold": kaleido([1, 1, 1], 3),
      "5-fold": kaleido(N[0], 5),
      pyritohedral: [H2([1, 0, 0]), H2([0, 1, 0]), H2([0, 0, 1]), [0, 0, 1, 1, 0, 0, 0, 1, 0]]
    },
    // Measured on the mesh (Steiner's formula agrees).
    area: 10.96,
    get bounds() {
      const e = Math.max(...V.map((v) => Math.abs(v[0]))) * this.inner + this.rr;
      return [e, e, e];
    },
    // Closest point on the inner solid → c, and the signed distance to it.
    inside(x, y, z, c) {
      const h = this.inner;
      let best = -Infinity, bi = 0, out = 0;
      const dp = this._dp ??= new Float64Array(12);
      for (let i = 0; i < 12; i++) {
        const n = N[i];
        const d = n[0] * x + n[1] * y + n[2] * z - h;
        dp[i] = d;
        if (d > 0) out++;
        if (d > best) best = d, bi = i;
      }
      this._bi = bi;
      if (out <= 1) {
        const n = N[bi];
        c[0] = x - n[0] * best, c[1] = y - n[1] * best, c[2] = z - n[2] * best;
        return best;
      }
      let bd = Infinity;
      for (const [i, j, a, b] of Ed) {
        if (dp[i] <= 0 || dp[j] <= 0) continue;
        const A = V[a], B = V[b];
        const ex = (B[0] - A[0]) * h, ey = (B[1] - A[1]) * h, ez = (B[2] - A[2]) * h;
        const px = x - A[0] * h, py = y - A[1] * h, pz = z - A[2] * h;
        const s = Math.max(0, Math.min(1, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez)));
        const qx = A[0] * h + ex * s, qy = A[1] * h + ey * s, qz = A[2] * h + ez * s;
        const d = (x - qx) ** 2 + (y - qy) ** 2 + (z - qz) ** 2;
        if (d < bd) bd = d, c[0] = qx, c[1] = qy, c[2] = qz;
      }
      for (let i = 0; i < 12; i++) {
        if (dp[i] <= 0) continue;
        const n = N[i];
        const qx = x - n[0] * dp[i], qy = y - n[1] * dp[i], qz = z - n[2] * dp[i];
        let ok = true;
        for (let j = 0; j < 12 && ok; j++) if (j !== i && N[j][0] * qx + N[j][1] * qy + N[j][2] * qz > h + 1e-9) ok = false;
        if (ok && dp[i] * dp[i] < bd) bd = dp[i] * dp[i], c[0] = qx, c[1] = qy, c[2] = qz;
      }
      return Math.sqrt(bd);
    },
    _c: [0, 0, 0],
    field(x, y, z, g) {
      const c = this._c;
      const d = this.inside(x, y, z, c);
      if (d <= 0) {
        const n = N[this._bi];
        g[0] = n[0], g[1] = n[1], g[2] = n[2];
      } else {
        g[0] = (x - c[0]) / d, g[1] = (y - c[1]) / d, g[2] = (z - c[2]) / d;
      }
      return d - this.rr;
    },
    sdf(x, y, z) {
      return this.field(x, y, z, G);
    },
    project(x, y, z) {
      const c = this._c, g = G;
      this.field(x, y, z, g);
      return [c[0] + g[0] * this.rr, c[1] + g[1] * this.rr, c[2] + g[2] * this.rr, g[0], g[1], g[2]];
    }
  };
})();
var icosa = (() => {
  const N = dodeca.corners.map((v) => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  });
  const F = N.length;
  const dot7 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const V = [];
  for (let i = 0; i < F; i++)
    for (let j = i + 1; j < F; j++)
      for (let k = j + 1; k < F; k++) {
        const a = N[i], b = N[j], cc = N[k];
        const bc = cr(b, cc), ca = cr(cc, a), ab = cr(a, b), det = dot7(a, bc);
        if (Math.abs(det) < 1e-9) continue;
        const v = [0, 1, 2].map((m) => (bc[m] + ca[m] + ab[m]) / det);
        if (N.some((n) => dot7(n, v) > 1 + 1e-7)) continue;
        if (!V.some((w) => Math.hypot(w[0] - v[0], w[1] - v[1], w[2] - v[2]) < 1e-6)) V.push(v);
      }
  const onFace = V.map((v) => N.map((n, f) => Math.abs(dot7(n, v) - 1) < 1e-7 ? f : -1).filter((f) => f >= 0));
  const Ed = [];
  for (let i = 0; i < F; i++)
    for (let j = i + 1; j < F; j++) {
      const ends = onFace.map((fs, v) => fs.includes(i) && fs.includes(j) ? v : -1).filter((v) => v >= 0);
      if (ends.length === 2) Ed.push([i, j, ends[0], ends[1]]);
    }
  const base = { ...dodeca };
  delete base._dp;
  return Object.assign(base, {
    // As large as the dodecahedron.
    inner: 0.675,
    rr: 0.153,
    normals: N,
    corners: V,
    // Measured on the mesh.
    area: 10.19,
    inside(x, y, z, cOut) {
      const h = this.inner;
      let best = -Infinity, bi = 0, out = 0;
      const dp = this._dp ??= new Float64Array(F);
      for (let i = 0; i < F; i++) {
        const n = N[i];
        const d = n[0] * x + n[1] * y + n[2] * z - h;
        dp[i] = d;
        if (d > 0) out++;
        if (d > best) best = d, bi = i;
      }
      this._bi = bi;
      if (out <= 1) {
        const n = N[bi];
        cOut[0] = x - n[0] * best, cOut[1] = y - n[1] * best, cOut[2] = z - n[2] * best;
        return best;
      }
      let bd = Infinity;
      for (const [i, j, a, b] of Ed) {
        if (dp[i] <= 0 || dp[j] <= 0) continue;
        const A = V[a], B = V[b];
        const ex = (B[0] - A[0]) * h, ey = (B[1] - A[1]) * h, ez = (B[2] - A[2]) * h;
        const px = x - A[0] * h, py = y - A[1] * h, pz = z - A[2] * h;
        const s = Math.max(0, Math.min(1, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez)));
        const qx = A[0] * h + ex * s, qy = A[1] * h + ey * s, qz = A[2] * h + ez * s;
        const d = (x - qx) ** 2 + (y - qy) ** 2 + (z - qz) ** 2;
        if (d < bd) bd = d, cOut[0] = qx, cOut[1] = qy, cOut[2] = qz;
      }
      for (let i = 0; i < F; i++) {
        if (dp[i] <= 0) continue;
        const n = N[i];
        const qx = x - n[0] * dp[i], qy = y - n[1] * dp[i], qz = z - n[2] * dp[i];
        let ok = true;
        for (let j = 0; j < F && ok; j++) if (j !== i && N[j][0] * qx + N[j][1] * qy + N[j][2] * qz > h + 1e-9) ok = false;
        if (ok && dp[i] * dp[i] < bd) bd = dp[i] * dp[i], cOut[0] = qx, cOut[1] = qy, cOut[2] = qz;
      }
      return Math.sqrt(bd);
    },
    _c: [0, 0, 0],
    field(x, y, z, g) {
      const cc = this._c;
      const d = this.inside(x, y, z, cc);
      if (d <= 0) {
        const n = N[this._bi];
        g[0] = n[0], g[1] = n[1], g[2] = n[2];
      } else {
        g[0] = (x - cc[0]) / d, g[1] = (y - cc[1]) / d, g[2] = (z - cc[2]) / d;
      }
      return d - this.rr;
    }
  }) && Object.defineProperty(base, "bounds", {
    get() {
      const e = Math.max(...V.map((v) => Math.abs(v[0]))) * this.inner + this.rr;
      return [e, e, e];
    }
  });
})();
var lens = (() => {
  const plan = 1, half = 0.34, rr = 0.045;
  const b = plan - rr, s = half - rr;
  const rad = (b * b + s * s) / (2 * s), off = rad - s;
  return {
    rad,
    off,
    tip: b,
    rr,
    bounds: [plan, half, plan],
    // Measured on the mesh.
    area: 7.16,
    radial: [0, 0, 0],
    // Closest point on the inner vesica in the (|y|, ρ) plane → [u, v], and the signed distance.
    vesica(u, v, out) {
      if ((v - b) * off > u * b) {
        const l2 = Math.hypot(u, v - b) || 1e-9;
        out[0] = 0, out[1] = b;
        out[2] = u / l2, out[3] = (v - b) / l2;
        return l2;
      }
      const du = u + off, l = Math.hypot(du, v) || 1e-9;
      out[0] = -off + du / l * rad, out[1] = v / l * rad;
      out[2] = du / l, out[3] = v / l;
      return l - rad;
    },
    // Interlace grids: a direction's latitude sets how far from the rim toward the pole it lands, by arc length along
    // the profile (rim arc, then cap), so cells stay even instead of stretching out to the rim.
    radialMap(p) {
      const l = Math.hypot(p[0], p[1], p[2]) || 1;
      const lat = Math.asin(Math.max(-1, Math.min(1, p[1] / l)));
      const R = rad + rr, psi0 = Math.atan2(off, b);
      const S = rr * psi0 + R * (Math.PI / 2 - psi0);
      const s2 = Math.abs(lat) / (Math.PI / 2) * S;
      let rho, y;
      if (s2 < rr * psi0) rho = b + rr * Math.cos(s2 / rr), y = rr * Math.sin(s2 / rr);
      else {
        const psi = psi0 + (s2 - rr * psi0) / R;
        rho = R * Math.cos(psi), y = -off + R * Math.sin(psi);
      }
      const h = Math.hypot(p[0], p[2]);
      const cx = h > 1e-12 ? p[0] / h : 1, cz = h > 1e-12 ? p[2] / h : 0;
      return [rho * cx, lat < 0 ? -y : y, rho * cz];
    },
    _o: [0, 0, 0, 0],
    field(x, y, z, g) {
      const rho = Math.hypot(x, z), o = this._o;
      const d = this.vesica(Math.abs(y), rho, o);
      const sy = y < 0 ? -1 : 1;
      const cx = rho > 1e-12 ? x / rho : 1, cz = rho > 1e-12 ? z / rho : 0;
      g[0] = o[3] * cx, g[1] = o[2] * sy, g[2] = o[3] * cz;
      return d - rr;
    },
    sdf(x, y, z) {
      return this.field(x, y, z, G);
    },
    project(x, y, z) {
      const rho = Math.hypot(x, z), o = this._o;
      this.vesica(Math.abs(y), rho, o);
      const sy = y < 0 ? -1 : 1;
      const cx = rho > 1e-12 ? x / rho : 1, cz = rho > 1e-12 ? z / rho : 0;
      const u = (o[0] + o[2] * rr) * sy, v = o[1] + o[3] * rr;
      return [v * cx, u, v * cz, o[3] * cx, o[2] * sy, o[3] * cz];
    }
  };
})();
var moebius = {
  R: 0.66,
  w: 0.27,
  rr: 0.075,
  bounds: [1.02, 0.36, 1.02],
  // Measured on the mesh.
  area: 6.49,
  symmetries: { none: [] },
  sec(a, b) {
    const ca = a - Math.max(-this.w, Math.min(this.w, a));
    return Math.sqrt(ca * ca + b * b) - this.rr;
  },
  field(x, y, z, g) {
    const rho = Math.sqrt(x * x + z * z) || 1e-9;
    const th = Math.atan2(z, x) / 2;
    const c = Math.cos(th), sn = Math.sin(th);
    const s = rho - this.R;
    const a = s * c + y * sn, b = -s * sn + y * c;
    const ca = a - Math.max(-this.w, Math.min(this.w, a));
    const l = Math.sqrt(ca * ca + b * b) || 1e-9;
    const ga = ca / l, gb = b / l;
    const gs = ga * c - gb * sn, gy = ga * sn + gb * c;
    const gt = (ga * b - gb * a) / 2 / (rho * rho);
    g[0] = gs * x / rho - gt * z;
    g[1] = gy;
    g[2] = gs * z / rho + gt * x;
    return l - this.rr;
  },
  // The half twist stretches the field away from the axis: divide by its local slope, with a margin.
  sdf(x, y, z) {
    const f = this.field(x, y, z, G);
    return f / (1.1 * Math.max(1, Math.sqrt(G[0] * G[0] + G[1] * G[1] + G[2] * G[2])));
  },
  project(x, y, z) {
    return fieldProject(this, x, y, z);
  }
};

// ../src_cv/cv/10/mesher.js
function finish(shape, pos, index) {
  const nv = pos.length / 3;
  const P = new Float32Array(nv * 3);
  const N = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) {
    const q = shape.project(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
    P.set([q[0], q[1], q[2]], v * 3);
    N.set([q[3], q[4], q[5]], v * 3);
  }
  return { position: P, normal: N, index: index instanceof Uint32Array ? index : new Uint32Array(index) };
}
function surfaceNets(shape, h, relax = 3, quads = false) {
  const SC = 4;
  const nc = shape.bounds.map((b) => Math.ceil((2 * b + 4 * h) / (h * SC)));
  const lo = quads ? nc.map((c) => -c * SC * h / 2) : shape.bounds.map((b) => -b - 2 * h);
  const [nx, ny, nz] = nc.map((c) => c * SC + 1);
  const NXY = nx * ny;
  const F = new Float32Array(NXY * nz).fill(NaN);
  const blocks = [];
  const reach = SC * h * 0.87 + 0.5 * h;
  for (let k = 0; k < nc[2]; k++)
    for (let j = 0; j < nc[1]; j++)
      for (let i = 0; i < nc[0]; i++) {
        const v = shape.sdf(lo[0] + (i + 0.5) * SC * h, lo[1] + (j + 0.5) * SC * h, lo[2] + (k + 0.5) * SC * h);
        if (Math.abs(v) < reach) blocks.push(i, j, k);
      }
  for (let b = 0; b < blocks.length; b += 3) {
    const i0 = blocks[b] * SC, j0 = blocks[b + 1] * SC, k0 = blocks[b + 2] * SC;
    for (let k = k0; k <= k0 + SC; k++)
      for (let j = j0; j <= j0 + SC; j++)
        for (let i = i0; i <= i0 + SC; i++) {
          const o = i + nx * j + NXY * k;
          if (F[o] === F[o]) continue;
          F[o] = shape.sdf(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
        }
  }
  const CX = nx - 1, CXY = (nx - 1) * (ny - 1);
  const cellVert = new Int32Array(CXY * (nz - 1)).fill(-1);
  const P = [];
  const corner = [0, 1, nx, nx + 1, NXY, NXY + 1, NXY + nx, NXY + nx + 1];
  const c8 = new Float64Array(8);
  for (let b = 0; b < blocks.length; b += 3) {
    const i0 = blocks[b] * SC, j0 = blocks[b + 1] * SC, k0 = blocks[b + 2] * SC;
    for (let k = k0; k < k0 + SC; k++)
      for (let j = j0; j < j0 + SC; j++)
        for (let i = i0; i < i0 + SC; i++) {
          const o = i + nx * j + NXY * k;
          let neg = 0, bad = false;
          for (let m = 0; m < 8; m++) {
            const v = F[o + corner[m]];
            if (v !== v) {
              bad = true;
              break;
            }
            c8[m] = v;
            if (v < 0) neg++;
          }
          if (bad || neg === 0 || neg === 8) continue;
          let x = 0, y = 0, z = 0, n = 0;
          for (let m = 0; m < 8; m++)
            for (let bit = 1; bit <= 4; bit <<= 1) {
              if (m & bit || c8[m] < 0 === c8[m | bit] < 0) continue;
              const t = c8[m] / (c8[m] - c8[m | bit]);
              x += (m & 1) + (bit === 1 ? t : 0);
              y += (m >> 1 & 1) + (bit === 2 ? t : 0);
              z += (m >> 2) + (bit === 4 ? t : 0);
              n++;
            }
          cellVert[i + CX * j + CXY * k] = P.length / 3;
          P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
        }
  }
  const T = [];
  const Q = quads ? [] : null;
  const dd = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) [b, d] = [d, b];
    if (Q) return void Q.push([a, b, c, d]);
    if (dd(a, c) <= dd(b, d)) T.push(a, b, c, a, c, d);
    else T.push(a, b, d, b, c, d);
  };
  for (let b = 0; b < blocks.length; b += 3) {
    const i0 = blocks[b] * SC, j0 = blocks[b + 1] * SC, k0 = blocks[b + 2] * SC;
    for (let k = k0; k < k0 + SC; k++)
      for (let j = j0; j < j0 + SC; j++)
        for (let i = i0; i < i0 + SC; i++) {
          if (i < 1 || j < 1 || k < 1) continue;
          const o = i + nx * j + NXY * k;
          const v0 = F[o];
          if (v0 !== v0) continue;
          const c0 = i + CX * j + CXY * k;
          const s0 = v0 < 0;
          const fx = F[o + 1], fy = F[o + nx], fz = F[o + NXY];
          if (fx === fx && fx < 0 !== s0) quad(cellVert[c0 - CX - CXY], cellVert[c0 - CXY], cellVert[c0], cellVert[c0 - CX], !s0);
          if (fy === fy && fy < 0 !== s0) quad(cellVert[c0 - 1 - CXY], cellVert[c0 - 1], cellVert[c0], cellVert[c0 - CXY], !s0);
          if (fz === fz && fz < 0 !== s0) quad(cellVert[c0 - 1 - CX], cellVert[c0 - CX], cellVert[c0], cellVert[c0 - 1], !s0);
        }
  }
  const nv = P.length / 3;
  const sum = new Float64Array(nv * 3);
  const cnt = new Uint32Array(nv);
  for (let r = 0; r < relax; r++) {
    sum.fill(0);
    cnt.fill(0);
    const E = Q ? Q.flat() : T, K = Q ? 4 : 3;
    for (let t = 0; t < E.length; t += K)
      for (let e = 0; e < K; e++) {
        const a = E[t + e], b = E[t + (e + 1) % K];
        sum[a * 3] += P[b * 3], sum[a * 3 + 1] += P[b * 3 + 1], sum[a * 3 + 2] += P[b * 3 + 2], cnt[a]++;
        sum[b * 3] += P[a * 3], sum[b * 3 + 1] += P[a * 3 + 1], sum[b * 3 + 2] += P[a * 3 + 2], cnt[b]++;
      }
    for (let v = 0; v < nv; v++) {
      if (!cnt[v]) continue;
      const q = shape.project(P[v * 3] * 0.5 + sum[v * 3] / cnt[v] * 0.5, P[v * 3 + 1] * 0.5 + sum[v * 3 + 1] / cnt[v] * 0.5, P[v * 3 + 2] * 0.5 + sum[v * 3 + 2] / cnt[v] * 0.5);
      P[v * 3] = q[0], P[v * 3 + 1] = q[1], P[v * 3 + 2] = q[2];
    }
  }
  if (Q) return { pos: P, quads: Q };
  return finish(shape, P, T);
}
function knotMesh(shape, h) {
  const { pos, quads } = knotGrid(shape, Math.ceil(shape.length / h), Math.ceil(2 * Math.PI * shape.r / h));
  return orientOutward(finish(shape, pos, triangulate(quads)));
}
var triangulate = (quads) => quads.flatMap(([a, b, c, d]) => [a, d, c, a, c, b]);
function knotGrid(shape, nu, nv) {
  shape.init();
  const C = [], Tn = [];
  for (let i = 0; i < nu; i++) {
    const t = i / nu * 2 * Math.PI;
    const d = [0, 0, 0];
    C.push(shape.curve(t, [0, 0, 0], d));
    const l = Math.hypot(d[0], d[1], d[2]);
    Tn.push([d[0] / l, d[1] / l, d[2] / l]);
  }
  const cross6 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot7 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sub4 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const nrm = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const U = [nrm(cross6(Tn[0], [0, 1, 0.3]))];
  for (let i = 0; i < nu; i++) {
    const j = (i + 1) % nu;
    const v1 = sub4(C[j], C[i]);
    const c1 = dot7(v1, v1);
    const r = U[i];
    const rL = sub4(r, v1.map((x) => x * 2 * dot7(v1, r) / c1));
    const tL = sub4(Tn[i], v1.map((x) => x * 2 * dot7(v1, Tn[i]) / c1));
    const v2 = sub4(Tn[j], tL);
    const c2 = dot7(v2, v2);
    U.push(nrm(sub4(rL, v2.map((x) => x * 2 * dot7(v2, rL) / c2))));
  }
  const end = U[nu];
  const W0 = cross6(Tn[0], U[0]);
  const twist2 = Math.atan2(dot7(end, W0), dot7(end, U[0]));
  const pos = [];
  for (let i = 0; i < nu; i++) {
    const a = -twist2 * i / nu;
    const u = U[i];
    const w = cross6(Tn[i], u);
    const e1 = u.map((x, k) => x * Math.cos(a) + w[k] * Math.sin(a));
    const e2 = cross6(Tn[i], e1);
    for (let j = 0; j < nv; j++) {
      const b = j / nv * 2 * Math.PI;
      const cb = Math.cos(b), sb = Math.sin(b);
      pos.push(...[0, 1, 2].map((k) => C[i][k] + shape.r * (e1[k] * cb + e2[k] * sb)));
    }
  }
  const quads = [];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) quads.push([i * nv + j, (i + 1) % nu * nv + j, (i + 1) % nu * nv + (j + 1) % nv, i * nv + (j + 1) % nv]);
  return { pos, quads };
}
function twistMesh(shape, h) {
  const per = 6 * shape.t + 2 * Math.PI * shape.rr;
  const { pos, quads } = twistGrid(shape, Math.ceil(2 * Math.PI * (shape.R + 0.4) / h), Math.ceil(per / h / 3) * 3);
  return orientOutward(finish(shape, pos, triangulate(quads)));
}
function twistGrid(shape, nu, nv) {
  const { R, t, rr } = shape;
  const per = 6 * t + 2 * Math.PI * rr;
  const k = Math.sqrt(3);
  const V = [0, 1, 2].map((i) => {
    const ang = i * 2 * Math.PI / 3;
    return [Math.cos(ang) * (2 * t / k), Math.sin(ang) * (2 * t / k)];
  });
  const outline = [];
  for (let j = 0; j < nv; j++) {
    let s = j / nv * per;
    for (let i = 0; i < 3; i++) {
      const A = V[i], B = V[(i + 1) % 3];
      const ex = [(B[0] - A[0]) / (2 * t), (B[1] - A[1]) / (2 * t)];
      const nO = [ex[1], -ex[0]];
      const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      if (nO[0] * mid[0] + nO[1] * mid[1] < 0) nO[0] = -nO[0], nO[1] = -nO[1];
      if (s < 2 * t) {
        outline.push([A[0] + ex[0] * s + nO[0] * rr, A[1] + ex[1] * s + nO[1] * rr]);
        s = -1;
        break;
      }
      s -= 2 * t;
      const arc = 2 * Math.PI * rr / 3;
      if (s < arc) {
        const a0 = Math.atan2(nO[1], nO[0]);
        const sgn = Math.sign(ex[0] * nO[1] - ex[1] * nO[0]) * -1;
        const ang = a0 + sgn * (s / rr);
        outline.push([B[0] + Math.cos(ang) * rr, B[1] + Math.sin(ang) * rr]);
        s = -1;
        break;
      }
      s -= arc;
    }
    if (s >= 0) outline.push(outline[0]);
  }
  const pos = [];
  for (let i = 0; i < nu; i++) {
    const phi = i / nu * 2 * Math.PI;
    const th = phi / 3;
    const c = Math.cos(th), sn = Math.sin(th);
    for (const [a, b] of outline) {
      const s = a * c - b * sn, y = a * sn + b * c;
      pos.push((R + s) * Math.cos(phi), y, (R + s) * Math.sin(phi));
    }
  }
  const shift = (() => {
    const last = (nu - 1) * nv;
    let best = 0, bd = Infinity;
    for (let m = 0; m < nv; m++) {
      const d = (pos[last * 3] - pos[m * 3]) ** 2 + (pos[last * 3 + 1] - pos[m * 3 + 1]) ** 2 + (pos[last * 3 + 2] - pos[m * 3 + 2]) ** 2;
      if (d < bd) bd = d, best = m;
    }
    return best;
  })();
  const quads = [];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const j1 = (j + 1) % nv;
      const a = i * nv + j, d = i * nv + j1;
      const b = i + 1 < nu ? (i + 1) * nv + j : (j + shift) % nv;
      const c = i + 1 < nu ? (i + 1) * nv + j1 : (j1 + shift) % nv;
      quads.push([a, d, c, b]);
    }
  return { pos, quads };
}
function orientOutward(m) {
  const I = m.index, P = m.position, N = m.normal;
  const [a, b, c] = [I[0] * 3, I[1] * 3, I[2] * 3];
  const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]];
  const e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  if (n[0] * N[a] + n[1] * N[a + 1] + n[2] * N[a + 2] < 0)
    for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]];
  return m;
}
function moebiusGrid(shape, nu, nv) {
  const { R, w, rr } = shape;
  const per = 4 * w + 2 * Math.PI * rr;
  const outline = [];
  for (let j = 0; j < nv; j++) {
    let s = j / nv * per;
    for (const side of [1, -1]) {
      if (s < 2 * w) {
        outline.push([side * (w - s), side * rr]);
        s = -1;
        break;
      }
      s -= 2 * w;
      if (s < Math.PI * rr) {
        outline.push([side * -w + side * -Math.sin(s / rr) * rr, side * Math.cos(s / rr) * rr]);
        s = -1;
        break;
      }
      s -= Math.PI * rr;
    }
  }
  const pos = [];
  for (let i = 0; i < nu; i++) {
    const phi = i / nu * 2 * Math.PI;
    const th = phi / 2;
    const c = Math.cos(th), sn = Math.sin(th);
    for (const [a, b] of outline) {
      const s = a * c - b * sn, y = a * sn + b * c;
      pos.push((R + s) * Math.cos(phi), y, (R + s) * Math.sin(phi));
    }
  }
  const shift = nv / 2;
  const quads = [];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const j1 = (j + 1) % nv;
      const a = i * nv + j, d = i * nv + j1;
      const b = i + 1 < nu ? (i + 1) * nv + j : (j + shift) % nv;
      const c = i + 1 < nu ? (i + 1) * nv + j1 : (j1 + shift) % nv;
      quads.push([a, d, c, b]);
    }
  return { pos, quads };
}
function moebiusMesh(shape, h) {
  const per = 4 * shape.w + 2 * Math.PI * shape.rr;
  const { pos, quads } = moebiusGrid(shape, Math.ceil(2 * Math.PI * (shape.R + shape.w) / h), Math.ceil(per / h / 2) * 2);
  return orientOutward(finish(shape, pos, triangulate(quads)));
}

// ../src_cv/cv/10/shapes.js
for (const k of [knot, knot25]) k.quadGrid = (cell) => knotGrid(k, Math.round(k.length / cell / k.period) * k.period, Math.max(k.ringMin, Math.round(2 * Math.PI * k.r / cell / k.ring) * k.ring));
twist.quadGrid = (cell) => twistGrid(twist, Math.round(2 * Math.PI * twist.R / cell / 2) * 2, Math.max(6, Math.round((6 * twist.t + 2 * Math.PI * twist.rr) / cell / 3) * 3));
moebius.quadGrid = (cell) => moebiusGrid(moebius, Math.round(2 * Math.PI * moebius.R / cell / 2) * 2, Math.max(8, Math.round((4 * moebius.w + 2 * Math.PI * moebius.rr) / cell / 2) * 2));
gyroid.quadGrid = (cell) => {
  const h = Math.min(cell, 0.12);
  const fr = gyroid.framed(Math.max(gyroid.t, 0.9 * h));
  const { pos, quads } = surfaceNets(fr, h, 8, true);
  const out = [];
  for (let i = 0; i < pos.length; i += 3) out.push(...fr.toShape(pos[i], pos[i + 1], pos[i + 2]));
  return { pos: out, quads, cell: h };
};
function radialCast(shape, p) {
  const l = Math.hypot(p[0], p[1], p[2]);
  const d = [p[0] / l, p[1] / l, p[2] / l];
  let t = l;
  for (let i = 0; i < 100; i++) {
    const s = shape.sdf(d[0] * t, d[1] * t, d[2] * t);
    t += s;
    if (Math.abs(s) < 1e-9) break;
  }
  return [d[0] * t, d[1] * t, d[2] * t];
}
var polyGrid = (solid) => (cell) => {
  const { normals: N, corners: V, inner: h } = solid;
  const edge = Math.hypot(...V[0].map((v, k) => (v - V[1][k]) * h)) || 1;
  const n = Math.max(1, Math.round(edge / 2 * 1.25 / cell));
  const pos = [], quads = [], ids = /* @__PURE__ */ new Map();
  const vid = (p) => {
    const key = p.map((v) => Math.round(v * 1e5)).join();
    let id = ids.get(key);
    if (id === void 0) ids.set(key, id = pos.length / 3), pos.push(...radialCast(solid, p));
    return id;
  };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (const nf of N) {
    const c = nf.map((v) => v * h);
    const ring = V.filter((v) => Math.abs(v[0] * nf[0] + v[1] * nf[1] + v[2] * nf[2] - 1) < 1e-9).map((v) => v.map((x) => x * h));
    const u = ring[0].map((x, k) => x - c[k]);
    const w = [nf[1] * u[2] - nf[2] * u[1], nf[2] * u[0] - nf[0] * u[2], nf[0] * u[1] - nf[1] * u[0]];
    const ang = (v) => Math.atan2((v[0] - c[0]) * w[0] + (v[1] - c[1]) * w[1] + (v[2] - c[2]) * w[2], (v[0] - c[0]) * u[0] + (v[1] - c[1]) * u[1] + (v[2] - c[2]) * u[2]);
    ring.sort((a, b) => ang(a) - ang(b));
    const m = ring.length;
    for (let k = 0; k < m; k++) {
      const P = ring[k], A = lerp3(ring[(k + m - 1) % m], P, 0.5), B = lerp3(P, ring[(k + 1) % m], 0.5);
      const g = [];
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) g.push(vid(lerp3(lerp3(c, A, i / n), lerp3(B, P, i / n), j / n)));
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) quads.push([g[j * (n + 1) + i], g[j * (n + 1) + i + 1], g[(j + 1) * (n + 1) + i + 1], g[(j + 1) * (n + 1) + i]]);
    }
  }
  return { pos, quads };
};
dodeca.quadGrid = polyGrid(dodeca);
icosa.quadGrid = polyGrid(icosa);
var norm = (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
var SHAPES = {
  sphere: {
    bounds: [1, 1, 1],
    area: 4 * Math.PI,
    sdf: (x, y, z) => Math.hypot(x, y, z) - 1,
    project(x, y, z) {
      const [nx, ny, nz] = norm(x, y, z);
      return [nx, ny, nz, nx, ny, nz];
    }
  },
  torus: {
    R: 0.74,
    r: 0.36,
    get bounds() {
      return [this.R + this.r, this.r, this.R + this.r];
    },
    get area() {
      return 4 * Math.PI * Math.PI * this.R * this.r;
    },
    sdf(x, y, z) {
      return Math.hypot(Math.hypot(x, z) - this.R, y) - this.r;
    },
    project(x, y, z) {
      const l = Math.hypot(x, z) || 1;
      const cx = x / l * this.R;
      const cz = z / l * this.R;
      const [nx, ny, nz] = norm(x - cx, y, z - cz);
      return [cx + nx * this.r, ny * this.r, cz + nz * this.r, nx, ny, nz];
    }
  },
  box: {
    h: 0.74,
    r: 0.24,
    get bounds() {
      return [this.h, this.h, this.h];
    },
    get area() {
      const a = 2 * (this.h - this.r);
      return 6 * a * a + 6 * Math.PI * this.r * a + 4 * Math.PI * this.r * this.r;
    },
    sdf(x, y, z) {
      const c = this.h - this.r;
      const qx = Math.abs(x) - c;
      const qy = Math.abs(y) - c;
      const qz = Math.abs(z) - c;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - this.r;
    },
    project(x, y, z) {
      const c = this.h - this.r;
      const qx = Math.max(-c, Math.min(c, x));
      const qy = Math.max(-c, Math.min(c, y));
      const qz = Math.max(-c, Math.min(c, z));
      let dx = x - qx;
      let dy = y - qy;
      let dz = z - qz;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < 1e-9) {
        const ax = c - Math.abs(x);
        const ay = c - Math.abs(y);
        const az = c - Math.abs(z);
        if (ax <= ay && ax <= az) dx = Math.sign(x) || 1;
        else if (ay <= az) dy = Math.sign(y) || 1;
        else dz = Math.sign(z) || 1;
      }
      const [nx, ny, nz] = norm(dx, dy, dz);
      return [qx + nx * this.r, qy + ny * this.r, qz + nz * this.r, nx, ny, nz];
    }
  },
  pillow,
  knot,
  twist,
  moebius,
  blob,
  suzanne,
  gyroid,
  dodeca,
  icosa,
  lens,
  knot25
};
function cubeGeometry(shape, n, equiangular) {
  const pos = [];
  const nor = [];
  const index = [];
  const faces = [
    [0, 1, 2, 1],
    [0, 1, 2, -1],
    [1, 2, 0, 1],
    [1, 2, 0, -1],
    [2, 0, 1, 1],
    [2, 0, 1, -1]
  ];
  const s = shape.bounds[0];
  for (const [a, b, c, sign] of faces) {
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        let u = i / n * 2 - 1;
        let v = j / n * 2 - 1;
        if (equiangular) {
          u = Math.tan(u * Math.PI / 4);
          v = Math.tan(v * Math.PI / 4);
        }
        const p = [0, 0, 0];
        p[c] = sign * s;
        p[a] = u * s * sign;
        p[b] = v * s;
        const q = shape.project(p[0], p[1], p[2]);
        pos.push(q[0], q[1], q[2]);
        nor.push(q[3], q[4], q[5]);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = base + j * (n + 1) + i;
        index.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1);
      }
    }
  }
  return build(pos, nor, index);
}
function torusGeometry(shape, n) {
  const { R, r } = shape;
  const nu = Math.round(n * 4);
  const nv = Math.round(n * 4 * r / R) + 8;
  const pos = [];
  const nor = [];
  const index = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv * Math.PI * 2;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu * Math.PI * 2;
      const nx = Math.cos(v) * Math.cos(u);
      const ny = Math.sin(v);
      const nz = Math.cos(v) * Math.sin(u);
      pos.push(R * Math.cos(u) + r * nx, r * ny, R * Math.sin(u) + r * nz);
      nor.push(nx, ny, nz);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const k = j * (nu + 1) + i;
      index.push(k, k + nu + 1, k + nu + 2, k, k + nu + 2, k + 1);
    }
  }
  return build(pos, nor, index);
}
function build(pos, nor, index) {
  return { position: new Float32Array(pos), normal: new Float32Array(nor), index: new Uint32Array(index) };
}
function shapeMesh(name, n) {
  const shape = SHAPES[name];
  const h = Math.PI / 2 / n;
  if (shape.curve) return knotMesh(shape, h);
  if (name === "twist") return twistMesh(shape, h);
  if (name === "moebius") return moebiusMesh(shape, h);
  if (shape.field) return surfaceNets(shape, h * 1.15);
  if (name === "torus") return torusGeometry(shape, n);
  return cubeGeometry(shape, n, name === "sphere");
}

// ../src_cv/cv/10/noise.js
var fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
var lerp = (a, b, t) => a + (b - a) * t;
function grad(hash, x, y, z) {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}
function createNoise(random = Math.random) {
  const perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const p = new Uint8Array(512);
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  return (x, y, z) => {
    const fx = Math.floor(x);
    const fy = Math.floor(y);
    const fz = Math.floor(z);
    const X = fx & 255;
    const Y = fy & 255;
    const Z = fz & 255;
    x -= fx;
    y -= fy;
    z -= fz;
    const u = fade(x);
    const v = fade(y);
    const w = fade(z);
    const A = p[X] + Y;
    const AA = p[A] + Z;
    const AB = p[A + 1] + Z;
    const B = p[X + 1] + Y;
    const BA = p[B] + Z;
    const BB = p[B + 1] + Z;
    return lerp(
      lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u), lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v),
      w
    );
  };
}

// ../src_cv/cv/10/kit.js
var forward = (p) => {
  if (p.ta > p.tb) [p.a, p.b, p.ra, p.rb, p.ta, p.tb] = [p.b, p.a, p.rb, p.ra, p.tb, p.ta];
  return p;
};
var STROKE = 0;
var LEAF = 1;
var ROSETTE = 2;
var BEAD = 3;
var ARC = 4;
var FROND = 5;
var BLOSSOM = 6;
var RIBBON = 10;
var SCALE = 11;
var PALMETTE = 12;
var FRET = 20;
var ROUNDEL = 21;
var FLAT = 0;
var RIBBED = 1;
var BEADED = 2;
var TUBE = 30;
var NODULE = 31;
var POD = 32;
var SPHINCTER = 33;
var VERTEBRA = 34;
var VEIN = 0;
var HOSE = 1;
var BONE = 2;
var SEPTA = 3;
var FRIEZE = 40;
var FEATHER = 41;
var EGG = 0;
var REEL = 1;
var WAVE = 2;
var CABLE = 3;
var GUILLOCHE = 50;
var ROSE = 0;
var SUNBURST = 1;
var WAVES = 2;
var BARLEYCORN = 3;
var HOBNAIL = 4;
var SPIRAL = 5;
var BLADE = 60;
var BLOOM = 61;
var LANCE = 0;
var PAD = 1;
var POPPY = 0;
var IRIS = 1;
var CLOSED = 2;
var DAISY = 0;
var PEONY = 1;
var FIVE = 2;
var CHRYS = 3;
var BUD = 0;
var BELL = 1;
var FAN = 2;
var rnd = Math.random;
function seedRandom(seed) {
  rnd = mulberry32(seed);
}
var rand = (a, b) => a + rnd() * (b - a);
var norm2 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
var smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function mulberry32(a) {
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var Occupancy = class {
  constructor(cell, bounds2) {
    this.cell = cell;
    this.min = bounds2.map((b) => -b - 0.1);
    this.dim = bounds2.map((b) => Math.ceil((2 * b + 0.2) / cell));
    this.cells = new Array(this.dim[0] * this.dim[1] * this.dim[2]);
    this.list = [];
    this.x = new Float64Array(1024);
    this.n = 0;
    this.images = [];
  }
  range(v, r, k) {
    const c = this.cell;
    const lo = Math.max(0, Math.floor((v - r - this.min[k]) / c));
    const hi = Math.min(this.dim[k] - 1, Math.floor((v + r - this.min[k]) / c));
    return [lo, hi];
  }
  add(x, y, z, r, owner, s, t) {
    this.addOne(x, y, z, r, owner, s, t);
    this.images.forEach((m, k) => this.addOne(m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z, r, owner + (k + 1) * 1e7, s, t));
  }
  addOne(x, y, z, r, owner, s, t) {
    if ((this.n + 1) * 6 > this.x.length) {
      const g = new Float64Array(this.x.length * 2);
      g.set(this.x);
      this.x = g;
    }
    const id = this.n++;
    this.x.set([x, y, z, r, owner, s], id * 6);
    this.list.push(t);
    const [i0, i1] = this.range(x, r, 0);
    const [j0, j1] = this.range(y, r, 1);
    const [k0, k1] = this.range(z, r, 2);
    const [dx, dy] = this.dim;
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const ci = i + dx * (j + dy * k);
          (this.cells[ci] ??= []).push(id);
        }
  }
  // Drops the discs added since count n (they stay in the cells, with a radius that never hits).
  rollback(n) {
    for (let id = n; id < this.n; id++) this.x[id * 6 + 3] = -1e9;
  }
  // True if a disc is closer than r + its radius. Skips the discs of `owner` within `win` of arc length `s`, and
  // likewise for a second owner (a stem's parent, near where it branched).
  hit(x, y, z, r, owner = -1, s = 0, win = 0, owner2 = -1, s2 = 0, win2 = 0) {
    const [i0, i1] = this.range(x, r, 0);
    const [j0, j1] = this.range(y, r, 1);
    const [k0, k1] = this.range(z, r, 2);
    const [dx, dy] = this.dim;
    const X = this.x;
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const b = this.cells[i + dx * (j + dy * k)];
          if (!b) continue;
          for (let m = 0; m < b.length; m++) {
            const o = b[m] * 6;
            const ow = X[o + 4];
            if (ow === owner && Math.abs(X[o + 5] - s) < win) continue;
            if (ow === owner2 && Math.abs(X[o + 5] - s2) < win2) continue;
            const rr = r + X[o + 3];
            if (rr <= 0) continue;
            const ex = X[o] - x;
            const ey = X[o + 1] - y;
            const ez = X[o + 2] - z;
            if (ex * ex + ey * ey + ez * ez < rr * rr) return true;
          }
        }
    return false;
  }
  // True if a disc of radius r at the point would overlap its own symmetry images (it sits too near a plane or axis).
  selfHit(x, y, z, r) {
    for (const m of this.images) {
      const dx = m[0] * x + m[1] * y + m[2] * z - x;
      const dy = m[3] * x + m[4] * y + m[5] * z - y;
      const dz = m[6] * x + m[7] * y + m[8] * z - z;
      if (dx * dx + dy * dy + dz * dz < 4 * r * r) return true;
    }
    return false;
  }
  // The entries of the discs whose centres are within r.
  near(x, y, z, r) {
    const [i0, i1] = this.range(x, r, 0);
    const [j0, j1] = this.range(y, r, 1);
    const [k0, k1] = this.range(z, r, 2);
    const [dx, dy] = this.dim;
    const X = this.x;
    const out = [];
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const b = this.cells[i + dx * (j + dy * k)];
          if (!b) continue;
          for (let m = 0; m < b.length; m++) {
            const o = b[m] * 6;
            if (X[o + 3] < 0) continue;
            const dd = (X[o] - x) ** 2 + (X[o + 1] - y) ** 2 + (X[o + 2] - z) ** 2;
            if (dd < r * r) out.push([dd, this.list[b[m]]]);
          }
        }
    return out;
  }
  // The nearest disc's time within r, for the fillers' growth order.
  nearestTime(x, y, z, r) {
    const [i0, i1] = this.range(x, r, 0);
    const [j0, j1] = this.range(y, r, 1);
    const [k0, k1] = this.range(z, r, 2);
    const [dx, dy] = this.dim;
    const X = this.x;
    let best = Infinity;
    let t = null;
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const b = this.cells[i + dx * (j + dy * k)];
          if (!b) continue;
          for (let m = 0; m < b.length; m++) {
            const o = b[m] * 6;
            if (X[o + 3] < 0) continue;
            const dd = (X[o] - x) ** 2 + (X[o + 1] - y) ** 2 + (X[o + 2] - z) ** 2;
            if (dd < best) best = dd, t = this.list[b[m]];
          }
        }
    return t;
  }
};
var Walker = class _Walker {
  constructor(shape, p, d) {
    this.shape = shape;
    const q = shape.project(p[0], p[1], p[2]);
    this.p = [q[0], q[1], q[2]];
    this.n = [q[3], q[4], q[5]];
    this.d = [0, 0, 0];
    this.setDir(d);
  }
  clone() {
    const w = Object.create(_Walker.prototype);
    w.shape = this.shape;
    w.p = this.p.slice();
    w.n = this.n.slice();
    w.d = this.d.slice();
    return w;
  }
  setDir(d) {
    const n = this.n;
    const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
    let x = d[0] - n[0] * k;
    let y = d[1] - n[1] * k;
    let z = d[2] - n[2] * k;
    const l = Math.hypot(x, y, z) || 1;
    this.d[0] = x / l;
    this.d[1] = y / l;
    this.d[2] = z / l;
  }
  // The tangent to the left (n × d).
  side() {
    const [nx, ny, nz] = this.n;
    const [dx, dy, dz] = this.d;
    return [ny * dz - nz * dy, nz * dx - nx * dz, nx * dy - ny * dx];
  }
  turn(a) {
    const s = this.side();
    const c = Math.cos(a);
    const si = Math.sin(a);
    this.setDir([this.d[0] * c + s[0] * si, this.d[1] * c + s[1] * si, this.d[2] * c + s[2] * si]);
  }
  // Turns by curvature k (positive = left) over the step h, moves, and projects back.
  step(h, k = 0) {
    this.turn(k * h * 0.5);
    const q = this.shape.project(this.p[0] + this.d[0] * h, this.p[1] + this.d[1] * h, this.p[2] + this.d[2] * h);
    this.p = [q[0], q[1], q[2]];
    this.n = [q[3], q[4], q[5]];
    this.setDir(this.d);
    this.turn(k * h * 0.5);
  }
  offset(dist4) {
    const s = this.side();
    const w = this.clone();
    const q = this.shape.project(this.p[0] + s[0] * dist4, this.p[1] + s[1] * dist4, this.p[2] + s[2] * dist4);
    w.p = [q[0], q[1], q[2]];
    w.n = [q[3], q[4], q[5]];
    w.setDir(this.d);
    return w;
  }
};
function randomDir() {
  const z = rand(-1, 1);
  const a = rand(0, Math.PI * 2);
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), r * Math.sin(a), z];
}
function surfaceLattice(shape, step) {
  const samples = [];
  const bb = shape.bounds;
  const near = step * 0.6;
  const sdf = shape.sdf;
  for (let x = -bb[0] - step; x <= bb[0] + step; x += step)
    for (let y = -bb[1] - step; y <= bb[1] + step; y += step) {
      let skip = 0;
      for (let z = -bb[2] - step; z <= bb[2] + step; z += step) {
        if (sdf) {
          if (skip-- > 0) continue;
          const d = Math.abs(sdf.call(shape, x, y, z));
          if (d >= near) {
            skip = Math.floor((d - near) / step);
            continue;
          }
        }
        const q = shape.project(x, y, z);
        if (Math.abs(x - q[0]) + Math.abs(y - q[1]) + Math.abs(z - q[2]) < near) samples.push(q);
      }
    }
  return samples;
}
function radialPoint(shape, p) {
  const c = shape.radial;
  const d = norm2([p[0] - c[0], p[1] - c[1], p[2] - c[2]]);
  let t = Math.hypot(...shape.bounds) * 1.2;
  for (let i = 0; i < 200; i++) {
    const s = shape.sdf(c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t);
    if (Math.abs(s) < 1e-5) break;
    t -= s;
  }
  return [c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t];
}
function surfacePoint(shape) {
  const b = shape.bounds;
  for (; ; ) {
    const p = [rand(-b[0], b[0]) * 1.2, rand(-b[1], b[1]) * 1.2, rand(-b[2], b[2]) * 1.2];
    if (shape.sparse && Math.abs(shape.sdf(p[0], p[1], p[2])) >= shape.sparse) continue;
    const q = shape.project(p[0], p[1], p[2]);
    const dist4 = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const r = shape.project(q[0], q[1], q[2]);
    if (dist4 < 0.25 && Math.abs(r[0] - q[0]) + Math.abs(r[1] - q[1]) + Math.abs(r[2] - q[2]) < 1e-6) return q;
  }
}
function jitteredLattice(shape, step, jitter = 0.3) {
  const out = [];
  const bb = shape.bounds;
  const C = step * 8;
  for (let X = -bb[0] - C; X <= bb[0] + C; X += C)
    for (let Y = -bb[1] - C; Y <= bb[1] + C; Y += C)
      for (let Z = -bb[2] - C; Z <= bb[2] + C; Z += C) {
        const c = shape.project(X + C / 2, Y + C / 2, Z + C / 2);
        if (Math.hypot(X + C / 2 - c[0], Y + C / 2 - c[1], Z + C / 2 - c[2]) > C * 0.9) continue;
        for (let x = X; x < X + C - 1e-9; x += step)
          for (let y = Y; y < Y + C - 1e-9; y += step)
            for (let z = Z; z < Z + C - 1e-9; z += step) {
              const jx = x + rand(-jitter, jitter) * step, jy = y + rand(-jitter, jitter) * step, jz = z + rand(-jitter, jitter) * step;
              if (shape.sparse && Math.abs(shape.sdf(jx, jy, jz)) >= step * 0.8) continue;
              const q = shape.project(jx, jy, jz);
              if (Math.abs(x - q[0]) + Math.abs(y - q[1]) + Math.abs(z - q[2]) < step * 0.8) out.push([q[0], q[1], q[2]]);
            }
      }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function symmetryImages(kind, shape) {
  const H2 = (n) => {
    const l = Math.hypot(n[0], n[1], n[2]);
    const [a, b, c] = n.map((v) => v / l);
    return [1 - 2 * a * a, -2 * a * b, -2 * a * c, -2 * b * a, 1 - 2 * b * b, -2 * b * c, -2 * c * a, -2 * c * b, 1 - 2 * c * c];
  };
  const fold = (n) => [H2([1, 0, 0]), H2([Math.cos(Math.PI / n), 0, Math.sin(Math.PI / n)])];
  const box = shape.h !== void 0;
  const gens = shape.symmetries ? shape.symmetries[kind] ?? [] : {
    none: [],
    mirror: [H2([1, 0, 0])],
    "2 planes": [H2([1, 0, 0]), H2([0, 0, 1])],
    "3 planes": [H2([1, 0, 0]), H2([0, 1, 0]), H2([0, 0, 1])],
    "3-fold": box ? [H2([1, -1, 0]), H2([0, 1, -1])] : fold(3),
    "4-fold": fold(4),
    "6-fold": box ? [H2([1, -1, 0]), H2([0, 1, -1]), H2([1, 0, 0])] : fold(6)
  }[kind] ?? [];
  const mul = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
  const key = (m) => m.map((v) => Math.round(v * 1e4)).join();
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const group = /* @__PURE__ */ new Map([[key(I), I]]);
  const queue = [I];
  while (queue.length) {
    const m = queue.pop();
    for (const g of gens) {
      const n = mul(g, m);
      const k = key(n);
      if (!group.has(k)) group.set(k, n), queue.push(n);
    }
  }
  group.delete(key(I));
  return [...group.values()].map((m) => {
    m.det = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
    return m;
  });
}
var GENERIC = [0.3141, 0.5297, 0.7863];
function inDomain(p, images) {
  const g = GENERIC;
  const d0 = (p[0] - g[0]) ** 2 + (p[1] - g[1]) ** 2 + (p[2] - g[2]) ** 2;
  for (const m of images) {
    const x = m[0] * g[0] + m[1] * g[1] + m[2] * g[2];
    const y = m[3] * g[0] + m[4] * g[1] + m[5] * g[2];
    const z = m[6] * g[0] + m[7] * g[1] + m[8] * g[2];
    if ((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2 < d0 - 1e-9) return false;
  }
  return true;
}
var applyImage = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
function hammerBlows(shape, prims, S) {
  const count = Math.max(24, Math.min(96, Math.round(shape.area * 5)));
  const pts = [];
  for (let tries = 0; pts.length < count && tries < count * 40; tries++) {
    const q = surfacePoint(shape);
    const minD = Math.sqrt(shape.area / count) * 0.75;
    if (pts.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < minD)) continue;
    pts.push(q);
  }
  const order = [pts.pop()];
  while (pts.length) {
    const last = order[order.length - 1];
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - last[0], pts[i][1] - last[1], pts[i][2] - last[2]);
      if (d < bd) bd = d, best = i;
    }
    order.push(pts.splice(best, 1)[0]);
  }
  const spacing = Math.sqrt(shape.area / count);
  const blows = order.map((q, i) => ({
    p: [q[0], q[1], q[2]],
    n: [q[3], q[4], q[5]],
    R: spacing * rand(0.85, 1.25),
    depth: rand(0.5, 1),
    t: (i + rand(-0.3, 0.3)) / order.length
  }));
  blows.sort((a, b) => a.t - b.t);
  blows.forEach((b) => b.t = Math.max(2e-3, Math.min(1, b.t)));
  for (const p of prims) {
    let t = 1;
    let bd = Infinity;
    let tn = 1;
    for (const b of blows) {
      const d = (p.a[0] - b.p[0]) ** 2 + (p.a[1] - b.p[1]) ** 2 + (p.a[2] - b.p[2]) ** 2;
      if (d < b.R * b.R) t = Math.min(t, b.t);
      if (d < bd) bd = d, tn = b.t;
    }
    p.th = t < 1 ? t : tn;
  }
  return blows;
}

// ../src_cv/cv/10/patterns/rinceau.js
function rinceau(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const leafiness = opts.leafiness ?? 0.5;
  const rosettes = opts.rosettes ?? 0.5;
  const lobes = opts.lobes ?? 3;
  const fill = opts.fill ?? 0.7;
  const fronds = opts.fronds ?? 0.5;
  const occ = new Occupancy(0.035 * S, shape.bounds);
  const images = kit.images;
  occ.images = images;
  const stems = new Occupancy(0.05 * S, shape.bounds);
  const addStemPt = (w, width, t, owner, s) => stems.add(w.p[0], w.p[1], w.p[2], 0, owner, s, { w: w.clone(), width, t, owner, s });
  const prims = [];
  let ownerId = 0;
  const GAP = 22e-4 * S;
  const LEAF_OCC = 0.72;
  const queue = [];
  const push = (item) => {
    queue.push(item);
    queue.sort((a, b) => b.t - a.t);
  };
  function stemBuilder(p, n, d, width, t) {
    let A = p.slice();
    let An = n.slice();
    let Ad = d.slice();
    let Aw = width;
    let At = t;
    let turn = 0;
    let len2 = 0;
    let last = null;
    function emit(B, Bw, Bt) {
      const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
      const l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
      const side = [An[1] * Ad[2] - An[2] * Ad[1], An[2] * Ad[0] - An[0] * Ad[2], An[0] * Ad[1] - An[1] * Ad[0]];
      const ds = ab[0] * side[0] + ab[1] * side[1] + ab[2] * side[2];
      if (Math.abs(turn) < 0.03 || Math.abs(ds) < 1e-7) {
        prims.push(forward({ type: STROKE, a: A, b: B.slice(), ra: Aw, rb: Bw, ta: At, tb: Bt, h: 1 }));
      } else {
        const rho = l2 / (2 * ds);
        const c = [A[0] + side[0] * rho, A[1] + side[1] * rho, A[2] + side[2] * rho];
        prims.push(forward({ type: ARC, a: A, b: B.slice(), c, ra: Aw, rb: Bw, ta: At, tb: Bt, h: 1 }));
      }
    }
    return {
      // After a step of length h with curvature k, at walker w.
      add(w, width2, t2, k, h) {
        turn += k * h;
        len2 += h;
        last = [w.p.slice(), w.n.slice(), w.d.slice(), width2, t2];
        if (Math.abs(turn) > 0.9 || len2 > 0.08 * S) {
          emit(w.p, width2, t2);
          [A, An, Ad, Aw, At] = last;
          turn = 0;
          len2 = 0;
          last = null;
        }
      },
      finish() {
        if (last) emit(last[0], last[3], last[4]);
      }
    };
  }
  function leafAxisPoints(w, L, W, curl, owner, sNode) {
    const pts = [];
    const ww = w.clone();
    const n = 6;
    for (let i = 1; i <= n; i++) {
      ww.step(L / n, curl);
      const t = i / n;
      const hw = W * 1.05 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.65) + 2e-3;
      if (occ.hit(ww.p[0], ww.p[1], ww.p[2], hw + GAP, owner, sNode, W * 2.5 + L * i / n)) return null;
      pts.push([ww.p[0], ww.p[1], ww.p[2], hw]);
    }
    return pts;
  }
  function tryLeaf(w, L, W, curl, t, parent, sNode) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const pts = leafAxisPoints(w, L, W, curl, parent, sNode);
      if (pts) {
        const id = ownerId++;
        for (const p of pts) occ.add(p[0], p[1], p[2], p[3], id, 0, t + L);
        prims.push({
          type: LEAF,
          a: w.p.slice(),
          b: w.d.slice(),
          L,
          W,
          curl,
          lobes: Math.max(2, Math.round(lobes * Math.sqrt(L / (0.09 * S)))),
          seed: rnd(),
          ta: t,
          tb: t + L * 1.5
        });
        return true;
      }
      L *= 0.75;
      W *= 0.78;
      curl /= 0.75;
      if (L < 0.022 * S) return false;
    }
    return false;
  }
  function leaf(w, L, W, curl, t, parent, sNode) {
    const n0 = occ.n;
    if (!tryLeaf(w, L, W, curl, t, parent, sNode)) return false;
    for (let id = n0; id < occ.n; id++) occ.x[id * 6 + 3] *= LEAF_OCC;
    return true;
  }
  function tryFrond(w, rho0, sg, t, parent, sNode) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const b = rand(0.26, 0.34);
      const k = Math.hypot(1, b);
      const left = w.side();
      const P = w.p;
      const q = shape.project(...[0, 1, 2].map((i) => P[i] + rho0 * (b * w.d[i] + sg * left[i]) / k));
      const C = [q[0], q[1], q[2]];
      const turns = rand(0.95, 1.2) * Math.PI * 2;
      const nC = [q[3], q[4], q[5]];
      const e0 = [P[0] - C[0], P[1] - C[1], P[2] - C[2]];
      const en = e0[0] * nC[0] + e0[1] * nC[1] + e0[2] * nC[2];
      const ex = norm2([e0[0] - nC[0] * en, e0[1] - nC[1] * en, e0[2] - nC[2] * en]);
      const ey = [(nC[1] * ex[2] - nC[2] * ex[1]) * sg, (nC[2] * ex[0] - nC[0] * ex[2]) * sg, (nC[0] * ex[1] - nC[1] * ex[0]) * sg];
      const discs = [];
      let blocked = false;
      for (let X = 0; X < turns && !blocked; ) {
        const r = rho0 * Math.exp(-b * X);
        const f = X / turns;
        const env = smooth(0, 0.1, f) * (1 - 0.6 * smooth(0.35, 0.9, f));
        const rad = (0.4 * env + 0.11) * r;
        const ro = r * (1 + 0.1 * env);
        const c = shape.project(C[0] + (ex[0] * Math.cos(X) + ey[0] * Math.sin(X)) * ro, C[1] + (ex[1] * Math.cos(X) + ey[1] * Math.sin(X)) * ro, C[2] + (ex[2] * Math.cos(X) + ey[2] * Math.sin(X)) * ro);
        if (occ.hit(c[0], c[1], c[2], rad + GAP, parent, sNode, rho0 * 1.2)) blocked = true;
        discs.push([c[0], c[1], c[2], rad]);
        X += Math.max(0.12, rad * 0.8 / r);
      }
      if (!blocked) {
        const id = ownerId++;
        for (const d of discs) occ.add(d[0], d[1], d[2], d[3], id, 0, t);
        const len2 = rho0 * (1 - Math.exp(-b * turns)) * k / b;
        prims.push({ type: FROND, a: C, b: [P[0] - C[0], P[1] - C[1], P[2] - C[2]], R: rho0, spiral: b * sg, turns, leaflets: Math.round(rand(9, 12)), seed: rnd(), ta: t, tb: t + len2 * 1.3 });
        return true;
      }
      rho0 *= 0.85;
      if (rho0 < 0.024 * S) return false;
    }
    return false;
  }
  function tryRosette(p, R, t, owner = -1, s = 0, win = 0, kind = -1) {
    if (occ.hit(p[0], p[1], p[2], R + GAP, owner, s, win)) return false;
    const id = ownerId++;
    occ.add(p[0], p[1], p[2], R, id, 0, t);
    rosette(p, R, t, kind);
    return true;
  }
  function rosette(p, R, t, kind = -1) {
    const big = R > 0.028 * S;
    if (kind < 0) {
      const r = rnd();
      kind = big ? r < 0.35 ? DAISY : r < 0.65 ? PEONY : r < 0.85 ? CHRYS : FIVE : r < 0.45 ? DAISY : r < 0.85 ? FIVE : PEONY;
    }
    const petals = kind === DAISY ? Math.floor(rand(big ? 12 : 9, big ? 17 : 13)) : kind === PEONY ? Math.floor(rand(6, 9)) : kind === FIVE ? 5 : Math.floor(rand(14, 20));
    const layers = kind === FIVE ? 2 : kind === DAISY ? big ? 2 : rnd() < 0.5 ? 2 : 1 : big ? 3 : 2;
    prims.push({ type: ROSETTE, a: [p[0], p[1], p[2]], b: randomDir(), R, petals, layers, seed: rnd(), kind, ta: t, tb: t + R * 6 });
  }
  function tryBlossom(w, L, t, owner = -1, s = 0, kind = -1) {
    if (kind < 0) {
      const r = rnd();
      kind = r < 0.35 ? BUD : r < 0.65 ? BELL : FAN;
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const W = L * (kind === BUD ? 0.32 : kind === BELL ? 0.4 : 0.55);
      const ww = w.clone();
      const pts = [];
      let ok = true;
      for (let i = 1; i <= 5 && ok; i++) {
        ww.step(L / 5, 0);
        const u = i / 5;
        const hw = kind === FAN ? W * Math.min(1, 0.4 + u) : W * Math.max(0.5, Math.sin(Math.PI * Math.min(u, 0.8) * 0.8));
        if (occ.hit(ww.p[0], ww.p[1], ww.p[2], hw + GAP, owner, s, L * 0.6 + W)) ok = false;
        pts.push([ww.p[0], ww.p[1], ww.p[2], hw]);
      }
      if (ok) {
        const id = ownerId++;
        for (const q of pts) occ.add(q[0], q[1], q[2], q[3], id, 0, t + L);
        prims.push({ type: BLOSSOM, a: w.p.slice(), b: w.d.slice(), L, W, kind, seed: rnd(), ta: t, tb: t + L * 2 });
        return true;
      }
      L *= 0.75;
      if (L < 0.014 * S) return false;
    }
    return false;
  }
  function tryBead(p, r, t, owner = -1, s = 0, win = 0) {
    if (occ.hit(p[0], p[1], p[2], r + GAP * 0.7, owner, s, win)) return false;
    occ.add(p[0], p[1], p[2], r, ownerId++, 0, t);
    prims.push({ type: BEAD, a: p.slice(0, 3), R: r, ta: t, tb: t + r * 4 });
    return true;
  }
  function tryFlowerBranch(w, width, t, parent, sParent, side, R, Ls) {
    const sw = Math.max(18e-4 * S, width * 0.75);
    const own = ownerId++;
    const ww = w.offset(side * width * 0.6);
    ww.turn(side * rand(0.5, 0.9));
    const k = -side * rand(3, 9) / S;
    const h = 5e-3 * S;
    const pts = [];
    let s = 0;
    while (s < Ls) {
      ww.step(h, k);
      s += h;
      if (occ.hit(ww.p[0], ww.p[1], ww.p[2], sw + GAP, own, s, sw * 4, parent, sParent, sw * 12)) return false;
      pts.push(ww.clone());
    }
    for (let attempt = 0; attempt < 3; attempt++, R *= 0.82) {
      if (R < 0.014 * S) return false;
      const e = R + sw * 0.3;
      const c = shape.project(ww.p[0] + ww.d[0] * e, ww.p[1] + ww.d[1] * e, ww.p[2] + ww.d[2] * e);
      if (occ.hit(c[0], c[1], c[2], R + GAP, own, 0, 1e9, parent, sParent, sw * 12)) continue;
      const stem = stemBuilder(w.p, w.n, w.d, sw, t);
      pts.forEach((q, i) => {
        occ.add(q.p[0], q.p[1], q.p[2], sw, own, (i + 1) * h, t + (i + 1) * h);
        if (i % 2) addStemPt(q, sw, t + (i + 1) * h, own, (i + 1) * h);
        stem.add(q, sw, t + (i + 1) * h, k, h);
      });
      stem.finish();
      const tf = t + Ls;
      occ.add(c[0], c[1], c[2], R, own, Ls, tf);
      rosette(c, R, tf);
      for (const sg of [1, -1]) {
        const lw = ww.clone();
        lw.turn(sg * rand(1.1, 1.5));
        const L = R * rand(0.7, 0.9);
        leaf(lw, L, L * 0.38, -sg * rand(6, 14) / S, tf, own, Ls);
      }
      return true;
    }
    return false;
  }
  function trySpray(w, width, t, parent, sParent, side, L) {
    const base = w.offset(side * width * 0.6);
    base.turn(side * rand(0.5, 0.8));
    const curl = -side * rand(2, 6) / S;
    if (!leaf(base.clone(), L, L * rand(0.31, 0.37), curl, t, parent, sParent)) return false;
    for (const [a, f] of [[0.85, 0.6], [-0.85, 0.55]]) {
      const b = base.clone();
      b.turn(side * a);
      const l = L * f * rand(0.9, 1.1);
      leaf(b, l, l * rand(0.31, 0.37), -Math.sign(a) * side * rand(4, 10) / S, t + L * 0.3, parent, sParent);
    }
    return true;
  }
  function grow(item) {
    const { kind, w0, w1, L, sign } = item;
    const w = item.walker;
    const owner = ownerId++;
    const prims0 = prims.length;
    const discs0 = occ.n;
    const stems0 = stems.n;
    let s = 0;
    let t = item.t;
    let prevW = w0;
    let nextNode = w0 * rand(6, 9);
    let side = rnd() < 0.5 ? 1 : -1;
    const stem = stemBuilder(w.p, w.n, w.d, w0, t);
    let lastK = 0;
    let squeeze = 1;
    const pending = [];
    while (s < L) {
      const f = s / L;
      const width = w0 + (w1 - w0) * f;
      const k0 = sign / (item.r0 + (item.rEnd - item.r0) * f);
      const kMax = 1 / (width * 1.7);
      const blockedAt = (q, wd) => occ.hit(q[0], q[1], q[2], wd + GAP, owner, s, wd * 4, item.parent ?? -1, item.parentS ?? 0, s < w0 * 6 ? w0 * 10 : 0);
      let probe = null;
      let k = 0;
      let h = 0;
      for (const tighten of [1, 1.5, 2.3, 3.5]) {
        k = Math.sign(k0) * Math.min(Math.abs(k0) * squeeze * tighten, kMax);
        h = Math.min(Math.max(width * 0.9, 25e-4 * S), 0.25 / Math.abs(k));
        const pr = w.clone();
        pr.step(h, k);
        if (!blockedAt(pr.p, width)) {
          probe = pr;
          squeeze *= tighten;
          break;
        }
        if (Math.abs(k) >= kMax) break;
      }
      if (!probe) break;
      lastK = k;
      w.p = probe.p;
      w.n = probe.n;
      w.d = probe.d;
      s += h;
      t += h;
      occ.add(w.p[0], w.p[1], w.p[2], width, owner, s, t);
      if (width > 15e-4 * S && s < L * 0.7) addStemPt(w, width, t, owner, s);
      stem.add(w, width, t, k, h);
      prevW = width;
      if (s >= nextNode && s < L * 0.85) {
        pending.push([w.clone(), width, t, s, side]);
        side = -side;
        nextNode += width * rand(3.5, 5.5) * (1 + f * 0.5);
      }
    }
    if (s < Math.max(w0 * 7, L * 0.4)) {
      prims.length = prims0;
      occ.rollback(discs0);
      stems.rollback(stems0);
      return false;
    }
    stem.finish();
    for (const [nw, nwidth, nt, ns, nside] of pending) spawnAtNode(item, nw, nwidth, nt, owner, ns, nside);
    endStem(item, w, prevW, t, owner, s, lastK);
    return true;
  }
  function spawnAtNode(item, w, width, t, owner, s, side) {
    const { kind } = item;
    const depth = item.depth ?? 0;
    if (kind === "scroll") side = -Math.sign(item.sign) || side;
    const base = w.offset(side * width * 0.6);
    const r = rnd();
    const line = kind === "line";
    const wantScroll = line ? r > leafiness * 0.75 : r > leafiness && depth < 4;
    if (line && rnd() < rosettes * 0.25) {
      for (const R of [0.036, 0.03, 0.024].map((x) => x * S * rand(0.9, 1.1))) {
        const stalk = rand(0.2, 0.5) * R;
        const c = w.offset(side * (width + stalk + R));
        if (tryRosette(c.p, R, t, owner, s, R * 2 + stalk)) {
          const a = w.offset(side * width * 0.5).p;
          const b = w.offset(side * (width + stalk + R * 0.3)).p;
          prims.push({ type: STROKE, a, b, ra: width * 0.7, rb: width * 0.55, ta: t, tb: t + stalk, h: 1 });
          return;
        }
      }
    }
    if (kind !== "tendril" && rnd() < (line ? 0.35 : 0.5)) {
      const tb = w.offset(-side * width * 0.6);
      tb.turn(-side * rand(0.25, 0.5));
      const tw = Math.max(16e-4 * S, width * rand(0.35, 0.5));
      const tL = rand(0.035, 0.08) * S;
      push({ kind: "tendril", walker: tb, w0: tw, w1: tw * 0.6, L: tL, sign: side, r0: tL * rand(0.25, 0.4), rEnd: tw * 1.8, depth: 5, t, parent: owner, parentS: s });
    }
    if (wantScroll && kind !== "tendril") {
      if (rnd() < 0.3) {
        const sd = w.side();
        const c = w.p;
        const e = width * 1.4;
        prims.push({ type: STROKE, a: [c[0] - sd[0] * e, c[1] - sd[1] * e, c[2] - sd[2] * e], b: [c[0] + sd[0] * e, c[1] + sd[1] * e, c[2] + sd[2] * e], ra: width * 0.6, rb: width * 0.6, ta: t, tb: t + width, h: 1.4 });
      }
      const nb = base.clone();
      nb.turn(side * rand(0.2, 0.42));
      const w0 = width * rand(0.6, 0.8);
      const L = line ? rand(0.14, 0.26) * S : item.L * rand(0.35, 0.55);
      if (L < 0.04 * S || w0 < 18e-4 * S) return;
      push({ kind: "scroll", walker: nb, w0, w1: w0 * 0.45, L, sign: side, r0: L * rand(0.2, 0.32), rEnd: w0 * rand(1.6, 2.2), depth: depth + 1, t, parent: owner, parentS: s });
    } else {
      const nb = base.clone();
      nb.turn(side * rand(0.4, 0.75));
      if (kind !== "tendril" && rnd() < fronds * (line ? 1 : 0.6)) {
        const fb = base.clone();
        fb.turn(side * rand(0.15, 0.4));
        if (tryFrond(fb, (line ? rand(0.04, 0.065) : rand(0.028, 0.045)) * S, side, t, owner, s)) return;
      }
      if (rnd() < rosettes * 0.3 && tryBlossom(nb, rand(0.03, 0.05) * S * (kind === "tendril" ? 0.7 : 1), t, owner, s)) return;
      const L = (line ? rand(0.08, 0.13) : rand(0.06, 0.095)) * S * (kind === "tendril" ? 0.6 : 1);
      leaf(nb, L, L * rand(0.3, 0.36), -side * rand(3, 12) / S, t, owner, s);
    }
  }
  function endStem(item, w, width, t, owner, s, k) {
    const r = rnd();
    if (item.kind === "tendril" && r < 0.35) {
      const br = Math.max(25e-4 * S, width * rand(1.6, 2.2));
      const sd = w.side();
      let placed = 0;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        const ox = Math.cos(a) * br * 1.9;
        const oy = Math.sin(a) * br * 1.9 + br * 1.2;
        const q = shape.project(w.p[0] + w.d[0] * oy + sd[0] * ox, w.p[1] + w.d[1] * oy + sd[1] * ox, w.p[2] + w.d[2] * oy + sd[2] * ox);
        if (tryBead(q, br, t + i * br, owner, s, width * 6)) placed++;
      }
      if (placed) return;
    }
    if (Math.abs(k) > 0) {
      const rad = 1 / Math.abs(k);
      const side = w.side();
      const sg = Math.sign(k);
      const c = shape.project(w.p[0] + side[0] * sg * rad, w.p[1] + side[1] * sg * rad, w.p[2] + side[2] * sg * rad);
      if (r < rosettes) for (const f of [1, 0.8]) {
        const R = rad * f;
        if (R > 7e-3 * S && tryRosette(c, R, t, owner, s, Math.PI * 2 * rad)) return;
      }
    }
    if (rnd() < rosettes * 1.2) {
      const L = Math.max(0.018 * S, Math.min(0.06 * S, width * rand(7, 12)));
      if (tryBlossom(w, L, t, owner, s)) return;
    }
    tryBead(w.p, width * rand(1.3, 1.8), t, owner, s, width * 4);
  }
  const noise3 = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const slope = randomDir();
  const fs = 1.6 / S;
  const lin = (1 - flow) * 2.2;
  const field = (x, y, z) => noise3(x * fs + off[0], y * fs + off[1], z * fs + off[2]) * (0.4 + flow) + (x * slope[0] + y * slope[1] + z * slope[2]) * lin;
  function flowDir(w) {
    const e = 0.01;
    const [x, y, z] = w.p;
    const g = [(field(x + e, y, z) - field(x - e, y, z)) / (2 * e), (field(x, y + e, z) - field(x, y - e, z)) / (2 * e), (field(x, y, z + e) - field(x, y, z - e)) / (2 * e)];
    const n = w.n;
    const k = g[0] * n[0] + g[1] * n[1] + g[2] * n[2];
    const gt = [g[0] - n[0] * k, g[1] - n[1] * k, g[2] - n[2] * k];
    const l = Math.hypot(gt[0], gt[1], gt[2]);
    if (l < 1e-3) return null;
    return [(n[1] * gt[2] - n[2] * gt[1]) / l, (n[2] * gt[0] - n[0] * gt[2]) / l, (n[0] * gt[1] - n[1] * gt[0]) / l];
  }
  const fillTime = (p, r) => occ.nearestTime(p[0], p[1], p[2], r * 2 + 0.03) ?? 0;
  const DSEP = 0.13 * S;
  const H2 = 8e-3 * S;
  const sep = new Occupancy(DSEP, shape.bounds);
  sep.images = images;
  const seedCount = Math.round(shape.area / (DSEP * DSEP) * 0.35);
  const lines = [];
  for (let i = 0; i < seedCount; i++) {
    const q = surfacePoint(shape);
    lines.push({ id: i, seed: new Walker(shape, q, [1, 0, 0]), delay: Math.floor(rand(0, 120)), fronts: null, started: false, dead: false });
  }
  const maxRounds = 2e3;
  let activeFronts = 0;
  for (let round = 0; round < maxRounds; round++) {
    let pendingStarts = 0;
    for (const line of lines) {
      if (line.dead) continue;
      if (!line.started) {
        if (round < line.delay) {
          pendingStarts++;
          continue;
        }
        line.started = true;
        const d = flowDir(line.seed);
        const p = line.seed.p;
        if (!d || sep.hit(p[0], p[1], p[2], DSEP * 0.5)) {
          line.dead = true;
          continue;
        }
        line.seed.setDir(d);
        sep.add(p[0], p[1], p[2], DSEP * 0.5, line.id, 0, round);
        line.fronts = [1, -1].map((sg) => ({ sg, w: line.seed.clone(), pts: [], s: 0, active: true }));
        activeFronts += 2;
        continue;
      }
      for (const f of line.fronts) {
        if (!f.active) continue;
        const probe = f.w.clone();
        const d = flowDir(probe);
        if (!d) {
          f.active = false;
          activeFronts--;
          continue;
        }
        probe.setDir([d[0] * f.sg, d[1] * f.sg, d[2] * f.sg]);
        const before = probe.d.slice();
        probe.step(H2, 0);
        const p = probe.p;
        const s = f.s + H2;
        if (sep.hit(p[0], p[1], p[2], DSEP * 0.5, line.id, s * f.sg, DSEP * 2) || s > 4 * S) {
          f.active = false;
          activeFronts--;
          continue;
        }
        const n = probe.n;
        const cr = [before[1] * probe.d[2] - before[2] * probe.d[1], before[2] * probe.d[0] - before[0] * probe.d[2], before[0] * probe.d[1] - before[1] * probe.d[0]];
        const k = (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2]) / H2;
        sep.add(p[0], p[1], p[2], DSEP * 0.5, line.id, s * f.sg, round);
        f.w = probe;
        f.s = s;
        f.pts.push({ p: p.slice(), n: n.slice(), d: probe.d.slice(), k, round });
      }
    }
    if (!activeFronts && !pendingStarts) break;
  }
  const W_LINE = 48e-4 * S;
  const allNodes = [];
  const anchors = [];
  const volutes = [];
  for (const line of lines) {
    if (!line.fronts) continue;
    const [fw, bw] = line.fronts;
    const s0 = line.seed;
    const path = [
      ...bw.pts.slice().reverse().map((q) => ({ ...q, d: q.d.map((v) => -v), k: -q.k })),
      { p: s0.p.slice(), n: s0.n.slice(), d: s0.d.slice(), k: 0, round: line.delay },
      ...fw.pts
    ];
    const total = (path.length - 1) * H2;
    if (total < 0.15 * S) continue;
    for (let it = 0; it < 4; it++) {
      const ps = path.map((q) => q.p);
      for (let i = 1; i < path.length - 1; i++) {
        const a = ps[i - 1];
        const b = ps[i];
        const c = ps[i + 1];
        const r = shape.project((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4, (a[2] + 2 * b[2] + c[2]) / 4);
        path[i] = { ...path[i], p: [r[0], r[1], r[2]], n: [r[3], r[4], r[5]] };
      }
    }
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)].p;
      const b = path[Math.min(path.length - 1, i + 1)].p;
      const n = path[i].n;
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
      const l = Math.hypot(d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k) || 1;
      path[i].d = [(d[0] - n[0] * k) / l, (d[1] - n[1] * k) / l, (d[2] - n[2] * k) / l];
    }
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)].d;
      const b = path[Math.min(path.length - 1, i + 1)].d;
      const n = path[i].n;
      const cr = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      path[i].k = (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2]) / (2 * H2);
    }
    const owner = ownerId++;
    const width = (i) => W_LINE * (0.6 + 0.4 * Math.sin(Math.PI * (i / (path.length - 1))));
    const time = (q) => q.round * H2 * 1.2;
    const stem = stemBuilder(path[0].p, path[0].n, path[0].d, width(0), time(path[0]));
    let nextNode = rand(0.02, 0.05) * S;
    let side = rnd() < 0.5 ? 1 : -1;
    const at2 = (q) => {
      const w = Object.create(Walker.prototype);
      w.shape = shape;
      w.p = q.p.slice();
      w.n = q.n.slice();
      w.d = q.d.slice();
      return w;
    };
    let nextAnchor = rand(0.04, 0.2) * S;
    let aside = rnd() < 0.5 ? 1 : -1;
    for (let i = 0; i < path.length; i++) {
      const q = path[i];
      occ.add(q.p[0], q.p[1], q.p[2], width(i), owner, i * H2, time(q));
      if (i % 2 === 0) addStemPt(at2(q), width(i), time(q), owner, i * H2);
      if (i === 0) continue;
      stem.add(at2(q), width(i), time(q), path[i].k, H2);
      if (i * H2 >= nextAnchor && i < path.length - 3) {
        anchors.push([at2(q), width(i), time(q), owner, i * H2, aside, rnd()]);
        aside = -aside;
        nextAnchor += rand(0.1, 0.17) * S;
      }
      if (i * H2 >= nextNode && i < path.length - 3) {
        allNodes.push([at2(q), width(i), time(q), owner, i * H2, side, rnd()]);
        side = -side;
        nextNode += rand(0.035, 0.06) * S;
      }
    }
    stem.finish();
    for (const [q, i, dirSign] of [[path[path.length - 1], path.length - 1, 1], [path[0], 0, -1]]) volutes.push([q, i, dirSign, owner, at2, width]);
  }
  anchors.sort((a, b) => a[6] - b[6]);
  for (const [w, width, t, owner, s, side] of anchors) {
    const r = rnd();
    if (r >= rosettes * 0.8 && r < rosettes * 0.8 + fronds * 0.5) {
      const fb = w.offset(side * width * 0.6);
      fb.turn(side * rand(0.3, 0.6));
      if (tryFrond(fb, rand(0.06, 0.085) * S, side, t, owner, s)) continue;
      trySpray(w, width, t, owner, s, side, rand(0.12, 0.17) * S);
    } else if (r < rosettes * 0.8) {
      if (!tryFlowerBranch(w, width, t, owner, s, side, rand(0.055, 0.075) * S, rand(0.02, 0.05) * S)) trySpray(w, width, t, owner, s, side, rand(0.11, 0.15) * S);
    } else if (!trySpray(w, width, t, owner, s, side, rand(0.12, 0.17) * S) && rosettes > 0) tryFlowerBranch(w, width, t, owner, s, side, rand(0.035, 0.05) * S, rand(0.02, 0.04) * S);
  }
  for (const [q, i, dirSign, owner, at2, width] of volutes) {
    const w = at2(q);
    if (dirSign < 0) w.setDir(q.d.map((v) => -v));
    const sg = rnd() < 0.5 ? 1 : -1;
    const ww = width(i);
    if (rnd() < fronds * 0.5 && tryFrond(w, rand(0.045, 0.07) * S, sg, q.round * H2 * 1.2, owner, i * H2)) continue;
    for (const sign of [sg, -sg]) {
      const item = { kind: "scroll", walker: w.clone(), w0: ww, w1: ww * 0.5, L: rand(0.08, 0.15) * S, sign, r0: rand(0.03, 0.05) * S, rEnd: ww * 1.8, depth: 2, t: q.round * H2 * 1.2, parent: owner, parentS: i * H2 };
      if (grow(item)) break;
    }
  }
  allNodes.sort((a, b) => a[6] - b[6]);
  for (const [nw, nwidth, nt, owner, ns, nside] of allNodes) spawnAtNode({ kind: "line" }, nw, nwidth, nt, owner, ns, nside);
  while (queue.length) grow(queue.pop());
  const sub32 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot32 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const RADII = [0.06, 0.046, 0.036, 0.028, 0.022, 0.017, 0.013, 0.01, 75e-4, 55e-4].map((r) => r * S);
  const freeRadius = (p) => {
    for (const r of RADII) if (!occ.hit(p[0], p[1], p[2], r)) return r;
    return 0;
  };
  function stalkTo(p, reach, before, sw0) {
    const cands = stems.near(p[0], p[1], p[2], reach).sort((a, b) => a[0] - b[0]);
    for (let ci = 0; ci < Math.min(4, cands.length); ci++) {
      const c = cands[ci][1];
      const v = sub32(p, c.w.p);
      const cw = c.w.clone();
      if (dot32(v, cw.d) < 0 && rnd() < 0.5) cw.d = cw.d.map((x) => -x);
      const sd = cw.side();
      const sv = dot32(v, sd);
      const ang = Math.atan2(Math.abs(sv), dot32(v, cw.d));
      if (ang < 0.15 || ang > 2) continue;
      const side = sv >= 0 ? 1 : -1;
      const sw = Math.max(13e-4 * S, Math.min(sw0, c.width * 0.75));
      const mid = shape.project((p[0] + c.w.p[0]) / 2, (p[1] + c.w.p[1]) / 2, (p[2] + c.w.p[2]) / 2);
      if (Math.hypot(v[0], v[1], v[2]) > before + c.width * 4 && occ.hit(mid[0], mid[1], mid[2], sw + GAP, c.owner, c.s, c.width * 4 + sw * 8)) continue;
      const own = ownerId++;
      const base = cw.offset(side * c.width * 0.5);
      const ww = base.clone();
      ww.turn(side * Math.min(ang * 0.6, 0.5));
      const h = Math.max(4e-3 * S, sw * 1.5);
      const pts = [];
      let s = 0;
      let ok = false;
      for (let it = 0; it < 60; it++) {
        const v2 = sub32(p, ww.p);
        const dist4 = Math.hypot(v2[0], v2[1], v2[2]);
        if (dist4 <= before + h * 0.5) {
          ok = true;
          break;
        }
        const a2 = Math.max(-0.4, Math.min(0.4, Math.atan2(dot32(v2, ww.side()), dot32(v2, ww.d))));
        ww.turn(a2);
        const st = Math.min(h, dist4 - before);
        ww.step(st, 0);
        s += st;
        if (occ.hit(ww.p[0], ww.p[1], ww.p[2], sw + GAP, own, s, sw * 4, c.owner, c.s, c.width * 4 + sw * 8)) break;
        pts.push([ww.clone(), s, a2]);
      }
      if (!ok) continue;
      return { w: ww, base, pts, own, sw, c, s, t: c.t + s };
    }
    return null;
  }
  function commitStalk(st) {
    if (!st.pts.length) return;
    const stem = stemBuilder(st.base.p, st.base.n, st.base.d, st.sw, st.c.t);
    let prev = 0;
    for (const [q, s, a] of st.pts) {
      occ.add(q.p[0], q.p[1], q.p[2], st.sw, st.own, s, st.c.t + s);
      addStemPt(q, st.sw, st.c.t + s, st.own, s);
      stem.add(q, st.sw, st.c.t + s, a / Math.max(s - prev, 1e-6), s - prev);
      prev = s;
    }
    stem.finish();
  }
  function attachLeaf(p, rf) {
    const W = Math.max(rf * 1.15 - GAP, 4e-3 * S);
    const L = W / rand(0.31, 0.37);
    const st = stalkTo(p, L * 0.8 + 0.04 * S, L * 0.42, W * 0.18);
    if (!st) return false;
    const short = st.pts.length < 3;
    if (!leaf(st.w, L, W, (rnd() < 0.5 ? -1 : 1) * rand(2, 10) / S, st.t, short ? st.c.owner : st.own, short ? st.c.s : st.s)) return false;
    commitStalk(st);
    return true;
  }
  function attachFlower(p, rf) {
    const R = rf - GAP;
    const st = stalkTo(p, R + 0.05 * S, R * 1.02, R * 0.12);
    if (!st) return false;
    const c = shape.project(st.w.p[0] + st.w.d[0] * R, st.w.p[1] + st.w.d[1] * R, st.w.p[2] + st.w.d[2] * R);
    if (occ.hit(c[0], c[1], c[2], R + GAP, st.c.owner, st.c.s, R * 2)) return false;
    commitStalk(st);
    occ.add(c[0], c[1], c[2], R, st.own, st.s, st.t);
    rosette(c, R, st.t);
    return true;
  }
  function attachFrond(p, rf) {
    const rho0 = (rf - GAP) / 1.45;
    if (rho0 < 0.026 * S) return false;
    const st = stalkTo(p, rf + 0.05 * S, rho0 * 1.1, 35e-4 * S);
    if (!st) return false;
    const v = sub32(p, st.w.p);
    const sg = dot32(v, st.w.side()) >= 0 ? 1 : -1;
    const short = st.pts.length < 3;
    if (!tryFrond(st.w, rho0, sg, st.t, short ? st.c.owner : st.own, short ? st.c.s : st.s)) return false;
    commitStalk(st);
    return true;
  }
  function attachBlossom(p, rf) {
    const L = rf * 1.8;
    const st = stalkTo(p, L + 0.04 * S, L * 0.55, 25e-4 * S);
    if (!st) return false;
    if (!tryBlossom(st.w, L, st.t, st.own, st.s)) return false;
    commitStalk(st);
    return true;
  }
  function attachScroll(p, rf) {
    const st = stalkTo(p, rf * 2 + 0.04 * S, rf * 1.2, 4e-3 * S);
    if (!st) return false;
    commitStalk(st);
    const w0 = st.sw;
    return grow({ kind: "scroll", walker: st.w.clone(), w0, w1: w0 * 0.5, L: rf * rand(3, 4.5), sign: rnd() < 0.5 ? 1 : -1, r0: rf * rand(0.7, 1), rEnd: w0 * rand(1.6, 2.2), depth: 3, t: st.t, parent: st.own, parentS: st.s });
  }
  function attachCurl(p, rf) {
    const st = stalkTo(p, rf * 2 + 0.03 * S, rf, 22e-4 * S);
    if (!st) return false;
    commitStalk(st);
    const w0 = st.sw;
    return grow({ kind: "tendril", walker: st.w.clone(), w0, w1: w0 * 0.6, L: rf * rand(2.5, 4), sign: rnd() < 0.5 ? 1 : -1, r0: rf * rand(0.5, 0.8), rEnd: w0 * 1.8, depth: 5, t: st.t, parent: st.own, parentS: st.s });
  }
  function freeScroll(q, rf) {
    const wk = new Walker(shape, q, [1, 0, 0]);
    const d = flowDir(wk) ?? randomDir();
    wk.setDir(rnd() < 0.5 ? d : d.map((v) => -v));
    const w0 = Math.min(rf * 0.12, 45e-4 * S);
    return grow({ kind: "scroll", walker: wk, w0, w1: w0 * 0.5, L: rf * rand(4, 6), sign: rnd() < 0.5 ? 1 : -1, r0: rf * rand(0.8, 1.2), rEnd: w0 * rand(1.6, 2.2), depth: 2, t: fillTime(q, 0.05) });
  }
  const fillPasses = [
    [0.036, 1],
    [0.022, 1],
    [0.013, 0.8],
    [9e-3, 0.4],
    [7e-3, 0.2]
  ];
  for (const [minR, amount] of fillPasses) {
    const n = Math.round(shape.area / (minR * S) ** 2 * amount * fill);
    for (let i = 0; i < n; i++) {
      const q = surfacePoint(shape);
      const p = [q[0], q[1], q[2]];
      if (occ.hit(p[0], p[1], p[2], minR * S)) continue;
      const rf = freeRadius(p);
      const r = rnd();
      if (rf >= 0.036 * S) {
        const ok = r < rosettes * 0.6 ? attachFlower(p, Math.min(rf, 0.065 * S)) || attachLeaf(p, rf * 0.8) : r < rosettes * 0.6 + fronds * 0.4 ? attachFrond(p, Math.min(rf, 0.07 * S)) || attachScroll(p, rf) : r < 0.85 ? attachScroll(p, rf) : attachLeaf(p, rf * 0.8);
        if (!ok) freeScroll(q, rf);
      } else if (rf >= 0.022 * S) {
        const ok = r < rosettes * 0.45 ? attachFlower(p, rf) : r < rosettes * 0.45 + fronds * 0.3 ? attachFrond(p, rf) || attachLeaf(p, rf) : r < rosettes * 0.45 + fronds * 0.3 + rosettes * 0.2 ? attachBlossom(p, rf) || attachLeaf(p, rf) : attachLeaf(p, rf) || r < 0.5 && attachScroll(p, rf);
        if (!ok) freeScroll(q, rf);
      } else if (rf >= 0.013 * S) {
        if (r < 0.75) attachLeaf(p, rf) || attachCurl(p, rf);
        else if (r < 0.75 + rosettes * 0.15) attachFlower(p, rf);
        else if (r < 0.75 + rosettes * 0.3) attachBlossom(p, rf) || attachCurl(p, rf);
        else attachCurl(p, rf);
      } else if (rf >= 9e-3 * S) {
        if (r < 0.55) attachLeaf(p, rf) || attachCurl(p, rf);
        else if (r < 0.85) attachCurl(p, rf) || attachLeaf(p, rf);
        else tryBead(p, rf * 0.7, fillTime(p, rf) + 0.02);
      } else if (r < 0.7) attachCurl(p, rf);
      else if (r < 0.8) tryBead(p, rf * 0.75, fillTime(p, rf) + 0.02);
      while (queue.length) grow(queue.pop());
    }
  }
  const SWEEP = [0.022, 0.013, 9e-3, 65e-4, 48e-4].map((r) => r * S);
  const step = 75e-4 * S;
  const samples = surfaceLattice(shape, step);
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [samples[i], samples[j]] = [samples[j], samples[i]];
  }
  for (const minR of SWEEP) {
    for (const q of samples) {
      const p = [q[0], q[1], q[2]];
      if (occ.hit(p[0], p[1], p[2], minR)) continue;
      const rf = freeRadius(p) || minR;
      const r = rnd();
      let ok = false;
      if (rf >= 0.022 * S) ok = (r < rosettes * 0.5 ? attachFlower(p, rf) : r < rosettes * 0.5 + fronds * 0.3 ? attachFrond(p, rf) : attachLeaf(p, rf)) || attachLeaf(p, rf) || attachScroll(p, rf) || freeScroll(q, rf);
      else if (rf >= 0.013 * S) ok = (r < 0.6 ? attachLeaf(p, rf) : r < 0.6 + rosettes * 0.3 ? attachFlower(p, rf) || attachBlossom(p, rf) : attachCurl(p, rf)) || attachLeaf(p, rf) || attachCurl(p, rf);
      else if (rf >= 9e-3 * S) ok = (r < 0.5 ? attachLeaf(p, rf) : attachCurl(p, rf)) || attachCurl(p, rf) || attachLeaf(p, rf);
      else ok = attachCurl(p, rf) || attachLeaf(p, rf * 1.1);
      while (queue.length) grow(queue.pop());
      if (ok) continue;
      if (rf >= 65e-4 * S && tryRosette(p, rf - GAP, fillTime(p, rf) + 0.03)) continue;
      tryBead(p, Math.max(rf - GAP, 22e-4 * S), fillTime(p, rf) + 0.02);
    }
  }
  return prims;
}

// ../src_cv/cv/10/patterns/weave.js
var sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
var scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var len = (a) => Math.hypot(a[0], a[1], a[2]);
var lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
var PointHash = class {
  constructor(cell) {
    this.cell = cell;
    this.map = /* @__PURE__ */ new Map();
  }
  key(i, j, k) {
    return i * 73856093 + j * 19349663 + k * 83492791;
  }
  find(p, tol) {
    const c = this.cell;
    const i0 = Math.floor(p[0] / c);
    const j0 = Math.floor(p[1] / c);
    const k0 = Math.floor(p[2] / c);
    for (let i = i0 - 1; i <= i0 + 1; i++)
      for (let j = j0 - 1; j <= j0 + 1; j++)
        for (let k = k0 - 1; k <= k0 + 1; k++) {
          const b = this.map.get(this.key(i, j, k));
          if (!b) continue;
          for (const [q, id] of b) if (Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < tol) return id;
        }
    return -1;
  }
  add(p, id) {
    const c = this.cell;
    const k = this.key(Math.floor(p[0] / c), Math.floor(p[1] / c), Math.floor(p[2] / c));
    const b = this.map.get(k);
    if (b) b.push([p, id]);
    else this.map.set(k, [[p, id]]);
  }
};
function makeMesh(shape, rawPts, rawFaces) {
  const hash = new PointHash(0.02);
  const V = [];
  const N = [];
  const remap = rawPts.map((p) => {
    if (shape.radialMap) p = shape.radialMap(p);
    else if (shape.radial) p = radialPoint(shape, p);
    const q = shape.project(p[0], p[1], p[2]);
    const pp = [q[0], q[1], q[2]];
    let id = hash.find(pp, 1e-6);
    if (id < 0) {
      id = V.length;
      V.push(pp);
      N.push([q[3], q[4], q[5]]);
      hash.add(pp, id);
    }
    return id;
  });
  const F = [];
  for (const f of rawFaces) {
    const loop = [];
    for (const i of f) {
      const id = remap[i];
      if (loop[loop.length - 1] !== id && loop[0] !== id) loop.push(id);
    }
    if (loop.length < 3) continue;
    const c = loop.reduce((s, i) => add(s, V[i]), [0, 0, 0]).map((x) => x / loop.length);
    let a = [0, 0, 0];
    for (let k = 0; k < loop.length; k++) a = add(a, cross(sub(V[loop[k]], c), sub(V[loop[(k + 1) % loop.length]], c)));
    const q = shape.project(c[0], c[1], c[2]);
    if (dot(a, [q[3], q[4], q[5]]) < 0) loop.reverse();
    F.push(loop);
  }
  return { V, N, F, hash };
}
function cubeMesh(shape, n, equiangular, rot) {
  const pts = [];
  const faces = [];
  const s = shape.bounds[0];
  for (const [a, b, c, sign] of [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]]) {
    const base = pts.length;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        let u = i / n * 2 - 1;
        let v = j / n * 2 - 1;
        if (equiangular) u = Math.tan(u * Math.PI / 4), v = Math.tan(v * Math.PI / 4);
        const p = [0, 0, 0];
        p[c] = sign * s;
        p[a] = u * s * sign;
        p[b] = v * s;
        pts.push(rot ? [dot(rot[0], p), dot(rot[1], p), dot(rot[2], p)] : p);
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = base + j * (n + 1) + i;
        faces.push([k, k + 1, k + n + 2, k + n + 1]);
      }
  }
  return makeMesh(shape, pts, faces);
}
function torusMesh(shape, nu, nv) {
  const { R, r } = shape;
  const pts = [];
  const faces = [];
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const u = i / nu * Math.PI * 2;
      const v = (j + 0.5) / nv * Math.PI * 2;
      pts.push([(R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u)]);
      const i1 = (i + 1) % nu;
      const j1 = (j + 1) % nv;
      faces.push([j * nu + i, j * nu + i1, j1 * nu + i1, j1 * nu + i]);
    }
  return makeMesh(shape, pts, faces);
}
function latLongMesh(shape, cell) {
  const lat0 = Math.acos(Math.min(0.9, 12 * cell / (2 * Math.PI)));
  const rings = Math.max(2, Math.round(2 * lat0 / cell) + 1);
  const pts = [];
  const ring = [];
  for (let j = 0; j < rings; j++) {
    const lat = lat0 - j / (rings - 1) * 2 * lat0;
    let M = 12;
    while (M * 2 * cell <= 2 * Math.PI * Math.cos(lat) * 1.2) M *= 2;
    const ids = [];
    for (let i = 0; i < M; i++) {
      const a = i / M * Math.PI * 2;
      ids.push(pts.length);
      pts.push([Math.cos(lat) * Math.cos(a), Math.sin(lat), Math.cos(lat) * Math.sin(a)]);
    }
    ring.push(ids);
  }
  const faces = [];
  for (let j = 0; j < rings - 1; j++) {
    const A = ring[j];
    const B = ring[j + 1];
    const big = A.length >= B.length ? A : B;
    const small = big === A ? B : A;
    const r = big.length / small.length;
    for (let k = 0; k < small.length; k++) {
      const top = [];
      for (let i = 0; i <= r; i++) top.push(big[(k * r + i) % big.length]);
      const bot = [small[(k + 1) % small.length], small[k]];
      faces.push(big === A ? [...top, ...bot] : [...bot.reverse(), ...top.reverse()]);
    }
  }
  faces.push(ring[0].slice());
  faces.push(ring[rings - 1].slice());
  return makeMesh(shape, pts, faces);
}
var symmetric = (mesh, images) => images.every((m) => mesh.V.every((p) => mesh.hash.find(applyImage(m, p), 2e-4) >= 0));
function weaveMesh(shape, cell, images) {
  const cands = [];
  if (shape.quadGrid) {
    cands.push(() => {
      const { pos, quads, cell: actual } = shape.quadGrid(cell);
      const pts = [];
      for (let i = 0; i < pos.length; i += 3) pts.push([pos[i], pos[i + 1], pos[i + 2]]);
      const mesh = makeMesh(shape, pts, quads);
      if (actual) mesh.cell = actual;
      return mesh;
    });
  } else if (shape.h !== void 0) {
    const n = Math.max(3, Math.round(2 * shape.h / cell));
    cands.push(() => cubeMesh(shape, n, false));
  } else if (shape.R !== void 0) {
    const nu = Math.max(12, Math.round(2 * Math.PI * shape.R / cell / 12) * 12);
    const nv = Math.max(4, Math.round(2 * Math.PI * shape.r / cell / 2) * 2);
    cands.push(() => torusMesh(shape, nu, nv));
  } else {
    const n = Math.max(3, Math.round(Math.PI / 2 / cell));
    cands.push(() => cubeMesh(shape, n, true));
    const ex = [1 / Math.SQRT2, -1 / Math.SQRT2, 0];
    const ey = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)];
    cands.push(() => cubeMesh(shape, n, true, [ex, ey, cross(ex, ey)]));
    cands.push(() => latLongMesh(shape, cell));
  }
  let first = null;
  for (const make of cands) {
    const mesh = make();
    first ??= mesh;
    if (symmetric(mesh, images)) return mesh.symmetric = true, mesh;
  }
  first.symmetric = !images.length;
  return first;
}
function weaveStrands(mesh, breakAt) {
  const { V, F } = mesh;
  const edges = /* @__PURE__ */ new Map();
  const ekey = (a, b) => a < b ? a * 1e7 + b : b * 1e7 + a;
  F.forEach((loop, f) => {
    for (let k = 0; k < loop.length; k++) {
      const a = loop[k];
      const b = loop[(k + 1) % loop.length];
      const key = ekey(a, b);
      let e = edges.get(key);
      if (!e) edges.set(key, e = { v: a, w: b, faces: [], mid: lerp2(V[a], V[b], 0.5) });
      e.faces.push(f);
    }
  });
  for (const e of edges.values()) {
    e.vp = V[e.v];
    e.wp = V[e.w];
    e.np = mesh.N[e.v];
    e.kind = e.faces.length === 2 ? breakAt(e) : 1;
  }
  const cornerEdges = (f, u) => {
    const loop = F[f];
    const k = loop.indexOf(u);
    const prev = loop[(k + loop.length - 1) % loop.length];
    const next = loop[(k + 1) % loop.length];
    return [edges.get(ekey(prev, u)), edges.get(ekey(u, next))];
  };
  const across = (e, f, u) => {
    const other = e.v === u ? e.w : e.v;
    const f2 = e.faces[0] === f ? e.faces[1] ?? f : e.faces[0];
    if (e.kind === 0) return [f2, other];
    if (e.kind === 1) return [f, other];
    return [f2, u];
  };
  const seen = /* @__PURE__ */ new Set();
  const loops = [];
  F.forEach((loop, f0) => {
    for (const u0 of loop) {
      if (seen.has(f0 * 1e7 + u0)) continue;
      const steps = [];
      let f = f0;
      let u = u0;
      let entered = cornerEdges(f, u)[0];
      for (let guard = 0; guard < 1e5; guard++) {
        seen.add(f * 1e7 + u);
        const [e1, e2] = cornerEdges(f, u);
        const out = e1 === entered ? e2 : e1;
        steps.push({ f, u, e: out, from: entered });
        [f, u] = across(out, f, u);
        entered = out;
        if (f === f0 && u === u0) break;
      }
      loops.push(steps);
    }
  });
  for (const steps of loops)
    for (const st of steps) {
      const e = st.e;
      if (e.kind !== 0) continue;
      const c = F[st.f].reduce((s, i) => add(s, V[i]), [0, 0, 0]).map((x) => x / F[st.f].length);
      const dir = sub(e.mid, c);
      const n = mesh.N[st.u];
      st.over = dot(cross(dir, sub(V[st.u], e.mid)), n) < 0;
    }
  return { edges, loops };
}
var faceCentre = (mesh, f) => mesh.F[f].reduce((s, i) => add(s, mesh.V[i]), [0, 0, 0]).map((x) => x / mesh.F[f].length);
function symmetricBreaks(images, inDomain2, chance, pick2, wall = null) {
  const memo = /* @__PURE__ */ new Map();
  return (e) => {
    const m0 = e.mid;
    for (const m of images) {
      const q = applyImage(m, m0);
      if (Math.abs(q[0] - m0[0]) + Math.abs(q[1] - m0[1]) + Math.abs(q[2] - m0[2]) < 1e-5 && m.det < 0) {
        const qv = applyImage(m, e.vp);
        return Math.abs(qv[0] - e.vp[0]) + Math.abs(qv[1] - e.vp[1]) + Math.abs(qv[2] - e.vp[2]) < 1e-5 ? 1 : 2;
      }
    }
    let rep = m0;
    if (!inDomain2(m0))
      for (const m of images) {
        const q = applyImage(m, m0);
        if (inDomain2(q)) {
          rep = q;
          break;
        }
      }
    const key = rep.map((x) => Math.round(x * 1e4)).join();
    if (!memo.has(key)) memo.set(key, wall?.(rep, e, m0) ? 1 : rnd() < chance ? pick2() : 0);
    return memo.get(key);
  };
}

// ../src_cv/cv/10/patterns/knotwork.js
function closedBSpline(ctrl, per) {
  const n = ctrl.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i + n - 1) % n];
    const p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % n];
    const p3 = ctrl[(i + 2) % n];
    const m = per(i);
    for (let k = 0; k < m; k++) {
      const t = k / m;
      const t2 = t * t;
      const t3 = t2 * t;
      const b0 = (1 - t) ** 3 / 6;
      const b1 = (3 * t3 - 6 * t2 + 4) / 6;
      const b2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
      const b3 = t3 / 6;
      out.push({ i, t, v: p0.v.map((_, c) => b0 * p0.v[c] + b1 * p1.v[c] + b2 * p2.v[c] + b3 * p3.v[c]) });
    }
  }
  return out;
}
function emitStrand(prims, occ, pts, crossings, opts) {
  const { images, style, gap, t0, chunk, owner } = opts;
  const n = pts.length;
  const s = [0];
  for (let k = 1; k <= n; k++) s.push(s[k - 1] + len(sub(pts[k % n].p, pts[k - 1].p)));
  const total = s[n];
  const sAt = (i, dk) => i + dk <= n ? s[i + dk] - s[i] : total - s[i] + s[i + dk - n];
  const chunks = Math.max(1, Math.round(total / chunk));
  const delays = Array.from({ length: chunks }, () => rand(0, chunk * 0.4));
  const time = (x) => {
    const c = Math.min(chunks - 1, Math.floor(x / total * chunks));
    const centre = (c + 0.5) / chunks * total;
    return t0 + delays[c] + Math.abs(x - centre);
  };
  const near = new Array(n).fill(null);
  for (const c of crossings)
    for (const dir of [1, -1])
      for (let dk = 0; dk < n; dk++) {
        const k = ((c.k + dir * dk) % n + n) % n;
        const along = dir > 0 ? sAt(c.k, dk) : sAt(k, dk);
        if (along > c.reach) break;
        if (!near[k] || near[k].arc > along) near[k] = { c, arc: along };
      }
  if (occ)
    for (let k = 0; k < n; k++) {
      const A = pts[k];
      const B = pts[(k + 1) % n];
      const m = Math.max(1, Math.ceil(len(sub(B.p, A.p)) / A.w));
      for (let j = 0; j < m; j++) {
        const p = lerp2(A.p, B.p, j / m);
        occ.add(p[0], p[1], p[2], A.w + gap, owner, 0, time(s[k] + (s[k + 1] - s[k]) * (j / m)));
      }
    }
  const g = style < 0 ? 1 : 2;
  for (let k = 0; k < n; k += g) {
    const k1 = Math.min(n, k + g);
    const A = pts[k];
    const B = pts[k1 % n];
    const M = pts[(k + (k1 - k >> 1)) % n];
    const w = (A.w + B.w) / 2;
    let c = null;
    for (let j = k; j <= k1; j++) {
      const q = near[j % n];
      if (q && (!c || q.arc < c.arc)) c = q;
    }
    c = c?.c;
    const mid = lerp2(A.p, B.p, 0.5);
    let sag2 = 0;
    let ang;
    if (style > 0 && k1 - k > 1) {
      const side = cross(M.n, sub(B.p, A.p));
      const l = len(side) || 1;
      sag2 = dot(sub(M.p, mid), side) / l;
      if (c?.dir) {
        const ex = sub(B.p, A.p).map((x) => x / (len(sub(B.p, A.p)) || 1));
        const ey = cross(M.n, ex);
        ang = Math.atan2(dot(c.dir, ey), dot(c.dir, ex));
      }
    } else if (style < 0 && c?.dir) {
      const ex = sub(B.p, A.p).map((x) => x / (len(sub(B.p, A.p)) || 1));
      const ey = cross(M.n, ex);
      sag2 = Math.atan2(dot(c.dir, ey), dot(c.dir, ex));
    }
    if (!inDomain(mid, images)) continue;
    let a = A.p.slice();
    let b = B.p.slice();
    if (style < 0) {
      const dir = sub(b, a);
      const l = len(dir) || 1;
      const u = dir.map((x) => x / l);
      const ext = (P, Q) => {
        const v = sub(Q, P);
        const lv = len(v) || 1;
        const c2 = Math.max(-1, Math.min(1, Math.abs(dot(u, v)) / lv));
        const half = Math.acos(c2) / 2;
        return Math.max(w * 0.2, Math.min(w * Math.tan(half), w * 3));
      };
      const ea = ext(pts[(k + n - 1) % n].p, A.p);
      const eb = ext(B.p, pts[(k1 + 1) % n].p);
      a = a.map((x, i) => x - u[i] * ea);
      b = b.map((x, i) => x + u[i] * eb);
    }
    prims.push({
      type: RIBBON,
      a,
      b,
      w: w * style,
      sag: sag2,
      c: c ? c.p.slice() : A.p.slice(),
      rc: c ? c.over ? -c.w : c.w + gap : 0,
      ang,
      ta: time(s[k]),
      tb: time(s[k1]),
      h: 1
    });
    const r = prims[prims.length - 1];
    if (r.ta > r.tb) [r.a, r.b, r.ta, r.tb, r.sag] = [r.b, r.a, r.tb, r.ta, style > 0 ? -r.sag : r.sag];
  }
  return total;
}
function knotwork(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const rosettes = opts.rosettes ?? 0.5;
  let images = kit.images;
  let cell = 0.085 * S * rand(0.9, 1.15);
  const mesh = weaveMesh(shape, cell, images);
  cell = mesh.cell ?? cell;
  if (!mesh.symmetric) images = [];
  const dom = (p) => inDomain(p, images);
  const noise = createNoise(rnd);
  const nf = 1.1 / S;
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const nv = (p) => noise(p[0] * nf + off[0], p[1] * nf + off[1], p[2] * nf + off[2]);
  const walled = rnd() < 0.5;
  const l0 = rand(-0.15, 0.15);
  const levels = [l0, l0 + 0.32, l0 - 0.32];
  const wall = (rep, e) => {
    if (!walled) return false;
    const ed = sub(e.wp, e.vp);
    const el = len(ed);
    const pd = cross(e.np, ed).map((x) => x / el);
    const h = el * 0.25;
    const gp = (nv([e.mid[0] + pd[0] * h, e.mid[1] + pd[1] * h, e.mid[2] + pd[2] * h]) - nv([e.mid[0] - pd[0] * h, e.mid[1] - pd[1] * h, e.mid[2] - pd[2] * h])) / (2 * h);
    if (Math.abs(gp) < 0.35 * nf) return false;
    const ga = (nv(e.wp) - nv(e.vp)) / el;
    if (Math.abs(ga) > Math.abs(gp) * 0.6) return false;
    const m = nv(e.mid);
    return levels.some((l) => Math.abs((m - l) / gp) < el * 0.34);
  };
  const breaks = symmetricBreaks(images, dom, (walled ? 0.03 : 0.05) + flow * (walled ? 0.12 : 0.3), () => rnd() < 0.5 ? 1 : 2, wall);
  const { loops } = weaveStrands(mesh, breaks);
  const prims = [];
  const occ = new Occupancy(0.03 * S, shape.bounds);
  const GAP = 25e-4 * S;
  const widthK = rand(0.16, 0.19);
  const centres = mesh.F.map((_, f) => faceCentre(mesh, f));
  const project = (p) => shape.project(p[0], p[1], p[2]);
  let owner = 0;
  for (const steps of loops) {
    const ctrl = [];
    const junction = [];
    for (const st of steps) {
      const { f, u, e } = st;
      const size = (len(sub(mesh.V[e.v], mesh.V[e.w])) + len(sub(mesh.V[st.from.v], mesh.V[st.from.w]))) / 2;
      const w = size * widthK;
      ctrl.push({ v: [...lerp2(centres[f], mesh.V[u], 0.45), w] });
      let J = e.mid;
      if (e.kind === 1) J = lerp2(e.mid, centres[f], 0.32);
      else if (e.kind === 2) J = lerp2(e.mid, mesh.V[u], 0.32);
      junction.push(ctrl.length);
      ctrl.push({ v: [...J, w], st });
    }
    const per = (i) => Math.max(2, Math.ceil(len(sub(ctrl[(i + 1) % ctrl.length].v, ctrl[i].v)) / (ctrl[i].v[3] * 0.9)));
    const samples2 = closedBSpline(ctrl, per);
    const pts = samples2.map((q) => {
      const r = project(q.v);
      return { p: [r[0], r[1], r[2]], n: [r[3], r[4], r[5]], w: q.v[3] };
    });
    const crossings = [];
    samples2.forEach((q, k) => {
      if (q.t !== 0) return;
      const c = ctrl[q.i];
      if (!c.st || c.st.e.kind !== 0) return;
      const e = c.st.e;
      const ed = sub(mesh.V[e.w], mesh.V[e.v]);
      const eu = ed.map((x) => x / (len(ed) || 1));
      const t = sub(pts[(k + 1) % pts.length].p, pts[(k + pts.length - 1) % pts.length].p);
      const d = t.map((x) => x / (len(t) || 1));
      const de = dot(d, eu);
      const dir = eu.map((x, i) => 2 * de * x - d[i]);
      crossings.push({ k, over: c.st.over, p: pts[k].p, w: c.v[3], reach: c.v[3] * 3.2, dir });
    });
    emitStrand(prims, occ, pts, crossings, { images, style: 1, gap: GAP, t0: 0, chunk: 0.5 * S, owner: owner++ });
  }
  const step = cell * 0.12;
  const samples = surfaceLattice(shape, step).filter(dom);
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [samples[i], samples[j]] = [samples[j], samples[i]];
  }
  occ.images = images;
  const RADII = [0.3, 0.24, 0.19, 0.15, 0.12, 0.095, 0.075].map((r) => r * cell);
  const minR = cell * (0.16 - 0.08 * fill);
  for (const q of samples) {
    const p = [q[0], q[1], q[2]];
    if (occ.hit(p[0], p[1], p[2], minR)) continue;
    let rf = 0;
    for (const r of RADII) if (!occ.hit(p[0], p[1], p[2], r)) {
      rf = r;
      break;
    }
    if (rf < minR) continue;
    const t = (occ.nearestTime(p[0], p[1], p[2], cell) ?? 0) + 0.05;
    const R = rf - GAP;
    occ.add(p[0], p[1], p[2], R, owner++, 0, t);
    if (R > cell * 0.17 && rnd() < 0.3 + rosettes) {
      prims.push({ type: ROSETTE, a: p, b: [1, 0, 0], R, petals: rnd() < 0.5 ? 5 : 6, layers: 2, seed: rnd(), kind: rnd() < 0.5 ? DAISY : FIVE, ta: t, tb: t + R * 4 });
    } else prims.push({ type: BEAD, a: p, R: R * 0.9, ta: t, tb: t + 0.01 });
  }
  prims.whole = !mesh.symmetric;
  return prims;
}

// ../src_cv/cv/10/patterns/levels.js
var dot2 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
var Grid = class {
  constructor(cell) {
    this.cell = cell;
    this.map = /* @__PURE__ */ new Map();
  }
  key(p, di = 0, dj = 0, dk = 0) {
    const c = this.cell;
    return (Math.floor(p[0] / c) + di) * 73856093 + (Math.floor(p[1] / c) + dj) * 19349663 + (Math.floor(p[2] / c) + dk) * 83492791;
  }
  add(p, v = p) {
    const k = this.key(p);
    const b = this.map.get(k);
    if (b) b.push(v);
    else this.map.set(k, [v]);
  }
  // The nearest entry within the cell size, as [distance, entry].
  nearest(p, pos = (v) => v) {
    let best = [Infinity, null];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const b = this.map.get(this.key(p, i, j, k));
          if (!b) continue;
          for (const v of b) {
            const d = dist(p, pos(v));
            if (d < best[0]) best = [d, v];
          }
        }
    return best;
  }
};
function levelField(shape, images, { axis, amp, nf, noise, off, K = 18, slope, fold = true }) {
  const group = [[1, 0, 0, 0, 1, 0, 0, 0, 1], ...fold ? images : []];
  const f = (p) => (slope ? slope(p) : dot2(p, axis)) + amp * noise(p[0] * nf + off[0], p[1] * nf + off[1], p[2] * nf + off[2]);
  const axes = group.map((m) => [m[0] * axis[0] + m[3] * axis[1] + m[6] * axis[2], m[1] * axis[0] + m[4] * axis[1] + m[7] * axis[2], m[2] * axis[0] + m[5] * axis[1] + m[8] * axis[2]]);
  const phi = group.length === 1 ? f : (p) => {
    const dots = slope ? group.map((m2) => slope(applyImage(m2, p))) : axes.map((a) => dot2(p, a));
    let md = -Infinity;
    for (const x of dots) md = Math.max(md, x);
    const v = [];
    for (let i = 0; i < dots.length; i++) if (dots[i] > md - 2 * amp - 8 / K) v.push(f(applyImage(group[i], p)));
    let m = -Infinity;
    for (const x of v) m = Math.max(m, x);
    let s = 0;
    for (const x of v) s += Math.exp(K * (x - m));
    return m + Math.log(s) / K;
  };
  const field = (p, n) => {
    const e = 2e-4;
    const v = phi(p);
    const g = [(phi([p[0] + e, p[1], p[2]]) - v) / e, (phi([p[0], p[1] + e, p[2]]) - v) / e, (phi([p[0], p[1], p[2] + e]) - v) / e];
    const k = dot2(g, n);
    return [v, [g[0] - n[0] * k, g[1] - n[1] * k, g[2] - n[2] * k]];
  };
  const toLevel = (p, l) => {
    let q = shape.project(p[0], p[1], p[2]);
    for (let it = 0; it < 2; it++) {
      const [v, g] = field(q, [q[3], q[4], q[5]]);
      const gg = dot2(g, g);
      if (gg < 1e-8) return null;
      const t = (v - l) / gg;
      if (Math.abs(v - l) < 1e-6) break;
      q = shape.project(q[0] - g[0] * t, q[1] - g[1] * t, q[2] - g[2] * t);
    }
    return q;
  };
  function sample(step) {
    const samples = surfaceLattice(shape, step).map((q) => {
      const [v, g] = field(q, [q[3], q[4], q[5]]);
      return { p: [q[0], q[1], q[2]], v, g: Math.hypot(g[0], g[1], g[2]) };
    });
    samples.sort((a, b) => b.v - a.v);
    const gs = samples.map((s) => s.g).sort((a, b) => a - b);
    return { samples, vMax: samples[0].v, vMin: samples[samples.length - 1].v, gMed: gs[gs.length >> 1] };
  }
  function trace(q, l, taken, H2, maxSteps = 4e3) {
    const halves = [];
    let closed = false;
    for (const sg of [1, -1]) {
      const pts = [];
      const w = new Walker(shape, [q[0], q[1], q[2]], [1, 0, 0]);
      let prevDir = null;
      for (let i = 0; i < maxSteps; i++) {
        const [, g] = field(w.p, w.n);
        const gl = Math.hypot(g[0], g[1], g[2]);
        if (gl < 1e-5) break;
        const n = w.n;
        let d = [(n[1] * g[2] - n[2] * g[1]) / gl, (n[2] * g[0] - n[0] * g[2]) / gl, (n[0] * g[1] - n[1] * g[0]) / gl];
        if (!prevDir) d = d.map((x) => x * sg);
        else if (dot2(d, prevDir) < 0) d = d.map((x) => -x);
        w.setDir(d);
        prevDir = w.d.slice();
        const from = w.p.slice();
        w.step(H2, 0);
        const r = toLevel(w.p, l);
        if (!r) break;
        w.p = [r[0], r[1], r[2]];
        w.n = [r[3], r[4], r[5]];
        if ((w.p[0] - from[0]) * d[0] + (w.p[1] - from[1]) * d[1] + (w.p[2] - from[2]) * d[2] < H2 * 0.25) break;
        if (pts.length >= 32 && dist(w.p, pts[pts.length - 32]) < H2 * 4) break;
        if (sg > 0 && i > 8 && dist(w.p, q) < H2 * 1.2) {
          closed = true;
          break;
        }
        if (taken(w.p)) break;
        pts.push(w.p.slice());
      }
      halves.push(pts);
      if (closed) break;
    }
    const seed = [q[0], q[1], q[2]];
    if (closed) return { pts: [seed, ...halves[0]], closed };
    return { pts: [...halves[1].reverse(), seed, ...halves[0]], closed };
  }
  const arcs = (pts, closed) => {
    const s = [0];
    const n = pts.length;
    for (let i = 1; i < n + (closed ? 1 : 0); i++) s.push(s[i - 1] + dist(pts[i % n], pts[i - 1]));
    return s;
  };
  const at2 = (pts, s, x) => {
    let lo = 0;
    let hi = s.length - 1;
    x = Math.max(0, Math.min(s[hi], x));
    while (hi - lo > 1) {
      const m = lo + hi >> 1;
      if (s[m] <= x) lo = m;
      else hi = m;
    }
    const t = (x - s[lo]) / Math.max(s[hi] - s[lo], 1e-12);
    const a = pts[lo % pts.length];
    const b = pts[hi % pts.length];
    const q = shape.project(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
    return [q[0], q[1], q[2]];
  };
  const dom = (p) => inDomain(p, images);
  const boundary = (a, b) => {
    for (let i = 0; i < 24; i++) {
      const m = shape.project((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      const mp = [m[0], m[1], m[2]];
      if (dom(mp)) a = mp;
      else b = mp;
    }
    return a;
  };
  const onMirror = (p) => images.some((m) => m.det < 0 && dist(applyImage(m, p), p) < 1e-4);
  return { phi, field, toLevel, sample, trace, arcs, at: at2, dom, boundary, onMirror };
}

// ../src_cv/cv/10/patterns/scales.js
var sub2 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function scales(shape, opts, kit, style) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const images = kit.images;
  const picked = Math.floor(rnd() * 3);
  const kind = style ?? picked;
  const D = S * (kind === 3 ? 0.088 : kind === 2 ? 0.049 : 0.058) * rand(0.9, 1.12);
  const Dr = D * (kind === 1 ? 0.56 : 0.5);
  const noise = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const axis = norm2([rand(-0.5, 0.5), 1, rand(-0.5, 0.5)]);
  const amp = 0.06 + 0.3 * flow;
  const nf = 1.3 / S;
  const { field, toLevel, sample, trace: traceLevel, arcs, at: at2, dom, boundary, onMirror } = levelField(shape, images, { axis, amp, nf, noise, off });
  const step = Math.min(D * 0.7, 0.04 * S);
  const { samples, vMax, vMin, gMed } = sample(step);
  const H2 = D * 0.4;
  const trace = (q, l2, taken) => traceLevel(q, l2, taken, H2);
  const prims = [];
  const placed = new Grid(D * 1.2);
  const occ = new Occupancy(0.03 * S, shape.bounds);
  const GAP = 2e-3 * S;
  const score = (ps) => ps.reduce((acc, p) => acc + Math.min(placed.nearest(p, (v) => v.p)[0], D), 0);
  function addScale(p, spacing, rowIndex) {
    if (placed.nearest(p, (v) => v.p)[0] < D * 0.3) return;
    const q = shape.project(p[0], p[1], p[2]);
    const n = [q[3], q[4], q[5]];
    const [, g] = field(p, n);
    const gl = Math.hypot(g[0], g[1], g[2]) || 1;
    const b = [-g[0] / gl, -g[1] / gl, -g[2] / gl];
    const W = Math.min(spacing, D * 1.6) * (kind === 1 ? 0.53 : 0.5);
    const L = W + Dr * 1.85;
    const t2 = rowIndex + rand(0, 0.4);
    prims.push({ type: SCALE, a: p, b, L, W, Dr, kind, seed: rnd(), ta: t2, tb: t2 + 1.6 });
    placed.add(p, { p });
    const tip2 = [p[0] + b[0] * (L - W), p[1] + b[1] * (L - W), p[2] + b[2] * (L - W)];
    occ.add(tip2[0], tip2[1], tip2[2], W, -2, 0, t2);
  }
  const lines = new Grid(Dr * 1.1);
  const addLine = (p) => {
    lines.add(p);
    for (const m of images) lines.add(applyImage(m, p));
  };
  const gapTo = (p) => lines.nearest(p)[0];
  function placeRow(pts, closed, t2) {
    const n = pts.length;
    const inDom = pts.map(dom);
    const gap = pts.map(gapTo);
    const flags = pts.map((p, i) => inDom[i] && gap[i] >= Dr * 0.6);
    const ready = (idx) => idx.filter((i) => gap[i] >= Dr * 0.92).length >= idx.length * 0.6;
    if (closed && flags.every((x) => x)) {
      if (!ready(pts.map((_, i) => i))) return;
      const s = arcs(pts, closed);
      const total = s[s.length - 1];
      const count = Math.round(total / D);
      if (count < 5) return;
      const sp = total / count;
      let best = null;
      let bestScore = -1;
      for (let c = 0; c < 6; c++) {
        const ph = c / 6 * sp;
        const ps = Array.from({ length: count }, (_, i) => at2(pts, s, ph + i * sp));
        const sc = score(ps);
        if (sc > bestScore) bestScore = sc, best = ps;
      }
      for (const p of best) addScale(p, sp, t2);
      pts.forEach(addLine);
      return;
    }
    let start = 0;
    if (closed) start = Math.max(0, flags.findIndex((x) => !x));
    const order = Array.from({ length: n }, (_, i) => (start + i) % n);
    let run = [];
    const flush = () => {
      if (run.length < 3 || !ready(run)) return void (run = []);
      const rp = run.map((i) => pts[i]);
      const i0 = run[0];
      const i1 = run[run.length - 1];
      const prevI = (i0 + n - 1) % n;
      const nextI = (i1 + 1) % n;
      let mirror0 = false;
      let mirror1 = false;
      if ((closed || i0 > 0) && !inDom[prevI]) {
        const b = boundary(pts[i0], pts[prevI]);
        rp.unshift(b);
        mirror0 = onMirror(b);
      }
      if ((closed || i1 < n - 1) && !inDom[nextI]) {
        const b = boundary(pts[i1], pts[nextI]);
        rp.push(b);
        mirror1 = onMirror(b);
      }
      run = [];
      const rs = arcs(rp, false);
      const L = rs[rs.length - 1];
      if (L < D * 0.6) return;
      const count = Math.max(1, Math.round(L / D));
      const sp = L / count;
      let best = null;
      let bestScore = -1;
      for (const ph of [0, 0.5]) {
        const ps = [];
        for (let i = 0; i <= count; i++) {
          const x = (i + ph) * sp;
          if (x > L + 1e-9) break;
          if (i === count && ph === 0 && !mirror1) break;
          if (i === 0 && ph === 0 && !mirror0 && mirror1) continue;
          ps.push(at2(rp, rs, x));
        }
        const sc = score(ps) - (ps.length ? 0 : 1);
        if (sc > bestScore) bestScore = sc, best = ps;
      }
      for (const p of best) addScale(p, sp, t2);
      rp.forEach(addLine);
    };
    for (const i of order) {
      if (flags[i]) run.push(i);
      else flush();
    }
    flush();
  }
  let l = vMax - Dr * gMed * 0.3;
  let t = 0;
  for (let guard = 0; guard < 4e3 && l > vMin; guard++) {
    const rowGrid = new Grid(H2 * 2);
    const taken = (p) => rowGrid.nearest(p)[0] < H2 * 0.8;
    const gsRow = [];
    for (const smp of samples) {
      if (Math.abs(smp.v - l) > smp.g * step * 0.75) continue;
      if (taken(smp.p)) continue;
      const q = toLevel(smp.p, l);
      if (!q || taken([q[0], q[1], q[2]])) continue;
      const { pts, closed } = trace(q, l, taken);
      for (const p of pts) rowGrid.add(p);
      if (pts.length < 3) continue;
      for (const p of pts.filter((_, i) => i % 6 === 0)) {
        const qq = shape.project(p[0], p[1], p[2]);
        gsRow.push(Math.hypot(...field(p, [qq[3], qq[4], qq[5]])[1]));
      }
      placeRow(pts, closed, t);
    }
    gsRow.sort((a, b) => a - b);
    const g = gsRow.length ? gsRow[Math.floor(gsRow.length * 0.9)] : gMed;
    l -= Dr * 0.3 * Math.max(g, gMed * 0.1);
    t += 0.3;
  }
  const tip = (p) => [p.a[0] + p.b[0] * (p.L - p.W), p.a[1] + p.b[1] * (p.L - p.W), p.a[2] + p.b[2] * (p.L - p.W)];
  let maxW = 0;
  for (const p of prims) maxW = Math.max(maxW, p.W);
  const tips = new Grid(maxW * 2.2);
  for (const p of prims) {
    const t2 = tip(p);
    tips.add(t2, t2);
    for (const m of images) {
      const ti = applyImage(m, t2);
      tips.add(ti, ti);
    }
  }
  for (const p of prims) {
    const T = tip(p);
    const q = shape.project(p.a[0], p.a[1], p.a[2]);
    const n = [q[3], q[4], q[5]];
    const b = p.b;
    const side = [n[1] * b[2] - n[2] * b[1], n[2] * b[0] - n[0] * b[2], n[0] * b[1] - n[1] * b[0]];
    const found = [];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const cell = tips.map.get(tips.key(T, i, j, k));
          if (!cell) continue;
          for (const o of cell) {
            const e = sub2(o, T);
            const du = dot3(e, b) / p.W;
            const dv = dot3(e, side) / p.W;
            const r = Math.hypot(du, dv);
            if (du < -0.25 && r < 2.1 && du > -3.4 && Math.abs(dv) < 1.9) found.push([r, du, dv]);
          }
        }
    found.sort((x, y) => x[0] - y[0]);
    p.nb = found.slice(0, 3).map(([, du, dv]) => [du, dv]);
    if (!p.nb.some(([du, dv]) => du < -1.2 && Math.abs(dv) < 0.7)) {
      if (p.nb.length === 3) p.nb.pop();
      p.nb.push([-2 * Dr / p.W, 0]);
    }
  }
  occ.images = images;
  const fillSamples = samples.filter((s) => dom(s.p));
  for (let i = fillSamples.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [fillSamples[i], fillSamples[j]] = [fillSamples[j], fillSamples[i]];
  }
  const RADII = [0.16, 0.12, 0.09, 0.07, 0.05, 0.036, 0.026, 0.018, 0.012].map((r) => r * S);
  for (const smp of fillSamples) {
    const p = smp.p;
    let rf = 0;
    for (const r of RADII)
      if (!occ.hit(p[0], p[1], p[2], r)) {
        rf = r;
        break;
      }
    if (rf < 0.012 * S) continue;
    const R = rf * 1.12 - GAP;
    const t2 = (occ.nearestTime(p[0], p[1], p[2], 0.2) ?? 0) + 0.5;
    occ.add(p[0], p[1], p[2], R, -1, 0, t2);
    if (R > 0.03 * S) prims.push({ type: ROSETTE, a: p, b: [1, 0, 0], R, petals: 8 + Math.floor(rnd() * 6), layers: R > 0.06 * S ? 3 : 2, seed: rnd(), kind: [DAISY, PEONY, CHRYS][Math.floor(rnd() * 3)], ta: t2, tb: t2 + 2 });
    else prims.push({ type: BEAD, a: p, R: R * 0.85, ta: t2, tb: t2 + 0.2 });
  }
  return prims;
}

// ../src_cv/cv/10/patterns/arabesque.js
var normalize = (a) => scale(a, 1 / (len(a) || 1));
function arabesque(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const rosettes = opts.rosettes ?? 0.5;
  const lobes = opts.lobes ?? 3;
  let images = kit.images;
  const dom = (p) => inDomain(p, images);
  let cell = 0.15 * S * rand(0.9, 1.12);
  const mesh = weaveMesh(shape, cell, images);
  cell = mesh.cell ?? cell;
  if (!mesh.symmetric) images = [];
  const breaks = symmetricBreaks(images, dom, flow * 0.12, () => 1);
  const { loops } = weaveStrands(mesh, breaks);
  const theta = rand(56, 68) * Math.PI / 180;
  const centres = mesh.F.map((_, f) => faceCentre(mesh, f));
  const onSurf = (p) => {
    const q = shape.project(p[0], p[1], p[2]);
    return [q[0], q[1], q[2]];
  };
  const normalAt = (p) => {
    const q = shape.project(p[0], p[1], p[2]);
    return [q[3], q[4], q[5]];
  };
  const hankin = /* @__PURE__ */ new Map();
  function X(f, u, e1, e2) {
    const key = f * 1e7 + u;
    if (hankin.has(key)) return hankin.get(key);
    const c = centres[f];
    const nf = normalAt(c);
    const ray = (e3) => {
      const m = e3.mid;
      const along = normalize(sub(mesh.V[u], m));
      let inward = cross(nf, along);
      if (dot(inward, sub(c, m)) < 0) inward = scale(inward, -1);
      return [m, add(scale(along, Math.cos(theta)), scale(normalize(inward), Math.sin(theta)))];
    };
    const [p1, d1] = ray(e1);
    const [p2, d2] = ray(e2);
    const r = sub(p1, p2);
    const a = dot(d1, d1);
    const b = dot(d1, d2);
    const cc = dot(d2, d2);
    const d = dot(d1, r);
    const e = dot(d2, r);
    const den = a * cc - b * b;
    let x;
    if (Math.abs(den) < 1e-9) x = lerp2(c, mesh.V[u], 0.5);
    else {
      const t = (b * e - cc * d) / den;
      const s = (a * e - b * d) / den;
      x = lerp2(add(p1, scale(d1, t)), add(p2, scale(d2, s)), 0.5);
      const k = dot(sub(x, mesh.V[u]), sub(c, mesh.V[u])) / dot(sub(c, mesh.V[u]), sub(c, mesh.V[u]));
      if (!(k > 0.15 && k < 0.98)) x = lerp2(mesh.V[u], c, 0.6);
    }
    x = onSurf(x);
    hankin.set(key, x);
    return x;
  }
  const prims = [];
  const occ = new Occupancy(0.03 * S, shape.bounds);
  const GAP = 22e-4 * S;
  const ws = cell * rand(0.055, 0.07);
  let owner = 0;
  const cornerOf = /* @__PURE__ */ new Map();
  for (const steps of loops) {
    const pts = [];
    const crossings = [];
    const n = steps.length;
    for (let i = 0; i < n; i++) {
      const st = steps[i];
      const e = st.from;
      let J = e.mid;
      const prev = steps[(i + n - 1) % n];
      if (e.kind === 1) J = lerp2(e.mid, centres[st.f], 0.28);
      J = onSurf(J);
      const x = X(st.f, st.u, st.from, st.e);
      cornerOf.set(st.f * 1e7 + st.u, x);
      const seg = (a) => pts.push({ p: a, n: normalAt(a), w: ws });
      if (e.kind === 0) {
        const ed = sub(mesh.V[e.w], mesh.V[e.v]);
        const eu = scale(ed, 1 / len(ed));
        const d = normalize(sub(X(st.f, st.u, st.from, st.e), J));
        const dir = sub(scale(eu, 2 * dot(d, eu)), d);
        crossings.push({ k: pts.length, over: prev.over, p: J, w: ws, reach: ws * 4, dir });
      }
      seg(J);
      seg(x);
    }
    emitStrand(prims, occ, pts, crossings, { images, style: -1, gap: GAP, t0: 0, chunk: 0.6 * S, owner: owner++ });
  }
  occ.images = images;
  const strapTime = (p) => occ.nearestTime(p[0], p[1], p[2], cell) ?? 0;
  function palmette(p, dir, Lmax, t, skip = -1) {
    let L = Lmax;
    const w0 = new Walker(shape, p, dir);
    for (let attempt = 0; attempt < 4 && L > 0.014 * S; attempt++, L *= 0.8) {
      const W = L * rand(0.48, 0.56);
      const discs = [];
      const w = w0.clone();
      let ok = true;
      for (let i = 0; i <= 5; i++) {
        const u = i / 5;
        const hw = W * (0.3 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7) * (u > 0.8 ? 0.8 : 1);
        if (occ.hit(w.p[0], w.p[1], w.p[2], hw + GAP, skip, 0, 1e9)) {
          ok = false;
          break;
        }
        discs.push([w.p.slice(), hw]);
        w.step(L / 5, 0);
      }
      if (!ok) continue;
      const id = owner++;
      for (const [q, r] of discs) occ.add(q[0], q[1], q[2], r, id, 0, t);
      prims.push({ type: PALMETTE, a: w0.p.slice(), b: w0.d.slice(), L, W, lobes: Math.max(2, Math.min(4, Math.round(lobes * 0.8))), seed: rnd(), spread: rand(0.3, 0.8), ta: t, tb: t + L * 3 });
      return true;
    }
    return false;
  }
  function boss(p, t) {
    let r = cell * rand(0.14, 0.2);
    while (r > 8e-3 * S && occ.hit(p[0], p[1], p[2], r + GAP)) r *= 0.85;
    if (r <= 8e-3 * S) return [0, -1];
    const id = owner++;
    occ.add(p[0], p[1], p[2], r, id, 0, t);
    const big = r > 0.016 * S && rnd() < 0.75 + rosettes * 0.25;
    if (big) prims.push({ type: ROSETTE, a: p, b: [1, 0, 0], R: r, petals: [6, 8, 12][Math.floor(rnd() * 3)], layers: 2, seed: rnd(), kind: [DAISY, FIVE, CHRYS][Math.floor(rnd() * 3)], ta: t, tb: t + r * 6 });
    else prims.push({ type: BEAD, a: p, R: r * 0.85, ta: t, tb: t + 0.01 });
    return [r, id];
  }
  const stars = [];
  mesh.F.forEach((loop, f) => {
    const arms = loop.map((u, k) => onSurf(lerp2(mesh.V[u], mesh.V[loop[(k + 1) % loop.length]], 0.5)));
    stars.push({ c: onSurf(centres[f]), arms });
  });
  const vertexArms = mesh.V.map(() => []);
  mesh.F.forEach((loop, f) => {
    for (const u of loop) {
      const x = cornerOf.get(f * 1e7 + u);
      if (x) vertexArms[u].push(x);
    }
  });
  mesh.V.forEach((v, u) => stars.push({ c: v, arms: vertexArms[u] }));
  for (const st of stars) {
    if (!dom(st.c)) continue;
    const t = strapTime(st.c) + 0.05 * S;
    const [r, id] = boss(st.c, t);
    for (const a of st.arms) {
      const d = sub(a, st.c);
      const l = len(d);
      const base = onSurf(add(st.c, scale(d, r * 0.85 / l)));
      palmette(base, d, (l - r) * 0.85, t + r, id);
    }
  }
  function scroll(p, rf, t) {
    const q = shape.project(p[0], p[1], p[2]);
    const w = new Walker(shape, p, cross([q[3], q[4], q[5]], [0.3, 1, 0.2]));
    w.turn(rand(0, Math.PI * 2));
    const sign = rnd() < 0.5 ? 1 : -1;
    const width = Math.max(12e-4 * S, rf * 0.11);
    let r = rf * 0.95;
    const h = width * 1.5;
    const id = owner++;
    const pts = [[w.p.slice(), w.n.slice(), w.d.slice()]];
    let s = 0;
    for (let i = 0; i < 80 && r > width * 1.4; i++) {
      w.step(h, sign / r);
      s += h;
      r *= 0.965;
      if (occ.hit(w.p[0], w.p[1], w.p[2], width + GAP, id, s, width * 4)) break;
      occ.add(w.p[0], w.p[1], w.p[2], width, id, s, t + s);
      pts.push([w.p.slice(), w.n.slice(), w.d.slice()]);
    }
    if (pts.length < 6) return false;
    for (let i = 0; i + 2 < pts.length; i += 2) {
      const A = pts[i][0];
      const B = pts[i + 2][0];
      const side = cross(pts[i][1], pts[i][2]);
      const ab = sub(B, A);
      const ds = dot(ab, side);
      const ww = width * (1 - 0.4 * i / pts.length);
      const ta = t + i * h;
      if (Math.abs(ds) < 1e-7) prims.push({ type: STROKE, a: A, b: B, ra: ww, rb: ww, ta, tb: ta + 2 * h, h: 1 });
      else {
        const rho = dot(ab, ab) / (2 * ds);
        prims.push({ type: ARC, a: A, b: B, c: add(A, scale(side, rho)), ra: ww, rb: ww * 0.97, ta, tb: ta + 2 * h, h: 1 });
      }
    }
    const end = pts[pts.length - 1][0];
    prims.push({ type: BEAD, a: end, R: width * 1.6, ta: t + s, tb: t + s + 0.01 });
    return true;
  }
  const step = 0.011 * S;
  const samples = surfaceLattice(shape, step).filter(dom);
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [samples[i], samples[j]] = [samples[j], samples[i]];
  }
  const RADII = [0.04, 0.03, 0.022, 0.016, 0.012, 9e-3, 65e-4, 48e-4].map((r) => r * S);
  for (const minR of [0.016, 85e-4].map((r) => r * S)) {
    for (const p of samples) {
      if (occ.hit(p[0], p[1], p[2], minR)) continue;
      let rf = 0;
      for (const r2 of RADII)
        if (!occ.hit(p[0], p[1], p[2], r2)) {
          rf = r2;
          break;
        }
      if (rf < minR) continue;
      const t = strapTime(p) + 0.1 * S;
      const r = rnd();
      if (rf >= 0.012 * S && r < 0.5 * fill + 0.2 && scroll(p, rf, t)) continue;
      if (rf >= 0.012 * S) {
        const q = shape.project(p[0], p[1], p[2]);
        const d = cross([q[3], q[4], q[5]], [rand(-1, 1), rand(-1, 1), rand(-1, 1)]);
        if (palmette(p, d, rf * 1.6, t)) continue;
      }
      const R = rf - GAP;
      occ.add(p[0], p[1], p[2], R, owner++, 0, t);
      if (R > 9e-3 * S && rnd() < rosettes) prims.push({ type: ROSETTE, a: p.slice(0, 3), b: [1, 0, 0], R, petals: 5 + Math.floor(rnd() * 4), layers: 2, seed: rnd(), kind: [DAISY, FIVE][Math.floor(rnd() * 2)], ta: t, tb: t + R * 6 });
      else prims.push({ type: BEAD, a: p.slice(0, 3), R: R * 0.85, ta: t, tb: t + 0.01 });
    }
  }
  prims.whole = !mesh.symmetric;
  return prims;
}

// ../src_cv/cv/10/patterns/meander.js
function meander(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const U = 0.03 * S;
  const graph = latticeGraph(shape, U);
  const { nodes } = graph;
  const occ = new Occupancy(U * 1.2, shape.bounds);
  occ.images = kit.images;
  const prims = [];
  const kind = rnd() < 0.6 ? FLAT : RIBBED;
  const used = new Uint8Array(nodes.length);
  let ownerId = 0;
  const free = (p, r, owner, s) => !occ.hit(p[0], p[1], p[2], r, owner, s, 1.01);
  const R = (v) => nodes[v].h * 0.4;
  function spawn(v, t0, maxSteps) {
    const nd = nodes[v];
    if (used[v] || !free(nd.p, R(v))) return null;
    const id = ownerId++;
    used[v] = 1;
    occ.add(nd.p[0], nd.p[1], nd.p[2], R(v), id, 0, t0);
    return { v, prev: -1, d: null, id, i: 0, c: rnd() < 0.5 ? 1 : -1, run: 0, minRun: rnd() < 0.7 ? 1 : 2, turns: 0, flipAfter: Math.floor(rand(5, 14)), start: v, t0, t: t0, maxSteps, runDir: null };
  }
  function emit(k, end, t, e) {
    const a = nodes[k.start].p;
    const b = nodes[end].p;
    const w = 0.26 * (nodes[k.start].h + nodes[end].h) * 0.5;
    const kB = e ? mitre(k.runDir, e, nodes[end].n) : 0;
    prims.push({ type: FRET, a: a.slice(), b: b.slice(), w, ext: k.kA === void 0 ? w : 0, kA: k.kA ?? 0, extB: e ? 0 : w, kB, kind, ta: k.t0, tb: t, h: 0.26 * U / w });
    k.kA = kB;
  }
  const mitre = (d, e, n) => {
    const c = Math.max(-1, Math.min(1, d[0] * e[0] + d[1] * e[1] + d[2] * e[2]));
    const side = (n[1] * d[2] - n[2] * d[1]) * e[0] + (n[2] * d[0] - n[0] * d[2]) * e[1] + (n[0] * d[1] - n[1] * d[0]) * e[2];
    return -Math.sign(side) * Math.tan(Math.acos(c) / 2);
  };
  function moves(k) {
    const nd = nodes[k.v];
    const out = [];
    for (const u of nd.nb) {
      if (u === k.prev) continue;
      const q = nodes[u].p;
      const e = [q[0] - nd.p[0], q[1] - nd.p[1], q[2] - nd.p[2]];
      const l = Math.hypot(e[0], e[1], e[2]);
      e[0] /= l, e[1] /= l, e[2] /= l;
      let a = 0;
      if (k.d) {
        const c = e[0] * k.d[0] + e[1] * k.d[1] + e[2] * k.d[2];
        if (c < -0.5) continue;
        if (c < 0.6) {
          const n = nd.n;
          const side = [n[1] * k.d[2] - n[2] * k.d[1], n[2] * k.d[0] - n[0] * k.d[2], n[0] * k.d[1] - n[1] * k.d[0]];
          a = side[0] * e[0] + side[1] * e[1] + side[2] * e[2] > 0 ? 1 : -1;
        }
      } else a = out.length === 0 ? 0 : rnd() < 0.5 ? 1 : -1;
      out.push({ u, a, e });
    }
    return out;
  }
  function advance(k, t) {
    if (k.i >= k.maxSteps) return false;
    const turnFirst = k.run >= k.minRun && rnd() < 0.45 + 0.5 * flow;
    const pref = turnFirst ? [k.c, 0, -k.c] : [0, k.c, -k.c];
    const ms = moves(k).sort((x, y) => pref.indexOf(x.a) - pref.indexOf(y.a));
    for (const m of ms) {
      if (used[m.u]) continue;
      const p = nodes[m.u].p;
      const pv = nodes[k.v].p;
      const mid = [(p[0] + pv[0]) / 2, (p[1] + pv[1]) / 2, (p[2] + pv[2]) / 2];
      if (!free(mid, R(k.v), k.id, k.i + 0.5) || !free(p, R(m.u), k.id, k.i + 1)) continue;
      const bend = k.runDir && k.runDir[0] * m.e[0] + k.runDir[1] * m.e[1] + k.runDir[2] * m.e[2] < 0.985;
      if (k.run > 0 && (m.a !== 0 || bend)) {
        emit(k, k.v, t, m.e);
        k.start = k.v;
        k.t0 = t;
        k.run = 0;
      }
      if (k.run === 0) k.runDir = m.e;
      if (m.a !== 0 && k.d && ++k.turns >= k.flipAfter) k.c = -k.c, k.turns = 0, k.flipAfter = Math.floor(rand(5, 14));
      used[m.u] = 1;
      occ.add(mid[0], mid[1], mid[2], R(k.v), k.id, k.i + 0.5, t + 0.5);
      occ.add(p[0], p[1], p[2], R(m.u), k.id, k.i + 1, t + 1);
      k.prev = k.v;
      k.v = m.u;
      k.d = m.e;
      k.i++;
      k.run++;
      k.t = t + 1;
      return true;
    }
    return false;
  }
  function finish2(k) {
    if (k.run > 0) emit(k, k.v, k.t);
    else if (k.i === 0) {
      const nd = nodes[k.v];
      const w = 0.26 * nd.h;
      const n = nd.n;
      const q = nd.nb.length ? nodes[nd.nb[0]].p : null;
      const e = q ? [q[0] - nd.p[0], q[1] - nd.p[1], q[2] - nd.p[2]] : Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]];
      prims.push({ type: FRET, a: nd.p.slice(), b: nd.p.map((x, j) => x + e[j] * 1e-4), w, ext: w, kind: FLAT, ta: k.t, tb: k.t + 1, h: 0.26 * U / w });
    }
  }
  const spacing = U * (14 - 7 * fill);
  const count = Math.round(shape.area / (spacing * spacing));
  const active = [];
  const seedOcc = new Occupancy(spacing, shape.bounds);
  seedOcc.images = kit.images;
  for (let n = 0, tries = 0; n < count && tries < count * 5; tries++) {
    const q = surfacePoint(shape);
    if (seedOcc.hit(q[0], q[1], q[2], spacing * 0.5)) continue;
    const v = graph.nearest(q);
    const k = v >= 0 && spawn(v, Math.floor(rand(0, 12)), Math.floor(rand(40, 260)));
    if (k) active.push(k), n++, seedOcc.add(q[0], q[1], q[2], 0, 0, 0, 0);
  }
  let tick = 0;
  for (; active.length; tick++) {
    for (let j = active.length - 1; j >= 0; j--) {
      const k = active[j];
      if (k.t > tick) continue;
      if (!advance(k, tick)) finish2(k), active.splice(j, 1);
    }
  }
  const order = nodes.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const v of order) {
    if (used[v]) continue;
    const p = nodes[v].p;
    const t0 = (occ.nearestTime(p[0], p[1], p[2], U * 3) ?? tick) + 1;
    const k = spawn(v, t0, 400);
    if (!k) continue;
    while (advance(k, k.t)) ;
    finish2(k);
  }
  return prims;
}
function latticeGraph(shape, U) {
  const nodes = [];
  if (shape.quadGrid) {
    const { pos, quads } = shape.quadGrid(U);
    const nb = Array.from({ length: pos.length / 3 }, () => /* @__PURE__ */ new Set());
    for (const f of quads)
      for (let k = 0; k < 4; k++) nb[f[k]].add(f[(k + 1) % 4]), nb[f[(k + 1) % 4]].add(f[k]);
    for (let i = 0; i < nb.length; i++) {
      const q = shape.project(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      nodes.push({ p: [q[0], q[1], q[2]], n: [q[3], q[4], q[5]], nb: [...nb[i]], h: 0 });
    }
  } else if (shape.R !== void 0 && shape.r !== void 0 && shape.h === void 0) {
    const NT = Math.max(8, Math.round(2 * Math.PI * shape.R / U));
    const NP = Math.max(4, Math.round(2 * Math.PI * shape.r / U));
    for (let i = 0; i < NT; i++)
      for (let j = 0; j < NP; j++) {
        const th = 2 * Math.PI * i / NT;
        const ph = 2 * Math.PI * j / NP;
        const rr = shape.R + shape.r * Math.cos(ph);
        const q = shape.project(rr * Math.cos(th), shape.r * Math.sin(ph), rr * Math.sin(th));
        const nb = [(i + 1) % NT * NP + j, (i + NT - 1) % NT * NP + j, i * NP + (j + 1) % NP, i * NP + (j + NP - 1) % NP];
        nodes.push({ p: [q[0], q[1], q[2]], n: [q[3], q[4], q[5]], nb, h: 0 });
      }
  } else {
    const box = shape.h !== void 0;
    const b = shape.bounds;
    const M = Math.max(4, Math.round((box ? shape.h : Math.PI / 4 * Math.max(...b)) / U));
    const map = (c) => box ? c / M : Math.tan(Math.PI / 4 * c / M);
    const index = /* @__PURE__ */ new Map();
    const key = (x, y, z) => x + "," + y + "," + z;
    const cells = [];
    for (let x = -M; x <= M; x++)
      for (let y = -M; y <= M; y++)
        for (let z = -M; z <= M; z++) {
          if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== M) continue;
          let d = [map(x), map(y), map(z)];
          if (box) d = d.map((v) => v * shape.h);
          else {
            const l = Math.hypot(d[0], d[1], d[2]);
            d = d.map((v, k) => v / l * b[k] * 1.05);
            if (shape.radial) d = radialPoint(shape, d);
          }
          const q = shape.project(d[0], d[1], d[2]);
          index.set(key(x, y, z), nodes.length);
          cells.push([x, y, z]);
          nodes.push({ p: [q[0], q[1], q[2]], n: [q[3], q[4], q[5]], nb: [], h: 0 });
        }
    cells.forEach(([x, y, z], i) => {
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const j = index.get(key(x + dx, y + dy, z + dz));
        if (j !== void 0) nodes[i].nb.push(j);
      }
    });
  }
  for (const nd of nodes) nd.nb = nd.nb.filter((u) => Math.hypot(nodes[u].p[0] - nd.p[0], nodes[u].p[1] - nd.p[1], nodes[u].p[2] - nd.p[2]) < U * 2.2);
  for (const nd of nodes) {
    if (!nd.nb.length) {
      nd.h = U;
      continue;
    }
    let s = 0;
    for (const u of nd.nb) s += Math.hypot(nodes[u].p[0] - nd.p[0], nodes[u].p[1] - nd.p[1], nodes[u].p[2] - nd.p[2]);
    nd.h = s / nd.nb.length;
  }
  const hc = U * 2;
  const hash = /* @__PURE__ */ new Map();
  const hk = (p) => Math.floor(p[0] / hc) + "," + Math.floor(p[1] / hc) + "," + Math.floor(p[2] / hc);
  nodes.forEach((nd, i) => {
    const k = hk(nd.p);
    (hash.get(k) ?? hash.set(k, []).get(k)).push(i);
  });
  function nearest(p) {
    let best = -1;
    let bd = Infinity;
    const [cx, cy, cz] = p.map((v) => Math.floor(v / hc));
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let y = cy - 1; y <= cy + 1; y++)
        for (let z = cz - 1; z <= cz + 1; z++)
          for (const i of hash.get(x + "," + y + "," + z) ?? []) {
            const d = (nodes[i].p[0] - p[0]) ** 2 + (nodes[i].p[1] - p[1]) ** 2 + (nodes[i].p[2] - p[2]) ** 2;
            if (d < bd) bd = d, best = i;
          }
    return best;
  }
  return { nodes, nearest };
}

// ../src_cv/cv/10/patterns/strapwork.js
function strapwork(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const fill = opts.fill ?? 0.7;
  const rosettes = opts.rosettes ?? 0.5;
  const D = 0.12 * S;
  const WS = 65e-4 * S;
  const WT = 24e-4 * S;
  const GAP = 36e-4 * S;
  const images = kit.images;
  const prims = [];
  const strapKind = rnd() < 0.7 ? RIBBED : FLAT;
  const mapI = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const dist4 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const sites = [];
  const hash = new Occupancy(D, shape.bounds);
  const count = Math.round(shape.area / (D * D) * 1.1);
  for (let tries = 0; tries < count * 30 && sites.length < count * (images.length + 1); tries++) {
    const q = surfacePoint(shape);
    const p = [q[0], q[1], q[2]];
    if (hash.hit(p[0], p[1], p[2], D * 0.5)) continue;
    const orbit = [p];
    let ok = true;
    for (const m of images) {
      const r = mapI(m, p);
      const dmin = Math.min(...orbit.map((o) => dist4(o, r)));
      if (dmin < 1e-6) continue;
      if (dmin < D * 0.8) ok = false;
      orbit.push(r);
    }
    if (!ok) continue;
    for (const o of orbit) {
      const s = shape.project(o[0], o[1], o[2]);
      hash.add(s[0], s[1], s[2], D * 0.5, 0, 0, sites.length);
      sites.push({ p: [s[0], s[1], s[2]], n: [s[3], s[4], s[5]] });
    }
  }
  const taken = new Occupancy(D * 0.25, shape.bounds);
  const tol = D * 0.02;
  function claim(c, r = tol) {
    if (taken.near(c[0], c[1], c[2], r).length) return false;
    taken.addOne(c[0], c[1], c[2], 0, 0, 0, 1);
    for (const m of images) {
      const r2 = mapI(m, c);
      taken.addOne(r2[0], r2[1], r2[2], 0, 0, 0, 1);
    }
    return true;
  }
  const origin = sites.length ? sites[Math.floor(rnd() * sites.length)].p : [0, 0, 1];
  const when = (p) => dist4(p, origin) / D;
  for (let i = 0; i < sites.length; i++) {
    const { p, n } = sites[i];
    const T = norm3(cross2(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n));
    const B = cross2(n, T);
    const planes = [];
    for (const j of new Set(hash.near(p[0], p[1], p[2], D * 3.2).map((e) => e[1]))) {
      if (j === i || dot4(sites[j].n, n) < -0.6) continue;
      const d = sub3(sites[j].p, p);
      const a = dot4(d, T);
      const b = dot4(d, B);
      const l = Math.hypot(a, b);
      if (l < 1e-9) continue;
      const c = dot4(sites[j].n, n) < 0.8 ? Math.sqrt(dot4(d, d)) / 2 : dot4(d, d) / 2 / l;
      planes.push({ a: a / l, b: b / l, c, j });
    }
    const cell = clip(planes, 0);
    if (cell.length < 3) continue;
    const cut = (poly) => {
      for (const v of poly) {
        const r = Math.hypot(v.x, v.y);
        if (r > D * 1.6) v.x *= D * 1.6 / r, v.y *= D * 1.6 / r;
      }
      return poly;
    };
    cut(cell);
    const lift = ({ x, y }) => {
      const q = shape.project(p[0] + T[0] * x + B[0] * y, p[1] + T[1] * x + B[1] * y, p[2] + T[2] * x + B[2] * y);
      return [q[0], q[1], q[2]];
    };
    const verts = cell.map(lift);
    const tc = when(p);
    for (let k = 0; k < cell.length; k++) {
      const j = cell[k].j;
      const a = verts[k];
      const b = verts[(k + 1) % cell.length];
      if (j < 0 || j < i) continue;
      if (!claim([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2])) continue;
      const [s0, s1] = when(a) <= when(b) ? [a, b] : [b, a];
      prims.push({ type: FRET, a: s0, b: s1, w: WS, ext: -1, extB: -1, kind: strapKind, ta: when(s0), tb: when(s1), h: 1 });
    }
    for (const v of verts) {
      if (!claim(v, D * 0.12)) continue;
      prims.push({ type: BEAD, a: v, R: WS * 1.6, ta: when(v) + 0.05, tb: when(v) + 0.1, h: 1 });
    }
    if (!claim(p)) continue;
    const step = 2 * WT + GAP * 1.1;
    const d1 = WS + GAP * 1.5 + WT;
    let rin = Infinity;
    for (const pl of planes) rin = Math.min(rin, pl.c);
    const R = (rin - d1 - WT - GAP) * (0.8 + 0.2 * fill);
    const keep = R + GAP + WT;
    for (let m = 0, off = d1; m < 8; m++, off += step) {
      const poly = cut(clip(planes, off));
      if (poly.length < 3) break;
      let any = false;
      for (let k = 0; k < poly.length; k++) {
        const u = poly[k];
        const v = poly[(k + 1) % poly.length];
        for (const [t0, t1] of outside(u, v, m === 0 ? 0 : keep)) {
          const len2 = Math.hypot(v.x - u.x, v.y - u.y) * (t1 - t0);
          if (len2 < WT * 2) continue;
          any = true;
          const a = lift({ x: u.x + (v.x - u.x) * t0, y: u.y + (v.y - u.y) * t0 });
          const b = lift({ x: u.x + (v.x - u.x) * t1, y: u.y + (v.y - u.y) * t1 });
          const ta = tc + 0.3 + m * 0.12 + k / poly.length * 0.2;
          prims.push({ type: FRET, a, b, w: WT, ext: -1, extB: -1, kind: BEADED, ta, tb: ta + 0.2 / poly.length, h: 1.5 });
        }
      }
      if (!any) break;
    }
    if (R < D * 0.06) continue;
    const big = R > D * 0.13;
    const N = cell.length;
    const v0 = cell[0];
    const ax = norm3([T[0] * v0.x + B[0] * v0.y, T[1] * v0.x + B[1] * v0.y, T[2] * v0.x + B[2] * v0.y]);
    const points = N <= 5 ? N * 2 : N;
    const kind = rnd() < rosettes ? 0 : rnd() < 0.5 ? 1 : 2;
    prims.push({ type: ROUNDEL, a: p.slice(), b: ax, R, points, kind: big ? kind : 1, seed: rnd(), pearls: big && rnd() < 0.5 ? 1 : 0, ta: tc + 0.6, tb: tc + 1.2, h: 1 });
  }
  return prims;
}
var sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var cross2 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
function outside(u, v, r) {
  const dx = v.x - u.x;
  const dy = v.y - u.y;
  const a = dx * dx + dy * dy;
  const b = 2 * (u.x * dx + u.y * dy);
  const c = u.x * u.x + u.y * u.y - r * r;
  const disc = b * b - 4 * a * c;
  if (r <= 0 || disc <= 0) return [[0, 1]];
  const s = Math.sqrt(disc);
  const t1 = (-b - s) / (2 * a);
  const t2 = (-b + s) / (2 * a);
  const out = [];
  if (t1 > 0) out.push([0, Math.min(1, t1)]);
  if (t2 < 1) out.push([Math.max(0, t2), 1]);
  return out;
}
function clip(planes, inset) {
  const L = 10;
  let poly = [
    { x: -L, y: -L, j: -1 },
    { x: L, y: -L, j: -1 },
    { x: L, y: L, j: -1 },
    { x: -L, y: L, j: -1 }
  ];
  for (const pl of planes) {
    const c = pl.c - inset;
    const out = [];
    const f = (v) => pl.a * v.x + pl.b * v.y - c;
    for (let k = 0; k < poly.length; k++) {
      const u = poly[k];
      const v = poly[(k + 1) % poly.length];
      const fu = f(u);
      const fv = f(v);
      if (fu <= 0) out.push(u);
      if (fu <= 0 !== fv <= 0) {
        const t = fu / (fu - fv);
        out.push({ x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t, j: fu <= 0 ? pl.j : u.j });
      }
    }
    poly = out;
    if (poly.length < 3) return [];
  }
  return poly;
}

// ../src_cv/cv/10/patterns/veins.js
function veins(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const fill = opts.fill ?? 0.7;
  const flow = opts.flow ?? 0.5;
  const podiness = opts.leafiness ?? 0.5;
  const knots = opts.rosettes ?? 0.5;
  const images = kit.images;
  const prims = [];
  const D = 0.0105 * S;
  const DKF = 0.014 * S;
  const SPACING = 0.019 * S;
  const R0 = 21e-4 * S;
  const RMAX = 0.0125 * S;
  const GAP = 24e-4 * S;
  const tf = (v, m) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  class Grid2 {
    constructor(cell) {
      this.cell = cell;
      this.map = /* @__PURE__ */ new Map();
    }
    key(x, y, z) {
      const c = this.cell;
      return ((Math.floor(x / c) + 512) * 1024 + Math.floor(y / c) + 512) * 1024 + Math.floor(z / c) + 512;
    }
    add(p, id) {
      const k = this.key(p[0], p[1], p[2]);
      let b = this.map.get(k);
      if (!b) this.map.set(k, b = []);
      b.push(id);
    }
    // Calls fn(id) for every id in the cells within r of p.
    each(p, r, fn) {
      const c = this.cell;
      const x0 = Math.floor((p[0] - r) / c), x1 = Math.floor((p[0] + r) / c);
      const y0 = Math.floor((p[1] - r) / c), y1 = Math.floor((p[1] + r) / c);
      const z0 = Math.floor((p[2] - r) / c), z1 = Math.floor((p[2] + r) / c);
      for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++)
          for (let z = z0; z <= z1; z++) {
            const b = this.map.get(((x + 512) * 1024 + y + 512) * 1024 + z + 512);
            if (b) for (let i = 0; i < b.length; i++) fn(b[i]);
          }
    }
  }
  const nodes = [];
  const ngrid = new Grid2(D * 2);
  let ax, agrid, alive, best, bestD, active, DI, DK;
  function addNode(p, n, d, parent, t) {
    const id = nodes.length;
    nodes.push({ p, n, d, parent, t, children: [], real: true });
    ngrid.add(p, id);
    claim(id);
    for (const m of images) {
      const q = tf(p, m);
      const iid = nodes.length;
      nodes.push({ p: q, real: false });
      ngrid.add(q, iid);
      claim(iid);
    }
    if (parent >= 0) nodes[parent].children.push(id);
    return id;
  }
  function claim(id) {
    const p = nodes[id].p;
    agrid.each(p, DI, (i) => {
      if (!alive[i]) return;
      const a = ax[i];
      const dd = (a[0] - p[0]) ** 2 + (a[1] - p[1]) ** 2 + (a[2] - p[2]) ** 2;
      if (dd < DK * DK) alive[i] = 0;
      else if (dd < DI * DI && dd < bestD[i]) {
        if (best[i] < 0) active.push(i);
        bestD[i] = dd;
        best[i] = id;
      }
    });
  }
  function nearNode(p, r) {
    let hit = false;
    ngrid.each(p, r, (i) => {
      if (hit) return;
      const q = nodes[i].p;
      if ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2 < r * r) hit = true;
    });
    return hit;
  }
  function scatter(spacing, di, dk) {
    DI = di;
    DK = dk;
    ax = [];
    agrid = new Grid2(DI);
    const count = Math.round(shape.area / (spacing * spacing));
    const pre = new Grid2(spacing);
    const r2 = (spacing * 0.6) ** 2;
    for (let tries = 0; ax.length < count && tries < count * 3; tries++) {
      const q = surfacePoint(shape);
      let near = false;
      pre.each(q, spacing * 0.6, (i) => {
        const a = ax[i];
        if (!near && (a[0] - q[0]) ** 2 + (a[1] - q[1]) ** 2 + (a[2] - q[2]) ** 2 < r2) near = true;
      });
      if (near) continue;
      pre.add(q, ax.length);
      agrid.add(q, ax.length);
      ax.push([q[0], q[1], q[2]]);
    }
    alive = new Uint8Array(ax.length).fill(1);
    best = new Int32Array(ax.length).fill(-1);
    bestD = new Float64Array(ax.length).fill(Infinity);
    active = [];
    for (let i = 0; i < nodes.length; i++) claim(i);
  }
  const noise = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const wander = 0.1 + flow * 0.7;
  function grow(maxIter) {
    const sum = /* @__PURE__ */ new Map();
    for (let iter = 0; iter < maxIter && nodes.length < 8e4; iter++) {
      sum.clear();
      let live = 0;
      for (let j = 0; j < active.length; j++) {
        const i = active[j];
        if (!alive[i]) continue;
        active[live++] = i;
        const nd = nodes[best[i]];
        if (!nd.real) continue;
        const a = ax[i];
        const p = nd.p;
        const l = Math.sqrt(bestD[i]);
        let s = sum.get(best[i]);
        if (!s) sum.set(best[i], s = [0, 0, 0]);
        s[0] += (a[0] - p[0]) / l;
        s[1] += (a[1] - p[1]) / l;
        s[2] += (a[2] - p[2]) / l;
      }
      active.length = live;
      let grown = 0;
      for (const [id, s] of sum) {
        const nd = nodes[id];
        const sl = Math.hypot(s[0], s[1], s[2]);
        if (sl < 1e-6) continue;
        const [x, y, z] = nd.p;
        const k = 3.2 / S;
        const nz = [noise(x * k + off[0], y * k, z * k), noise(x * k, y * k + off[1], z * k), noise(x * k, y * k, z * k + off[2])];
        const inert = nd.parent >= 0 ? 0.3 : 0;
        const dir = [0, 1, 2].map((c) => s[c] / sl + nd.d[c] * inert + nz[c] * wander);
        const w = new Walker(shape, nd.p, dir);
        w.step(D);
        if (nearNode(w.p, D * 0.55)) continue;
        addNode(w.p, w.n, w.d, id, nd.t + D);
        grown++;
      }
      if (!grown) break;
    }
  }
  scatter(0.065 * S, 0.16 * S, 0.04 * S);
  const roots = Math.max(2, Math.round(shape.area * rand(0.35, 0.6) / S ** 2 / (1 + images.length)));
  const rootPts = [];
  for (let tries = 0; rootPts.length < roots && tries < 400; tries++) {
    const q = surfacePoint(shape);
    const p = [q[0], q[1], q[2]];
    const others = rootPts.concat(rootPts.flatMap((r) => images.map((m) => tf(r, m)))).concat(images.map((m) => tf(p, m)));
    const minD = Math.sqrt(shape.area / (roots * (1 + images.length))) * 0.7;
    if (others.some((r) => Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]) < minD)) continue;
    rootPts.push(p);
    const w = new Walker(shape, p, [rand(-1, 1), rand(-1, 1), rand(-1, 1)]);
    addNode(w.p, w.n, w.d, -1, rand(0, 0.15));
  }
  grow(2e3);
  scatter(0.032 * S, 0.09 * S, 0.024 * S);
  grow(2e3);
  scatter(SPACING, 0.045 * S, DKF);
  grow(2e3);
  const real = nodes.filter((n) => n.real);
  for (let i = nodes.length - 1; i >= 0; i--) {
    const nd = nodes[i];
    if (!nd.real) continue;
    if (!nd.children.length) nd.tips = 1;
    else nd.tips = nd.children.reduce((a, c) => a + nodes[c].tips, 0);
    nd.depth = nd.children.length ? Math.max(...nd.children.map((c) => nodes[c].depth)) + 1 : 0;
  }
  for (const nd of real) {
    const r = R0 * Math.pow(nd.tips, 0.42);
    nd.r = RMAX * Math.tanh(r / RMAX);
    nd.r *= 0.55 + 0.45 * Math.min(1, nd.depth / 3);
  }
  for (let pass = 0; pass < 3; pass++) {
    for (const nd of real) {
      if (nd.parent < 0 || nd.children.length !== 1) continue;
      const a = nodes[nd.parent].p;
      const b = nodes[nd.children[0]].p;
      const q = shape.project((a[0] + b[0] + nd.p[0] * 2) / 4, (a[1] + b[1] + nd.p[1] * 2) / 4, (a[2] + b[2] + nd.p[2] * 2) / 4);
      nd.p = [q[0], q[1], q[2]];
      nd.n = [q[3], q[4], q[5]];
    }
  }
  const occ = new Occupancy(0.02 * S, shape.bounds);
  occ.images = images;
  let owner = 0;
  function walk(a, c) {
    const own = owner++;
    for (; ; ) {
      const end = segment(a, c, own);
      const nb = nodes[end];
      if (nb.children.length === 1) {
        a = end;
        c = nb.children[0];
        continue;
      }
      if (!nb.children.length) tip(nb);
      else {
        junction(nb);
        for (const k of nb.children) walk(end, k);
      }
      return;
    }
  }
  function segment(a, b, own) {
    let end = b;
    let len2 = 1;
    const maxLen = nodes[a].r > 6e-3 * S ? 5 : 3;
    while (len2 < maxLen && nodes[end].children.length === 1) {
      const nx = nodes[end].children[0];
      const A = nodes[a].p, B = nodes[end].p, C = nodes[nx].p;
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
      const v = [C[0] - B[0], C[1] - B[1], C[2] - B[2]];
      const cs = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) + 1e-12);
      if (cs < 0.975) break;
      end = nx;
      len2++;
    }
    const na = nodes[a];
    const nb = nodes[end];
    prims.push({ type: TUBE, a: na.p.slice(), b: nb.p.slice(), ra: na.r, rb: nb.r, ribs: 2 * Math.PI / (0.035 * S), s0: na.t, kind: VEIN, seed: rnd(), ta: na.t, tb: nb.t, h: 1 });
    const steps = Math.max(1, Math.ceil(Math.hypot(nb.p[0] - na.p[0], nb.p[1] - na.p[1], nb.p[2] - na.p[2]) / (Math.min(na.r, nb.r) + 6e-3 * S)));
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      occ.add(na.p[0] + (nb.p[0] - na.p[0]) * f, na.p[1] + (nb.p[1] - na.p[1]) * f, na.p[2] + (nb.p[2] - na.p[2]) * f, na.r + (nb.r - na.r) * f, own, 0, na.t + (nb.t - na.t) * f);
    }
    return end;
  }
  const nodulePrims = [];
  function junction(nd) {
    const second = nd.children.map((c) => nodes[c].r).sort((a, b) => b - a)[1];
    if (nd.r < 32e-4 * S || second < nd.r * 0.45 || rnd() > 0.35 + knots * 0.6) return;
    const R = nd.r * rand(1.5, 2.2);
    const d = nodes[nd.children[0]].d ?? nd.d;
    nodulePrims.push({ type: NODULE, a: nd.p.slice(), b: d.slice(), R, lumps: Math.round(rand(2, 4)), pore: rnd() < 0.25 ? rand(0.22, 0.32) : 0, seed: rnd(), kind: 0, ta: Math.max(0, nd.t - R), tb: nd.t + R * 2, h: 1 });
    occ.add(nd.p[0], nd.p[1], nd.p[2], R, owner++, 0, nd.t);
  }
  function tip(nd) {
    if (nd.r < 16e-4 * S || rnd() > 0.25) return;
    const R = nd.r * rand(1.8, 2.6) + 12e-4 * S;
    const p = [nd.p[0] + nd.d[0] * R * 0.6, nd.p[1] + nd.d[1] * R * 0.6, nd.p[2] + nd.d[2] * R * 0.6];
    const q = shape.project(...p);
    nodulePrims.push({ type: NODULE, a: [q[0], q[1], q[2]], b: nd.d.slice(), R, lumps: 0, pore: 0, seed: rnd(), kind: 1, ta: nd.t, tb: nd.t + R * 3, h: 1 });
    occ.add(q[0], q[1], q[2], R, owner++, 0, nd.t);
  }
  nodes.forEach((nd, i) => {
    if (!nd.real || nd.parent >= 0) return;
    if (nd.children.length > 1) junction(nd);
    for (const c of nd.children) walk(i, c);
  });
  prims.push(...nodulePrims);
  function freeRadius(p, max) {
    let lo = 0, hi = max;
    if (!occ.hit(p[0], p[1], p[2], hi)) return hi;
    for (let k = 0; k < 9; k++) {
      const m = (lo + hi) / 2;
      if (occ.hit(p[0], p[1], p[2], m)) hi = m;
      else lo = m;
    }
    return lo;
  }
  function veinDir(p) {
    let bd = Infinity, bn = null;
    ngrid.each(p, 0.04 * S, (i) => {
      const nd = nodes[i];
      if (!nd.real || nd.parent < 0) return;
      const dd = (nd.p[0] - p[0]) ** 2 + (nd.p[1] - p[1]) ** 2 + (nd.p[2] - p[2]) ** 2;
      if (dd < bd) bd = dd, bn = nd;
    });
    return bn ? bn.d : [rand(-1, 1), rand(-1, 1), rand(-1, 1)];
  }
  function tryPod(p, rf, t) {
    const w = new Walker(shape, p, veinDir(p));
    w.turn(rand(-0.25, 0.25));
    const L = rf * rand(1.5, 2.1);
    const W = Math.min(rf - GAP, L * rand(0.38, 0.5));
    for (const sg of [1, -1]) {
      const e = w.clone();
      e.step(sg * L * 0.55);
      if (occ.hit(e.p[0], e.p[1], e.p[2], W * 0.55 + GAP)) return false;
    }
    if (occ.hit(w.p[0], w.p[1], w.p[2], W + GAP) || occ.selfHit(w.p[0], w.p[1], w.p[2], L * 0.6)) return false;
    for (const f of [-0.66, -0.33, 0, 0.33, 0.66]) {
      const e = w.clone();
      e.step(f * L);
      occ.add(e.p[0], e.p[1], e.p[2], W * Math.sqrt(1 - f * f), owner, 0, t);
    }
    owner++;
    prims.push({ type: POD, a: w.p.slice(), b: w.d.slice(), L, W, seeds: Math.max(2, Math.round(L / W * rand(1.4, 2))), seed: rnd(), ta: t, tb: t + L * 1.5, h: 1 });
    return true;
  }
  function neck(p, R) {
    let bd = Infinity, bn = null;
    ngrid.each(p, R + 0.03 * S, (i) => {
      const nd = nodes[i];
      if (!nd.real) return;
      const dd = (nd.p[0] - p[0]) ** 2 + (nd.p[1] - p[1]) ** 2 + (nd.p[2] - p[2]) ** 2;
      if (dd < bd) bd = dd, bn = nd;
    });
    if (!bn) return null;
    const l = Math.sqrt(bd);
    const u = [(p[0] - bn.p[0]) / l, (p[1] - bn.p[1]) / l, (p[2] - bn.p[2]) / l];
    const rs = Math.max(12e-4 * S, Math.min(R * 0.24, bn.r * 0.85));
    const a = bn.r * 0.5;
    const b = l - R * 0.6;
    if (b - a < GAP * 2) return null;
    for (let x = bn.r + GAP; x < l - R - GAP * 0.5; x += rs) {
      if (occ.hit(bn.p[0] + u[0] * x, bn.p[1] + u[1] * x, bn.p[2] + u[2] * x, rs + GAP * 0.6)) return null;
    }
    const A = [bn.p[0] + u[0] * a, bn.p[1] + u[1] * a, bn.p[2] + u[2] * a];
    const B = [bn.p[0] + u[0] * b, bn.p[1] + u[1] * b, bn.p[2] + u[2] * b];
    prims.push({ type: TUBE, a: A, b: B, ra: rs * 1.3, rb: rs, ribs: 0, s0: 0, kind: VEIN, seed: rnd(), ta: bn.t, tb: bn.t + (b - a), h: 1 });
    for (let x = a; x <= b; x += rs * 2) occ.add(bn.p[0] + u[0] * x, bn.p[1] + u[1] * x, bn.p[2] + u[2] * x, rs, owner, 0, bn.t);
    return bn.t + (b - a);
  }
  function tryNodule(p, R, t, kind) {
    if (occ.hit(p[0], p[1], p[2], R + GAP) || occ.selfHit(p[0], p[1], p[2], R + GAP * 0.5)) return false;
    if (R > 3e-3 * S && rnd() < 0.65) {
      const R2 = R * 0.75;
      const tn = neck(p, R2);
      if (tn !== null) R = R2, t = tn;
    }
    occ.add(p[0], p[1], p[2], R, owner++, 0, t);
    const big = R > 6e-3 * S;
    prims.push({ type: NODULE, a: p.slice(), b: [rand(-1, 1), rand(-1, 1), rand(-1, 1)], R, lumps: big ? Math.round(rand(2, 4)) : 0, pore: kind === 2 ? rand(0.25, 0.4) : 0, seed: rnd(), kind, ta: t, tb: t + R * 3, h: 1 });
    return true;
  }
  let samples = jitteredLattice(shape, 85e-4 * S);
  const passes = [0.015, 95e-4, 68e-4].map((r) => r * S);
  for (const [pi, minR] of passes.entries()) {
    if (pi >= 2 && fill < 0.3) break;
    samples = samples.filter((p) => !occ.hit(p[0], p[1], p[2], 0));
    for (const p of samples) {
      if (occ.hit(p[0], p[1], p[2], minR)) continue;
      const rf = freeRadius(p, 0.03 * S);
      const t = (occ.nearestTime(p[0], p[1], p[2], 0.05 * S) ?? 0) + rf;
      const r = rnd();
      if (rf > 6e-3 * S && r < 0.35 + podiness * 0.5 && tryPod(p, rf, t)) continue;
      const kind = rf > 45e-4 * S && rnd() < 0.6 ? 2 : 1;
      tryNodule(p, Math.max(28e-4 * S, (rf - GAP) * (kind === 2 ? 0.95 : 0.85)), t, kind);
    }
  }
  return prims;
}

// ../src_cv/cv/10/patterns/biomech.js
function biomech(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const ribbing = opts.leafiness ?? 0.5;
  const orifices = opts.rosettes ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const prims = [];
  const occ = new Occupancy(0.025 * S, shape.bounds);
  occ.images = kit.images;
  const GAP = 28e-4 * S;
  let owner = 0;
  const noise3 = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const slope = randomDir();
  const fs = 1.3 / S;
  const lin = (1 - flow) * 2;
  const field = (x, y, z) => noise3(x * fs + off[0], y * fs + off[1], z * fs + off[2]) * (0.4 + flow) + (x * slope[0] + y * slope[1] + z * slope[2]) * lin;
  function flowDir(w) {
    const e = 0.01;
    const [x, y, z] = w.p;
    const g = [(field(x + e, y, z) - field(x - e, y, z)) / (2 * e), (field(x, y + e, z) - field(x, y - e, z)) / (2 * e), (field(x, y, z + e) - field(x, y, z - e)) / (2 * e)];
    const n = w.n;
    const k = g[0] * n[0] + g[1] * n[1] + g[2] * n[2];
    const gt = [g[0] - n[0] * k, g[1] - n[1] * k, g[2] - n[2] * k];
    const l = Math.hypot(gt[0], gt[1], gt[2]);
    if (l < 1e-3) return null;
    return [(n[1] * gt[2] - n[2] * gt[1]) / l, (n[2] * gt[0] - n[0] * gt[2]) / l, (n[0] * gt[1] - n[1] * gt[0]) / l];
  }
  function follow(w) {
    const d = flowDir(w);
    if (!d) return;
    const s = d[0] * w.d[0] + d[1] * w.d[1] + d[2] * w.d[2] < 0 ? -1 : 1;
    w.setDir([w.d[0] * 0.6 + d[0] * s * 0.4, w.d[1] * 0.6 + d[1] * s * 0.4, w.d[2] * 0.6 + d[2] * s * 0.4]);
  }
  function freeRadius(p, max) {
    if (!occ.hit(p[0], p[1], p[2], max)) return max;
    let lo = 0, hi = max;
    for (let k = 0; k < 8; k++) {
      const m = (lo + hi) / 2;
      if (occ.hit(p[0], p[1], p[2], m)) hi = m;
      else lo = m;
    }
    return lo;
  }
  const nearT = (p) => occ.nearestTime(p[0], p[1], p[2], 0.08 * S) ?? 0;
  function emitTube(pts, kind, ribs, m) {
    for (let i = 0; i + 1 < pts.length; i += m) {
      const j = Math.min(pts.length - 1, i + m);
      const A = pts[i];
      const B = pts[j];
      prims.push({ type: TUBE, a: A.p.slice(), b: B.p.slice(), ra: A.r, rb: B.r, ribs, s0: A.s, kind, seed: rnd(), ta: A.t, tb: B.t, h: 1 });
    }
  }
  const blocked = (p, r, ...skip) => occ.hit(p[0], p[1], p[2], r, ...skip) || occ.selfHit(p[0], p[1], p[2], r);
  function sphincter(p, R, t, d) {
    if (blocked(p, R + GAP)) return false;
    occ.add(p[0], p[1], p[2], R, owner++, 0, t);
    prims.push({ type: SPHINCTER, a: p.slice(), b: d ?? randomDir(), R, folds: Math.round(rand(4, 7) * Math.sqrt(R / (0.03 * S))) + 4, hole: rand(0.2, 0.34), seed: rnd(), twist: rand(1, 2.5) * (rnd() < 0.5 ? 1 : -1), ta: t, tb: t + R * 3, h: 1 });
    return true;
  }
  function nodule(p, R, t, pore = 0) {
    if (blocked(p, R + GAP)) return false;
    occ.add(p[0], p[1], p[2], R, owner++, 0, t);
    prims.push({ type: NODULE, a: p.slice(), b: randomDir(), R, lumps: R > 6e-3 * S ? 2 : 0, pore, seed: rnd(), kind: 1, ta: t, tb: t + R * 3, h: 1 });
    return true;
  }
  function rib(base, tail, side, r0, maxL, t, spineOwner, spineS) {
    const w = base.clone();
    const sd = w.side();
    w.setDir([sd[0] * side + tail[0] * 0.5, sd[1] * side + tail[1] * 0.5, sd[2] * side + tail[2] * 0.5]);
    const own = owner++;
    const mark = occ.n;
    const pts = [{ p: w.p.slice(), r: r0, t, s: 0 }];
    const h = Math.max(4e-3 * S, r0 * 0.8);
    const k = rand(0.6, 1.4) / maxL;
    let s = 0;
    while (s < maxL) {
      const sdn = w.side();
      const toward = tail[0] * sdn[0] + tail[1] * sdn[1] + tail[2] * sdn[2];
      w.step(h, Math.sign(toward) * k * Math.min(1, Math.abs(toward) * 3));
      s += h;
      const r = r0 * (1 - 0.8 * (s / maxL) ** 1.3) + 12e-4 * S;
      if (blocked(w.p, r + GAP, own, s, r0 * 4, spineOwner, spineS, maxL * 0.3 + r0 * 6)) break;
      occ.add(w.p[0], w.p[1], w.p[2], r, own, s, t + s);
      pts.push({ p: w.p.slice(), r, t: t + s, s });
    }
    if (s < r0 * 4) {
      occ.rollback(mark);
      return;
    }
    pts[pts.length - 1].r = Math.max(12e-4 * S, pts[pts.length - 1].r * 0.6);
    emitTube(pts, BONE, 0, 2);
  }
  function spine(q, t0) {
    const w = new Walker(shape, q, [1, 0, 0]);
    const d = flowDir(w) ?? randomDir();
    w.setDir(rnd() < 0.5 ? d : d.map((v) => -v));
    const Wmax = rand(0.032, 0.055) * S;
    const maxLen = rand(0.8, 2) * S;
    const own = owner++;
    const mark = occ.n;
    const head = Wmax * rand(0.9, 1.2);
    const hc = w.clone();
    hc.step(-head * 0.9);
    if (blocked(hc.p, head + GAP) || blocked(w.p, Wmax + GAP)) return false;
    occ.add(hc.p[0], hc.p[1], hc.p[2], head, own, -head, t0);
    const verts = [];
    let s = 0;
    let t = t0 + head;
    for (let i = 0; s < maxLen; i++) {
      const f = s / maxLen;
      const W = Wmax * (0.3 + 0.7 * (1 - f) ** 0.8);
      const L = W * rand(0.46, 0.52);
      if (i > 0) {
        for (let k = 0; k < 4; k++) {
          follow(w);
          w.step(L * 0.5);
        }
      }
      if (blocked(w.p, W * 0.55 + GAP, own, s, W * 3) || occ.selfHit(w.p[0], w.p[1], w.p[2], W)) break;
      occ.add(w.p[0], w.p[1], w.p[2], W * 0.5, own, s, t);
      for (const sg of [1, -1]) {
        const e = w.offset(sg * W * 0.8);
        occ.add(e.p[0], e.p[1], e.p[2], L * 0.4, own, s, t);
      }
      verts.push({ w: w.clone(), W, L, s, t });
      s += L * 2;
      t += L * 2;
    }
    if (verts.length < (kit.images.length > 6 ? 3 : 4)) {
      occ.rollback(mark);
      return false;
    }
    prims.push({ type: SPHINCTER, a: hc.p.slice(), b: hc.d.slice(), R: head, folds: Math.round(rand(7, 11)), hole: rand(0.22, 0.32), seed: rnd(), twist: rand(1, 2.5) * (rnd() < 0.5 ? 1 : -1), ta: t0, tb: t0 + head * 2, h: 1 });
    const nv = verts.length;
    for (let i = Math.max(0, nv - 3); i < nv; i++) {
      const k = 1 - (i - (nv - 4)) * 0.18;
      verts[i].W *= k;
      verts[i].L *= k;
    }
    for (const v of verts) {
      const back = v.w.d.map((x) => -x);
      prims.push({ type: VERTEBRA, a: v.w.p.slice(), b: back, L: v.L, W: v.W, kind: 0, seed: rnd(), sweep: rand(0.35, 0.6), ta: v.t, tb: v.t + v.L * 2, h: 1 });
    }
    const r0 = Math.floor(nv * rand(0, 0.25));
    const r1 = Math.min(nv - 2, r0 + Math.ceil(nv * rand(0.35, 0.8) * (0.4 + ribbing)));
    for (let i = r0; i < r1; i++) {
      const v = verts[i];
      const f = (i - r0) / Math.max(1, r1 - r0 - 1);
      const len2 = v.W * rand(2.5, 4.2) * (0.55 + 0.45 * Math.sin(Math.PI * f));
      for (const sg of [1, -1]) {
        const e = v.w.offset(sg * v.W * 0.85);
        e.step(v.L * 0.45);
        e.setDir(v.w.d);
        rib(e, v.w.d, sg, v.L * 0.3, len2, v.t + v.L, own, v.s);
      }
    }
    return true;
  }
  const nSpines = Math.round(shape.area * rand(1, 1.6) / S ** 2 / (1 + kit.images.length));
  for (let i = 0, made = 0; i < nSpines * 6 && made < nSpines; i++) {
    const q = surfacePoint(shape);
    if (spine([q[0], q[1], q[2]], rand(0, 0.2))) made++;
  }
  function hoses(q, rf) {
    const k = rf > 0.03 * S ? Math.floor(rand(2, 5)) : rnd() < 0.6 ? 2 : 1;
    const r = Math.min(rf / (k * 1.2), rand(55e-4, 0.011) * S);
    const half = k * (r + GAP * 0.5);
    const w = new Walker(shape, q, [1, 0, 0]);
    const d = flowDir(w) ?? randomDir();
    w.setDir(rnd() < 0.5 ? d : d.map((v) => -v));
    if (rnd() < 0.5) w.turn(rand(0.6, 1.5) * (rnd() < 0.5 ? 1 : -1));
    const own = owner++;
    const mark = occ.n;
    const t0 = nearT(q);
    const path = [];
    const h = r * 1.2;
    const maxL = rand(0.3, 1.2) * S;
    let s = 0;
    for (; ; ) {
      if (blocked(w.p, half + GAP, own, s, half * 3)) break;
      occ.add(w.p[0], w.p[1], w.p[2], half, own, s, t0 + s);
      path.push(w.clone());
      if (s > maxL) break;
      follow(w);
      w.turn(rand(-0.15, 0.15));
      w.step(h);
      s += h;
    }
    if (s < half * (kit.images.length > 6 ? 2.5 : 6)) {
      occ.rollback(mark);
      return false;
    }
    const ribs = 1 / (r * rand(0.8, 1.1));
    for (let j = 0; j < k; j++) {
      const o = (j - (k - 1) / 2) * 2 * (r + GAP * 0.5);
      const pts = path.map((pw, i) => {
        const e = o ? pw.offset(o) : pw;
        const end = Math.min(i, path.length - 1 - i);
        return { p: e.p, r: r * (end === 0 ? 0.75 : end === 1 ? 1.08 : 1), t: t0 + i * h, s: i * h };
      });
      emitTube(pts, HOSE, ribs, 3);
    }
    return true;
  }
  const lattice = jitteredLattice(shape, 8e-3 * S);
  let samples = lattice.slice();
  for (const [minR, what] of [
    [0.045, 0],
    [0.03, 0],
    [0.02, 1],
    [0.013, 1],
    [85e-4, 2],
    [6e-3, 2]
  ]) {
    if (what === 2 && fill < 0.2) break;
    const mR = minR * S;
    samples = samples.filter((p) => !occ.hit(p[0], p[1], p[2], 0));
    for (const p of samples) {
      if (occ.hit(p[0], p[1], p[2], mR)) continue;
      const rf = freeRadius(p, 0.08 * S);
      const t = nearT(p) + rf;
      const r = rnd();
      if (what === 0) {
        if (r < 0.05 + orifices * 0.2) sphincter(p, Math.min(rf - GAP, 0.07 * S), t);
        else spine(p, t) || hoses(p, rf);
      } else if (what === 1) {
        if (r < 0.75) hoses(p, rf) || nodule(p, rf - GAP, t);
        else if (r < 0.78 + orifices * 0.15) sphincter(p, rf - GAP, t);
        else nodule(p, rf - GAP, t, rnd() < 0.4 ? rand(0.2, 0.3) : 0);
      } else {
        if (r < 0.35 && rf > 7e-3 * S) hoses(p, rf) || nodule(p, rf - GAP, t);
        else if (r < 0.45 && rf > 8e-3 * S) sphincter(p, rf - GAP, t);
        else nodule(p, Math.max(25e-4 * S, (rf - GAP) * 0.9), t, rf > 7e-3 * S && rnd() < 0.4 ? 0.3 : 0);
      }
    }
  }
  return prims;
}

// ../src_cv/cv/10/patterns/seigaiha.js
var seigaiha = (shape, opts, kit) => scales(shape, opts, kit, 3);

// ../src_cv/cv/10/patterns/paisley.js
var dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
var cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function paisley(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const leafiness = opts.leafiness ?? 0.5;
  const rosettes = opts.rosettes ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const images = kit.images;
  const occ = new Occupancy(0.035 * S, shape.bounds);
  occ.images = images;
  const inner = new Occupancy(0.025 * S, shape.bounds);
  inner.images = images;
  const prims = [];
  const GAP = 24e-4 * S;
  const noise = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const axis = norm2([rand(-0.4, 0.4), 1, rand(-0.4, 0.4)]);
  const start = surfacePoint(shape);
  const wave = (p) => dist2(p, start) * 6;
  function heading(q) {
    const n = [q[3], q[4], q[5]];
    const f = 1.1 / S;
    const a = (noise(q[0] * f + off[0], q[1] * f + off[1], q[2] * f + off[2]) * 2.5 + rand(-1, 1)) * (0.4 + 1.6 * flow);
    let t = cross3(n, axis);
    if (Math.hypot(...t) < 0.2) t = cross3(n, [1, 0, 0]);
    t = norm2(t);
    const s = cross3(n, t);
    return [t[0] * Math.cos(a) + s[0] * Math.sin(a), t[1] * Math.cos(a) + s[1] * Math.sin(a), t[2] * Math.cos(a) + s[2] * Math.sin(a)];
  }
  function teardrop(q, R, hand) {
    const Ls = R * 2.3;
    const N = 24;
    const h = Ls / N;
    const w = new Walker(shape, [q[0], q[1], q[2]], heading(q));
    const spine = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const hw = R * Math.pow(Math.cos(Math.PI / 2 * s), 1.15) * (1 + 0.12 * Math.sin(Math.PI * s));
      spine.push({ w: w.clone(), hw, s });
      w.step(h, hand * 2.5 * s * s / R);
    }
    const back = [];
    const w0 = spine[0].w;
    for (let i = 1; i < 12; i++) {
      const a = Math.PI / 2 + i / 12 * Math.PI;
      const ww = w0.clone();
      ww.turn(a);
      for (let k = 0; k < 6; k++) ww.step(R / 6);
      if (dist2(ww.p, w0.p) < R * 0.85) return null;
      back.push(ww.p);
    }
    const left = [];
    const right = [];
    for (const sp of spine) {
      const L = sp.w.offset(sp.hw);
      const Rt = sp.w.offset(-sp.hw);
      if (Math.abs(dist2(L.p, sp.w.p) - sp.hw) > sp.hw * 0.2 + 1e-3) return null;
      left.push(L.p);
      right.push(Rt.p);
    }
    const outline = [...left.slice().reverse(), ...back, ...right];
    if (hand < 0) outline.reverse();
    return { spine, outline, tip: spine[N].w };
  }
  function smoothen(pts, closed, iters = 2) {
    for (let it = 0; it < iters; it++) {
      const out = closed ? [] : [pts[0]];
      const n = pts.length - (closed ? 0 : 1);
      for (let i = 0; i < n; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        for (const f of [0.25, 0.75]) {
          const q = shape.project(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
          out.push([q[0], q[1], q[2]]);
        }
      }
      if (!closed) out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  }
  function resample(pts, step2, closed) {
    pts = smoothen(pts, closed);
    const out = [];
    const all = closed ? [...pts, pts[0]] : pts;
    let carry = 0;
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1];
      const b = all[i];
      const l = dist2(a, b);
      let x = carry;
      while (x < l) {
        const t = x / l;
        const q = shape.project(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
        out.push([q[0], q[1], q[2]]);
        x += step2;
      }
      carry = x - l;
    }
    return out;
  }
  function line(pts, r, t, dt, closed, rb = r) {
    const n = pts.length - (closed ? 0 : 1);
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const f0 = i / n;
      const f1 = (i + 1) / n;
      prims.push({ type: STROKE, a, b, ra: r + (rb - r) * f0, rb: r + (rb - r) * f1, ta: t + dt * f0, tb: t + dt * f1, h: 1 });
    }
  }
  function insetOutline(td, inset, hand) {
    const left = [];
    const right = [];
    for (const sp of td.spine) {
      if (sp.hw < inset * 1.25) break;
      left.push(sp.w.offset(sp.hw - inset).p);
      right.push(sp.w.offset(-(sp.hw - inset)).p);
    }
    const w0 = td.spine[0].w;
    const back = [];
    for (let i = 1; i < 12; i++) {
      const ww = w0.clone();
      ww.turn(Math.PI / 2 + i / 12 * Math.PI);
      for (let k = 0; k < 6; k++) ww.step((td.spine[0].hw - inset) / 6);
      back.push(ww.p);
    }
    const pts = [...left.slice().reverse(), ...back, ...right];
    if (hand < 0) pts.reverse();
    return pts;
  }
  function curl(tip, R, hand, r, t) {
    const w = tip.clone();
    const pts = [w.p.slice()];
    let rho = R * 0.42;
    const n = 26;
    for (let i = 0; i < n; i++) {
      const h = 2 * Math.PI * rho * 1.25 / n;
      w.step(h, hand / rho);
      rho *= 0.955;
      pts.push(w.p.slice());
    }
    for (const p of pts.slice(2)) if (occ.hit(p[0], p[1], p[2], r + GAP)) return null;
    return { pts, end: w.p.slice(), r };
  }
  const discsOf = (td, extra) => {
    const out = [];
    for (const sp of td.spine) out.push([...sp.w.p, sp.hw + extra]);
    for (let i = 0; i < td.outline.length; i += 2) out.push([...td.outline[i], extra * 2]);
    return out;
  };
  const drops = [];
  const SIZES = [0.2, 0.165, 0.135, 0.11, 0.09, 0.072].map((r) => r * S);
  const area = shape.area;
  for (const R of SIZES) {
    const tries = Math.round(area / (R * R) * 2.2);
    for (let k = 0; k < tries; k++) {
      const q = surfacePoint(shape);
      if (occ.hit(q[0], q[1], q[2], R * 0.9) || occ.selfHit(q[0], q[1], q[2], R * 1.1)) continue;
      const hand = rnd() < 0.5 ? 1 : -1;
      const td = teardrop(q, R, hand);
      if (!td) continue;
      const ro = Math.max(55e-4 * S, R * 0.055);
      const discs = discsOf(td, ro + GAP);
      if (discs.some((d) => occ.hit(d[0], d[1], d[2], d[3]) || occ.selfHit(d[0], d[1], d[2], d[3]))) continue;
      const cu = curl(td.tip, R, hand, ro * 0.85, 0);
      if (!cu) continue;
      if (cu.pts.some((p) => occ.selfHit(p[0], p[1], p[2], ro + GAP))) continue;
      for (const d of discs) occ.add(d[0], d[1], d[2], d[3], -1, 0, 0);
      const t0 = wave(q);
      for (const p of cu.pts) occ.add(p[0], p[1], p[2], cu.r + GAP, -1, 0, t0);
      drops.push({ td, R, hand, ro, t0, cu });
    }
  }
  for (const { td, R, hand, ro, t0, cu } of drops) {
    const outline = resample(td.outline, ro * 2.2, true);
    line(outline, ro, t0, 2.2, true);
    line(cu.pts, ro * 0.9, t0 + 2.2, 0.6, false, ro * 0.55);
    prims.push({ type: BEAD, a: cu.end, R: ro * 1.15, ta: t0 + 2.8, tb: t0 + 2.9 });
    for (const p of outline) inner.add(p[0], p[1], p[2], ro + GAP, -1, 0, t0);
    for (const p of cu.pts) inner.add(p[0], p[1], p[2], ro + GAP, -1, 0, t0);
    const br = Math.max(42e-4 * S, R * 0.042);
    const bIn = ro + GAP + br;
    const beads = resample(insetOutline(td, bIn, hand), br * 2 + GAP * 1.2, true);
    beads.forEach((p, i) => {
      const t = t0 + 2.4 + i / beads.length * 1.4;
      prims.push({ type: BEAD, a: p, R: br, ta: t, tb: t + 0.05 });
      inner.add(p[0], p[1], p[2], br + GAP, -1, 0, t);
    });
    const rf = ro * 0.55;
    const fIn = bIn + br + GAP + rf;
    const fillet = resample(insetOutline(td, fIn, hand), rf * 3, true);
    if (fillet.length > 6) {
      line(fillet, rf, t0 + 2.8, 1.4, true);
      for (const p of fillet) inner.add(p[0], p[1], p[2], rf + GAP, -1, 0, t0 + 3);
    }
    const inset = fIn + rf + GAP;
    const c = td.spine[0].w.p;
    const Rb = (R - inset) * rand(0.62, 0.8);
    if (Rb > 0.012 * S) {
      flower(c, Rb, t0 + 3.5, inner, R > 0.12 * S ? PEONY : -1);
      inner.add(c[0], c[1], c[2], Rb + GAP, -1, 0, t0 + 3.5);
    }
    const leaves = rnd() < leafiness;
    for (const sp of td.spine) {
      if (sp.s < 0.25 || sp.s > 0.8) continue;
      const room = sp.hw - inset;
      if (room < 0.012 * S) continue;
      const p = sp.w.p;
      const t = t0 + 3.6 + sp.s * 2;
      if (leaves) {
        for (const side of [1, -1]) {
          const lw = sp.w.clone();
          lw.turn(side * hand * 1);
          const L = room * 0.95;
          const W = L * 0.36;
          const tip = lw.clone();
          tip.step(L * 0.6);
          if (inner.hit(tip.p[0], tip.p[1], tip.p[2], W) || inner.hit(p[0], p[1], p[2], W * 0.6)) continue;
          prims.push({ type: LEAF, a: p.slice(), b: lw.d.slice(), L, W, curl: side * hand * 0.5 / L, lobes: 2, seed: rnd(), ta: t, tb: t + 0.8 });
          inner.add(tip.p[0], tip.p[1], tip.p[2], W, -1, 0, t);
          inner.add(p[0], p[1], p[2], W * 0.6, -1, 0, t);
        }
      } else if (!inner.hit(p[0], p[1], p[2], room * 0.8)) {
        flower(p, room * 0.75, t, inner);
        inner.add(p[0], p[1], p[2], room * 0.75 + GAP, -1, 0, t);
      }
    }
  }
  function flower(p, R, t, o, kind = -1) {
    const big = R > 0.028 * S;
    if (kind < 0) {
      const r = rnd();
      kind = big ? r < 0.35 ? DAISY : r < 0.6 ? PEONY : r < 0.85 ? CHRYS : FIVE : r < 0.5 ? DAISY : r < 0.85 ? FIVE : PEONY;
    }
    const petals = kind === DAISY ? Math.floor(rand(big ? 12 : 9, big ? 17 : 13)) : kind === PEONY ? Math.floor(rand(6, 9)) : kind === FIVE ? 5 : Math.floor(rand(14, 20));
    const layers = kind === FIVE ? 2 : kind === DAISY ? big ? 2 : 1 : big ? 3 : 2;
    prims.push({ type: ROSETTE, a: [p[0], p[1], p[2]], b: [rand(-1, 1), rand(-1, 1), rand(-1, 1)], R, petals, layers, seed: rnd(), kind, ta: t, tb: t + 0.6 });
  }
  function freeCurl(q, r, t) {
    const w = new Walker(shape, [q[0], q[1], q[2]], [rand(-1, 1), rand(-1, 1), rand(-1, 1)]);
    const sg = rnd() < 0.5 ? 1 : -1;
    const lw = Math.max(28e-4 * S, r * 0.16);
    let rho = r * 0.55;
    const pts = [w.p.slice()];
    for (let i = 0; i < 16; i++) {
      w.step(2 * Math.PI * rho * 1.1 / 16, sg / rho);
      rho *= 0.95;
      if (occ.hit(w.p[0], w.p[1], w.p[2], lw + GAP)) return false;
      pts.push(w.p.slice());
    }
    line(pts, lw, t, 0.4, false, lw * 0.7);
    for (const p of pts) occ.add(p[0], p[1], p[2], lw + GAP, -1, 0, t);
    return true;
  }
  const step = 8e-3 * S;
  const samples = surfaceLattice(shape, step);
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [samples[i], samples[j]] = [samples[j], samples[i]];
  }
  const RADII = [0.07, 0.055, 0.042, 0.032, 0.024, 0.018, 0.013, 95e-4, 7e-3, 5e-3].map((r) => r * S);
  const largest = (o, p, max) => {
    for (const r of RADII) if (r <= max && !o.hit(p[0], p[1], p[2], r)) return r;
    return 0;
  };
  const PASSES = [0.032, 0.018, 95e-4, 0].map((r) => r * S);
  const inside = samples.filter((q) => occ.hit(q[0], q[1], q[2], 0) && !occ.selfHit(q[0], q[1], q[2], 4e-3 * S));
  let bound = new Float64Array(inside.length).fill(0.045 * S);
  for (const minR2 of PASSES)
    for (let i = 0; i < inside.length; i++) {
      if (bound[i] < minR2 || !bound[i]) continue;
      const q = inside[i];
      const p = [q[0], q[1], q[2]];
      const r = bound[i] = largest(inner, p, bound[i]);
      if (!r || r < minR2) continue;
      const t = (inner.nearestTime(p[0], p[1], p[2], 0.1 * S) ?? 0) + 0.8;
      if (r >= 9e-3 * S) flower(p, r - GAP, t, inner);
      else prims.push({ type: BEAD, a: p, R: (r - GAP) * 0.9, ta: t, tb: t + 0.05 });
      inner.add(p[0], p[1], p[2], r, -1, 0, t);
    }
  const minR = 55e-4 * S * (1.6 - fill);
  bound = new Float64Array(samples.length).fill(0.07 * S);
  for (const minP of PASSES)
    for (let i = 0; i < samples.length; i++) {
      if (bound[i] < Math.max(minR, minP)) continue;
      const q = samples[i];
      const p = [q[0], q[1], q[2]];
      const r = bound[i] = largest(occ, p, bound[i]);
      if (r < Math.max(minR, minP) || occ.selfHit(p[0], p[1], p[2], r * 0.8)) continue;
      const t = (occ.nearestTime(p[0], p[1], p[2], 0.2 * S) ?? 0) + 1;
      if (r >= 0.016 * S && rnd() > rosettes * 0.8 + 0.15 && freeCurl(q, r, t)) continue;
      if (r >= 85e-4 * S) flower(p, r - GAP, t, occ);
      else prims.push({ type: BEAD, a: p, R: (r - GAP) * 0.9, ta: t, tb: t + 0.05 });
      occ.add(p[0], p[1], p[2], r, -1, 0, t);
    }
  return prims;
}

// ../src_cv/cv/10/patterns/feathers.js
var dot5 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
var cross4 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function feathers(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const curling = opts.leafiness ?? 0.5;
  const rosettes = opts.rosettes ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const images = kit.images;
  const occ = new Occupancy(0.035 * S, shape.bounds);
  occ.images = images;
  const prims = [];
  const GAP = 24e-4 * S;
  const noise = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const axis = norm2([rand(-0.5, 0.5), 1, rand(-0.5, 0.5)]);
  const amp = 0.08 + 0.45 * flow;
  const nf = 1.2 / S;
  const phi = (p) => dot5(p, axis) + amp * noise(p[0] * nf + off[0], p[1] * nf + off[1], p[2] * nf + off[2]);
  const start = surfacePoint(shape);
  const wave = (p) => dist3(p, start) * 3;
  function flowDir(w) {
    const e = 2e-4;
    const p = w.p;
    const v = phi(p);
    const g = [(phi([p[0] + e, p[1], p[2]]) - v) / e, (phi([p[0], p[1] + e, p[2]]) - v) / e, (phi([p[0], p[1], p[2] + e]) - v) / e];
    const d = cross4(w.n, g);
    const l = Math.hypot(...d);
    return l < 1e-6 ? null : [d[0] / l, d[1] / l, d[2] / l];
  }
  const profile = (u) => u < 0.07 ? 0.25 : Math.pow(Math.sin(Math.PI * Math.pow((u - 0.07) / 0.93, 0.6)), 0.75);
  function walk(q, W, Lf, hand) {
    const w = new Walker(shape, q, [1, 0, 0]);
    const d0 = flowDir(w);
    if (!d0) return null;
    w.setDir(d0);
    const h = W * 0.3;
    const n = Math.ceil(Lf / h);
    const pts = [{ p: w.p.slice(), n: w.n.slice(), d: w.d.slice() }];
    const curlAt = 0.55 + 0.3 * (1 - curling);
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const f = flowDir(w);
      if (f) {
        const s = w.side();
        const k = Math.atan2(dot5(f, s), dot5(f, w.d)) / (h * 3);
        const c = u > curlAt ? hand * (u - curlAt) / (1 - curlAt) * (2.2 + 2 * curling) / Lf : 0;
        w.step(h, u > curlAt ? c + k * 0.3 : k);
      } else w.step(h, 0);
      const r = W * profile(u) * 0.72 + GAP;
      if (occ.hit(w.p[0], w.p[1], w.p[2], r) || occ.selfHit(w.p[0], w.p[1], w.p[2], r)) {
        if (u < 0.75) return null;
        return { pts, Lf: Lf * (i - 1) / n };
      }
      pts.push({ p: w.p.slice(), n: w.n.slice(), d: w.d.slice() });
    }
    return { pts, Lf };
  }
  function emit(pts, W, Lf, layer, t0) {
    const per = 3;
    const idx = [];
    for (let i = 0; i < pts.length - 1; i += per) idx.push(i);
    idx.push(pts.length - 1);
    if (idx.length > 2 && idx[idx.length - 1] - idx[idx.length - 2] < 2) idx.splice(idx.length - 2, 1);
    const dirs = [];
    for (let k = 0; k + 1 < idx.length; k++) dirs.push(norm2([0, 1, 2].map((j) => pts[idx[k + 1]].p[j] - pts[idx[k]].p[j])));
    const turn = (k) => {
      const n = pts[idx[k]].n;
      const a = dirs[k - 1];
      const b = dirs[k];
      return -Math.tan(Math.atan2(dot5(n, cross4(a, b)), dot5(a, b)) / 2);
    };
    const total = idx[idx.length - 1];
    for (let k = 0; k + 1 < idx.length; k++) {
      const u0 = idx[k] / total;
      const u1 = idx[k + 1] / total;
      prims.push({
        type: FEATHER,
        a: pts[idx[k]].p,
        b: pts[idx[k + 1]].p,
        W,
        Lf,
        u0,
        u1,
        kA: k > 0 ? turn(k) : 0,
        kB: k + 2 < idx.length ? turn(k + 1) : 0,
        twist: 1,
        h: layer,
        ta: t0 + u0 * Lf * 8,
        tb: t0 + u1 * Lf * 8
      });
    }
  }
  let owner = 0;
  function tryPlume(q, W, Lf, layer) {
    const hand = rnd() < 0.5 ? 1 : -1;
    const id = owner++;
    const r = walk(q, W, Lf, hand);
    if (!r || r.Lf < W * 3) return false;
    const { pts } = r;
    const t0 = wave(pts[0].p);
    pts.forEach((pt, i) => occ.add(pt.p[0], pt.p[1], pt.p[2], W * profile(i / (pts.length - 1)) * 0.72, id, 0, t0 + i / pts.length * r.Lf * 8));
    emit(pts, W, r.Lf, layer, t0);
    return true;
  }
  const SIZES = [0.068, 0.054, 0.043, 0.034, 0.026].map((w) => w * S);
  SIZES.forEach((W, level) => {
    const Lf = W * rand(6, 8.5);
    const tries = Math.round(shape.area / (W * Lf) * 2.5);
    for (let k = 0; k < tries; k++) {
      const q = surfacePoint(shape);
      if (occ.hit(q[0], q[1], q[2], W * 0.5)) continue;
      tryPlume([q[0], q[1], q[2]], W, Lf * rand(0.8, 1.2), 0.98 - level * 0.07 - 0.12 * (k / tries) - rnd() * 0.03);
    }
  });
  function freeCurl(q, r, t) {
    const w = new Walker(shape, [q[0], q[1], q[2]], [rand(-1, 1), rand(-1, 1), rand(-1, 1)]);
    const sg = rnd() < 0.5 ? 1 : -1;
    const lw = Math.max(28e-4 * S, r * 0.16);
    let rho = r * 0.55;
    const pts = [w.p.slice()];
    for (let i = 0; i < 16; i++) {
      w.step(2 * Math.PI * rho * 1.1 / 16, sg / rho);
      rho *= 0.95;
      if (occ.hit(w.p[0], w.p[1], w.p[2], lw + GAP)) return false;
      pts.push(w.p.slice());
    }
    for (let i = 0; i + 1 < pts.length; i++) prims.push({ type: STROKE, a: pts[i], b: pts[i + 1], ra: lw * (1 - 0.3 * (i / 16)), rb: lw * (1 - 0.3 * ((i + 1) / 16)), ta: t + i * 0.02, tb: t + (i + 1) * 0.02, h: 1 });
    for (const p of pts) occ.add(p[0], p[1], p[2], lw + GAP, -1, 0, t);
    return true;
  }
  const samples = surfaceLattice(shape, 8e-3 * S);
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [samples[i], samples[j]] = [samples[j], samples[i]];
  }
  const RADII = [0.04, 0.032, 0.024, 0.018, 0.013, 95e-4, 7e-3, 5e-3].map((r) => r * S);
  const bound = new Float64Array(samples.length).fill(RADII[0]);
  const minR = 55e-4 * S * (1.6 - fill);
  for (const minP of [0.024, 0.013, 0].map((r) => r * S))
    for (let i = 0; i < samples.length; i++) {
      if (bound[i] < Math.max(minP, minR)) continue;
      const q = samples[i];
      let r = 0;
      for (const x of RADII) if (x <= bound[i] && !occ.hit(q[0], q[1], q[2], x)) {
        r = x;
        break;
      }
      bound[i] = r;
      if (r < Math.max(minP, minR) || occ.selfHit(q[0], q[1], q[2], r * 0.8)) continue;
      const t = (occ.nearestTime(q[0], q[1], q[2], 0.2 * S) ?? 0) + 0.5;
      if (r >= 0.018 * S && tryPlume([q[0], q[1], q[2]], r * 0.75, r * rand(4, 5.5), 0.62)) continue;
      if (r >= 0.013 * S && rnd() > rosettes && freeCurl(q, r, t)) continue;
      if (r >= 85e-4 * S) {
        const kind = rnd() < 0.6 ? DAISY : FIVE;
        prims.push({ type: ROSETTE, a: [q[0], q[1], q[2]], b: [rand(-1, 1), rand(-1, 1), rand(-1, 1)], R: r - GAP, petals: kind === FIVE ? 5 : Math.floor(rand(9, 14)), layers: kind === FIVE ? 2 : 1, seed: rnd(), kind, ta: t, tb: t + 0.5 });
      } else prims.push({ type: BEAD, a: [q[0], q[1], q[2]], R: (r - GAP) * 0.9, ta: t, tb: t + 0.05 });
      occ.add(q[0], q[1], q[2], r, -1, 0, t);
    }
  return prims;
}

// ../src_cv/cv/10/patterns/friezes.js
var dot6 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var cross5 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function bandSlope(shape, axis) {
  if (shape.curve && shape.nearest) {
    const per = shape.length / (2 * Math.PI);
    const c = [0, 0, 0], d1 = [0, 0, 0], d2 = [0, 0, 0];
    return ([x, y, z]) => {
      let i = shape.nearest(x, y, z);
      if (i < 0) shape.bruteNearest(x, y, z, 4), i = shape.far;
      let t = i / shape.samples * 2 * Math.PI;
      for (let it = 0; it < 4; it++) {
        shape.curve(t, c, d1, d2);
        const ex = c[0] - x, ey = c[1] - y, ez = c[2] - z;
        const fp = d2[0] * ex + d2[1] * ey + d2[2] * ez + d1[0] * d1[0] + d1[1] * d1[1] + d1[2] * d1[2];
        const st = (d1[0] * ex + d1[1] * ey + d1[2] * ez) / Math.max(fp, 1e-9);
        t -= st;
        if (Math.abs(st) < 1e-7) break;
      }
      return (t % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) * per;
    };
  }
  if (shape.R !== void 0 && shape.r !== void 0) return ([x, y, z]) => (Math.atan2(y, Math.hypot(x, z) - shape.R) + Math.PI) * shape.r;
  return (p) => -Math.atan2(Math.hypot(...cross5(p, axis)), dot6(p, axis));
}
function untangle({ pts, closed }, H2) {
  const seen = new Grid(H2);
  for (let i = 0; i < pts.length; i++) {
    const [d, k] = seen.nearest(pts[i], (v) => pts[v]);
    if (d < H2 * 0.5 && i - k > 3) return { pts: pts.slice(0, i), closed: false };
    seen.add(pts[i], i);
  }
  return { pts, closed };
}
function friezes(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const rosettes = opts.rosettes ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const images = kit.images;
  const B = 0.056 * S * rand(0.9, 1.1) * (shape.curve ? Math.min(1, shape.r / 0.22) : 1);
  const noise = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const axis = norm2([rand(-0.3, 0.3), 1, rand(-0.3, 0.3)]);
  const tube = !!shape.curve || shape.R !== void 0 && shape.r !== void 0;
  const lf = levelField(shape, images, { axis, amp: 0.02 + 0.3 * flow, nf: 1 / S, noise, off, slope: bandSlope(shape, axis), fold: !tube });
  const { field, toLevel, arcs, at: at2, dom, boundary, onMirror } = lf;
  const { samples, vMax, vMin, gMed } = lf.sample(Math.min(B * 0.6, 0.04 * S));
  const gMax = samples.reduce((m, s) => Math.max(m, s.g), 0);
  const wide = [EGG, WAVE, CABLE].sort(() => rnd() - 0.5);
  const kindOf = (r2) => r2 % 2 ? REEL : wide[(r2 >> 1) % 3];
  const HALF = { [EGG]: B, [WAVE]: B * 0.92, [CABLE]: B * 0.95, [REEL]: B * 0.5 };
  const ASPECT = { [EGG]: 1.5, [WAVE]: 2.5, [CABLE]: 2.3, [REEL]: 2.5 };
  const prims = [];
  const occ = new Occupancy(0.03 * S, shape.bounds);
  const GAP = 2e-3 * S;
  const lines = new Grid(B * 2.4);
  const addLine = (p, hb) => {
    lines.add(p, { p, hb });
    for (const m of images) lines.add(applyImage(m, p), { p: applyImage(m, p), hb });
  };
  const gapTo = (p) => {
    const [d, e] = lines.nearest(p, (v) => v.p);
    return e ? d - e.hb : Infinity;
  };
  function addUnit(pts, s, x, sp, hb, kind, t) {
    const p = at2(pts, s, x);
    const e = Math.min(sp * 0.25, 0.01);
    const p0 = at2(pts, s, x - e);
    const p1 = at2(pts, s, x + e);
    const q = shape.project(p[0], p[1], p[2]);
    const n = [q[3], q[4], q[5]];
    let b = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const bn = dot6(b, n);
    b = norm2([b[0] - n[0] * bn, b[1] - n[1] * bn, b[2] - n[2] * bn]);
    const [, g] = field(p, n);
    const twist2 = dot6(cross5(n, b), g) >= 0 ? 1 : -1;
    prims.push({ type: FRIEZE, a: p, b, B: hb, P: sp, kind, seed: rnd(), twist: twist2, ta: t, tb: t + 0.25 });
    for (const k of [-1, 0, 1]) {
      const c = shape.project(p[0] + b[0] * k * sp * 0.3, p[1] + b[1] * k * sp * 0.3, p[2] + b[2] * k * sp * 0.3);
      occ.add(c[0], c[1], c[2], Math.hypot(sp * 0.22, hb) * 1.02, -1, 0, t);
    }
  }
  function placeBand(pts, closed, kind, r2) {
    const hb = HALF[kind];
    const P = hb * ASPECT[kind];
    const n = pts.length;
    const inDom = pts.map(dom);
    const gap = pts.map(gapTo);
    const inside = pts.map((_, i) => i).filter((i) => inDom[i]);
    if (inside.filter((i) => gap[i] >= hb * 0.97).length < inside.length * 0.75) return false;
    const flags = pts.map((p, i) => inDom[i] && gap[i] >= hb * 0.55);
    const t0 = r2 * 1.2;
    const lay = (rp, rg, rs, x0, sp, count) => {
      const h = Math.max(hb * 0.55, Math.min(hb, ...rg));
      for (let i = 0; i < count; i++) addUnit(rp, rs, x0 + (i + 0.5) * sp, sp, h, kind, t0 + i / count);
      rp.forEach((p) => addLine(p, h));
    };
    if (closed && flags.every((x) => x)) {
      const s = arcs(pts, true);
      const total = s[s.length - 1];
      const count = Math.round(total / P);
      if (count < 4) return false;
      lay(pts, gap, s, 0, total / count, count);
      return true;
    }
    let placed = false;
    let start = 0;
    if (closed) start = Math.max(0, flags.findIndex((x) => !x));
    const order = Array.from({ length: n }, (_, i) => (start + i) % n);
    let run = [];
    const flush = () => {
      if (run.length < 3) return void (run = []);
      const rp = run.map((i) => pts[i]);
      const rg = run.map((i) => gap[i]);
      const i0 = run[0];
      const i1 = run[run.length - 1];
      run = [];
      if ((closed || i0 > 0) && !inDom[(i0 + n - 1) % n]) {
        rp.unshift(boundary(pts[i0], pts[(i0 + n - 1) % n]));
        rg.unshift(rg[0]);
      }
      if ((closed || i1 < n - 1) && !inDom[(i1 + 1) % n]) {
        rp.push(boundary(pts[i1], pts[(i1 + 1) % n]));
        rg.push(rg[rg.length - 1]);
      }
      const rs = arcs(rp, false);
      const L = rs[rs.length - 1];
      const count = Math.floor(L / P + 0.3);
      if (count < 1) return;
      const sp = Math.min(L / count, P * 1.2);
      const x0 = onMirror(rp[0]) ? 0 : onMirror(rp[rp.length - 1]) ? L - count * sp : (L - count * sp) / 2;
      lay(rp, rg, rs, x0, sp, count);
      placed = true;
    };
    for (const i of order) {
      if (flags[i]) run.push(i);
      else flush();
    }
    flush();
    return placed;
  }
  const H2 = B * 0.3;
  const maxSteps = Math.ceil(10 * Math.max(...shape.bounds) / H2);
  let l = vMax - B * gMed * 0.5;
  let r = 0;
  for (let guard = 0; guard < 4e3 && l > vMin; guard++) {
    const kind = kindOf(r);
    const rowGrid = new Grid(H2 * 2);
    const taken = (p) => rowGrid.nearest(p)[0] < H2 * 0.8;
    let any = false;
    const gsRow = [];
    let lo = 0;
    let hi = samples.length;
    while (lo < hi) {
      const m = lo + hi >> 1;
      if (samples[m].v > l + gMax * B * 0.45) lo = m + 1;
      else hi = m;
    }
    for (let k = lo; k < samples.length && samples[k].v >= l - gMax * B * 0.45; k++) {
      const smp = samples[k];
      if (Math.abs(smp.v - l) > smp.g * B * 0.45) continue;
      if (taken(smp.p)) continue;
      if (gapTo(smp.p) < HALF[kind] * 0.9) continue;
      const q = toLevel(smp.p, l);
      if (!q || taken([q[0], q[1], q[2]])) continue;
      const { pts, closed } = untangle(lf.trace(q, l, taken, H2, maxSteps), H2);
      for (const p of pts) rowGrid.add(p);
      if (pts.length < 3) continue;
      for (const p of pts.filter((_, i) => i % 6 === 0)) {
        const qq = shape.project(p[0], p[1], p[2]);
        gsRow.push(Math.hypot(...field(p, [qq[3], qq[4], qq[5]])[1]));
      }
      if (placeBand(pts, closed, kind, r)) any = true;
    }
    if (any) r++;
    gsRow.sort((a, b) => a - b);
    const g = gsRow.length ? gsRow[Math.floor(gsRow.length * 0.9)] : gMed;
    l -= B * 0.2 * Math.max(g, gMed * 0.1);
  }
  occ.images = images;
  const fillSamples = surfaceLattice(shape, Math.min(B * 0.3, 0.013 * S)).filter((q) => dom(q));
  for (let i = fillSamples.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [fillSamples[i], fillSamples[j]] = [fillSamples[j], fillSamples[i]];
  }
  const RADII = [0.16, 0.12, 0.09, 0.07, 0.05, 0.036, 0.026, 0.018, 0.013, 9e-3].map((x) => x * S);
  const minR = 9e-3 * S * (1.6 - fill);
  const tEnd = r * 1.2;
  for (const q of fillSamples) {
    const p = [q[0], q[1], q[2]];
    let rf = 0;
    for (const x of RADII)
      if (!occ.hit(p[0], p[1], p[2], x)) {
        rf = x;
        break;
      }
    if (rf < minR || occ.selfHit(p[0], p[1], p[2], rf * 0.5)) continue;
    const R = rf - GAP;
    occ.add(p[0], p[1], p[2], rf, -1, 0, tEnd);
    if (R > 0.02 * S && rnd() < 0.4 + rosettes * 0.6)
      prims.push({ type: ROSETTE, a: p, b: [1, 0, 0], R, petals: 8 + Math.floor(rnd() * 8), layers: R > 0.05 * S ? 3 : 2, seed: rnd(), kind: [DAISY, PEONY, CHRYS][Math.floor(rnd() * 3)], ta: tEnd, tb: tEnd + 1 });
    else prims.push({ type: BEAD, a: p, R: R * 0.85, ta: tEnd, tb: tEnd + 0.2 });
  }
  return prims;
}

// ../src_cv/cv/10/patterns/panels.js
var normalize2 = (a) => scale(a, 1 / (len(a) || 1));
function framedPanels(shape, cell, images) {
  const mesh = weaveMesh(shape, cell, images);
  if (!mesh.symmetric) images = [];
  const onSurf = (p) => shape.project(p[0], p[1], p[2]);
  const maxPiece = 0.045;
  const curves = /* @__PURE__ */ new Map();
  function curve(a, b) {
    const key = a < b ? a * 1e7 + b : b * 1e7 + a;
    let c = curves.get(key);
    if (!c) {
      const pts = [mesh.V[Math.min(a, b)], mesh.V[Math.max(a, b)]];
      for (let depth = 0; depth < 6; depth++) {
        let longest = 0;
        for (let i = 1; i < pts.length; i++) longest = Math.max(longest, len(sub(pts[i], pts[i - 1])));
        if (longest < maxPiece) break;
        for (let i = pts.length - 1; i > 0; i--) {
          const q = onSurf(scale(add(pts[i], pts[i - 1]), 0.5));
          pts.splice(i, 0, [q[0], q[1], q[2]]);
        }
      }
      let L = 0;
      for (let i = 1; i < pts.length; i++) L += len(sub(pts[i], pts[i - 1]));
      c = { pts, L, a: Math.min(a, b), b: Math.max(a, b) };
      curves.set(key, c);
    }
    return c;
  }
  function along(c, from, t) {
    const n = c.pts.length - 1;
    let x = (from === c.a ? t : 1 - t) * n;
    const i = Math.max(0, Math.min(n - 1, Math.floor(x)));
    x -= i;
    const p = c.pts[i];
    const q = c.pts[i + 1];
    return [p[0] + (q[0] - p[0]) * x, p[1] + (q[1] - p[1]) * x, p[2] + (q[2] - p[2]) * x];
  }
  const panels = [];
  mesh.F.forEach((loop) => {
    if (loop.length !== 4) return;
    const [i0, i1, i2, i3] = loop;
    const C = loop.map((i) => mesh.V[i]);
    const e0 = curve(i0, i1);
    const e1 = curve(i1, i2);
    const e2 = curve(i3, i2);
    const e3 = curve(i0, i3);
    const raw = (u, v) => {
      const a = along(e0, i0, u);
      const b = along(e2, i3, u);
      const c2 = along(e3, i0, v);
      const d = along(e1, i1, v);
      const out = [0, 0, 0];
      for (let k = 0; k < 3; k++)
        out[k] = (1 - v) * a[k] + v * b[k] + (1 - u) * c2[k] + u * d[k] - ((1 - u) * (1 - v) * C[0][k] + u * (1 - v) * C[1][k] + u * v * C[2][k] + (1 - u) * v * C[3][k]);
      return out;
    };
    const map = (u, v) => onSurf(raw(u, v));
    const Lu = (e0.L + e2.L) / 2;
    const Lv = (e3.L + e1.L) / 2;
    const q = map(0.5, 0.5);
    const c = [q[0], q[1], q[2]];
    const n = [q[3], q[4], q[5]];
    const du = sub(map(0.55, 0.5), map(0.45, 0.5));
    const ex = normalize2(sub(du, scale(n, dot(du, n))));
    const ey = cross(n, ex);
    let mirror = false;
    let quarter = false;
    let fixed = false;
    for (const m of images) {
      const mc = applyImage(m, c);
      if (len(sub(mc, c)) > 1e-4) continue;
      fixed = true;
      if (m.det < 0) mirror = true;
      if (Math.abs(dot(applyImage(m, ex), ey)) > 0.5) quarter = true;
    }
    panels.push({ loop, corners: C, map, Lu, Lv, c, n, ex, ey, fixed, mirror, quarter, own: inDomain(c, images) });
  });
  return { mesh, images, panels, curve, along };
}
function waveFrom(shape) {
  const o = surfacePoint(shape);
  return (p) => Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
}
function emitFrames(prims, P, opts) {
  const { w, kind, boss, gap, occ, when, images } = opts;
  const dom = (p) => inDomain(p, images);
  let owner = opts.owner ?? 1e6;
  const done = /* @__PURE__ */ new Set();
  for (const pn of P.panels)
    for (let k = 0; k < 4; k++) {
      const a = pn.loop[k];
      const b = pn.loop[(k + 1) % 4];
      const key = a < b ? a * 1e7 + b : b * 1e7 + a;
      if (done.has(key)) continue;
      done.add(key);
      const c = P.curve(a, b);
      const pts = c.pts;
      if (!dom(pts[pts.length >> 1])) continue;
      const id = owner++;
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i];
        const q = pts[i + 1];
        for (let j = 0; j < 3; j++) {
          const x = [p[0] + (q[0] - p[0]) * j / 3, p[1] + (q[1] - p[1]) * j / 3, p[2] + (q[2] - p[2]) * j / 3];
          occ.add(x[0], x[1], x[2], w + gap, id, 0, when(x));
        }
        const [s0, s1] = when(p) <= when(q) ? [p, q] : [q, p];
        prims.push({ type: FRET, a: s0.slice(), b: s1.slice(), w, ext: -1, extB: -1, kind, ta: when(s0), tb: when(s1), h: 1 });
      }
    }
  P.mesh.V.forEach((v, i) => {
    if (!dom(v) || !P.panels.some((pn) => pn.loop.includes(i))) return;
    occ.add(v[0], v[1], v[2], boss + gap, owner++, 0, when(v));
    prims.push({ type: BEAD, a: v.slice(), R: boss, ta: when(v) + 0.05, tb: when(v) + 0.1, h: 1 });
  });
  return owner;
}
function clipBox(p, q, X, Y) {
  let t0 = 0;
  let t1 = 1;
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  for (const [pp, qq] of [[-dx, p[0] + X], [dx, X - p[0]], [-dy, p[1] + Y], [dy, Y - p[1]]]) {
    if (Math.abs(pp) < 1e-12) {
      if (qq < 0) return null;
      continue;
    }
    const r = qq / pp;
    if (pp < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}
var pick = (list) => list[Math.floor(rnd() * list.length)];

// ../src_cv/cv/10/patterns/girih.js
var D2R = Math.PI / 180;
var R10 = 1 / (2 * Math.sin(18 * D2R));
var D10 = 1 / Math.tan(18 * D2R);
var V1 = [D10, 0];
var V2 = [D10 * Math.cos(72 * D2R), D10 * Math.sin(72 * D2R)];
var at = (c, a) => [c[0] + R10 * Math.cos(a * D2R), c[1] + R10 * Math.sin(a * D2R)];
var STAR_IN = R10 - 0.5;
var STAR = [];
for (let j = 0; j < 10; j++) {
  const V = at([0, 0], 18 + 36 * j);
  const X = [V[0] * (1 - 0.5 / R10), V[1] * (1 - 0.5 / R10)];
  for (const k of [(j + 9) % 10, j]) {
    const A = at([0, 0], 18 + 36 * k);
    const B = at([0, 0], 18 + 36 * (k + 1));
    STAR.push({ m: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], x: X, u: [B[0] - A[0], B[1] - A[1]], cross: [1, 4, 6, 9].includes(k), edge: k });
  }
}
STAR.forEach((s, i) => s.twin = STAR.findIndex((o, k) => k !== i && o.edge === s.edge));
var LOBES = [
  [at([0, 0], 18), at([0, 0], 54), at(V1, 126), at(V2, 306)],
  [at(V1, 90), at(V2, 342), at(V1, 126), at(V2, 306)]
].map((q) => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4]);
function planarGirih(X, Y, O, rot) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const T = (p) => [(p[0] - O[0]) * c - (p[1] - O[1]) * s, (p[0] - O[0]) * s + (p[1] - O[1]) * c];
  const Tv = (v) => [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
  const reach = Math.hypot(X, Y) + 2 * R10;
  const K = Math.ceil(reach / (D10 * Math.sin(72 * D2R))) + 2;
  const straps = [];
  const stars = [];
  const petals = [];
  const lobes = [];
  for (let i = -K; i <= K; i++)
    for (let j = -K; j <= K; j++) {
      const L = [i * V1[0] + j * V2[0], i * V1[1] + j * V2[1]];
      const cL = T(L);
      if (Math.abs(cL[0]) > X + 2.5 * R10 || Math.abs(cL[1]) > Y + 2.5 * R10) continue;
      stars.push(cL);
      for (let k = 0; k < 10; k++) petals.push(T(at(L, 18 + 36 * k)));
      for (const q of LOBES) lobes.push(T([q[0] + L[0], q[1] + L[1]]));
      const base = straps.length;
      STAR.forEach((st, k) => straps.push({ p: T([st.m[0] + L[0], st.m[1] + L[1]]), q: T([st.x[0] + L[0], st.x[1] + L[1]]), u: Tv(st.u), partner: base + (k ^ 1), twin: base + st.twin, cross: st.cross }));
    }
  return { straps, stars, petals, lobes };
}
function parity(straps, p) {
  const o = [0.0123, 71e-4];
  let k = 0;
  for (const st of straps) {
    const a = st.p;
    const b = st.q;
    const d1 = (b[0] - a[0]) * (o[1] - a[1]) - (b[1] - a[1]) * (o[0] - a[0]);
    const d2 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (d1 > 0 === d2 > 0) continue;
    const d3 = (p[0] - o[0]) * (a[1] - o[1]) - (p[1] - o[1]) * (a[0] - o[0]);
    const d4 = (p[0] - o[0]) * (b[1] - o[1]) - (p[1] - o[1]) * (b[0] - o[0]);
    if (d3 > 0 !== d4 > 0) k++;
  }
  return k & 1;
}
function girih(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const rosettes = opts.rosettes ?? 0.5;
  const E0 = 0.07 * S * rand(0.92, 1.08);
  const across = 1.25 + 1.5 * flow;
  const P = framedPanels(shape, E0 * D10 * across, kit.images);
  const size = P.panels.reduce((s, p) => s + Math.sqrt(p.Lu * p.Lv), 0) / (P.panels.length || 1);
  const E = Math.max(0.75 * E0, Math.min(1.4 * E0, size / (D10 * across)));
  const single = size < D10 * E * 1.1;
  const images = P.images;
  const dom = (p) => inDomain(p, images);
  const prims = [];
  const occ = new Occupancy(0.03 * S, shape.bounds);
  occ.images = images;
  const GAP = 22e-4 * S;
  const w = E * rand(0.1, 0.125);
  const wf = w * 1.35;
  const dist4 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const wave = waveFrom(shape);
  const when = (p) => wave(p) * 3;
  let owner = emitFrames(prims, P, { w: wf, kind: rnd() < 0.7 ? RIBBED : FLAT, boss: wf * 1.7, gap: GAP, occ, when, images });
  const O = rnd() < 0.7 ? [0, 0] : [(V1[0] + V2[0]) / 2, (V1[1] + V2[1]) / 2];
  const rot = -36 * D2R + (rnd() < 0.5 ? Math.PI / 2 : 0);
  const starKind = rnd() < rosettes ? "rosette" : "roundel";
  const petals = pick([DAISY, CHRYS, FIVE]);
  const pearls = rnd() < 0.5 ? 1 : 0;
  for (const pn of P.panels) {
    if (!pn.own) continue;
    const t0 = when(pn.c) + 0.15;
    const at3 = (x, y) => {
      const q = pn.map(0.5 + x * E / pn.Lu, 0.5 + y * E / pn.Lv);
      return { p: [q[0], q[1], q[2]], n: [q[3], q[4], q[5]] };
    };
    const tAt = (p) => t0 + dist4(p, pn.c) * 3;
    if (pn.quarter || single) {
      let R = Math.min(pn.Lu, pn.Lv) * 0.5 - wf - GAP * 2;
      while (R > 0.01 * S && occ.hit(pn.c[0], pn.c[1], pn.c[2], R + GAP)) R *= 0.9;
      if (R > 0.01 * S) {
        occ.add(pn.c[0], pn.c[1], pn.c[2], R, owner++, 0, t0);
        prims.push({ type: ROUNDEL, a: pn.c.slice(), b: pn.ex.slice(), R, points: single && !pn.quarter ? 10 : pick([8, 12, 16]), kind: 0, seed: rnd(), pearls: 1, ta: t0, tb: t0 + 0.6, h: 1 });
      }
      continue;
    }
    const X = pn.Lu / (2 * E);
    const Y = pn.Lv / (2 * E);
    const { straps, stars, petals: petalPts, lobes } = planarGirih(X, Y, O, rot);
    const keep = (p) => !pn.fixed || dom(p);
    for (const st of straps) {
      const cl = clipBox(st.p, st.q, X, Y);
      if (!cl || cl[1] - cl[0] < 1e-3) continue;
      const d = [st.q[0] - st.p[0], st.q[1] - st.p[1]];
      const A = [st.p[0] + d[0] * cl[0], st.p[1] + d[1] * cl[0]];
      const B = [st.p[0] + d[0] * cl[1], st.p[1] + d[1] * cl[1]];
      const pa = at3(A[0], A[1]);
      const pb = at3(B[0], B[1]);
      const mid = scale(add(pa.p, pb.p), 0.5);
      if (!keep(mid)) continue;
      const chord = sub(pb.p, pa.p);
      const L = len(chord);
      if (L < w * 0.5) continue;
      const ux = scale(chord, 1 / L);
      const mitre = (d2, e) => {
        const cosT = Math.max(-1, Math.min(1, (d2[0] * e[0] + d2[1] * e[1]) / (Math.hypot(...d2) * Math.hypot(...e))));
        return Math.max(w * 0.2, Math.min(w * Math.tan(Math.acos(cosT) / 2), w * 3));
      };
      let extA = 0;
      if (cl[0] === 0) {
        const o = straps[st.twin];
        extA = st.cross ? w * 0.25 : mitre([st.p[0] - o.q[0], st.p[1] - o.q[1]], d);
      }
      let extB = 0;
      if (cl[1] === 1) {
        const o = straps[st.partner];
        extB = mitre(d, [o.p[0] - st.q[0], o.p[1] - st.q[1]]);
      }
      let a = sub(pa.p, scale(ux, extA));
      let b = add(pb.p, scale(ux, extB));
      let c = pa.p;
      let rc = 0;
      let sag2 = 0;
      if (cl[0] === 0 && st.cross) {
        const dl = Math.hypot(...d);
        const dd = [d[0] / dl, d[1] / dl];
        const k = Math.cos(-30 * D2R);
        const s = Math.sin(-30 * D2R);
        const probe = [st.p[0] + 0.05 * (dd[0] * k - dd[1] * s), st.p[1] + 0.05 * (dd[0] * s + dd[1] * k)];
        const over = parity(straps, probe) === 0;
        const du = dd[0] * st.u[0] + dd[1] * st.u[1];
        const d2 = [dd[0] - 2 * du * st.u[0], dd[1] - 2 * du * st.u[1]];
        const cdir = sub(at3(st.p[0] + 0.05 * d2[0], st.p[1] + 0.05 * d2[1]).p, at3(st.p[0] - 0.05 * d2[0], st.p[1] - 0.05 * d2[1]).p);
        const ey = cross(pa.n, ux);
        sag2 = Math.atan2(dot(cdir, ey), dot(cdir, ux));
        if (!pn.mirror) rc = over ? -w : w + GAP;
      }
      const ta = tAt(pa.p);
      const tb = tAt(pb.p);
      if (tb < ta) [a, b] = [b, a];
      const id = owner++;
      const m = Math.max(1, Math.ceil(L / w));
      for (let j = 0; j <= m; j++) {
        const x = add(pa.p, scale(chord, j / m));
        occ.add(x[0], x[1], x[2], w + GAP, id, 0, tAt(x));
      }
      prims.push({ type: RIBBON, a, b, w: -w, sag: sag2, c: c.slice(), rc, ta: Math.min(ta, tb), tb: Math.max(ta, tb), h: 1, flipSag: true });
    }
    for (const sc of stars) {
      if (Math.abs(sc[0]) > X || Math.abs(sc[1]) > Y) continue;
      const { p } = at3(sc[0], sc[1]);
      if (!keep(p)) continue;
      let R = STAR_IN * E - w - GAP;
      while (R > 8e-3 * S && occ.hit(p[0], p[1], p[2], R + GAP)) R *= 0.9;
      if (R <= 8e-3 * S) continue;
      const t = tAt(p) + 0.3;
      occ.add(p[0], p[1], p[2], R, owner++, 0, t);
      const ax = sub(at3(sc[0] + 0.1 * Math.cos(rot), sc[1] + 0.1 * Math.sin(rot)).p, p);
      if (starKind === "rosette") prims.push({ type: ROSETTE, a: p, b: ax, R, petals: 10, layers: 2, seed: rnd(), kind: petals, ta: t, tb: t + 0.4 });
      else prims.push({ type: ROUNDEL, a: p, b: ax, R: R * 1.05, points: 10, kind: 0, seed: rnd(), pearls, ta: t, tb: t + 0.4, h: 1 });
    }
    for (const sc of [...petalPts, ...lobes]) {
      if (Math.abs(sc[0]) > X || Math.abs(sc[1]) > Y) continue;
      const { p } = at3(sc[0], sc[1]);
      if (!keep(p)) continue;
      let R = E * 0.24;
      while (R > 5e-3 * S && occ.hit(p[0], p[1], p[2], R + GAP)) R *= 0.9;
      if (R <= 5e-3 * S) continue;
      const t = tAt(p) + 0.35;
      occ.add(p[0], p[1], p[2], R, owner++, 0, t);
      prims.push({ type: BEAD, a: p.slice(0, 3), R: R * 0.9, ta: t, tb: t + 0.01 });
    }
  }
  const step = 0.011 * S;
  const samples = surfaceLattice(shape, step).filter(dom);
  for (let i = samples.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [samples[i], samples[j]] = [samples[j], samples[i]];
  }
  const RADII = [75e-4, 6e-3, 48e-4].map((r) => r * S);
  for (const minR of [75e-4, 65e-4 - 2e-3 * fill].map((r) => r * S)) {
    for (const p of samples) {
      if (occ.hit(p[0], p[1], p[2], minR)) continue;
      let rf = 0;
      for (const r of RADII)
        if (!occ.hit(p[0], p[1], p[2], r)) {
          rf = r;
          break;
        }
      if (rf < minR) continue;
      const t = (occ.nearestTime(p[0], p[1], p[2], E * 3) ?? 0) + 0.2;
      const R = rf - GAP;
      occ.add(p[0], p[1], p[2], R, owner++, 0, t);
      prims.push({ type: BEAD, a: p.slice(0, 3), R: R * 0.85, ta: t, tb: t + 0.01 });
    }
  }
  prims.whole = !P.mesh.symmetric;
  return prims;
}

// ../src_cv/cv/10/patterns/guilloche.js
var normalize3 = (a) => scale(a, 1 / (len(a) || 1));
var SYMMETRIC = [ROSE, SUNBURST, BARLEYCORN, HOBNAIL];
function guilloche(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const mix = opts.rosettes ?? 0.5;
  const lobes = opts.lobes ?? 3;
  const P = framedPanels(shape, 0.3 * S * (0.75 + 0.75 * flow), kit.images);
  const images = P.images;
  const dom = (p) => inDomain(p, images);
  const prims = [];
  const occ = new Occupancy(0.03 * S, shape.bounds);
  occ.images = images;
  const GAP = 28e-4 * S;
  const wf = 62e-4 * S * rand(0.9, 1.15);
  const wd = wf * 0.55;
  const wave = waveFrom(shape);
  const when = (p) => wave(p) * 3;
  const owner = emitFrames(prims, P, { w: wf, kind: rnd() < 0.6 ? FLAT : RIBBED, boss: wf * 1.6, gap: GAP, occ, when, images });
  const divider = rnd() < 0.5 ? BEADED : FLAT;
  const all = [ROSE, SUNBURST, WAVES, BARLEYCORN, HOBNAIL, SPIRAL];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  const palette = all.slice(0, 1 + Math.round(mix * 2));
  const pitch = Math.min(0.0255, 72e-4 * S * rand(0.85, 1.2));
  const hand = rnd() < 0.5 ? 1 : -1;
  for (const pn of P.panels) {
    if (!pn.own) continue;
    const t0 = when(pn.c) + 0.2;
    const keep = (p) => !pn.fixed || dom(p);
    const at2 = (u, v) => {
      const q = pn.map(u, v);
      return { p: [q[0], q[1], q[2]], n: [q[3], q[4], q[5]] };
    };
    const ins = (outer) => (outer ? wf : wd) + GAP;
    const fit = (u0, u1, v0, v1) => {
      const um = (u0 + u1) / 2;
      const vm = (v0 + v1) / 2;
      const { p: c, n } = at2(um, vm);
      const du = sub(at2(um + 0.02 * (u1 - u0), vm).p, at2(um - 0.02 * (u1 - u0), vm).p);
      const ex = normalize3(sub(du, scale(n, dot(du, n))));
      const ey = cross(n, ex);
      const flat = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => {
        const q = sub(at2(u, v).p, c);
        return [dot(q, ex), dot(q, ey)];
      });
      const sides = [v0 === 0, u1 === 1, v1 === 1, u0 === 0].map(ins);
      const corners = flat.map((p, k) => {
        const a = flat[(k + 3) % 4];
        const b = flat[(k + 1) % 4];
        const n1 = normalize22([p[1] - a[1], a[0] - p[0]]);
        const n2 = normalize22([b[1] - p[1], p[0] - b[0]]);
        const det = n1[0] * n2[1] - n1[1] * n2[0];
        if (Math.abs(det) < 1e-9) return p;
        const c1 = n1[0] * p[0] + n1[1] * p[1] - sides[(k + 3) % 4];
        const c2 = n2[0] * p[0] + n2[1] * p[1] - sides[k];
        return [(c1 * n2[1] - c2 * n1[1]) / det, (n1[0] * c2 - n2[0] * c1) / det];
      });
      const err = [0, 0];
      for (let k = 0; k < 4; k++)
        for (const f of [0.25, 0.5, 0.75]) {
          const [u, v] = [[u0 + (u1 - u0) * f, v0], [u1, v0 + (v1 - v0) * f], [u0 + (u1 - u0) * f, v1], [u0, v0 + (v1 - v0) * f]][k];
          const { p: P2, n: N } = at2(u, v);
          const ax = normalize3(sub(ex, scale(N, dot(N, ex))));
          const sd = cross(N, ax);
          const dv = sub(P2, c);
          const x = dot(dv, ax);
          const y = dot(dv, sd);
          const A = corners[k];
          const B = corners[(k + 1) % 4];
          const e = normalize22([B[0] - A[0], B[1] - A[1]]);
          const dq = (x - A[0]) * e[1] - (y - A[1]) * e[0];
          err[k & 1] = Math.max(err[k & 1], Math.abs(dq - sides[k]));
        }
      return { c, n, ex, corners, err };
    };
    const parts = [];
    const lines = [];
    const split = (u0, u1, v0, v1, depth) => {
      const f = fit(u0, u1, v0, v1);
      const um = (u0 + u1) / 2;
      const vm = (v0 + v1) / 2;
      let su = depth < 4 && f.err[0] > 5e-3 * S && (u1 - u0) * pn.Lu > 0.07 * S;
      let sv = depth < 4 && f.err[1] > 5e-3 * S && (v1 - v0) * pn.Lv > 0.07 * S;
      if (!su && !sv && depth === 0 && rnd() < fill * 0.8 && Math.min(pn.Lu, pn.Lv) > 0.14 * S) {
        if (rnd() < 0.5) su = sv = true;
        else if (pn.Lu >= pn.Lv) su = true;
        else sv = true;
      }
      if (pn.fixed && (su || sv)) su = sv = true;
      if (!su && !sv) return parts.push({ ...f, uv: [u0, u1, v0, v1] });
      if (su) lines.push([um, um, v0, v1]);
      if (sv) lines.push([u0, u1, vm, vm]);
      for (const [a, b] of su ? [[u0, um], [um, u1]] : [[u0, u1]]) for (const [c, d] of sv ? [[v0, vm], [vm, v1]] : [[v0, v1]]) split(a, b, c, d, depth + 1);
    };
    split(0, 1, 0, 1, 0);
    for (const [u0, u1, v0, v1] of lines) {
      const m = Math.max(2, Math.ceil(Math.max((u1 - u0) * pn.Lu, (v1 - v0) * pn.Lv) / 0.03));
      let prev = at2(u0, v0).p;
      for (let i = 1; i <= m; i++) {
        const cur = at2(u0 + (u1 - u0) * i / m, v0 + (v1 - v0) * i / m).p;
        const mid = scale(add(prev, cur), 0.5);
        if (keep(mid)) {
          const t = t0 + len(sub(mid, pn.c)) * 3;
          prims.push({ type: FRET, a: prev, b: cur, w: wd, ext: -1, extB: -1, kind: divider, ta: t, tb: t + 0.05, h: 1 });
        }
        prev = cur;
      }
    }
    for (const { c, n, ex, corners, uv } of parts) {
      if (!keep(c)) continue;
      const [u0, u1, v0, v1] = uv;
      const R = Math.max(...corners.map(([x, y]) => Math.hypot(x, y))) * 1.02;
      if (R < 0.01 * S) continue;
      const fixed = images.some((m) => len(sub(applyImage(m, c), c)) < 1e-4);
      const kind = pick(fixed ? palette.filter((k) => SYMMETRIC.includes(k)).concat(palette.some((k) => SYMMETRIC.includes(k)) ? [] : [ROSE]) : palette);
      const lob = fixed ? 4 * Math.max(1, Math.round(lobes / 2)) : Math.max(3, Math.round(lobes * rand(1, 2.5)));
      const up = add(c, scale(n, R * 0.8));
      const fr = Math.max(...[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => len(sub(at2(u, v).p, up)))) + 4e-3;
      const t = t0 + len(sub(c, pn.c)) * 3 + 0.1;
      prims.push({ type: GUILLOCHE, a: c, b: ex, c: up, fr, R, corners, kind, lobes: Math.min(31, lob), pitch, amp: rand(0.4, 1), twist: hand, ta: t, tb: t + 0.3 + R * 2, h: 1 });
    }
  }
  prims.whole = !P.mesh.symmetric;
  return prims;
}
var normalize22 = (v) => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

// ../src_cv/cv/10/patterns/nouveau.js
function nouveau(shape, opts, kit) {
  const images = kit.images;
  const S = (opts.scale ?? 1) * Math.max(0.75, Math.min(1, Math.sqrt(shape.area / (1 + images.length) / 1.2)));
  const flow = opts.flow ?? 0.5;
  const leafiness = opts.leafiness ?? 0.5;
  const flowers = opts.rosettes ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const prims = [];
  const GAP = 65e-4 * S;
  const occ = new Occupancy(0.04 * S, shape.bounds);
  occ.images = images;
  const stems = new Occupancy(0.06 * S, shape.bounds);
  const addStemPt = (w, width, t, owner, s) => stems.add(w.p[0], w.p[1], w.p[2], 0, owner, s, { w: w.clone(), width, t, owner, s });
  let ownerId = 0;
  const sub32 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot32 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function stemBuilder(p, n, d, width, t) {
    let A = p.slice(), An = n.slice(), Ad = d.slice(), Aw = width, At = t;
    let turn = 0, len2 = 0, last = null;
    function emit(B, Bw, Bt) {
      const ab = sub32(B, A);
      const l2 = dot32(ab, ab);
      const side = [An[1] * Ad[2] - An[2] * Ad[1], An[2] * Ad[0] - An[0] * Ad[2], An[0] * Ad[1] - An[1] * Ad[0]];
      const ds = dot32(ab, side);
      if (Math.abs(turn) < 0.03 || Math.abs(ds) < 1e-7) prims.push(forward({ type: STROKE, a: A, b: B.slice(), ra: Aw, rb: Bw, ta: At, tb: Bt, h: 1 }));
      else {
        const rho = l2 / (2 * ds);
        prims.push(forward({ type: ARC, a: A, b: B.slice(), c: [A[0] + side[0] * rho, A[1] + side[1] * rho, A[2] + side[2] * rho], ra: Aw, rb: Bw, ta: At, tb: Bt, h: 1 }));
      }
    }
    return {
      add(w, width2, t2, k, h) {
        turn += k * h;
        len2 += h;
        last = [w.p.slice(), w.n.slice(), w.d.slice(), width2, t2];
        if (Math.abs(turn) > 0.7 || len2 > 0.1 * S) {
          emit(w.p, width2, t2);
          [A, An, Ad, Aw, At] = last;
          turn = 0;
          len2 = 0;
          last = null;
        }
      },
      finish() {
        if (last) emit(last[0], last[3], last[4]);
      }
    };
  }
  function commitPath(w0, pts, own, t, h, occupied = false) {
    const stem = stemBuilder(w0.p, w0.n, w0.d, pts[0][3], t);
    for (const [q, s, k, width] of pts) {
      if (!occupied) occ.add(q.p[0], q.p[1], q.p[2], width, own, s, t + s);
      addStemPt(q, width, t + s, own, s);
      stem.add(q, width, t + s, k, h);
    }
    stem.finish();
  }
  function blade(w, L, W, curl, t, parent, sNode) {
    for (let attempt = 0; attempt < 3; attempt++, L *= 0.78, W *= 0.8, curl /= 0.78) {
      if (L < 0.035 * S) return false;
      const ww = w.clone();
      const pts = [];
      let ok = true;
      for (let i = 1; i <= 7 && ok; i++) {
        ww.step(L / 7, curl);
        const u = i / 7;
        const hw = W * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.85) + 2e-3 * S;
        if (occ.hit(ww.p[0], ww.p[1], ww.p[2], hw + GAP, parent, sNode, W * 3 + L * u) || occ.selfHit(ww.p[0], ww.p[1], ww.p[2], hw)) ok = false;
        pts.push([ww.p[0], ww.p[1], ww.p[2], hw]);
      }
      if (!ok) continue;
      const id = ownerId++;
      for (const p of pts) occ.add(p[0], p[1], p[2], p[3], id, 0, t + L);
      prims.push({ type: BLADE, kind: LANCE, a: w.p.slice(), b: w.d.slice(), L, W, curl, twist: rnd() < 0.5 ? 1 : -1, ta: t, tb: t + L * 1.3 });
      return true;
    }
    return false;
  }
  function head(w, kind, size, t, owner, s) {
    const win = size * 1.5;
    if (kind === POPPY || kind === "pad") {
      const R = kind === POPPY ? size * 0.5 : size * 0.55;
      const e = kind === POPPY ? R * 0.95 : R * 0.88;
      const c = shape.project(w.p[0] + w.d[0] * e, w.p[1] + w.d[1] * e, w.p[2] + w.d[2] * e);
      if (occ.hit(c[0], c[1], c[2], R + GAP, owner, s, win) || occ.selfHit(c[0], c[1], c[2], R)) return false;
      occ.add(c[0], c[1], c[2], R, ownerId++, 0, t);
      if (kind === POPPY) prims.push({ type: BLOOM, kind: POPPY, a: [c[0], c[1], c[2]], b: w.d.slice(), L: R, W: 0, seed: rnd(), petals: 4, ta: t, tb: t + R * 5 });
      else prims.push({ type: BLADE, kind: PAD, a: [c[0], c[1], c[2]], b: w.d.slice(), L: R, W: R, ta: t, tb: t + R * 3 });
      return true;
    }
    const L = kind === IRIS ? size : size * 0.5;
    const W = L * 0.32;
    const ww = w.clone();
    const discs = [];
    for (const [u, r] of kind === IRIS ? [[0.3, 0.44], [0.62, 0.34], [0.86, 0.18]] : [[0.25, 0.3], [0.55, 0.32], [0.82, 0.22]]) {
      const q = ww.clone();
      q.step(u * L, 0);
      if (occ.hit(q.p[0], q.p[1], q.p[2], r * L + GAP, owner, s, win) || occ.selfHit(q.p[0], q.p[1], q.p[2], r * L)) return false;
      discs.push([q.p, r * L]);
    }
    const id = ownerId++;
    for (const [p, r] of discs) occ.add(p[0], p[1], p[2], r, id, 0, t);
    prims.push({ type: BLOOM, kind, a: w.p.slice(), b: w.d.slice(), L, W, seed: rnd(), petals: kind === IRIS ? 5 : 3, ta: t, tb: t + L * 2 });
    return true;
  }
  function flowerStalk(w, width, t, parent, sParent, side, kind, size, Ls) {
    const sw = Math.max(18e-4 * S, width * 0.7);
    for (let attempt = 0; attempt < 4; attempt++, size *= 0.87, Ls *= 0.85) {
      const own = ownerId++;
      const base = w.offset(side * width * 0.6);
      base.turn(side * rand(0.35, 0.75));
      let ww = base.clone();
      const k0 = side * rand(0, 4) / S;
      const k1 = -side * rand(2, 7) / S;
      const h = 5e-3 * S;
      const pts = [];
      let s = 0;
      while (s < Ls) {
        const k = k0 + (k1 - k0) * (s / Ls);
        const c = ww.clone();
        c.step(h, k);
        if (occ.hit(c.p[0], c.p[1], c.p[2], sw + GAP, own, s + h, sw * 4, parent, sParent, width * 4 + sw * 10)) break;
        ww = c;
        s += h;
        pts.push([ww.clone(), s, k, sw * (1 - 0.3 * (s / Ls))]);
      }
      if (s < Ls * 0.45 || !pts.length) continue;
      const tf = t + s;
      const n0 = occ.n;
      for (const [q, s2, , wd] of pts) occ.add(q.p[0], q.p[1], q.p[2], wd, own, s2, tf);
      if (!head(ww, kind, size, tf, own, s)) {
        occ.rollback(n0);
        continue;
      }
      commitPath(base, pts, own, t, h, true);
      if ((kind === IRIS || kind === CLOSED) && rnd() < 0.7) {
        const b = ww.clone();
        b.setDir(b.d.map((v) => -v));
        b.step(size * 0.12, 0);
        b.setDir(b.d.map((v) => -v));
        b.turn(side * rand(0.3, 0.5));
        blade(b, size * rand(0.45, 0.6), size * 0.08, -side * rand(3, 8) / S, tf, own, s);
      }
      return true;
    }
    return false;
  }
  function spray(w, width, t, parent, sParent, side, L) {
    const base = w.offset(side * width * 0.6);
    base.turn(side * rand(0.25, 0.6));
    const narrow = rnd() < 0.4;
    const ratio = () => narrow ? rand(0.08, 0.1) : rand(0.14, 0.19);
    const curl = -side * rand(1.5, 5) / S;
    if (!blade(base.clone(), L, L * ratio(), curl, t, parent, sParent)) return false;
    for (const [a, f] of [[0.55, 0.65], [-0.45, 0.5]]) {
      if (rnd() < 0.35) continue;
      const b = base.clone();
      b.turn(side * a);
      const l = L * f * rand(0.85, 1.1);
      blade(b, l, l * ratio(), -Math.sign(a) * side * rand(2, 7) / S, t + L * 0.2, parent, sParent);
    }
    return true;
  }
  function volute(w, w0, w1, L, sign, r0, rEnd, t, parent, parentS) {
    const own = ownerId++;
    const ww = w.clone();
    const h = 4e-3 * S;
    const pts = [];
    let s = 0;
    while (s < L) {
      const f = s / L;
      const k = sign / (r0 * (1 - f) + rEnd * f);
      const width = w0 + (w1 - w0) * f;
      ww.step(h, k);
      s += h;
      if (occ.hit(ww.p[0], ww.p[1], ww.p[2], width + GAP * 0.7, own, s, width * 4 + h * 3, parent, parentS, w0 * 10)) break;
      if (occ.selfHit(ww.p[0], ww.p[1], ww.p[2], width + GAP * 0.5)) break;
      pts.push([ww.clone(), s, k, width]);
    }
    if (s < L * 0.3 || !pts.length) return false;
    commitPath(w, pts, own, t, h);
    const e = pts[pts.length - 1][0];
    const br = pts[pts.length - 1][3] * 1.5;
    if (!occ.hit(e.p[0], e.p[1], e.p[2], br + GAP * 0.4, own, s, br * 6)) {
      occ.add(e.p[0], e.p[1], e.p[2], br, own, s, t + s);
      prims.push({ type: BEAD, a: e.p.slice(), R: br, ta: t + s, tb: t + s + br * 4 });
    }
    return true;
  }
  const noise = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const slope = randomDir();
  const fs = 0.8 / S;
  const lin = (1 - flow) * 1.4;
  const field = (x, y, z) => noise(x * fs + off[0], y * fs + off[1], z * fs + off[2]) * (0.5 + flow) + 0.25 * flow * noise(x * fs * 2.3 - off[1], y * fs * 2.3, z * fs * 2.3 + off[0]) + (x * slope[0] + y * slope[1] + z * slope[2]) * lin;
  function flowDir(w) {
    const e = 0.01;
    const [x, y, z] = w.p;
    const g = [(field(x + e, y, z) - field(x - e, y, z)) / (2 * e), (field(x, y + e, z) - field(x, y - e, z)) / (2 * e), (field(x, y, z + e) - field(x, y, z - e)) / (2 * e)];
    const n = w.n;
    const k = dot32(g, n);
    const gt = [g[0] - n[0] * k, g[1] - n[1] * k, g[2] - n[2] * k];
    const l = Math.hypot(gt[0], gt[1], gt[2]);
    if (l < 1e-3) return null;
    return [(n[1] * gt[2] - n[2] * gt[1]) / l, (n[2] * gt[0] - n[0] * gt[2]) / l, (n[0] * gt[1] - n[1] * gt[0]) / l];
  }
  const DSEP = 0.25 * S;
  const H2 = 9e-3 * S;
  const sep = new Occupancy(DSEP, shape.bounds);
  sep.images = images;
  const seedCount = Math.max(4, Math.round(shape.area / (DSEP * DSEP) * 0.3));
  const lines = [];
  for (let i = 0; i < seedCount; i++) lines.push({ id: i, seed: new Walker(shape, surfacePoint(shape), [1, 0, 0]), delay: Math.floor(rand(0, 60)), fronts: null, started: false, dead: false });
  let activeFronts = 0;
  for (let round = 0; round < 2e3; round++) {
    let pending = 0;
    for (const line of lines) {
      if (line.dead) continue;
      if (!line.started) {
        if (round < line.delay) {
          pending++;
          continue;
        }
        line.started = true;
        const d = flowDir(line.seed);
        const p = line.seed.p;
        if (!d || sep.hit(p[0], p[1], p[2], DSEP * 0.5) || sep.selfHit(p[0], p[1], p[2], DSEP * 0.5)) {
          line.dead = true;
          continue;
        }
        line.seed.setDir(d);
        line.round = round;
        sep.add(p[0], p[1], p[2], DSEP * 0.5, line.id, 0, round);
        line.fronts = [1, -1].map((sg) => ({ sg, w: line.seed.clone(), pts: [], s: 0, active: true }));
        activeFronts += 2;
        continue;
      }
      for (const f of line.fronts) {
        if (!f.active) continue;
        const probe = f.w.clone();
        const d = flowDir(probe);
        const s = f.s + H2;
        if (d) {
          probe.setDir([d[0] * f.sg, d[1] * f.sg, d[2] * f.sg]);
          probe.step(H2, 0);
        }
        const p = probe.p;
        if (!d || sep.hit(p[0], p[1], p[2], DSEP * 0.5, line.id, s * f.sg, DSEP * 2) || s > 3.5 * S) {
          f.active = false;
          activeFronts--;
          continue;
        }
        sep.add(p[0], p[1], p[2], DSEP * 0.5, line.id, s * f.sg, round);
        f.w = probe;
        f.s = s;
        f.pts.push({ p: p.slice(), n: probe.n.slice(), d: probe.d.slice(), round });
      }
    }
    if (!activeFronts && !pending) break;
  }
  const W_MAIN = 88e-4 * S;
  const anchors = [];
  const ends = [];
  const at2 = (q) => {
    const w = Object.create(Walker.prototype);
    w.shape = shape;
    w.p = q.p.slice();
    w.n = q.n.slice();
    w.d = q.d.slice();
    return w;
  };
  for (const line of lines) {
    if (!line.fronts) continue;
    const [fw, bw] = line.fronts;
    const s0 = line.seed;
    const path = [...bw.pts.slice().reverse(), { p: s0.p.slice(), n: s0.n.slice(), d: s0.d.slice(), round: line.round }, ...fw.pts];
    if ((path.length - 1) * H2 < 0.3 * S) continue;
    for (let it = 0; it < 6; it++)
      for (let i = 1; i < path.length - 1; i++) {
        const a = path[i - 1].p, b = path[i].p, c = path[i + 1].p;
        const r = shape.project((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4, (a[2] + 2 * b[2] + c[2]) / 4);
        path[i] = { ...path[i], p: [r[0], r[1], r[2]], n: [r[3], r[4], r[5]] };
      }
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)].p, b = path[Math.min(path.length - 1, i + 1)].p, n = path[i].n;
      const d = sub32(b, a);
      const k = dot32(d, n);
      const l = Math.hypot(d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k) || 1;
      path[i].d = [(d[0] - n[0] * k) / l, (d[1] - n[1] * k) / l, (d[2] - n[2] * k) / l];
    }
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)].d, b = path[Math.min(path.length - 1, i + 1)].d, n = path[i].n;
      path[i].k = dot32([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n) / (2 * H2);
    }
    const owner = ownerId++;
    const width = (i) => W_MAIN * (0.5 + 0.5 * Math.sin(Math.PI * (i / (path.length - 1))));
    const time = (q) => q.round * H2 * 1.2;
    const stem = stemBuilder(path[0].p, path[0].n, path[0].d, width(0), time(path[0]));
    let next = rand(0.05, 0.12) * S;
    let side = rnd() < 0.5 ? 1 : -1;
    for (let i = 0; i < path.length; i++) {
      const q = path[i];
      occ.add(q.p[0], q.p[1], q.p[2], width(i), owner, i * H2, time(q));
      if (i % 2 === 0) addStemPt(at2(q), width(i), time(q), owner, i * H2);
      if (i === 0) continue;
      stem.add(at2(q), width(i), time(q), q.k, H2);
      if (i * H2 >= next && i < path.length - 4) {
        anchors.push([at2(q), width(i), time(q), owner, i * H2, side, rnd()]);
        side = -side;
        next += rand(0.08, 0.14) * S;
      }
    }
    stem.finish();
    ends.push([path[path.length - 1], path.length - 1, 1, owner, width], [path[0], 0, -1, owner, width]);
  }
  for (const [q, i, dirSign, owner, width] of ends) {
    const w = at2(q);
    if (dirSign < 0) w.setDir(q.d.map((v) => -v));
    const k = q.k * dirSign;
    const sg = Math.abs(k) > 0.5 ? Math.sign(k) : rnd() < 0.5 ? 1 : -1;
    const ww = Math.max(width(i), W_MAIN * 0.5);
    for (const sign of [sg, -sg]) if (volute(w, ww, ww * 0.55, rand(0.12, 0.22) * S, sign, rand(0.035, 0.06) * S, ww * 2, q.round * H2 * 1.2, owner, i * H2)) break;
  }
  const flowerKind = () => {
    const r = rnd();
    return r < 0.45 ? IRIS : r < 0.85 ? POPPY : CLOSED;
  };
  anchors.sort((a, b) => a[6] - b[6]);
  const rest = [];
  for (const anchor of anchors) {
    const [w, width, t, owner, s, side] = anchor;
    const kind = flowerKind();
    const size = (kind === POPPY ? rand(0.11, 0.15) : kind === IRIS ? rand(0.11, 0.15) : rand(0.09, 0.12)) * S;
    if (rnd() < flowers * 0.8 && flowerStalk(w, width, t, owner, s, side, kind, size, rand(0.07, 0.17) * S)) continue;
    rest.push(anchor);
  }
  for (const [w, width, t, owner, s, side] of rest) {
    const r = rnd();
    if (r < leafiness * 0.3 && flowerStalk(w, width, t, owner, s, side, "pad", rand(0.09, 0.13) * S, rand(0.04, 0.1) * S)) continue;
    if (r < 0.2 + leafiness * 0.7) spray(w, width, t, owner, s, side, rand(0.12, 0.22) * S);
  }
  function stalkTo(p, reach, before, sw0) {
    const cands = stems.near(p[0], p[1], p[2], reach).sort((a, b) => a[0] - b[0]);
    for (let ci = 0; ci < Math.min(4, cands.length); ci++) {
      const c = cands[ci][1];
      const v = sub32(p, c.w.p);
      const cw = c.w.clone();
      if (dot32(v, cw.d) < 0 && rnd() < 0.6) cw.d = cw.d.map((x) => -x);
      const sv = dot32(v, cw.side());
      const ang = Math.atan2(Math.abs(sv), dot32(v, cw.d));
      if (ang < 0.15 || ang > 2) continue;
      const side = sv >= 0 ? 1 : -1;
      const sw = Math.max(14e-4 * S, Math.min(sw0, c.width * 0.7));
      const own = ownerId++;
      const base = cw.offset(side * c.width * 0.5);
      const ww = base.clone();
      ww.turn(side * Math.min(ang * 0.6, 0.5));
      const h = 5e-3 * S;
      const pts = [];
      let s = 0;
      let ok = false;
      for (let it = 0; it < 80; it++) {
        const v2 = sub32(p, ww.p);
        const dist4 = Math.hypot(v2[0], v2[1], v2[2]);
        if (dist4 <= before + h * 0.5) {
          ok = true;
          break;
        }
        const a2 = Math.max(-0.25, Math.min(0.25, Math.atan2(dot32(v2, ww.side()), dot32(v2, ww.d)) * 0.5));
        const st = Math.min(h, dist4 - before);
        ww.step(st, a2 / st);
        s += st;
        if (occ.hit(ww.p[0], ww.p[1], ww.p[2], sw + GAP, own, s, sw * 4, c.owner, c.s, c.width * 4 + sw * 8)) break;
        pts.push([ww.clone(), s, a2 / st, sw]);
      }
      if (!ok || !pts.length) continue;
      return { w: ww, base, pts, own, sw, c, s, t: c.t + s, h };
    }
    return null;
  }
  function attach(p, rf, kind) {
    if (kind === "lance") {
      const L = Math.min(0.16 * S, rf * rand(2.4, 3));
      const st2 = stalkTo(p, L + 0.05 * S, L * 0.45, 2e-3 * S);
      if (!st2) return false;
      const n02 = occ.n;
      for (const [q, s2, , wd] of st2.pts) occ.add(q.p[0], q.p[1], q.p[2], wd, st2.own, s2, st2.t);
      const ok2 = blade(st2.w, L, L * rand(0.13, 0.18), (rnd() < 0.5 ? 1 : -1) * rand(1, 5) / S, st2.t, st2.own, st2.s);
      if (!ok2) occ.rollback(n02);
      else commitPath(st2.base, st2.pts, st2.own, st2.c.t, st2.h, true);
      return ok2;
    }
    const size = kind === POPPY ? rf * 2 - GAP * 2 : kind === "pad" ? (rf - GAP) / 0.55 : kind === IRIS ? rf * 1.9 : rf * 3;
    const st = stalkTo(p, size + 0.08 * S, size * (kind === IRIS || kind === CLOSED ? 0.35 : 0.5), 22e-4 * S);
    if (!st) return false;
    const n0 = occ.n;
    for (const [q, s2, , wd] of st.pts) occ.add(q.p[0], q.p[1], q.p[2], wd, st.own, s2, st.t);
    const ok = head(st.w, kind, size, st.t, st.own, st.s);
    if (!ok) {
      occ.rollback(n0);
      return false;
    }
    commitPath(st.base, st.pts, st.own, st.c.t, st.h, true);
    return true;
  }
  function tendril(p, rf) {
    const st = stalkTo(p, rf * 2 + 0.05 * S, rf * 0.9, 18e-4 * S);
    if (!st) return false;
    commitPath(st.base, st.pts, st.own, st.c.t, st.h);
    const v = sub32(p, st.w.p);
    const sg = dot32(v, st.w.side()) >= 0 ? 1 : -1;
    volute(st.w, st.sw, st.sw * 0.6, rf * rand(2.5, 3.5), sg, rf * 0.8, st.sw * 2, st.t, st.own, st.s);
    return true;
  }
  function freeStem(p, rf) {
    const w = new Walker(shape, p, [1, 0, 0]);
    const d = flowDir(w) ?? randomDir();
    w.setDir(d);
    if (occ.hit(w.p[0], w.p[1], w.p[2], W_MAIN + GAP * 2)) return false;
    const t = (occ.nearestTime(p[0], p[1], p[2], 0.3 * S) ?? 0) + rf;
    const sign = rnd() < 0.5 ? 1 : -1;
    const first = ownerId;
    let ok = false;
    for (const sg of [1, -1]) {
      const ww = w.clone();
      if (sg < 0) ww.setDir(d.map((v) => -v));
      ok = volute(ww, W_MAIN * 0.7, W_MAIN * 0.45, rf * rand(2.5, 3.5), sign * sg, rf * rand(2, 3), rf * 0.35, t, sg < 0 ? first : -1, 0) || ok;
    }
    return ok;
  }
  function loose(p, rf) {
    const t = (occ.nearestTime(p[0], p[1], p[2], 0.3 * S) ?? 0) + rf;
    const w = new Walker(shape, p, [1, 0, 0]);
    w.setDir(flowDir(w) ?? randomDir());
    if (rf >= 0.045 * S) {
      const R = rf - GAP;
      if (occ.hit(p[0], p[1], p[2], rf) || occ.selfHit(p[0], p[1], p[2], R)) return false;
      occ.add(p[0], p[1], p[2], R, ownerId++, 0, t);
      if (rnd() < 0.4 + flowers * 0.4) prims.push({ type: BLOOM, kind: POPPY, a: p.slice(), b: w.d.slice(), L: R, W: 0, seed: rnd(), petals: 4, ta: t, tb: t + R * 5 });
      else prims.push({ type: BLADE, kind: PAD, a: p.slice(), b: w.d.slice(), L: R, W: R, ta: t, tb: t + R * 3 });
      return true;
    }
    const L = rf * 2.4;
    const b = w.clone();
    b.setDir(w.d.map((v) => -v));
    b.step(L * 0.5, 0);
    b.setDir(w.d);
    return blade(b, L, L * rand(0.15, 0.2), (rnd() < 0.5 ? 1 : -1) * rand(1, 4) / S, t, -1, 0);
  }
  const RADII = [0.075, 0.06, 0.048, 0.038, 0.03].map((r) => r * S);
  const freeRadius = (p) => {
    for (const r of RADII) if (!occ.hit(p[0], p[1], p[2], r)) return r;
    return 0;
  };
  const samples = jitteredLattice(shape, 0.02 * S);
  const passes = fill < 0.15 ? 2 : fill < 0.5 ? 3 : RADII.length;
  for (const minR of RADII.slice(0, passes)) {
    for (const q of samples) {
      if (occ.hit(q[0], q[1], q[2], minR) || occ.selfHit(q[0], q[1], q[2], minR * 0.5)) continue;
      if (rnd() > 0.4 + fill * 0.6) continue;
      const p = [q[0], q[1], q[2]];
      const rf = freeRadius(p) || minR;
      const r = rnd();
      const pf = 0.15 + flowers * 0.5;
      if (rf >= 0.06 * S && !stems.near(p[0], p[1], p[2], rf * 2.5).length && freeStem(p, rf)) continue;
      let ok;
      if (rf >= 0.048 * S) {
        if (r < pf) ok = attach(p, Math.min(rf, 0.065 * S), flowerKind()) || attach(p, rf, "lance") || tendril(p, rf);
        else if (r < pf + leafiness * 0.5) ok = attach(p, Math.min(rf, 0.07 * S), rnd() < 0.5 ? "pad" : "lance") || attach(p, rf, "lance") || tendril(p, rf);
        else ok = attach(p, rf, "lance") || tendril(p, rf);
      } else if (rf >= 0.038 * S) {
        if (r < pf * 0.7) ok = attach(p, rf, rnd() < 0.5 ? CLOSED : POPPY) || attach(p, rf, "lance") || tendril(p, rf);
        else if (r < 0.85) ok = attach(p, rf, "lance") || tendril(p, rf);
        else ok = tendril(p, rf) || attach(p, rf, "lance");
      } else if (r < 0.12) ok = tendril(p, rf) || attach(p, rf, "lance");
      else ok = attach(p, rf, "lance") || attach(p, rf, CLOSED) || r < 0.4 && tendril(p, rf);
      if (!ok) loose(p, Math.min(rf, 0.065 * S));
    }
  }
  return prims;
}

// ../src_cv/cv/10/patterns/coral.js
function coral(shape, opts, kit) {
  const S = opts.scale ?? 1;
  const flow = opts.flow ?? 0.5;
  const texture = opts.leafiness ?? 0.5;
  const forks = opts.rosettes ?? 0.5;
  const fill = opts.fill ?? 0.7;
  const images = kit.images;
  const prims = [];
  const P = 0.03 * S;
  const R = P * 0.39;
  const H2 = P * 0.28;
  const KMAX = 1 / (0.56 * P);
  const WIN = 2.1 * P;
  const style = texture < 0.34 ? BONE : texture < 0.67 ? VEIN : SEPTA;
  const occ = new Occupancy(P, shape.bounds);
  occ.images = images;
  const noise = createNoise(rnd);
  const off = [rand(-50, 50), rand(-50, 50), rand(-50, 50)];
  const fk = 0.9 / S;
  const wander = (p) => noise(p[0] * fk + off[0], p[1] * fk + off[1], p[2] * fk + off[2]);
  let ownerId = 0;
  const walkers = [];
  const fronts = [];
  function front(w, own, sg, t, parent = -1, ps = 0) {
    const f = { w, own, sg, s: 0, t, parent, ps, hug: 0, pts: [{ p: w.p.slice(), n: w.n.slice(), d: w.d.slice(), t }], alive: true };
    fronts.push(f);
    walkers.push(f);
    return f;
  }
  function blocked(p, f, s, join = false) {
    if (!join) return occ.hit(p[0], p[1], p[2], P / 2, f.own, s * f.sg, WIN, f.parent, f.ps, WIN);
    const [i0, i1] = occ.range(p[0], P, 0);
    const [j0, j1] = occ.range(p[1], P, 1);
    const [k0, k1] = occ.range(p[2], P, 2);
    const [dx, dy] = occ.dim;
    const X = occ.x;
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const b = occ.cells[i + dx * (j + dy * k)];
          if (b)
            for (const id of b) {
              const o = id * 6;
              const ow = X[o + 4] % 1e7;
              if ((ow === f.own || ow === f.parent) && X[o + 4] >= 1e7) continue;
              if (ow === f.own && X[o + 4] < 1e7 && Math.abs(X[o + 5] - s * f.sg) < WIN) continue;
              if ((X[o] - p[0]) ** 2 + (X[o + 1] - p[1]) ** 2 + (X[o + 2] - p[2]) ** 2 < P * P) return true;
            }
        }
    return false;
  }
  const toImage = (p) => Math.min(...images.map((m) => Math.hypot(m[0] * p[0] + m[1] * p[1] + m[2] * p[2] - p[0], m[3] * p[0] + m[4] * p[1] + m[5] * p[2] - p[1], m[6] * p[0] + m[7] * p[1] + m[8] * p[2] - p[2])));
  const mark = (p, f, t) => {
    const young = f.parent >= 0 && f.s < WIN;
    occ.add(p[0], p[1], p[2], P / 2, young ? f.parent : f.own, young ? f.ps : f.s * f.sg, t);
  };
  function seed(p, d, t) {
    const w = new Walker(shape, p, d);
    if (occ.hit(w.p[0], w.p[1], w.p[2], P / 2) || occ.selfHit(w.p[0], w.p[1], w.p[2], P / 2)) return false;
    const own = ownerId++;
    const a = front(w, own, 1, t);
    const bw = w.clone();
    bw.setDir(w.d.map((v) => -v));
    front(bw, own, -1, t);
    mark(w.p, a, t);
    return true;
  }
  function sense(f) {
    const w = f.w;
    const p = w.p;
    const sd = w.side();
    const r = 2.3 * P;
    const [i0, i1] = occ.range(p[0], r, 0);
    const [j0, j1] = occ.range(p[1], r, 1);
    const [k0, k1] = occ.range(p[2], r, 2);
    const [dx, dy] = occ.dim;
    const X = occ.x;
    const own = f.s * f.sg;
    let L = Infinity, Rt = Infinity;
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const b = occ.cells[i + dx * (j + dy * k)];
          if (!b) continue;
          for (let m = 0; m < b.length; m++) {
            const o = b[m] * 6;
            const ow = X[o + 4];
            if (ow === f.own && Math.abs(X[o + 5] - own) < WIN) continue;
            if (ow === f.parent && Math.abs(X[o + 5] - f.ps) < WIN) continue;
            const ex = X[o] - p[0], ey = X[o + 1] - p[1], ez = X[o + 2] - p[2];
            const dd = Math.sqrt(ex * ex + ey * ey + ez * ez);
            if (dd > r) continue;
            const lat = ex * sd[0] + ey * sd[1] + ez * sd[2];
            if (lat > 0.25 * dd) L = Math.min(L, dd);
            else if (lat < -0.25 * dd) Rt = Math.min(Rt, dd);
          }
        }
    return [L, Rt];
  }
  function advance(f, c) {
    f.w = c;
    f.s += H2;
    f.t += H2;
    mark(c.p, f, f.t);
    f.pts.push({ p: c.p.slice(), n: c.n.slice(), d: c.d.slice(), t: f.t });
  }
  function stepFront(f) {
    const w = f.w;
    if (f.join || f.stuck && images.length) {
      const c = w.clone();
      c.step(H2, 0);
      const look = c.clone();
      look.step(P * 0.5, 0);
      if (blocked(c.p, f, f.s + H2, true) || !f.join && blocked(look.p, f, f.s + H2 + P * 0.5, true)) return void (f.alive = false);
      f.join = true;
      advance(f, c);
      if (toImage(c.p) < H2 * 1.5) f.alive = false;
      return;
    }
    let kp = flow * KMAX * 0.5 * wander(w.p);
    const [L, Rt] = sense(f);
    if (!f.hug || (f.hug > 0 ? L : Rt) > 2.2 * P) f.hug = Math.min(L, Rt) < 2.2 * P ? L < Rt ? 1 : -1 : 0;
    if (f.hug) {
      const D = f.hug > 0 ? L : Rt;
      kp = kp * 0.3 + f.hug * KMAX * 0.8 * Math.max(-1, Math.min(1, (D - 1.06 * P) / (0.5 * P)));
    }
    kp = Math.max(-KMAX, Math.min(KMAX, kp));
    const dk = KMAX / 3;
    for (let j = 0; j < 9; j++) {
      const k = kp + (j & 1 ? 1 : -1) * Math.ceil(j / 2) * dk;
      if (Math.abs(k) > KMAX * 1.01) continue;
      const c = w.clone();
      c.step(H2, k);
      if (blocked(c.p, f, f.s + H2)) continue;
      const look = [c.p[0] + c.d[0] * P * 0.7, c.p[1] + c.d[1] * P * 0.7, c.p[2] + c.d[2] * P * 0.7];
      if (blocked(look, f, f.s + H2 + P * 0.7)) continue;
      advance(f, c);
      if (f.s > 3 * P && rnd() < forks * 0.035) {
        const b = c.clone();
        b.turn((rnd() < 0.5 ? 1 : -1) * rand(0.7, 1));
        front(b, ownerId++, 1, f.t, f.own, f.s * f.sg);
      }
      return;
    }
    if (images.length) f.stuck = true;
    else f.alive = false;
  }
  function growAll() {
    for (let round = 0; round < 2e4; round++) {
      let live = 0;
      for (let i = 0; i < walkers.length; i++) {
        const f = walkers[i];
        if (!f.alive) continue;
        stepFront(f);
        if (f.alive) walkers[live++] = f;
      }
      walkers.length = live;
      if (!live) break;
    }
  }
  const first = Math.max(1, Math.round(rand(2, 5) / (1 + images.length * 0.5)));
  for (let i = 0, tries = 0; i < first && tries < 200; tries++) {
    const q = surfacePoint(shape);
    if (occ.hit(q[0], q[1], q[2], 0.3 * S)) continue;
    if (seed([q[0], q[1], q[2]], [rand(-1, 1), rand(-1, 1), rand(-1, 1)], rand(0, P * 3))) i++;
  }
  growAll();
  function nearest(p, r) {
    const [i0, i1] = occ.range(p[0], r, 0);
    const [j0, j1] = occ.range(p[1], r, 1);
    const [k0, k1] = occ.range(p[2], r, 2);
    const [dx, dy] = occ.dim;
    const X = occ.x;
    let best = null;
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const b = occ.cells[i + dx * (j + dy * k)];
          if (!b) continue;
          for (const id of b) {
            const o = id * 6;
            const dd = Math.hypot(X[o] - p[0], X[o + 1] - p[1], X[o + 2] - p[2]);
            if (dd < r && (!best || dd < best[1])) best = [[X[o], X[o + 1], X[o + 2]], dd, occ.list[id]];
          }
        }
    return best;
  }
  const lattice = jitteredLattice(shape, P * 0.45);
  let samples = lattice;
  for (let batch = 0; batch < 60; batch++) {
    samples = samples.filter((p) => !occ.hit(p[0], p[1], p[2], P / 2));
    const started = [];
    for (const p of samples) {
      if (occ.hit(p[0], p[1], p[2], P / 2) || started.some((q2) => Math.hypot(q2[0] - p[0], q2[1] - p[1], q2[2] - p[2]) < 6 * P)) continue;
      const nb = nearest(p, 3 * P);
      let q = p;
      let t = 0;
      let d = [rand(-1, 1), rand(-1, 1), rand(-1, 1)];
      if (nb) {
        const [c, dist4] = nb;
        const u = [(p[0] - c[0]) / dist4, (p[1] - c[1]) / dist4, (p[2] - c[2]) / dist4];
        const r = shape.project(c[0] + u[0] * 1.06 * P, c[1] + u[1] * 1.06 * P, c[2] + u[2] * 1.06 * P);
        q = [r[0], r[1], r[2]];
        d = [r[4] * u[2] - r[5] * u[1], r[5] * u[0] - r[3] * u[2], r[3] * u[1] - r[4] * u[0]];
        t = nb[2] + 1.06 * P;
      }
      const ok = seed(q, d, t) ? q : q !== p && seed(p, d, t) ? p : null;
      if (ok) started.push(ok, ...images.map((m) => [m[0] * ok[0] + m[1] * ok[1] + m[2] * ok[2], m[3] * ok[0] + m[4] * ok[1] + m[5] * ok[2], m[6] * ok[0] + m[7] * ok[1] + m[8] * ok[2]]));
    }
    if (!started.length) break;
    growAll();
  }
  const ribs = 1 / (P * 0.3);
  const body = new Occupancy(P * 0.75, shape.bounds);
  body.images = images;
  const tangent = (pts, i) => {
    const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(pts.length - 1, i + 1)].p, n = pts[i].n;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
    const l = Math.hypot(d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k) || 1;
    return [(d[0] - n[0] * k) / l, (d[1] - n[1] * k) / l, (d[2] - n[2] * k) / l];
  };
  for (const f of fronts) {
    let pts = f.pts;
    for (let it = 0; it < 3; it++)
      for (let i = 1; i < pts.length - 1; i++) {
        const a2 = pts[i - 1].p, b = pts[i].p, c = pts[i + 1].p;
        const r = shape.project((a2[0] + 2 * b[0] + c[0]) / 4, (a2[1] + 2 * b[1] + c[1]) / 4, (a2[2] + 2 * b[2] + c[2]) / 4);
        pts[i] = { ...pts[i], p: [r[0], r[1], r[2]], n: [r[3], r[4], r[5]] };
      }
    const rr = (i) => R * (1 + 0.05 * wander(pts[i].p.map((v) => v * 5)));
    for (const q of pts) body.add(q.p[0], q.p[1], q.p[2], R, f.own, 0, q.t);
    if (pts.length < 2) continue;
    let a = 0;
    let s0 = 0;
    while (a < pts.length - 1) {
      let b = a + 1;
      const da = tangent(pts, a);
      let len2 = Math.hypot(...pts[b].p.map((v, k) => v - pts[a].p[k]));
      while (b < pts.length - 1 && len2 < 1.2 * P) {
        const db = tangent(pts, b + 1);
        if (da[0] * db[0] + da[1] * db[1] + da[2] * db[2] < 0.985) break;
        len2 += Math.hypot(...pts[b + 1].p.map((v, k) => v - pts[b].p[k]));
        b++;
      }
      const A = pts[a], B = pts[b];
      prims.push({ type: TUBE, a: A.p, b: B.p, ra: rr(a), rb: rr(b), ribs: style === SEPTA ? ribs * 1.6 : style === VEIN ? 2 * Math.PI / (1.6 * P) : 0, s0, kind: style, ta: A.t, tb: B.t, h: 0.95 });
      s0 += len2;
      a = b;
    }
  }
  if (fill > 0) {
    const GAP = P * 0.14;
    const RADII = [1.2, 0.95, 0.75, 0.6, 0.48].map((r) => r * P);
    for (const p of lattice) {
      if (body.hit(p[0], p[1], p[2], RADII[RADII.length - 1] * 0.5 + GAP)) continue;
      let rf = 0;
      for (const r of RADII) if (!body.hit(p[0], p[1], p[2], r)) {
        rf = r;
        break;
      }
      if (rf < 0.48 * P || rnd() > 0.1 + fill * 0.5) continue;
      const Rn = rf - GAP;
      if (Rn < 0.18 * P || body.selfHit(p[0], p[1], p[2], Rn + GAP / 2)) continue;
      const t = body.nearestTime(p[0], p[1], p[2], P * 2) ?? 0;
      body.add(p[0], p[1], p[2], Rn, ownerId++, 0, t);
      const pore = Rn > 0.3 * P && rnd() < 0.6 + fill * 0.4;
      prims.push({ type: NODULE, a: p.slice(), b: [rand(-1, 1), rand(-1, 1), rand(-1, 1)], R: Rn, lumps: Rn > 0.5 * P ? 3 : 0, pore: pore ? rand(0.3, 0.42) : 0, seed: rnd(), kind: pore ? 2 : 1, ta: t, tb: t + Rn * 3, h: 1 });
    }
  }
  return prims;
}

// ../src_cv/cv/10/patterns/index.js
var PATTERNS = { rinceau, arabesque, knotwork, scales, meander, strapwork, veins, biomech, seigaiha, paisley, feathers, friezes, girih, guilloche, nouveau, coral };

// ../src_cv/cv/10/ornament.js
function generateOrnament(shape, opts = {}) {
  seedRandom(opts.seed ?? 1);
  const S = opts.scale ?? 1;
  let images = symmetryImages(opts.symmetry ?? "none", shape);
  const generate = PATTERNS[opts.pattern] ?? PATTERNS.rinceau;
  const prims = generate(shape, opts, { images });
  if (prims.whole) images = [];
  let tMax = 0;
  for (const p of prims) tMax = Math.max(tMax, p.tb);
  for (const p of prims) {
    p.ta /= tMax;
    p.tb /= tMax;
  }
  const count = prims.length;
  const key = (q) => [q.type, ...q.a, ...q.b ?? [], ...q.c ?? [], q.curl ?? 0, q.spiral ?? 0, q.kA ?? 0, q.kB ?? 0].map((v) => Math.round(v * 1e5)).join();
  const seen = new Set(images.length ? prims.map(key) : []);
  for (const m of images) {
    const T = (v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
    const flip = m.det < 0 ? -1 : 1;
    for (let i = 0; i < count; i++) {
      const p = prims[i];
      const q = { ...p, a: T(p.a), b: p.b && T(p.b), c: p.c && T(p.c) };
      if (p.type === LEAF || p.type === BLADE) q.curl = (p.curl ?? 0) * flip;
      if (p.type === FROND) q.spiral = p.spiral * flip;
      if (p.twist !== void 0) q.twist = p.twist * flip;
      if (p.type === SCALE && flip < 0) q.nb = p.nb?.map(([u, v]) => [u, -v]);
      if (p.flipSag) q.sag = p.sag * flip;
      if (p.type === GUILLOCHE && flip < 0) q.corners = p.corners.map(([x, y]) => [x, -y]).reverse();
      if (p.type === FRET) q.kA = (p.kA ?? 0) * flip, q.kB = (p.kB ?? 0) * flip;
      const k = key(q);
      if (seen.has(k)) continue;
      seen.add(k);
      prims.push(q);
    }
  }
  const stack = /* @__PURE__ */ new Map();
  const kept = prims.filter((p) => {
    if (p.type !== SCALE) return true;
    const r = p.W * 0.15;
    const k = p.a.map((v) => Math.floor(v / r));
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++)
          for (const q of stack.get(`${k[0] + dx},${k[1] + dy},${k[2] + dz}`) ?? [])
            if (Math.hypot(q.a[0] - p.a[0], q.a[1] - p.a[1], q.a[2] - p.a[2]) < r && q.b[0] * p.b[0] + q.b[1] * p.b[1] + q.b[2] * p.b[2] > 0.98) return false;
    const key2 = k.join();
    stack.set(key2, [...stack.get(key2) ?? [], p]);
    return true;
  });
  prims.length = 0;
  prims.push(...kept);
  const blows = hammerBlows(shape, prims, S);
  return { prims, blows };
}

// ../src_cv/cv/10/pack.js
var OW = 4096;
var MAX_PER_CELL = 96;
var MARGIN = 0.012;
function footprint(p, shape) {
  if (p.type === ARC) {
    const mid = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
    const rho = Math.hypot(p.a[0] - p.c[0], p.a[1] - p.c[1], p.a[2] - p.c[2]);
    const dm = Math.hypot(mid[0] - p.c[0], mid[1] - p.c[1], mid[2] - p.c[2]);
    const half = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2;
    return [mid, Math.max(half, rho - dm) + Math.max(p.ra, p.rb)];
  }
  if (p.type === STROKE || p.type === TUBE) {
    const c = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
    return [c, Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2 + Math.max(p.ra, p.rb)];
  }
  if (p.type === BLOSSOM) {
    const c = [p.a[0] + p.b[0] * p.L * 0.5, p.a[1] + p.b[1] * p.L * 0.5, p.a[2] + p.b[2] * p.L * 0.5];
    return [c, p.L * 0.55 + p.W];
  }
  if (p.type === LEAF) {
    const c = [p.a[0] + p.b[0] * p.L * 0.5, p.a[1] + p.b[1] * p.L * 0.5, p.a[2] + p.b[2] * p.L * 0.5];
    return [c, p.L * 0.6 + p.W * 1.2];
  }
  if (p.type === BLADE) {
    if (p.kind === PAD) return [p.a, p.L * 1.06];
    const c = [p.a[0] + p.b[0] * p.L * 0.5, p.a[1] + p.b[1] * p.L * 0.5, p.a[2] + p.b[2] * p.L * 0.5];
    return [c, p.L * 0.55 + p.W * 1.1];
  }
  if (p.type === BLOOM) {
    if (p.kind === POPPY) return [p.a, p.L * 1.1];
    const k = p.kind === CLOSED ? 0.5 : 0.4;
    return [[p.a[0] + p.b[0] * p.L * k, p.a[1] + p.b[1] * p.L * k, p.a[2] + p.b[2] * p.L * k], p.L * (p.kind === CLOSED ? 0.6 : 0.78)];
  }
  if (p.type === FROND) return [p.a, p.R * 1.42];
  if (p.type === GUILLOCHE) return [p.c, p.fr];
  if (p.type === POD) return [p.a, p.L * 0.62];
  if (p.type === VERTEBRA) return [p.a, Math.hypot(p.L, p.W) * 1.05];
  if (p.type === NODULE) return [p.a, p.R * 1.18];
  if (p.type === RIBBON) {
    const c = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
    return [c, Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2 + Math.abs(p.w) + (p.w > 0 ? Math.abs(p.sag) : 0)];
  }
  if (p.type === SCALE) {
    const k = p.L - p.W * 1.3;
    return [[p.a[0] + p.b[0] * k, p.a[1] + p.b[1] * k, p.a[2] + p.b[2] * k], p.W * 1.45];
  }
  if (p.type === PALMETTE) {
    const c = [p.a[0] + p.b[0] * p.L * 0.5, p.a[1] + p.b[1] * p.L * 0.5, p.a[2] + p.b[2] * p.L * 0.5];
    return [c, p.L * 0.55 + p.W * 0.75];
  }
  if (p.type === FRET) {
    const c = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
    const cap = Math.max(p.ext, p.extB ?? p.ext, 0) + p.w * (1.42 + Math.max(Math.abs(p.kA ?? 0), Math.abs(p.kB ?? 0))) + sag(shape, c);
    return [c, Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2 + cap, cap];
  }
  if (p.type === FRIEZE) return [p.a, Math.hypot(p.P * 0.62, p.B) * 1.04];
  if (p.type === FEATHER) {
    const c = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
    const cap = p.W * 1.05 + sag(shape, c);
    return [c, Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2 + cap, cap];
  }
  return [p.a, p.R * 1.02];
}
function sag(shape, c) {
  if (!shape?.project) return 0;
  const q = shape.project(c[0], c[1], c[2]);
  return Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]);
}
function packRelief(shape, { prims, blows }, cellSize = 0.016) {
  const n = prims.length;
  const rows = Math.ceil(n * 5 / OW) || 1;
  const pd = new Float32Array(OW * rows * 4);
  prims.forEach((p, i) => {
    const o = i * 20;
    pd.set([p.a[0], p.a[1], p.a[2], p.type === FRET ? p.type + p.kind * 0.1 : p.type], o);
    if (p.type === STROKE) {
      pd.set([p.b[0], p.b[1], p.b[2], p.ra], o + 4);
      pd.set([p.rb, 0, 0, 0], o + 8);
    } else if (p.type === ARC) {
      pd.set([p.b[0], p.b[1], p.b[2], p.ra], o + 4);
      pd.set([p.c[0], p.c[1], p.c[2], p.rb], o + 8);
    } else if (p.type === LEAF) {
      pd.set([p.b[0], p.b[1], p.b[2], p.L], o + 4);
      pd.set([p.W, p.curl, p.lobes, p.seed], o + 8);
    } else if (p.type === FROND) {
      pd.set([p.b[0], p.b[1], p.b[2], p.R], o + 4);
      pd.set([p.spiral, p.turns, p.leaflets, p.seed], o + 8);
    } else if (p.type === ROSETTE) {
      pd.set([p.b[0], p.b[1], p.b[2], p.R], o + 4);
      pd.set([p.petals, p.layers, p.seed, p.kind ?? 0], o + 8);
    } else if (p.type === FRET) {
      pd.set([p.b[0], p.b[1], p.b[2], p.w], o + 4);
      pd.set([p.ext, p.kA ?? 0, p.extB ?? p.ext, p.kB ?? 0], o + 8);
    } else if (p.type === GUILLOCHE) {
      pd.set([p.b[0], p.b[1], p.b[2], p.R], o + 4);
      pd.set(p.corners.map(([x, y]) => Math.round((x / p.R + 1) * 1023.5) + 2048 * Math.round((y / p.R + 1) * 1023.5)), o + 8);
    } else if (p.type === ROUNDEL) {
      pd.set([p.b[0], p.b[1], p.b[2], p.R], o + 4);
      pd.set([p.points, p.kind, p.seed, p.pearls ?? 0], o + 8);
    } else if (p.type === BLOSSOM) {
      pd.set([p.b[0], p.b[1], p.b[2], p.L], o + 4);
      pd.set([p.W, p.kind, p.seed, 0], o + 8);
    } else if (p.type === RIBBON) {
      pd.set([p.b[0], p.b[1], p.b[2], p.w], o + 4);
      const rc = p.ang === void 0 || !p.rc ? p.rc : Math.sign(p.rc) * (Math.round(Math.abs(p.rc) * 1e5) + 1e-3 + (p.ang + Math.PI) / (2 * Math.PI) * 0.998);
      pd.set([p.c[0], p.c[1], p.c[2], rc], o + 8);
    } else if (p.type === SCALE) {
      pd.set([p.b[0], p.b[1], p.b[2], p.L], o + 4);
      const code = (k) => {
        const v = p.nb?.[k];
        if (!v) return 4095;
        const qu = Math.max(0, Math.min(62, Math.round((v[0] + 3.5) / 4 * 63)));
        const qv = Math.max(0, Math.min(63, Math.round((v[1] + 2) / 4 * 63)));
        return qu * 64 + qv;
      };
      pd.set([p.W, p.kind + 4 * code(0), p.seed, code(1) + 4096 * code(2)], o + 8);
    } else if (p.type === PALMETTE) {
      pd.set([p.b[0], p.b[1], p.b[2], p.L], o + 4);
      pd.set([p.W, p.lobes, p.seed, p.spread ?? 0.5], o + 8);
    } else if (p.type === BLADE) {
      pd.set([p.b[0], p.b[1], p.b[2], p.L], o + 4);
      pd.set([p.W, p.curl ?? 0, p.kind, p.twist ?? 0], o + 8);
    } else if (p.type === BLOOM) {
      pd.set([p.b[0], p.b[1], p.b[2], p.L], o + 4);
      pd.set([p.W ?? 0, p.kind, p.seed, p.petals], o + 8);
    } else if (p.type === TUBE) {
      pd.set([p.b[0], p.b[1], p.b[2], p.ra], o + 4);
      pd.set([p.rb, p.ribs, p.s0, p.kind], o + 8);
    } else if (p.type === NODULE || p.type === SPHINCTER) {
      pd.set([p.b[0], p.b[1], p.b[2], p.R], o + 4);
      pd.set(p.type === NODULE ? [p.lumps, p.pore, p.seed, p.kind] : [p.folds, p.hole, p.seed, p.twist], o + 8);
    } else if (p.type === POD || p.type === VERTEBRA) {
      pd.set([p.b[0], p.b[1], p.b[2], p.L], o + 4);
      pd.set(p.type === POD ? [p.W, p.seeds, p.seed, 0] : [p.W, p.kind ?? 0, p.seed, p.sweep ?? 0.5], o + 8);
    } else if (p.type === FRIEZE) {
      pd.set([p.b[0], p.b[1], p.b[2], p.B], o + 4);
      pd.set([p.P, p.kind, p.seed, p.twist], o + 8);
    } else if (p.type === FEATHER) {
      pd.set([p.b[0], p.b[1], p.b[2], p.W], o + 4);
      pd.set([p.u0, p.u1, p.kA, p.kB], o + 8);
    } else {
      pd.set([0, 0, 1, p.R], o + 4);
    }
    const motif = (p2) => p2.kind + 8 * p2.lobes + 256 * Math.round(p2.pitch * 1e4) + 65536 * Math.round(p2.amp * 63) + (p2.twist < 0 ? 4194304 : 0);
    const w3 = p.type === RIBBON ? p.sag : p.type === FEATHER ? p.twist * (Math.round(p.Lf * 1e3) + Math.min(0.499, (p.h ?? 1) - 0.5)) : p.type === GUILLOCHE ? motif(p) : p.h ?? 1;
    pd.set([p.ta, p.tb, p.th, w3], o + 12);
    const [fc, fr] = footprint(p, shape);
    const H2 = p.type === STROKE || p.type === ARC || p.type === TUBE ? Math.max(p.ra, p.rb) * 0.95 * (p.h ?? 1) : Math.min(fr * 0.3, 0.012);
    pd.set([fc[0], fc[1], fc[2], Math.ceil(fr * 4096) + Math.min(H2, 0.99)], o + 16);
  });
  const b = shape.bounds.map((x) => x + 0.04);
  const min = b.map((x) => -x);
  const dim = b.map((x) => Math.ceil(2 * x / cellSize));
  const cells = dim[0] * dim[1] * dim[2];
  const half = cellSize * 0.866;
  const fps = prims.map((p) => footprint(p, shape));
  const near = new Uint8Array(cells);
  const reach = (half + MARGIN + 0.01) * 1.15;
  const bdim = dim.map((d) => Math.ceil(d / 4));
  const block = new Uint8Array(bdim[0] * bdim[1] * bdim[2]);
  const at2 = (i, j, k, s) => Math.abs(shape.sdf(min[0] + (i + s) * cellSize, min[1] + (j + s) * cellSize, min[2] + (k + s) * cellSize));
  const isNear = (ci, i, j, k) => {
    if (!near[ci]) {
      const bi = (i >> 2) + bdim[0] * ((j >> 2) + bdim[1] * (k >> 2));
      if (!block[bi]) block[bi] = at2(i & ~3, j & ~3, k & ~3, 2) > reach + 4 * half ? 2 : 1;
      near[ci] = block[bi] === 2 || at2(i, j, k, 0.5) > reach ? 2 : 1;
    }
    return near[ci] === 1;
  };
  function visit(id, fn) {
    const p = prims[id];
    const [c, r0, cap] = fps[id];
    const r = r0 + MARGIN;
    let ab, abl;
    if (cap !== void 0) ab = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]], abl = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1e-12;
    const i0 = Math.max(0, Math.floor((c[0] - r - min[0]) / cellSize)), i1 = Math.min(dim[0] - 1, Math.floor((c[0] + r - min[0]) / cellSize));
    const j0 = Math.max(0, Math.floor((c[1] - r - min[1]) / cellSize)), j1 = Math.min(dim[1] - 1, Math.floor((c[1] + r - min[1]) / cellSize));
    const k0 = Math.max(0, Math.floor((c[2] - r - min[2]) / cellSize)), k1 = Math.min(dim[2] - 1, Math.floor((c[2] + r - min[2]) / cellSize));
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const dx = Math.max(min[0] + i * cellSize - c[0], 0, c[0] - (min[0] + (i + 1) * cellSize));
          const dy = Math.max(min[1] + j * cellSize - c[1], 0, c[1] - (min[1] + (j + 1) * cellSize));
          const dz = Math.max(min[2] + k * cellSize - c[2], 0, c[2] - (min[2] + (k + 1) * cellSize));
          if (dx * dx + dy * dy + dz * dz > r * r) continue;
          if (cap !== void 0) {
            const px = min[0] + (i + 0.5) * cellSize - p.a[0];
            const py = min[1] + (j + 0.5) * cellSize - p.a[1];
            const pz = min[2] + (k + 0.5) * cellSize - p.a[2];
            const s = Math.max(0, Math.min(1, (px * ab[0] + py * ab[1] + pz * ab[2]) / abl));
            const sd = Math.hypot(px - ab[0] * s, py - ab[1] * s, pz - ab[2] * s);
            if (sd > cap + MARGIN + half) continue;
          }
          const ci = i + dim[0] * (j + dim[1] * k);
          if (r0 > cellSize * 2 && shape.sdf && !isNear(ci, i, j, k)) continue;
          fn(ci);
        }
  }
  const counts = new Uint32Array(cells);
  for (let id = 0; id < n; id++) visit(id, (ci) => counts[ci]++);
  const cellRows = Math.ceil(cells / OW);
  const cd = new Uint32Array(OW * cellRows * 2);
  let total = 0;
  let maxCount = 0;
  let used = 0;
  for (let ci = 0; ci < cells; ci++) {
    const c = Math.min(counts[ci], MAX_PER_CELL);
    if (!c) continue;
    cd[ci * 2] = total;
    total += c;
    used++;
    maxCount = Math.max(maxCount, c);
  }
  const listRows = Math.ceil(total / OW) || 1;
  const ld = new Uint32Array(OW * listRows);
  counts.fill(0);
  for (let id = 0; id < n; id++)
    visit(id, (ci) => {
      const k = counts[ci]++;
      if (k < MAX_PER_CELL) ld[cd[ci * 2] + k] = id;
    });
  for (let ci = 0; ci < cells; ci++) cd[ci * 2 + 1] = Math.min(counts[ci], MAX_PER_CELL);
  const bw = Math.max(1, blows.length);
  const bd = new Float32Array(bw * 2 * 4);
  blows.forEach((bl, i) => {
    bd.set([bl.p[0], bl.p[1], bl.p[2], bl.R], i * 4);
    bd.set([bl.depth, bl.t, 0, 0], (bw + i) * 4);
  });
  return {
    prims: pd,
    primRows: rows,
    cells: cd,
    cellRows,
    list: ld,
    listRows,
    blows: bd,
    blowWidth: bw,
    blowCount: blows.length,
    min,
    dim,
    cellSize,
    stats: { prims: n, refs: total, maxCount, cells: used }
  };
}

// ../src_cv/cv/10/build.worker.js
function bounds(position) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i += 3)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], position[i + k]);
      max[k] = Math.max(max[k], position[i + k]);
    }
  return { min, max };
}
function bakeField(shape, { min, max }) {
  const pad = 0.12 * Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const lo = min.map((v) => v - pad);
  const size = max.map((v, k) => v - min[k] + 2 * pad);
  const n = 32;
  const data = new Float32Array(n * n * n);
  for (let z = 0, i = 0; z < n; z++) {
    const pz = lo[2] + (z + 0.5) / n * size[2];
    for (let y = 0; y < n; y++) {
      const py = lo[1] + (y + 0.5) / n * size[1];
      for (let x = 0; x < n; x++, i++) {
        const px = lo[0] + (x + 0.5) / n * size[0];
        const q = shape.project(px, py, pz);
        const sd = (px - q[0]) * q[3] + (py - q[1]) * q[4] + (pz - q[2]) * q[5];
        data[i] = Number.isFinite(sd) ? sd : -1;
      }
    }
  }
  return { lo, size, data };
}
function build2({ id, shape, opts, mesh: detail, field, prefetch }) {
  const mesh = detail ? shapeMesh(shape, detail) : null;
  const box = mesh && bounds(mesh.position);
  if (mesh) {
    const grid = SHAPES[shape].adopt && SHAPES[shape].grid ? SHAPES[shape].grid.slice() : null;
    const transfer2 = [mesh.position.buffer, mesh.normal.buffer, mesh.index.buffer];
    if (grid) transfer2.push(grid.buffer);
    self.postMessage({ id, kind: "mesh", prefetch, shape, mesh, grid }, transfer2);
  }
  const t0 = performance.now();
  const ornament = generateOrnament(SHAPES[shape], opts);
  const packed = packRelief(SHAPES[shape], ornament);
  const activity = new Float32Array(64);
  for (const p of ornament.prims) {
    for (let i = Math.floor(p.ta * 63); i <= Math.min(63, Math.ceil(p.tb * 63)); i++) activity[i]++;
  }
  const peak = Math.max(...activity) || 1;
  for (let i = 0; i < 64; i++) activity[i] /= peak;
  const blows = ornament.blows.map(({ p, n, R, depth, t }) => ({ p, n, R, depth, t }));
  packed.ms = performance.now() - t0;
  const transfer = [packed.prims.buffer, packed.cells.buffer, packed.list.buffer, packed.blows.buffer, activity.buffer];
  const types = [...new Set(ornament.prims.map((p) => p.type))].sort((x, y) => x - y);
  self.postMessage({ id, kind: "piece", prefetch, shape, packed, blows, activity, types }, transfer);
  if (field && mesh && SHAPES[shape].project) {
    const f = bakeField(SHAPES[shape], box);
    self.postMessage({ id, kind: "field", prefetch, shape, field: f }, [f.data.buffer]);
  }
}
self.onmessage = (e) => {
  try {
    build2(e.data);
  } catch (err) {
    self.postMessage({ id: e.data.id, prefetch: e.data.prefetch, error: String(err?.stack || err) });
  }
};
