/* What running water does to a hillside, worked out for one spot at a time, so that the page and the worker can both
   ask for any point in any order: gullies that run straight down the slope, smaller ones down the sides of those, and
   so on, with sharp spurs between them. (After the idea of Clay John and Rune Skovbo Johansen: stripes laid across the
   slope, each finer set turned by the slope the coarser ones have made.) landform.js puts it on the Earth's heights,
   height.js on those of other worlds. No graphics library in here. Lengths km. */
import { R, clamp } from '../engine/num.js';

const TAU = Math.PI * 2,
  s3 = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

// sines are most of the work: a table is quick and fine enough
const NS = 2048,
  SIN = new Float32Array(NS + NS / 4 + 1);
for (let i = 0; i < SIN.length; i++) SIN[i] = Math.sin((i / NS) * TAU);

const mix = h => {
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};

// the twelve ways to the middles of a cube's edges
const GX = [1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 1, 0, -1, 0],
  GY = [1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1],
  GZ = [0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1, 0, 1, 0, -1];

/** smooth noise, about -1..1, and which way it rises (N.x, y, z, for a step of one) */
export const N = { v: 0, x: 0, y: 0, z: 0 };

export function noise(x, y, z) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z),
    a = x - ix,
    b = y - iy,
    c = z - iz,
    u = a * a * a * (a * (a * 6 - 15) + 10),
    v = b * b * b * (b * (b * 6 - 15) + 10),
    w = c * c * c * (c * (c * 6 - 15) + 10),
    du = 30 * a * a * (a * (a - 2) + 1),
    dv = 30 * b * b * (b * (b - 2) + 1),
    dw = 30 * c * c * (c * (c - 2) + 1);
  // the eight corners of the cell; what they share is worked out once
  const X = Math.imul(ix, 374761393),
    X1 = (X + 374761393) | 0,
    Y = Math.imul(iy, 668265263),
    Y1 = (Y + 668265263) | 0,
    Z = Math.imul(iz, 2147483647),
    Z1 = (Z + 2147483647) | 0;
  let s = 0,
    sx = 0,
    sy = 0,
    sz = 0;
  for (let k = 0; k < 4; k++) {
    const j = k & 1,
      l = k >> 1,
      YZ = (j ? Y1 : Y) ^ (l ? Z1 : Z),
      wv = j ? v : 1 - v,
      ww = l ? w : 1 - w,
      ey = j ? dv : -dv,
      ez = l ? dw : -dw,
      bj = b - j,
      cl = c - l;
    let g = mix(X ^ YZ) & 15,
      gx = GX[g],
      gy = GY[g],
      gz = GZ[g],
      d = gx * a + gy * bj + gz * cl,
      wu = 1 - u,
      W = wu * wv * ww;
    s += W * d;
    sx += W * gx + -du * wv * ww * d;
    sy += W * gy + ey * wu * ww * d;
    sz += W * gz + ez * wu * wv * d;
    g = mix(X1 ^ YZ) & 15;
    gx = GX[g];
    gy = GY[g];
    gz = GZ[g];
    d = gx * (a - 1) + gy * bj + gz * cl;
    wu = u;
    W = wu * wv * ww;
    s += W * d;
    sx += W * gx + du * wv * ww * d;
    sy += W * gy + ey * wu * ww * d;
    sz += W * gz + ez * wu * wv * d;
  }
  N.x = sx * 1.5;
  N.y = sy * 1.5;
  N.z = sz * 1.5;
  return (N.v = s * 1.5);
}

/** the slope so far, km a km, as a vector along the ground; the callers fill it in, gullies() goes on with it */
export const G = { x: 0, y: 0, z: 0 };

/** the height gullies add at a place on the unit sphere. from: how broad the widest are, km. cell: how fine the mesh
    is.
    k: how deep they are cut, about 1. sharp: 0 rounded, 1 sharp spurs. steep: a slope on which they are fully there */
