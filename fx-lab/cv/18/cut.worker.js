const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };

// ../src_cv/cv/18/pendulum.js
var G = 9.81;
function agm(a, b) {
  for (let i = 0; i < 32 && Math.abs(a - b) > 1e-15 * a; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return a;
}
function ellipK(m) {
  return Math.PI / (2 * agm(1, Math.sqrt(1 - m)));
}
function carlsonRF(x, y, z) {
  for (let n = 0; n < 40; n++) {
    const l = Math.sqrt(x * y) + Math.sqrt(y * z) + Math.sqrt(z * x);
    x = (x + l) / 4;
    y = (y + l) / 4;
    z = (z + l) / 4;
    const a2 = (x + y + z) / 3;
    if (Math.max(Math.abs(a2 - x), Math.abs(a2 - y), Math.abs(a2 - z)) < 1e-9 * a2) break;
  }
  const a = (x + y + z) / 3;
  const X = 1 - x / a;
  const Y = 1 - y / a;
  const Z = -X - Y;
  const e2 = X * Y - Z * Z;
  const e3 = X * Y * Z;
  return (1 - e2 / 10 + e3 / 14 + e2 * e2 / 24 - 3 * e2 * e3 / 44) / Math.sqrt(a);
}
function ellipF(phi, m) {
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  return s * carlsonRF(c * c, 1 - m * s * s, 1);
}
var _a = new Float64Array(10);
var _c = new Float64Array(10);
function ellipSnCn(u, m) {
  if (m < 1e-12) return [Math.sin(u), Math.cos(u)];
  _a[0] = 1;
  _c[0] = Math.sqrt(m);
  let b = Math.sqrt(1 - m);
  let twon = 1;
  let i = 0;
  while (Math.abs(_c[i] / _a[i]) > 1e-15 && i < 9) {
    const ai = _a[i];
    i++;
    _c[i] = (ai - b) / 2;
    const t = Math.sqrt(ai * b);
    _a[i] = (ai + b) / 2;
    b = t;
    twon *= 2;
  }
  let phi = twon * _a[i] * u;
  for (; i > 0; i--) phi = (Math.asin(_c[i] * Math.sin(phi) / _a[i]) + phi) / 2;
  return [Math.sin(phi), Math.cos(phi)];
}
var Pendulum = class {
  // t = 0 is a pass through the bottom, swinging toward +angle.
  constructor({ length = 2, amplitude = Math.PI / 4, g = G } = {}) {
    this.length = length;
    this.amplitude = amplitude;
    this.g = g;
    this.k = Math.sin(amplitude / 2);
    this.m = this.k * this.k;
    this.w0 = Math.sqrt(g / length);
    this.period = 4 * ellipK(this.m) / this.w0;
  }
  angle(t) {
    return 2 * Math.asin(this.k * ellipSnCn(this.w0 * t, this.m)[0]);
  }
  angularVelocity(t) {
    return 2 * this.k * this.w0 * ellipSnCn(this.w0 * t, this.m)[1];
  }
  // Time after a bottom pass at which the bob first reaches |angle| (up to the amplitude: a quarter period).
  timeTo(angle) {
    const s = Math.min(1, Math.sin(Math.abs(angle) / 2) / this.k);
    return ellipF(Math.asin(s), this.m) / this.w0;
  }
  // Times in one period [0, T) at which the bob passes `angle`, sorted.
  passesInPeriod(angle) {
    const T = this.period;
    if (Math.abs(angle) < 1e-9) return [0, T / 2];
    const ts = this.timeTo(angle);
    return angle > 0 ? [ts, T / 2 - ts] : [T / 2 + ts, T - ts];
  }
  // Length whose swing of `amplitude` takes `period`.
  static lengthFor(period, amplitude, g = G) {
    const k = Math.sin(amplitude / 2);
    return g * (period / (4 * ellipK(k * k))) ** 2;
  }
  // Station angle where the two gaps between passes stand in the ratio short : long = p : q.
  stationForRatio(p, q) {
    const T = this.period;
    return this.angle(T * (0.25 - p / (2 * (p + q))));
  }
};

// ../src_cv/cv/18/rigid.js
function identity(out = new Float64Array(16)) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}
function rotationZ(out, a, x = 0, y = 0, z = 0) {
  identity(out);
  const c = Math.cos(a), s = Math.sin(a);
  out[0] = c;
  out[1] = s;
  out[4] = -s;
  out[5] = c;
  out[12] = x;
  out[13] = y;
  out[14] = z;
  return out;
}
function rotationX(out, a) {
  identity(out);
  const c = Math.cos(a), s = Math.sin(a);
  out[5] = c;
  out[6] = s;
  out[9] = -s;
  out[10] = c;
  return out;
}
function rotationY(out, a) {
  identity(out);
  const c = Math.cos(a), s = Math.sin(a);
  out[0] = c;
  out[2] = -s;
  out[8] = s;
  out[10] = c;
  return out;
}
function translation(out, x, y, z) {
  identity(out);
  out[12] = x;
  out[13] = y;
  out[14] = z;
  return out;
}
var _t = new Float64Array(16);
function multiply(out, a, b) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    for (let r = 0; r < 4; r++) _t[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3;
  }
  out.set(_t);
  return out;
}
function invertRigid(out, m) {
  const r00 = m[0], r10 = m[1], r20 = m[2], r01 = m[4], r11 = m[5], r21 = m[6], r02 = m[8], r12 = m[9], r22 = m[10];
  const tx = m[12], ty = m[13], tz = m[14];
  identity(out);
  out[0] = r00;
  out[1] = r01;
  out[2] = r02;
  out[4] = r10;
  out[5] = r11;
  out[6] = r12;
  out[8] = r20;
  out[9] = r21;
  out[10] = r22;
  out[12] = -(r00 * tx + r10 * ty + r20 * tz);
  out[13] = -(r01 * tx + r11 * ty + r21 * tz);
  out[14] = -(r02 * tx + r12 * ty + r22 * tz);
  return out;
}

