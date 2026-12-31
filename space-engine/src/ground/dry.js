/* The ground of the worlds without an ocean, from the map's heights down to the last boulder field: what shaped each of
   them, added in the order it happened. Used by height.js, on the page and in the worker alike (no graphics library).
     moon     (Moon) craters of every size and age, rounded mountains, winding rilles in the plains
     mercury  the same, and long cliffs from when the planet shrank
     mars     canyon walls with spurs and gullies, beds of rock standing out as steps, fields of dunes, worn craters
     venus    plains with wrinkles in them, crumpled highlands, flat round domes, swarms of small volcanoes
     ice      (Ceres) soft craters and round hills
     exo      worlds of other suns: mountains and valleys cut by water
   Up to v111 all of them had round bowls and soft noise alone: localStorage space-engine-relief = old.
   Lengths are the world's own km (its radius is 6371 of them); T turns true km into those. */
import { R, HEIGHT_EXAG, clamp } from '../engine/num.js';
import { crests, gullies, noise, G } from './erode.js';
import { at as fire } from './volcanoes.js';

const s3 = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function makeDry(kind, { raw, s, lo, span, pits, deep, vnoise, hash3, volc }) {
  const T = 1 / s,
    K = (HEIGHT_EXAG * T * span * 255) / 65535,
    L = lo * HEIGHT_EXAG * T,
    // how far apart the map's own points are, to feel its slope over
    st = 7 * T;
  const N = (x, y, z, wl, o) => vnoise((x * R) / wl + o, (y * R) / wl - o * 1.7, (z * R) / wl + o * 0.6);

  /** craters. share: of the places where there could be one that have none. fresh: how sharp they are, 0..1 */
  function craters(x, y, z, cell, share, fresh, from = 0) {
    let h = 0;
    for (let wl = 210 * (from ? 0.71 : 1), i = from; i < 12 + from && wl > cell * 3.2; i++, wl *= 0.5) {
      const f = R / wl,
        ox = i * 17.3 + 5,
        px = x * f + ox,
        py = y * f - ox,
        pz = z * f + ox * 2,
        ix = Math.floor(px),
        iy = Math.floor(py),
        iz = Math.floor(pz),
        q = hash3(ix, iy, iz);
      if (q < share) continue;
      const v = hash3(iy, iz, ix),
        rr = 0.09 + 0.17 * v * v, // many small ones, few large
        m = 1 - 2 * rr * 1.92,
        ex = px - (ix + 0.5 + (hash3(iz, ix, iy) - 0.5) * m),
        ey = py - (iy + 0.5 + (hash3(ix + 9, iy, iz) - 0.5) * m),
        ez = pz - (iz + 0.5 + (hash3(ix, iy + 9, iz) - 0.5) * m);
      let t = Math.sqrt(ex * ex + ey * ey + ez * ez) / rr;
      if (t > 1.9) continue;
      const D = (2 * wl * rr) / T, // across, true km
        big = s3(9, 45, D),
        age = 0.25 + 0.75 * Math.pow((q - share) / (1 - share), 1.4), // most are old and worn
        a = age * fresh,
        dep = (D < 12 ? D * 0.19 : 2.28 * Math.pow(D / 12, 0.36)) * T * (0.35 + 0.65 * age) * deep,
        rag = vnoise((ex / rr) * 2.3 + q * 90, (ey / rr) * 2.3, (ez / rr) * 2.3) - 0.5;
      t *= 1 + 0.16 * rag;
      const rim = 0.2 * dep * (0.35 + 0.65 * a);
      if (t < 1) {
        const bowl = t * t * (1.12 - 0.12 * t * t) - 1,
          wall = s3(0.5, 1, t);
        // a large one has a flat floor, walls that have slid down in steps, and a peak in the middle
        let c = wall - 1;
        if (big > 0) {
          const k = wall * 3.6,
            j = Math.floor(k),
            u = k - j;
          c += a * 0.13 * (s3(0.55, 1, u) - u);
          const p = t / (0.1 + 0.05 * v);
          if (p < 1.6) c += (0.42 + 0.7 * rag) * Math.max(0, 1 - p / 1.6) ** 1.5 * a;
        }
        h += dep * (bowl + (c - bowl) * big) + rim * s3(0.72, 1, t);
      } else {
        const u = (1.9 - t) / 0.9;
        h += rim * Math.pow(t, -3.4) * u * (1 + 1.5 * a * rag * (t - 1) * 3);
      }
    }
    return h;
  }

  /** long ridges across the wind, gentle on one side and steep on the other */
  function dunes(x, y, z, wl, tall, cell) {
    if (wl < cell * 4) return tall * 0.3;
    const a = N(x, y, z, wl * 3.4, 1.1),
      t = ((x * 0.34 + y * 0.52 + z * 0.78) * R) / wl + a * 2.7,
      q = t - Math.floor(t),
      f = q < 0.72 ? q / 0.72 : (1 - q) / 0.28;
    return tall * f * f * (3 - 2 * f) * 1.5 * s3(0.32, 0.75, N(x, y, z, wl * 3.6, 2.9));
  }
  /** beds of rock of unlike hardness: a slope becomes a flight of steps */
  function beds(h, x, y, z, thick, k) {
    const q = h / thick + 0.4 * noise(x * 900, y * 900, z * 900),
      t = q - Math.floor(q),
      c = t < 0.62 ? t * 0.4 : 0.248 + (t - 0.62) * 1.979;
    return (c - t) * thick * k;
  }
  /** a round thing in some of the squares of a grid: how far it is to its middle, against its radius; 9 if there is
      none */
  const one = { t: 9, q: 0, r: 0 };
  function round(x, y, z, wl, o, share, r0, r1) {
    const px = (x * R) / wl + o,
      py = (y * R) / wl - o,
      pz = (z * R) / wl + o * 2,
      ix = Math.floor(px),
      iy = Math.floor(py),
      iz = Math.floor(pz),
      q = hash3(ix, iy, iz);
    one.t = 9;
    if (q < share) return one;
    const r = r0 + (r1 - r0) * hash3(iy, iz, ix),
      m = 1 - 2 * r * 1.3,
      ex = px - (ix + 0.5 + (hash3(iz, ix, iy) - 0.5) * m),
      ey = py - (iy + 0.5 + (hash3(ix + 9, iy, iz) - 0.5) * m),
      ez = pz - (iz + 0.5 + (hash3(ix, iy + 9, iz) - 0.5) * m);
    one.t = Math.sqrt(ex * ex + ey * ey + ez * ez) / r;
    one.q = (q - share) / (1 - share);
    one.r = r * wl;
    return one;
  }

  let plain = 0; // what the map has at the place asked for last
  return function (x, y, z, cell, lo_, la) {
    let h = ground(x, y, z, cell, lo_, la);
    fire.v = null;
    if (!volc.list.length) return h;
    const km = volc.cone(x, y, z, lo_, la, plain, G, noise);
    if (!fire.v) return h;
    // the flank of a volcano: lava on lava, and what has run down it has cut into it
    const own = 1 - s3(0, 0.22, fire.f);
    h = km + (h - plain) * own;
    if (own < 1)
      h +=
        (1 - own) *
        (crests(x, y, z, cell, 0.04, 0.1) +
          gullies(x, y, z, cell, 5.6, 1.15, 0.25, 0.03) +
          (cell < 0.4 ? 0.03 * (N(x, y, z, 0.7, 7) - 0.5) : 0));
    return volc.crater(h, noise, x, y, z);
  };
  function ground(x, y, z, cell, lo_, la) {
    const at = (a, b) => raw(x, y, z, a, b) * K + L,
      map = at(lo_, la),
      c = Math.max(0.06, Math.cos(la)),
      e = st / R,
      ge = (at(lo_ + e / c, la) - at(lo_ - e / c, la)) / (2 * st),
      gn = (at(lo_, Math.min(la + e, 1.5707)) - at(lo_, Math.max(la - e, -1.5707))) / (2 * st),
      cl = Math.cos(lo_),
      sl = Math.sin(lo_),
      steep = Math.sqrt(ge * ge + gn * gn),
      flat = 1 - s3(0.03, 0.12, steep);
    G.x = -sl * ge - Math.sin(la) * cl * gn;
    G.y = cl * ge - Math.sin(la) * sl * gn;
    G.z = Math.cos(la) * gn;
    let h = map;
    plain = map;

    if (kind === 'mars') {
      const wild = s3(0.05, 0.3, steep);
      h += craters(x, y, z, cell, pits, 0.55);
      if (steep > 0.012) {
        h += crests(x, y, z, cell, 0.34 * wild + 0.02, wild * 0.8);
        h += gullies(x, y, z, cell, 9, 1.25, 0.4 + 0.45 * wild, 0.03 + 0.16 * wild);
        if (cell < 0.6) h += beds(h, x, y, z, 0.42 + 0.16 * N(x, y, z, 40, 3), clamp(wild * 2 - 0.45, 0, 1));
      }
      // mesas: old plains that have gone but for some islands of hard rock
      const m = N(x, y, z, 230, 8.2),
        me = s3(0.62, 0.72, m) * flat;
      if (me > 0) {
        const n = N(x, y, z, 21, 4.4) * 0.6 + N(x, y, z, 8.3, 2.2) * 0.28 + (cell < 1 ? N(x, y, z, 2.7, 6.6) * 0.12 : 0.06);
        h += me * (1.15 * s3(0.52, 0.56, n) + 0.22 * s3(0.4, 0.52, n) - 0.55);
      }
      const d = flat * s3(0.6, 0.74, N(x, y, z, 130, 5.7) * 0.75 + N(x, y, z, 31, 2.4) * 0.25) * (1 - me);
      if (d > 0.01) h += d * (dunes(x, y, z, 1.7, 0.13, cell) + dunes(z, x, y, 0.31, 0.017, cell));
      // low wrinkles in the plains, and stones
      h += 0.05 * flat * Math.exp(-(((N(x, y, z, 34, 1.4) - 0.5) / 0.03) ** 2));
      if (cell < 0.25) h += 0.02 * (N(x, y, z, 0.62, 7) - 0.5) + (cell < 0.08 ? 0.007 * (N(x, y, z, 0.19, 3) - 0.5) : 0);
      return h;
    }
    if (kind === 'venus') {
      const high = s3(3.2, 7, map + 2 * (N(x, y, z, 300, 6.1) - 0.5)),
        n = N(x, y, z, 52, 2.6),
        n2 = N(z, x, y, 27, 5.2);
      h += craters(x, y, z, cell, pits, 0.95);
      // wrinkles: long low folds, all much the same height
      h += (1 - high) * (0.11 * Math.exp(-(((n - 0.5) / 0.022) ** 2)) + 0.06 * Math.exp(-(((n2 - 0.5) / 0.03) ** 2)));
      // the highlands: crumpled one way, then across it
      if (high > 0) {
        // along two ways that wander over the globe
        const w1 = (N(x, y, z, 95, 3.9) - 0.5) * 60,
          w2 = (N(x, y, z, 80, 7.1) - 0.5) * 60,
          a1 = (x * 0.62 + y * 0.57 - z * 0.54) * R + w1,
          a2 = (x * -0.18 + y * 0.77 + z * 0.61) * R + w2,
          a3 = (x * 0.76 - y * 0.28 + z * 0.58) * R + w1 - w2,
          f = (wl, a, b, o) => 1 - Math.min(1, Math.abs(noise((a1 * a) / wl + o, (a2 * b) / wl - o, (a3 * 0.6) / wl + o)) * 1.7);
        let r = f(17, 0.3, 1.3, 3.1) ** 2 * 0.8 + f(12, 1.4, 0.3, 8.4) ** 2 * 0.55;
        if (cell < 1.6) r += f(4.4, 0.4, 1.2, 1.9) ** 2 * 0.26 + f(3.3, 1.3, 0.4, 6.2) ** 2 * 0.2;
        h += high * (r - 0.45) * 1.25;
      }
      // domes like pancakes: thick lava that came up once and stood
      let o = round(x, y, z, 74, 3.7, 0.72, 0.1, 0.2);
      if (o.t < 1.25) {
        const t = o.t * (1 + 0.06 * (N(x, y, z, 5, 2) - 0.5));
        h += 0.95 * (1 - s3(0.8, 1.02, t)) * (0.7 + 0.5 * o.q) - 0.1 * s3(0.5, 0, t) - 0.07 * Math.exp(-(((t - 1.08) / 0.05) ** 2));
      }
      // small shields, by the hundred, each with its pit
      for (let i = 0, wl = 17; i < 2 && wl > cell * 5; i++, wl *= 0.42) {
        o = round(x, y, z, wl, 9.1 + i * 4, 0.45 + 0.35 * high, 0.14, 0.3);
        if (o.t < 1.2) h += o.r * (0.16 * (1 - s3(0, 1.1, o.t)) - 0.13 * s3(0.2, 0.08, o.t));
      }
      if (cell < 0.4) {
        // the edges of old flows of lava, one over the other
        const q = N(x, y, z, 7.3, 1.2) * 5 + N(x, y, z, 1.9, 4.1) * 1.3,
          t = q - Math.floor(q);
        h += 0.035 * (s3(0, 0.08, t) - t);
        h += 0.012 * (N(x, y, z, 0.33, 2.7) - 0.5);
      }
      return h;
    }
    if (kind === 'exo') {
      const sd = 0.1 + 0.5 * s3(0.01, 0.12, steep) + 0.25 * s3(0.45, 0.75, N(x, y, z, 260, 3.3)),
        wild = s3(0.2, 0.6, sd);
      h += craters(x, y, z, cell, Math.max(pits, 0.86), 0.6);
      h += crests(x, y, z, cell, sd * 1.2, wild);
      h += gullies(x, y, z, cell, 7, 1.15, 0.35 + 0.5 * wild, 0.02 + 0.15 * wild);
      if (cell < 0.25) h += 0.02 * (N(x, y, z, 0.62, 7) - 0.5);
      return h;
    }
    // the grey worlds
    const ice = kind === 'ice',
      rough = s3(0.03, 0.2, steep);
    h +=
      craters(x, y, z, cell, pits, ice ? 0.45 : 0.9) +
      craters(z, x, y, cell, pits + 0.05, ice ? 0.4 : 0.7, 5) +
      craters(y, z, x, cell, pits + 0.15, 0.5, 9) * (cell < 4 ? 1 : 0);
    h += (0.1 + 0.55 * rough) * (N(x, y, z, 24, 3.7) - 0.5) + (0.06 + 0.3 * rough) * (N(x, y, z, 10, 9.1) - 0.5);
    if (cell < 1.4) h += (0.05 + 0.2 * rough) * (N(x, y, z, 4.1, 5.3) - 0.5) + (0.02 + 0.09 * rough) * (N(x, y, z, 1.7, 2.1) - 0.5);
    if (cell < 0.25) h += (0.012 + 0.03 * rough) * (N(x, y, z, 0.6, 8.8) - 0.5) + (cell < 0.08 ? 0.008 * (N(x, y, z, 0.2, 4.6) - 0.5) : 0);
    if (kind === 'mercury') {
      // cliffs that run for hundreds of km: the planet cooled and shrank, and its crust was pushed over itself
      const q = N(x, y, z, 520, 7.7) * 5 + N(x, y, z, 90, 1.3) * 0.7,
        t = q - Math.floor(q);
      h += 1.5 * (s3(0, 0.035, t) - t) * (0.4 + 0.6 * flat);
    } else if (kind === 'moon' && flat > 0) {
      // rilles: where lava once ran
      const n = N(x, y, z, 120, 4.9) + 0.16 * (N(x, y, z, 13, 2.3) - 0.5),
        d = (n - 0.5) / 0.0075;
      if (Math.abs(d) < 3) h -= 0.42 * flat * s3(0.5, 0.62, N(x, y, z, 310, 1.7)) * Math.exp(-d * d);
    }
    return h;
  }
}