export function gullies(x, y, z, cell, from, k, sharp, steep) {
  let h = 0;
  for (let o = 0, wl = from; o < 9 && wl > cell * 2.4; o++, wl *= 0.47) {
    const g = Math.sqrt(G.x * G.x + G.y * G.y + G.z * G.z);
    if (g < steep * 0.06) return h;
    // across the slope
    let tx = (y * G.z - z * G.y) / g,
      ty = (z * G.x - x * G.z) / g,
      tz = (x * G.y - y * G.x) / g;
    const f = R / wl,
      px = x * f + o * 5.13,
      py = y * f - o * 3.71,
      pz = z * f + o * 1.37,
      ix = Math.floor(px),
      iy = Math.floor(py),
      iz = Math.floor(pz),
      a = px - ix,
      b = py - iy,
      c = pz - iz,
      u = a * a * (3 - 2 * a),
      v = b * b * (3 - 2 * b),
      w = c * c * (3 - 2 * c);
    const X = Math.imul(ix, 374761393),
      X1 = (X + 374761393) | 0,
      Y = Math.imul(iy, 668265263),
      Y1 = (Y + 668265263) | 0,
      Z = Math.imul(iz, 2147483647),
      Z1 = (Z + 2147483647) | 0,
      u0 = 1 - u,
      ax = a * tx,
      ax1 = (a - 1) * tx;
    let C = 0,
      S = 0;
    for (let q = 0; q < 4; q++) {
      const j = q & 1,
        l = q >> 1,
        wv = j ? v : 1 - v,
        ww = l ? w : 1 - w,
        YZ = (j ? Y1 : Y) ^ (l ? Z1 : Z),
        by = (b - j) * ty,
        cz = (c - l) * tz;
      let W = u0 * wv * ww;
      if (W >= 0.002) {
        const e = (ax + by + cz) * 0.92 + mix(X ^ YZ) / 4294967296,
          n = ((e - Math.floor(e)) * NS) | 0;
        S += W * SIN[n];
        C += W * SIN[n + NS / 4];
      }
      W = u * wv * ww;
      if (W >= 0.002) {
        const e = (ax1 + by + cz) * 0.92 + mix(X1 ^ YZ) / 4294967296,
          n = ((e - Math.floor(e)) * NS) | 0;
        S += W * SIN[n];
        C += W * SIN[n + NS / 4];
      }
    }
    const m = Math.sqrt(C * C + S * S),
      r = 1 / Math.max(m, 0.22);
    C *= r;
    S *= r;
    // cos has round tops and round floors: drawn towards a sharp top, as spurs have
    const up = 1 - Math.sqrt(Math.max(0, (1 - C) * 0.5 + 0.0004)) * 2,
      shape = C + (up - C) * sharp,
      on = s3(steep * 0.06, steep, g) * s3(2.4, 4.5, wl / cell),
      amp = wl * k * 0.085 * (g / (1 + 0.75 * g)) * on,
      d = (-S * amp * (TAU * 0.92)) / wl;
    h += (shape - 0.25 * sharp) * amp;
    G.x += tx * d;
    G.y += ty * d;
    G.z += tz * d;
  }
  return h;
}

/** mountains for a place the map says is this rough (sd: spread of its heights, km, as drawn): long crests with
    shoulders, the first few sizes of them. Adds their slope to G */
export function crests(x, y, z, cell, sd, wild) {
  let h = 0;
  for (let o = 0, wl = 19, amp = sd * 1.35 + 0.2 * s3(0.02, 0.16, sd); o < 4 && wl > cell * 2.4; o++, wl *= 0.45, amp *= o ? 0.42 : 0.6) {
    const f = R / wl,
      n = noise(x * f + 7.3 + o * 3.1, y * f - 2.9 + o * 1.7, z * f + 4.6 - o * 2.3),
      q = Math.sqrt(n * n + 0.004), // the crest, rounded off by a little
      s = n / q,
      up = 0.42 - q * 1.35,
      k = wild * (o < 2 ? 1 : 0.45); // smooth hills where it is gentle, crests where it is wild
    h += amp * (up * k + n * 0.8 * (1 - k));
    const d = (amp * (-1.35 * s * k + 0.8 * (1 - k))) / wl;
    G.x += N.x * d;
    G.y += N.y * d;
    G.z += N.z * d;
  }
  // only along the ground
  const r = G.x * x + G.y * y + G.z * z;
  G.x -= r * x;
  G.y -= r * y;
  G.z -= r * z;
  return h;
}