// ../src_cv/cv/18/gimbal.js
var _a2 = new Float64Array(16);
var _b = new Float64Array(16);
var Gimbal = class {
  // ratio [p, q]: the upper and lower swings' frequencies stand p : q. `phase` shifts the lower swing (seconds).
  constructor({ kind, pivot, length, amplitudeA, amplitudeB, ratio, phase = 0 }) {
    this.pivot = pivot;
    if (kind === "foucault") return;
    this.length = length;
    this.ratio = ratio;
    this.phase = phase;
    this.a = new Pendulum({ length, amplitude: amplitudeA });
    const [p, q] = ratio;
    this.lower = Pendulum.lengthFor(this.a.period * p / q, amplitudeB);
    this.b = new Pendulum({ length: this.lower, amplitude: amplitudeB });
    this.upper = length - this.lower;
    this.period = this.a.period * p;
  }
  angles(t) {
    return [this.a.angle(t), this.b.angle(t + this.phase)];
  }
  upperMatrix(out, t) {
    return rotationZ(out, this.a.angle(t), this.pivot[0], this.pivot[1], this.pivot[2]);
  }
  // The lower arm's frame, at the hinge.
  lowerMatrix(out, t) {
    const [a, b] = this.angles(t);
    rotationZ(out, a, this.pivot[0], this.pivot[1], this.pivot[2]);
    multiply(out, out, translation(_a2, 0, -this.upper, 0));
    return multiply(out, out, rotationX(_b, b));
  }
  bob(t) {
    const m = this.lowerMatrix(new Float64Array(16), t);
    return [m[12] - m[4] * this.lower, m[13] - m[5] * this.lower, m[14] - m[6] * this.lower];
  }
  velocity(t, h = 1e-4) {
    const p0 = this.bob(t - h), p1 = this.bob(t + h);
    return [(p1[0] - p0[0]) / (2 * h), (p1[1] - p0[1]) / (2 * h), (p1[2] - p0[2]) / (2 * h)];
  }
  // The swivel: the bob's turn about the lower arm that points its own X along its velocity.
  yaw(t) {
    const m = this.lowerMatrix(new Float64Array(16), t);
    const v = this.velocity(t);
    const x = v[0] * m[0] + v[1] * m[1] + v[2] * m[2];
    const z = v[0] * m[8] + v[1] * m[9] + v[2] * m[10];
    return Math.atan2(-z, x);
  }
  // The bob's frame: X along its path, Y up its arm, Z across.
  bobMatrix(out, t) {
    this.lowerMatrix(out, t);
    multiply(out, out, translation(_a2, 0, -this.lower, 0));
    return multiply(out, out, rotationY(_b, this.yaw(t)));
  }
};
var Foucault = class extends Gimbal {
  constructor(params) {
    super(params);
    const { length, amplitude, swings } = params;
    this.foucault = true;
    this.a = new Pendulum({ length, amplitude });
    this.swings = swings;
    this.upper = 0;
    this.lower = length;
    this.period = this.a.period * swings;
  }
  angles(t) {
    return [this.a.angle(t), 0];
  }
  // The swing plane's turn about the upright.
  precession(t) {
    return 2 * Math.PI * t / this.period;
  }
  upperMatrix(out, t) {
    return this.lowerMatrix(out, t);
  }
  lowerMatrix(out, t) {
    rotationY(out, this.precession(t));
    multiply(out, out, rotationZ(_b, this.a.angle(t)));
    out[12] = this.pivot[0];
    out[13] = this.pivot[1];
    out[14] = this.pivot[2];
    return out;
  }
  yaw() {
    return 0;
  }
};
function swingPath(params) {
  return params.kind === "foucault" ? new Foucault(params) : new Gimbal(params);
}

