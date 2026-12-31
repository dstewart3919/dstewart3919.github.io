/* Ground made of columns, for damage by small craft. From the user's Terrain Destruction System
   (github.com/dstewart3919/ terrain-destruction-systems, js/terrain.js): the same crater, the same loose dirt and the
   same slides. There it was the whole land; here one square of it lies on the planet wherever something small hits
   (fields.js puts it there and adds it to the planet's own ground). Lengths are in units of the square; how many km a
   unit is, the square says.
     base   height of solid ground            loose  thickness of broken dirt lying on it
     orig   where the untouched surface was   (orig - base: how deep it is dug, which picks the layer you see)
     kind   what the loose dirt is, 0 topsoil to 1 broken rock     burn  0 to 1     raw  1 where the cover is torn off
     h0     the planet's own ground there. What is drawn is base + loose - h0 */
export const N = 257,
  CELL = 0.3125,
  SPAN = (N - 1) * CELL,
  HALF = SPAN / 2,
  TILE = 32,
  TN = 8;

const NN = N * N,
  INV = 1 / CELL;

export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const smooth = (a, b, x) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

export function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function stir(h) {
  h |= 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** smooth noise, -1 to 1 */
export function noise(x, y) {
  const X = Math.floor(x),
    Y = Math.floor(y);
  let u = x - X,
    v = y - Y;
  u = u * u * u * (u * (u * 6 - 15) + 10);
  v = v * v * v * (v * (v * 6 - 15) + 10);
  // hash() at the four corners, what they share worked out once
  const hx = Math.imul(X | 0, 374761393),
    hy = Math.imul(Y | 0, 668265263),
    a = stir(hx + hy),
    b = stir(hx + 374761393 + hy),
    c = stir(hx + hy + 668265263),
    d = stir(hx + 374761393 + hy + 668265263);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

// what a crater's outline and rays are at each bearing: worked out once round the circle, not again for every column
const ROUND = 720,
  outline = new Float32Array(ROUND + 1),
  rays = new Float32Array(ROUND + 1);

function bearings(s1) {
  for (let i = 0; i <= ROUND; i++) {
    const a = ((i % ROUND) / ROUND) * 2 * Math.PI,
      c = Math.cos(a),
      s = Math.sin(a);
    outline[i] = 1 + 0.13 * noise(c * 1.6 + s1, s * 1.6) + 0.055 * noise(c * 5 + s1, s * 5 + 9);
    rays[i] = 0.5 + 0.9 * smooth(-0.35, 0.6, noise(c * 6.5 + s1, s * 6.5 + 3) + 0.45 * noise(c * 17 + s1, s * 17));
  }
}

export function fbm(x, y, o = 5, g = 0.5) {
  let a = 1,
    t = 0,
    n = 0;
  for (let i = 0; i < o; i++) {
    t += a * noise(x, y);
    n += a;
    a *= g;
    const q = x * 1.62 + y * 1.18;
    y = y * 1.62 - x * 1.18 + 7.3;
    x = q + 3.1;
  }
  return t / n;
}

const edge = new Float32Array(NN); // nothing changes at the very rim, so the square never shows
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) edge[j * N + i] = smooth(2, 14, Math.min(i, j, N - 1 - i, N - 1 - j));

export class Cells {
  constructor() {
    for (const k of ['base', 'loose', 'orig', 'kind', 'burn', 'raw', 'h0']) this[k] = new Float32Array(NN);
    this.H = new Float32Array(NN * 2); // for the graphics card: how far the ground has moved, and where it is
    this.A = new Uint8Array(NN * 4); // tilt x and z, open sky, kind
    this.B = new Uint8Array(NN * 4); // depth, loose, burn, raw
    this.dirty = new Uint8Array(TN * TN);
    this.act = new Uint8Array(TN * TN);
    this.mod = new Uint8Array(TN * TN); // tiles where anything has ever happened
    this.jobs = [];
    this.falls = [];
    this.cur = this.flip = 0;
    this.strata = [0.55, 2.1, 3.6];
  }
  /** lay it over new ground. g: the planet's ground at (G + 1) x (G + 1) places, strata: how deep each layer lies.
      from(x, z, out): what an older square already did here, or false */
  lay(g, G, strata, from) {
    const { base, loose, orig, kind, burn, raw, h0 } = this,
      S = (N - 1) / G,
      o = {};
    this.strata = strata;
    this.jobs.length = 0;
    this.act.fill(0);
    this.mod.fill(0);
    this.dirty.fill(1);
    for (let j = 0; j < N; j++) {
      const v = Math.min(G - 1, (j / S) | 0),
        fv = j / S - v;
      for (let i = 0; i < N; i++) {
        const u = Math.min(G - 1, (i / S) | 0),
          fu = i / S - u,
          q = v * (G + 1) + u,
          k = j * N + i,
          y = (g[q] * (1 - fu) + g[q + 1] * fu) * (1 - fv) + (g[q + G + 1] * (1 - fu) + g[q + G + 2] * fu) * fv;
        h0[k] = base[k] = orig[k] = y;
        loose[k] = burn[k] = raw[k] = 0;
        kind[k] = 0.3;
        if (from && from(i * CELL - HALF, j * CELL - HALF, o)) {
          base[k] = y + o.base;
          loose[k] = o.loose;
          orig[k] = y + o.orig;
          kind[k] = o.kind;
          burn[k] = o.burn;
          raw[k] = o.raw;
        }
      }
    }
  }
  // ---- reading ----
  inside(x, z) {
    return x >= -HALF && z >= -HALF && x <= HALF && z <= HALF;
  }
  at(x, z, a) {
    let u = clamp((x + HALF) * INV, 0, N - 1.001),
      v = clamp((z + HALF) * INV, 0, N - 1.001);
    const i = u | 0,
      j = v | 0,
      k = j * N + i;
    u -= i;
    v -= j;
    const p = a[k] * (1 - u) + a[k + 1] * u,
      q = a[k + N] * (1 - u) + a[k + N + 1] * u;
    return p + (q - p) * v;
  }
  height(x, z) {
    return this.at(x, z, this.base) + this.at(x, z, this.loose);
  }
  /** how far the ground has moved from where the planet has it */
  moved(x, z) {
    return this.height(x, z) - this.at(x, z, this.h0);
  }
  depth(x, z) {
    return this.at(x, z, this.orig) - this.height(x, z);
  }
  normal(x, z, o) {
    const e = 0.35,
      a = this.height(x - e, z) - this.height(x + e, z),
      b = this.height(x, z - e) - this.height(x, z + e),
      l = 1 / Math.hypot(a, 2 * e, b);
    o.x = a * l;
    o.y = 2 * e * l;
    o.z = b * l;
    return o;
  }
  // ---- marking ----
  rect(x, z, r) {
    const f = v => clamp(v, 1, N - 2);
    return [
      f(Math.floor((x - r + HALF) * INV)),
      f(Math.floor((z - r + HALF) * INV)),
      f(Math.ceil((x + r + HALF) * INV)),
      f(Math.ceil((z + r + HALF) * INV)),
    ];
  }
  touch(i0, j0, i1, j1, act = 14) {
    const a = Math.max(0, (i0 - 8) >> 5),
      b = Math.max(0, (j0 - 8) >> 5),
      c = Math.min(TN - 1, (i1 + 8) >> 5),
      d = Math.min(TN - 1, (j1 + 8) >> 5);
    for (let y = b; y <= d; y++)
      for (let x = a; x <= c; x++) {
        const t = y * TN + x;
        this.dirty[t] = this.mod[t] = 1;
        if (this.act[t] < act) this.act[t] = act;
      }
  }
  /** take m off a column: loose dirt first, then solid ground */
  cut(k, m) {
    const l = this.loose[k];
    if (m <= l) {
      this.loose[k] = l - m;
      return;
    }
    this.loose[k] = 0;
    this.base[k] -= m - l;
    if (this.orig[k] - this.base[k] > 0.09) this.raw[k] = 1;
  }
  /** a clod lands and becomes part of the ground */
  drop(x, z, vol, kind) {
    if (!this.inside(x, z)) return;
    const r = clamp(Math.cbrt(vol) * 1.5, CELL * 1.1, 1.6),
      [i0, j0, i1, j1] = this.rect(x, z, r),
      H = vol / (r * r * 1.05);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const dx = i * CELL - HALF - x,
          dz = j * CELL - HALF - z,
          q = 1 - (dx * dx + dz * dz) / (r * r);
        if (q <= 0) continue;
        const k = j * N + i,
          d = H * q * edge[k],
          l = this.loose[k];
        this.loose[k] = l + d;
        this.kind[k] = (this.kind[k] * l + kind * d) / (l + d + 1e-6);
      }
    this.touch(i0, j0, i1, j1, 5);
  }
  // ---- changes that take time ----
  /** job: { i0, j0, i1, j1, dur, parts: [{ to: 'base' | 'orig' | 'loose' | 'cut', d: amounts, f: t => 0 to 1 }] } */
  runJobs(dt) {
    for (let q = this.jobs.length - 1; q >= 0; q--) {
      const J = this.jobs[q],
        t0 = J.t,
        t1 = (J.t += dt),
        W = J.i1 - J.i0 + 1;
      for (const p of J.parts) {
        const arr = p.to === 'cut' ? null : this[p.to],
          d = p.d,
          df = p.f(clamp(t1 / J.dur, 0, 1)) - p.f(clamp(t0 / J.dur, 0, 1));
        if (df === 0) continue;
        for (let j = J.j0; j <= J.j1; j++)
          for (let i = J.i0, k = j * N + i, m = (j - J.j0) * W; i <= J.i1; i++, k++, m++) {
            const v = d[m];
            if (v === 0) continue;
            if (arr) arr[k] += v * df;
            else this.cut(k, v * df);
          }
      }
      const live = t1 < J.dur;
      this.touch(J.i0, J.j0, J.i1, J.j1, live ? 2 : 22);
      if (live) continue;
      for (let j = J.j0; j <= J.j1; j++) for (let k = j * N + J.i0; k <= j * N + J.i1; k++) if (this.loose[k] < 0) this.loose[k] = 0;
      this.jobs.splice(q, 1);
    }
  }
  /** a bowl cut out, its rim pushed up and turned outward, broken dirt thrown over it in rays */
  crater(x, z, R, D, o = {}) {
    const E = R * 2.7,
      [i0, j0, i1, j1] = this.rect(x, z, E),
      W = i1 - i0 + 1,
      n = W * (j1 - j0 + 1),
      cut = new Float32Array(n),
      up = new Float32Array(n),
      lo = new Float32Array(n),
      dome = new Float32Array(n),
      hr = D * (o.rim ?? 0.46),
      s1 = hash(x * 91, z * 37) * 99,
      rock = smooth(this.strata[1], this.strata[2] + 2, D + Math.max(0, this.depth(x, z)));
    bearings(s1);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * N + i,
          m = (j - j0) * W + i - i0,
          px = i * CELL - HALF,
          pz = j * CELL - HALF,
          dx = px - x,
          dz = pz - z,
          r = Math.hypot(dx, dz);
        if (r > E) continue;
        const e = edge[k],
          bear = (Math.atan2(dz, dx) / (2 * Math.PI) + (dz < 0 ? 1 : 0)) * ROUND,
          bi = Math.min(ROUND - 1, bear | 0),
          bf = bear - bi,
          wob = outline[bi] + (outline[bi + 1] - outline[bi]) * bf,
          q = r / (R * wob),
          fq = 1.1 / Math.sqrt(R * 0.22),
          lump = fbm(px * fq + s1, pz * fq, 4, 0.6),
          fine = noise(px * 2.6 + s1, pz * 2.6);
        let c = 0;
        if (q < 1) c = D * Math.pow(1 - q * q, 0.82) * (1 + 0.22 * lump) + 0.05 * fine;
        const ray = rays[bi] + (rays[bi + 1] - rays[bi]) * bf,
          rm = q < 1.06 ? smooth(0.7, 1.06, q) : Math.pow(1.06 / q, 3.3),
          fade = 1 - smooth(2, 2.7, q);
        cut[m] = Math.max(0, c) * e;
        up[m] = hr * 0.5 * rm * fade * (1 + 0.5 * lump) * e;
        lo[m] = Math.max(0, hr * 0.62 * rm * fade * (q > 1.1 ? ray : 1) * (1 + 0.85 * lump + 0.35 * fine)) * e;
        dome[m] = D * 0.3 * Math.pow(Math.max(0, 1 - q / 1.25), 1.2) * (1 + 0.5 * lump) * e;
        const g = q < 1.12 + 0.1 * lump ? smooth(0.95, 1.25, q) : 1 - 0.6 * ray * smooth(2.4, 1.1, q);
        this.raw[k] = 1 - (1 - this.raw[k]) * g;
        const b = (o.burn ?? 1) * (1 - smooth(0.25, 1.75 + 0.5 * lump, q)) * (0.75 + 0.5 * lump);
        if (b > this.burn[k]) this.burn[k] = clamp(b, 0, 1);
        this.kind[k] = mix(this.kind[k], clamp(rock * (1.15 - q * 0.32) + 0.25 * lump, 0, 1), 0.85);
      }
    const ease = t => 1 - Math.pow(1 - t, 3),
      late = t => {
        t = clamp((t - 0.12) / 0.88, 0, 1);
        return 1 - (1 - t) * (1 - t);
      },
      hump = t => (t < 0.16 ? Math.sin((t / 0.16) * 1.5708) : Math.max(0, 1 - (t - 0.16) / 0.2));
    this.jobs.push({
      i0,
      j0,
      i1,
      j1,
      t: 0,
      dur: 0.28 + 0.035 * R,
      parts: [
        { to: 'base', d: dome, f: hump },
        { to: 'orig', d: dome, f: hump },
        { to: 'cut', d: cut, f: t => ease(clamp((t - 0.06) / 0.94, 0, 1)) },
        { to: 'base', d: up, f: ease },
        { to: 'orig', d: up, f: ease },
        { to: 'loose', d: lo, f: late },
      ],
    });
  }
  // ---- sliding: loose dirt past about 34 degrees, soil past 57, rock past 78 ----
  slump(budget) {
    const { base, loose, orig, kind, act, dirty } = this,
      st = this.strata,
      tl = CELL * 0.68,
      ts = CELL * 1.55,
      tr = CELL * 4.4,
      F = (this.flip ^= 1);
    this.falls.length = 0;
    let left = budget;
    for (let q = 0; q < TN * TN && left > 0; q++) {
      const t = (this.cur + q) % (TN * TN);
      if (!act[t]) continue;
      act[t]--;
      left -= TILE * TILE;
      const tx = t % TN,
        ty = (t / TN) | 0,
        i0 = Math.max(4, tx * TILE),
        i1 = Math.min(N - 6, tx * TILE + TILE - 1),
        j0 = Math.max(4, ty * TILE),
        j1 = Math.min(N - 6, ty * TILE + TILE - 1);
      let moved = 0,
        best = 0,
        bi = 0;
      for (let jj = j0; jj <= j1; jj++) {
        const j = F ? jj : j1 + j0 - jj;
        for (let ii = i0; ii <= i1; ii++) {
          const k = j * N + (F ? ii : i1 + i0 - ii);
          for (let n = 0; n < 4; n++) {
            const k2 = n === 0 ? k + 1 : n === 1 ? k + N : n === 2 ? k + N + 1 : k + N - 1,
              di = n > 1 ? 1.4142 : 1,
              dh = base[k] + loose[k] - base[k2] - loose[k2],
              ad = dh < 0 ? -dh : dh;
            if (ad < tl * di) continue;
            const hi = dh > 0 ? k : k2,
              lw = dh > 0 ? k2 : k,
              L = loose[hi];
            let m = 0,
              kd = kind[hi];
            if (L > 0.004) {
              m = Math.min(L, (ad - tl * di) * (n > 1 ? 0.13 : 0.21));
              loose[hi] = L - m;
            } else {
              const dp = orig[hi] - base[hi];
              if (dp < 0.05 && this.raw[hi] < 0.5) continue; // whole ground stands as steep as the planet made it
              const lim = (dp > st[2] ? tr : dp > st[1] ? mix(ts, tr, 0.35) : ts) * di;
              if (ad <= lim) continue;
              m = (ad - lim) * (n > 1 ? 0.1 : 0.16);
              base[hi] -= m;
              kd = clamp(dp / (st[2] + 1.5), 0.1, 1);
              if (dp > 0.2) this.raw[hi] = 1;
            }
            const b = loose[lw];
            kind[lw] = (kind[lw] * b + kd * m) / (b + m + 1e-6);
            loose[lw] = b + m;
            moved += m;
            if (m > best) {
              best = m;
              bi = lw;
            }
          }
        }
      }
      if (moved > 0.06) {
        dirty[t] = 1;
        const v = moved > 0.6 ? 10 : 4;
        act[t] = Math.max(act[t], v);
        if (tx) this.wake(t - 1, v);
        if (tx < TN - 1) this.wake(t + 1, v);
        if (ty) this.wake(t - TN, v);
        if (ty < TN - 1) this.wake(t + TN, v);
        if (moved > 1.2) this.falls.push({ x: (bi % N) * CELL - HALF, z: ((bi / N) | 0) * CELL - HALF, m: moved });
      }
      if (left <= 0) {
        this.cur = (t + 1) % (TN * TN);
        break;
      }
    }
  }
  wake(t, v) {
    this.dirty[t] = this.mod[t] = 1;
    if (this.act[t] < v - 2) this.act[t] = v - 2;
  }
  get busy() {
    return this.jobs.length > 0 || this.act.some(v => v);
  }
  // ---- for the graphics card ----
  derive(t) {
    const { H, A, B, base, loose, orig, kind, burn, raw } = this,
      tx = t % TN,
      ty = (t / TN) | 0,
      i0 = tx * TILE,
      j0 = ty * TILE,
      i1 = tx === TN - 1 ? N - 1 : i0 + TILE - 1,
      j1 = ty === TN - 1 ? N - 1 : j0 + TILE - 1,
      s = INV * 0.5,
      h = (i, j) => H[(clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)) * 2];
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * N + i,
          o = k * 4,
          y = H[k * 2];
        let nx, nz, c1, c2;
        if (i >= 8 && j >= 8 && i < N - 8 && j < N - 8) {
          // away from the rim every neighbour is there: no need to ask
          const q = k * 2;
          nx = (H[q - 2] - H[q + 2]) * s;
          nz = (H[q - 2 * N] - H[q + 2 * N]) * s;
          c1 = (H[q - 6] + H[q + 6] + H[q - 6 * N] + H[q + 6 * N]) * 0.25 - y;
          c2 = (H[q - 16] + H[q + 16] + H[q - 16 * N] + H[q + 16 * N]) * 0.25 - y;
        } else {
          nx = (h(i - 1, j) - h(i + 1, j)) * s;
          nz = (h(i, j - 1) - h(i, j + 1)) * s;
          c1 = (h(i - 3, j) + h(i + 3, j) + h(i, j - 3) + h(i, j + 3)) * 0.25 - y;
          c2 = (h(i - 8, j) + h(i + 8, j) + h(i, j - 8) + h(i, j + 8)) * 0.25 - y;
        }
        const l = 1 / Math.sqrt(1 + nx * nx + nz * nz),
          ao = 1 - (c1 > 0 ? c1 * 0.55 : c1 * 0.12) - (c2 > 0 ? c2 * 0.17 : c2 * 0.02);
        A[o] = 128.5 + nx * l * 127; // 128: level, to the bit
        A[o + 1] = 128.5 + nz * l * 127;
        A[o + 2] = (ao < 0.22 ? 0.22 : ao > 1.1 ? 1.1 : ao) * 231;
        A[o + 3] = kind[k] * 255;
        const d = orig[k] - base[k],
          lo = loose[k];
        B[o] = d > 0 ? Math.sqrt(d > 16 ? 1 : d * 0.0625) * 255 : 0;
        B[o + 1] = lo > 0 ? Math.sqrt(lo > 1.2 ? 1 : lo / 1.2) * 255 : 0;
        B[o + 2] = burn[k] * 255;
        B[o + 3] = raw[k] * 255;
      }
  }
  /** work out every tile that changed, and hand each over: put(x, y, w, h) in cells */
  flush(put) {
    const { dirty, H, base, loose, h0 } = this,
      tile = t => {
        const i0 = (t % TN) * TILE,
          j0 = ((t / TN) | 0) * TILE;
        return [i0, j0, TILE + (t % TN === TN - 1 ? 1 : 0), TILE + (((t / TN) | 0) === TN - 1 ? 1 : 0)];
      };
    let any = false;
    for (let t = 0; t < TN * TN; t++)
      if (dirty[t]) {
        any = true;
        const [i0, j0, w, h] = tile(t);
        for (let j = j0; j < j0 + h; j++)
          for (let i = i0, k = j * N + i0; i < i0 + w; i++, k++) {
            const y = base[k] + loose[k];
            H[k * 2] = y - h0[k];
            H[k * 2 + 1] = y;
          }
      }
    if (!any) return false;
    for (let t = 0; t < TN * TN; t++)
      if (dirty[t]) {
        this.derive(t);
        put(...tile(t));
        dirty[t] = 0;
      }
    return true;
  }
}