// ../src_cv/cv/18/field.js
var Grid = class {
  constructor(u0, v0, u1, v1, h) {
    this.h = h;
    this.nx = Math.max(2, Math.ceil((u1 - u0) / h));
    this.ny = Math.max(2, Math.ceil((v1 - v0) / h));
    this.u0 = u0;
    this.v0 = v0;
    this.mask = new Uint8Array(this.nx * this.ny);
  }
  u(i) {
    return this.u0 + (i + 0.5) * this.h;
  }
  v(j) {
    return this.v0 + (j + 0.5) * this.h;
  }
  // Fills every cell whose centre is inside the triangle (u, v pairs).
  fillTriangle(au, av, bu, bv, cu, cv) {
    const { h, nx, ny, mask } = this;
    let x0 = (au - this.u0) / h - 0.5, y0 = (av - this.v0) / h - 0.5;
    let x1 = (bu - this.u0) / h - 0.5, y1 = (bv - this.v0) / h - 0.5;
    let x2 = (cu - this.u0) / h - 0.5, y2 = (cv - this.v0) / h - 0.5;
    if (y1 < y0) [x0, y0, x1, y1] = [x1, y1, x0, y0];
    if (y2 < y0) [x0, y0, x2, y2] = [x2, y2, x0, y0];
    if (y2 < y1) [x1, y1, x2, y2] = [x2, y2, x1, y1];
    if (y2 - y0 < 1e-9) return;
    const jStart = Math.max(0, Math.ceil(y0));
    const jEnd = Math.min(ny - 1, Math.floor(y2));
    for (let j = jStart; j <= jEnd; j++) {
      const xa = x0 + (x2 - x0) * (j - y0) / (y2 - y0);
      let xb;
      if (j < y1) xb = y1 - y0 > 1e-9 ? x0 + (x1 - x0) * (j - y0) / (y1 - y0) : x1;
      else xb = y2 - y1 > 1e-9 ? x1 + (x2 - x1) * (j - y1) / (y2 - y1) : x1;
      const iStart = Math.max(0, Math.ceil(Math.min(xa, xb)));
      const iEnd = Math.min(nx - 1, Math.floor(Math.max(xa, xb)));
      const row = j * nx;
      for (let i = iStart; i <= iEnd; i++) mask[row + i] = 1;
    }
  }
  // Distance from every cell centre to the nearest filled cell's edge (0 inside), in world units.
  distance() {
    const { nx, ny, mask, h } = this;
    const INF = 1e20;
    const d2 = new Float64Array(nx * ny);
    for (let k = 0; k < d2.length; k++) d2[k] = mask[k] ? 0 : INF;
    const n = Math.max(nx, ny);
    const f = new Float64Array(n);
    const out = new Float64Array(n);
    const vIdx = new Int32Array(n);
    const z = new Float64Array(n + 1);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) f[j] = d2[j * nx + i];
      edt1d(f, ny, out, vIdx, z);
      for (let j = 0; j < ny; j++) d2[j * nx + i] = out[j];
    }
    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      for (let i = 0; i < nx; i++) f[i] = d2[row + i];
      edt1d(f, nx, out, vIdx, z);
      for (let i = 0; i < nx; i++) d2[row + i] = out[i];
    }
    const d = new Float32Array(nx * ny);
    for (let k = 0; k < d.length; k++) d[k] = mask[k] ? 0 : Math.max(0, Math.sqrt(d2[k]) - 0.5) * h;
    return d;
  }
};
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s;
    for (; ; ) {
      const p = v[k];
      s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p);
      if (s <= z[k] && k > 0) k--;
      else break;
    }
    if (s <= z[k]) {
      v[0] = q;
      z[0] = -Infinity;
      z[1] = Infinity;
      k = 0;
      continue;
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const p = v[k];
    d[q] = (q - p) * (q - p) + f[p];
  }
}
function contours(grid, value, iso = 0) {
  const { nx, ny } = grid;
  const W = nx + 2;
  const H = ny + 2;
  const f = new Float32Array(W * H).fill(1e9);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[(j + 1) * W + i + 1] = value(i, j) - iso;
  const inside = (i, j) => f[j * W + i] < 0;
  const H_ = (i, j) => 2 * (j * W + i);
  const V_ = (i, j) => 2 * (j * W + i) + 1;
  const next = /* @__PURE__ */ new Map();
  for (let j = 0; j < H - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const a = inside(i, j), b = inside(i + 1, j), c = inside(i + 1, j + 1), d = inside(i, j + 1);
      const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const bottom = H_(i, j), top = H_(i, j + 1), left = V_(i, j), right = V_(i + 1, j);
      const seg = (e1, e2) => next.set(e1, e2);
      switch (code) {
        case 1:
          seg(bottom, left);
          break;
        case 2:
          seg(right, bottom);
          break;
        case 4:
          seg(top, right);
          break;
        case 8:
          seg(left, top);
          break;
        case 14:
          seg(left, bottom);
          break;
        case 13:
          seg(bottom, right);
          break;
        case 11:
          seg(right, top);
          break;
        case 7:
          seg(top, left);
          break;
        case 3:
          seg(right, left);
          break;
        case 6:
          seg(top, bottom);
          break;
        case 12:
          seg(left, right);
          break;
        case 9:
          seg(bottom, top);
          break;
        case 5: {
          const centre = f[j * W + i] + f[j * W + i + 1] + f[(j + 1) * W + i] + f[(j + 1) * W + i + 1] < 0;
          if (centre) {
            seg(bottom, right);
            seg(top, left);
          } else {
            seg(bottom, left);
            seg(top, right);
          }
          break;
        }
        case 10: {
          const centre = f[j * W + i] + f[j * W + i + 1] + f[(j + 1) * W + i] + f[(j + 1) * W + i + 1] < 0;
          if (centre) {
            seg(left, bottom);
            seg(right, top);
          } else {
            seg(right, bottom);
            seg(left, top);
          }
          break;
        }
      }
    }
  }
  const point = (e) => {
    const k = e >> 1;
    const i = k % W;
    const j = (k - i) / W;
    const f0 = f[k];
    const f1 = e & 1 ? f[k + W] : f[k + 1];
    const t = f0 / (f0 - f1);
    const ci = i - 1 + (e & 1 ? 0 : t);
    const cj = j - 1 + (e & 1 ? t : 0);
    return [grid.u0 + (ci + 0.5) * grid.h, grid.v0 + (cj + 0.5) * grid.h];
  };
  const loops = [];
  for (const start of next.keys()) {
    if (!next.has(start)) continue;
    const loop = [];
    let e = start;
    while (next.has(e)) {
      const n = next.get(e);
      next.delete(e);
      loop.push(point(e));
      e = n;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}
function signedArea(loop) {
  let a = 0;
  for (let i = 0, n = loop.length; i < n; i++) {
    const p = loop[i], q = loop[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}
function simplify(loop, tolerance) {
  const n = loop.length;
  if (n < 8) return loop;
  let far = 0, best = -1;
  for (let i = 1; i < n; i++) {
    const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2;
    if (d > best) [best, far] = [d, i];
  }
  const keep = new Uint8Array(n);
  keep[0] = keep[far] = 1;
  const t2 = tolerance * tolerance;
  const stack = [[0, far], [far, n]];
  while (stack.length) {
    const [s, e] = stack.pop();
    const A = loop[s], B = loop[e % n];
    const dx = B[0] - A[0], dy = B[1] - A[1];
    const len2 = dx * dx + dy * dy || 1e-30;
    let worst = -1, idx = -1;
    for (let i = s + 1; i < e; i++) {
      const P = loop[i];
      const cross = (P[0] - A[0]) * dy - (P[1] - A[1]) * dx;
      const d2 = cross * cross / len2;
      if (d2 > worst) [worst, idx] = [d2, i];
    }
    if (worst > t2) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(loop[i]);
  return out;
}
function sdRoundRect(u, v, hw, hh, r) {
  const qx = Math.abs(u) - hw + r;
  const qy = Math.abs(v) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function sdPolygon(u, v, r, n, turn = 0) {
  const an = Math.PI / n;
  let a = Math.atan2(u, v) + turn;
  a = ((a + an) % (2 * an) + 2 * an) % (2 * an) - an;
  const len = Math.hypot(u, v);
  const px = len * Math.cos(a), py = Math.abs(len * Math.sin(a));
  const apothem = r * Math.cos(an), half = r * Math.sin(an);
  const d = Math.hypot(px - apothem, py - Math.min(py, half));
  return px < apothem ? -Math.min(d, apothem - px) * (py <= half ? 1 : 1) : d;
}
function sdStar(u, v, r, n, ri) {
  const an = Math.PI / n;
  let a = Math.atan2(u, v);
  a = (a % (2 * an) + 2 * an) % (2 * an);
  if (a > an) a = 2 * an - a;
  const len = Math.hypot(u, v);
  const px = len * Math.sin(a), py = len * Math.cos(a);
  const ax = 0, ay = r, bx = ri * Math.sin(an), by = ri * Math.cos(an);
  const ex = bx - ax, ey = by - ay;
  const t = Math.min(1, Math.max(0, ((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey)));
  const dx = px - ax - ex * t, dy = py - ay - ey * t;
  const d = Math.hypot(dx, dy);
  const side = ex * (py - ay) - ey * (px - ax);
  return side < 0 ? -d : d;
}
function resample(loop, step) {
  const out = [];
  const n = loop.length;
  let carry = 0;
  for (let i = 0; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let s = carry;
    while (s < len) {
      const t = s / len;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      s += step;
    }
    carry = s - len;
  }
  return out.length >= 3 ? out : loop;
}
function taubin(loop, iterations, lambda = 0.5, mu = -0.53) {
  const n = loop.length;
  let p = loop.map((q) => [q[0], q[1]]);
  let tmp = p.map((q) => [q[0], q[1]]);
  for (let it = 0; it < iterations * 2; it++) {
    const k = it % 2 ? mu : lambda;
    for (let i = 0; i < n; i++) {
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
      tmp[i][0] = b[0] + k * ((a[0] + c[0]) / 2 - b[0]);
      tmp[i][1] = b[1] + k * ((a[1] + c[1]) / 2 - b[1]);
    }
    [p, tmp] = [tmp, p];
  }
  return p;
}
function pointInLoop(p, loop) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i], b = loop[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function regionLoops(grid, value, { iso = 0, smooth = 12, tolerance = 1e-4, minArea = 4e-6 } = {}) {
  const step = grid.h * 0.7;
  const outers = [];
  const holes = [];
  for (const raw of contours(grid, value, iso)) {
    if (Math.abs(signedArea(raw)) < minArea) continue;
    const loop = simplify(taubin(resample(raw, step), smooth), tolerance);
    if (loop.length < 3) continue;
    const area = signedArea(loop);
    (area > 0 ? outers : holes).push({ loop, area: Math.abs(area) });
  }
  outers.sort((a, b) => a.area - b.area);
  const shapes = outers.map(({ loop }) => ({ outer: loop, holes: [] }));
  for (const { loop } of holes) shapes.find((s) => pointInLoop(loop[0], s.outer))?.holes.push(loop);
  return shapes;
}
function compilePrimitive(p) {
  const f = shapePrimitive(p);
  if (!p.rot) return f;
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  return (u, v) => f(c * u + s * v, -s * u + c * v);
}
function shapePrimitive(p) {
  const cx = p.c?.[0] ?? 0, cy = p.c?.[1] ?? 0;
  switch (p.type) {
    case "circle":
      return (u, v) => Math.hypot(u - cx, v - cy) - p.r;
    case "outsideCircle":
      return (u, v) => p.r - Math.hypot(u - cx, v - cy);
    // The wedge within `half` (radians) either side of straight down from c, turned by `at`.
    case "wedge": {
      const s = Math.sin(p.half), c = Math.cos(p.half);
      const ca = Math.cos(p.at ?? 0), sa = Math.sin(p.at ?? 0);
      return (u, v) => {
        const du = u - cx, dv = v - cy;
        const x = Math.abs(ca * du + sa * dv), y = -(-sa * du + ca * dv);
        const d = x * c - y * s;
        return x * s + y * c < 0 ? Math.max(d, Math.hypot(x, y) * (d > 0 ? 1 : -1)) : d;
      };
    }
    case "roundRect": {
      const [hw, hh] = p.h, r = p.r ?? 0;
      return (u, v) => sdRoundRect(u - cx, v - cy, hw, hh, r);
    }
    // Any simple polygon, `points` [[u, v], ...].
    case "poly": {
      const pts = p.points;
      return (u, v) => {
        let d = Infinity, sign = 1;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [ax, ay] = pts[j], [bx, by] = pts[i];
          const ex = bx - ax, ey = by - ay, wx = u - ax, wy = v - ay;
          const k = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
          d = Math.min(d, Math.hypot(wx - ex * k, wy - ey * k));
          const c1 = v >= ay, c2 = v < by, c3 = ex * wy > ey * wx;
          if (c1 && c2 && c3 || !c1 && !c2 && !c3) sign = -sign;
        }
        return sign * d;
      };
    }
    case "polygon": {
      const round = p.round ?? 0, r = p.r - round, n = p.n, turn = p.vertexUp ? Math.PI / n : 0;
      return (u, v) => sdPolygon(u - cx, v - cy, r, n, turn) - round;
    }
    case "star": {
      const round = p.round ?? 0, r = p.r - round, ri = r * p.inner, n = p.n;
      return (u, v) => sdStar(u - cx, v - cy, r, n, ri) - round;
    }
  }
  throw new Error(`unknown primitive ${p.type}`);
}
function compileOutline(outline) {
  const add = outline.add.map(compilePrimitive);
  const sub = (outline.sub ?? []).map(compilePrimitive);
  const plus = (outline.plus ?? []).map(compilePrimitive);
  const clip = (outline.clip ?? []).map(compilePrimitive);
  return (u, v) => {
    let a = add[0](u, v);
    for (let i = 1; i < add.length; i++) a = Math.min(a, add[i](u, v));
    for (let i = 0; i < sub.length; i++) a = Math.max(a, -sub[i](u, v));
    for (let i = 0; i < plus.length; i++) a = Math.min(a, plus[i](u, v));
    for (let i = 0; i < clip.length; i++) a = Math.max(a, clip[i](u, v));
    return a;
  };
}

// ../src_cv/cv/18/sweep.js
var _m = new Float64Array(16);
var _px = new Float64Array(8);
var _py = new Float64Array(8);
var _pz = new Float64Array(8);
var _qx = new Float64Array(8);
var _qy = new Float64Array(8);
var _qz = new Float64Array(8);
function clipAgainst(n, sx, sy, sz, dx, dy, dz, limit, sign) {
  let m = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ai = sign * sx[i] - limit;
    const aj = sign * sx[j] - limit;
    if (ai <= 0) {
      dx[m] = sx[i];
      dy[m] = sy[i];
      dz[m] = sz[i];
      m++;
    }
    if (ai <= 0 !== aj <= 0) {
      const t = ai / (ai - aj);
      dx[m] = sx[i] + (sx[j] - sx[i]) * t;
      dy[m] = sy[i] + (sy[j] - sy[i]) * t;
      dz[m] = sz[i] + (sz[j] - sz[i]) * t;
      m++;
    }
  }
  return m;
}
function rasterizeSweep(grid, solids, times, relative, halfThickness) {
  const hx = halfThickness;
  const uMin = grid.u0, vMin = grid.v0, uMax = grid.u0 + grid.nx * grid.h, vMax = grid.v0 + grid.ny * grid.h;
  const e = _m;
  for (const t of times) {
    for (let s = 0; s < solids.length; s++) {
      const solid = solids[s];
      relative(t, s, e);
      const [cx0, cy0, cz0] = solid.centre;
      const cx = e[0] * cx0 + e[4] * cy0 + e[8] * cz0 + e[12];
      const cy = e[1] * cx0 + e[5] * cy0 + e[9] * cz0 + e[13];
      const cz = e[2] * cx0 + e[6] * cy0 + e[10] * cz0 + e[14];
      const r = solid.radius;
      if (Math.abs(cx) > hx + r || cz + r < uMin || cz - r > uMax || cy + r < vMin || cy - r > vMax) continue;
      const p = solid.positions;
      for (let k = 0; k < p.length; k += 9) {
        for (let q = 0; q < 3; q++) {
          const x = p[k + 3 * q], y = p[k + 3 * q + 1], z = p[k + 3 * q + 2];
          _px[q] = e[0] * x + e[4] * y + e[8] * z + e[12];
          _py[q] = e[1] * x + e[5] * y + e[9] * z + e[13];
          _pz[q] = e[2] * x + e[6] * y + e[10] * z + e[14];
        }
        const out0 = _px[0] > hx, out1 = _px[1] > hx, out2 = _px[2] > hx;
        const in0 = _px[0] < -hx, in1 = _px[1] < -hx, in2 = _px[2] < -hx;
        if (out0 && out1 && out2 || in0 && in1 && in2) continue;
        if (!(out0 || out1 || out2 || in0 || in1 || in2)) {
          grid.fillTriangle(_pz[0], _py[0], _pz[1], _py[1], _pz[2], _py[2]);
          continue;
        }
        let n = clipAgainst(3, _px, _py, _pz, _qx, _qy, _qz, hx, 1);
        n = clipAgainst(n, _qx, _qy, _qz, _px, _py, _pz, hx, -1);
        for (let i = 1; i + 1 < n; i++) grid.fillTriangle(_pz[0], _py[0], _pz[i], _py[i], _pz[i + 1], _py[i + 1]);
      }
    }
  }
}

// ../src_cv/cv/18/motion.js
function easeOutBack(x, c = 1.4) {
  const y = x - 1;
  return 1 + (c + 1) * y * y * y + c * y * y;
}
function easeInOut(x) {
  return x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2;
}
function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function indexedValue(m, t) {
  const { passes, period, steps, step, hold, move, style, v0, drift = 0, delay = 0 } = m;
  const single = passes.length === 1;
  const perCycle = (single ? steps[0] : steps[0] + steps[1]) * step;
  const c = Math.floor((t - passes[0]) / period);
  const tc = t - c * period;
  const base = v0 + c * perCycle;
  let from, to, ta, tb;
  if (single) [from, to, ta, tb] = [base, base + perCycle, passes[0], passes[0] + period];
  else if (tc < passes[1]) [from, to, ta, tb] = [base, base + steps[0] * step, passes[0], passes[1]];
  else [from, to, ta, tb] = [base + steps[0] * step, base + perCycle, passes[1], passes[0] + period];
  if (to === from) return from;
  if (style === "tick") {
    const start2 = ta + hold + delay;
    const x2 = Math.min(1, Math.max(0, (tc - start2) / move));
    return from + (to - from) * easeOutBack(x2);
  }
  const end = tb - hold;
  const start = end - move;
  if (tc < start) return from - drift * smoothstep(ta + hold, start, tc);
  const x = Math.min(1, (tc - start) / move);
  const eased = style === "spin" ? 0.5 - 0.5 * Math.cos(Math.PI * x) : easeInOut(x);
  return from - drift + (to - from + drift) * eased;
}
function pulseValue(m, t) {
  const { passes, period, hold, rise, closed, open } = m;
  let near = Infinity;
  for (const p of passes) {
    const d = ((t - p) % period + period * 1.5) % period - period / 2;
    near = Math.min(near, Math.abs(d));
  }
  const x = 1 - smoothstep(hold, hold + rise, near);
  return closed + (open - closed) * x;
}
function gapAt(passes, period, t) {
  const tc = ((t - passes[0]) % period + period) % period + passes[0];
  if (passes.length === 1) return [tc, passes[0], passes[0] + period, 0];
  return tc < passes[1] ? [tc, passes[0], passes[1], 0] : [tc, passes[1], passes[0] + period, 1];
}
function glideValue(m, t) {
  const { passes, period, steps, step, v0 } = m;
  const single = passes.length === 1;
  const perCycle = (single ? steps[0] : steps[0] + steps[1]) * step;
  const [tc, ta, tb, i] = gapAt(passes, period, t);
  const base = v0 + Math.floor((t - passes[0]) / period) * perCycle + (i ? steps[0] * step : 0);
  return base + steps[i] * step * (tc - ta) / (tb - ta);
}
function waveValue(m, t) {
  const { passes, period, hold, closed, open } = m;
  const [tc, ta, tb] = gapAt(passes, period, t);
  const span = tb - ta - 2 * hold;
  if (span < 0.35) return open;
  const x = Math.min(1, Math.max(0, (tc - ta - hold) / span));
  return closed + (open - closed) * (0.5 + 0.5 * Math.cos(2 * Math.PI * x));
}
function keysValue(m, t) {
  const { passes, period, steps, step, holds, move, v0 } = m;
  const n = passes.length;
  const perCycle = steps.reduce((a, b) => a + b, 0) * step;
  const c = Math.floor((t - passes[0]) / period);
  const tc = t - c * period;
  let i = n - 1;
  for (let k = 0; k < n - 1; k++) {
    if (tc < passes[k + 1]) {
      i = k;
      break;
    }
  }
  let before = 0;
  for (let k = 0; k < i; k++) before += steps[k];
  const from = v0 + c * perCycle + before * step;
  if (!steps[i]) return from;
  const end = (i === n - 1 ? passes[0] + period : passes[i + 1]) - holds[(i + 1) % n];
  const x = Math.min(1, Math.max(0, (tc - end + move) / move));
  return from + steps[i] * step * (0.5 - 0.5 * Math.cos(Math.PI * x));
}
function motionValue(m, t) {
  if (m.type === "steady") return m.phase + m.rate * t + (m.wobble ? m.wobble * Math.sin(2 * Math.PI * (t - m.mid) / m.period) : 0);
  if (m.type === "indexed") return indexedValue(m, t);
  if (m.type === "pulse") return pulseValue(m, t);
  if (m.type === "glide") return glideValue(m, t);
  if (m.type === "wave") return waveValue(m, t);
  if (m.type === "keys") return keysValue(m, t);
  return m.value ?? 0;
}
var TURNS = /* @__PURE__ */ new Set(["x", "rz", "ry"]);
var _m2 = new Float64Array(16);
function posePiece(out, frame, motion, t) {
  const v = motionValue(motion, t);
  const axis = motion.axis ?? "x";
  if (axis === "z") translation(_m2, 0, 0, v);
  else if (axis === "y") translation(_m2, 0, v, 0);
  else if (axis === "rz") rotationZ(_m2, v);
  else if (axis === "ry") rotationY(_m2, v);
  else rotationX(_m2, v);
  return multiply(out, frame, _m2);
}

// ../src_cv/cv/18/cutter.js
var _piece = new Float64Array(16);
var _inv = new Float64Array(16);
var _arm = new Float64Array(16);
var _rz = new Float64Array(16);
var _q = new Float64Array(16);
function touches(t, rig, solidAt, hx, b) {
  for (let s = 0; s < rig.solids.length; s++) {
    const solid = rig.solids[s];
    const e = solidAt(t, s, _q);
    const r = solid.radius;
    if (solid.segment) {
      const [ax, ay, az, bx, by, bz] = solid.segment;
      const pa = [e[0] * ax + e[4] * ay + e[8] * az + e[12], e[1] * ax + e[5] * ay + e[9] * az + e[13], e[2] * ax + e[6] * ay + e[10] * az + e[14]];
      const pb = [e[0] * bx + e[4] * by + e[8] * bz + e[12], e[1] * bx + e[5] * by + e[9] * bz + e[13], e[2] * bx + e[6] * by + e[10] * bz + e[14]];
      const lim = hx + solid.thick;
      if (pa[0] > lim && pb[0] > lim || pa[0] < -lim && pb[0] < -lim) continue;
      const t0 = Math.abs(pb[0] - pa[0]) < 1e-9 ? 0 : Math.max(0, Math.min(1, (-lim - pa[0]) / (pb[0] - pa[0])));
      const t1 = Math.abs(pb[0] - pa[0]) < 1e-9 ? 1 : Math.max(0, Math.min(1, (lim - pa[0]) / (pb[0] - pa[0])));
      const [s0, s1] = [Math.min(t0, t1), Math.max(t0, t1)];
      const v = [pa[1] + (pb[1] - pa[1]) * s0, pa[1] + (pb[1] - pa[1]) * s1], u = [pa[2] + (pb[2] - pa[2]) * s0, pa[2] + (pb[2] - pa[2]) * s1];
      if (Math.max(...u) < b[0] - lim || Math.min(...u) > b[2] + lim || Math.max(...v) < b[1] - lim || Math.min(...v) > b[3] + lim) continue;
      return true;
    }
    const [cx0, cy0, cz0] = solid.centre;
    const cx = e[0] * cx0 + e[4] * cy0 + e[8] * cz0 + e[12], cy = e[1] * cx0 + e[5] * cy0 + e[9] * cz0 + e[13], cz = e[2] * cx0 + e[6] * cy0 + e[10] * cz0 + e[14];
    if (Math.abs(cx) < hx + r && cz > b[0] - r && cz < b[2] + r && cy > b[1] - r && cy < b[3] + r) return true;
  }
  return false;
}
function sweepDistance(grid, rig, pendulum, sweep) {
  if (rig.gimbal) return sweepGimbal(grid, rig, sweep);
  const { frame, motion, passes, thickness } = sweep;
  const hx = thickness / 2 + 5e-4;
  const L = pendulum.length;
  const rIn = Math.max(0.2, L - (grid.v0 + grid.ny * grid.h));
  const extent = Math.hypot(Math.max(Math.abs(grid.u0), Math.abs(grid.u0 + grid.nx * grid.h)), Math.max(Math.abs(grid.v0), Math.abs(grid.v0 + grid.ny * grid.h)));
  const relative = (t, s, out) => {
    if (rig.base) multiply(_arm, rig.base, rotationZ(_rz, pendulum.angle(t)));
    else rotationZ(_arm, pendulum.angle(t), rig.pivot[0], rig.pivot[1], rig.pivot[2]);
    multiply(out, _arm, rig.solids[s].offset);
    posePiece(_piece, frame, motion, t);
    invertRigid(_inv, _piece);
    return multiply(out, _inv, out);
  };
  const seen = /* @__PURE__ */ new Set();
  const turn = TURNS.has(motion.axis ?? "x");
  const reach = (hx + rig.xExtent + 0.01) / rIn;
  const station = sweep.station;
  for (const tp of passes) {
    const w = pendulum.angularVelocity(tp);
    let value = motionValue(motion, tp);
    if (turn) value = (value % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const key = `${Math.round(value * 1e4) % Math.round(2e4 * Math.PI)}:${Math.sign(Math.round(w * 1e3))}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const near = (t) => Math.abs(pendulum.angle(t) - station) < reach;
    const scan = 2e-3;
    let t0 = tp, t1 = tp;
    while (near(t0 - scan) && tp - t0 < pendulum.period / 2) t0 -= scan;
    while (near(t1 + scan) && t1 - tp < pendulum.period / 2) t1 += scan;
    t0 -= scan;
    t1 += scan;
    const fastest = Math.max(Math.abs(w), Math.abs(pendulum.angularVelocity(t0)), Math.abs(pendulum.angularVelocity(t1)), 1e-3);
    const dv = Math.abs(motionValue(motion, t1) - motionValue(motion, t0)) / (t1 - t0) + (sweep.spin ?? 0);
    const inPlane = (turn ? dv * extent : dv) + 0.03;
    const step = Math.min(1e-3 / inPlane, hx * 0.8 / (fastest * L));
    const n = Math.min(500, Math.ceil((t1 - t0) / step) + 1);
    const times = [];
    for (let i = 0; i < n; i++) times.push(t0 + (t1 - t0) * i / (n - 1));
    rasterizeSweep(grid, rig.solids, times, relative, hx);
  }
  return grid.distance();
}
function sweepGimbal(grid, rig, sweep) {
  const { gimbal } = rig;
  const { frame, motion, passes, thickness } = sweep;
  const hx = thickness / 2 + 5e-4;
  const bounds = [grid.u0, grid.v0, grid.u0 + grid.nx * grid.h, grid.v0 + grid.ny * grid.h];
  const extent = Math.hypot(Math.max(Math.abs(bounds[0]), Math.abs(bounds[2])), Math.max(Math.abs(bounds[1]), Math.abs(bounds[3])));
  const turn = TURNS.has(motion.axis ?? "x");
  const link = (t, s, out) => {
    const solid = rig.solids[s];
    if (solid.link === "upper") gimbal.upperMatrix(out, t);
    else if (solid.link === "lower") gimbal.lowerMatrix(out, t);
    else gimbal.bobMatrix(out, t);
    return multiply(out, out, solid.offset);
  };
  const relative = (t, s, out) => {
    link(t, s, out);
    posePiece(_piece, frame, motion, t);
    invertRigid(_inv, _piece);
    return multiply(out, _inv, out);
  };
  const seen = /* @__PURE__ */ new Set();
  for (const tp of passes) {
    let value = motionValue(motion, tp);
    if (turn) value = (value % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const key = `${Math.round(value * 1e4) % Math.round(2e4 * Math.PI)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const scan = 2e-3;
    let t0 = tp, t1 = tp;
    while (touches(t0 - scan, rig, relative, hx, bounds) && tp - t0 < gimbal.period / 2) t0 -= scan;
    while (touches(t1 + scan, rig, relative, hx, bounds) && t1 - tp < gimbal.period / 2) t1 += scan;
    t0 -= scan;
    t1 += scan;
    const v = gimbal.velocity(tp);
    const speed = Math.hypot(v[0], v[1], v[2]) + 0.1;
    const dv = Math.abs(motionValue(motion, t1) - motionValue(motion, t0)) / (t1 - t0);
    const inPlane = (turn ? dv * extent : dv) + 0.03 + speed * 0.02;
    const step = Math.min(1e-3 / inPlane, hx * 0.8 / speed);
    const n = Math.min(600, Math.ceil((t1 - t0) / step) + 1);
    const times = [];
    for (let i = 0; i < n; i++) times.push(t0 + (t1 - t0) * i / (n - 1));
    rasterizeSweep(grid, rig.solids, times, relative, hx);
  }
  return grid.distance();
}
function cutJob(job, rig, pendulum) {
  const grid = new Grid(...job.bounds, job.cell);
  const dist = job.sweep ? sweepDistance(grid, rig, pendulum, job.sweep) : null;
  const values = new Float32Array(grid.nx * grid.ny);
  const clearance = rig?.clearance ?? 0;
  const outline = compileOutline(job.outline);
  for (let j = 0; j < grid.ny; j++) {
    const v = grid.v(j);
    for (let i = 0; i < grid.nx; i++) {
      const k = j * grid.nx + i;
      const o = outline(grid.u(i), v);
      values[k] = dist ? Math.max(o, clearance - dist[k]) : o;
    }
  }
  const flat = (loop) => {
    const a = new Float32Array(loop.length * 2);
    loop.forEach((p, i) => (a[2 * i] = p[0], a[2 * i + 1] = p[1]));
    return a;
  };
  return regionLoops(grid, (i, j) => values[j * grid.nx + i], { smooth: job.smooth ?? 12 }).map((s) => ({
    outer: flat(s.outer),
    holes: s.holes.map(flat)
  }));
}
function cutBatch({ rig, jobs }) {
  const pendulum = rig && !rig.gimbal ? new Pendulum({ length: rig.length, amplitude: rig.amplitude }) : null;
  if (rig?.gimbal && !(rig.gimbal instanceof Gimbal)) rig = { ...rig, gimbal: swingPath(rig.gimbal) };
  return jobs.map((job) => cutJob(job, rig, pendulum));
}

// ../src_cv/cv/18/cut.worker.js
self.onmessage = (e) => {
  const { id, batch } = e.data;
  try {
    const results = cutBatch(batch);
    const transfer = [];
    for (const shapes of results) for (const s of shapes) transfer.push(s.outer.buffer, ...s.holes.map((h) => h.buffer));
    self.postMessage({ id, results }, transfer);
  } catch (err) {
    self.postMessage({ id, error: `${err.message}
${err.stack}` });
  }
};
