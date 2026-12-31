/* The terrain generator: the shapes of the land that no map is fine enough to have. height.js asks it, on the page and
   in the worker alike, so there is no graphics library in here and nothing that is not the same twice.
   It starts from how far a place is from the shore (assets/earth_coast2.webp, made by tools/make_coast.py from the true
   coast lines; New York's from its photo) and builds
     the shore line itself, broken up into bays and points down to a few tens of metres
     beaches with a face, a berm and dunes behind them, or cliffs, and quays along the rivers of New York
     the sea floor: the curve a beach takes under water (Dean's), a sand bar with gaps in it, then the shelf
     streams cut into the hills, dunes in the deserts, a gentle roll on the plains
   The curves under water and the bar are the ones of the Shoreline Systems app; everything is some three times life
   size, as the ship is large and is seen from far behind. Lengths are km. */
import { R, HEIGHT_EXAG, clamp } from '../engine/num.js';
import * as Volc from './volcanoes.js';
import { makeRivers, REACH } from './rivers.js';

const s3 = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  lerp = (a, b, t) => a + (b - a) * t;

const FAR = 40, // how far from the shore the map goes
  CITY = { lo: -1.2908448330057671, w: 0.008436894333371027, m: 0.7792622402459056, h: 0.007669903939428124, far: 2.5 },
  OCEAN = 0.7087; // New York: south of this it is the open sea and its beaches, north of it harbour and rivers
const table = far => Float32Array.from({ length: 256 }, (_, v) => Math.sign(v - 128) * ((v - 128) / 127) ** 2 * far);

export function makeLand(vnoise) {
  const T = table(FAR),
    TC = table(CITY.far);
  let M = null, // { E, w, h }: distance to the shore (high byte) and how sandy the land is (low byte)
    C = null; // New York's
  const at = { km: FAR, rock: 0, city: 0, sand: 0 }; // what the last call of shore() found
  const Rivers = makeRivers(vnoise);
  function look(px, w, h, t, u, v, wrap, sh = 0) {
    const x = wrap ? u * w - 0.5 : clamp(u * w - 0.5, 0, w - 1.001),
      y = clamp(v * h - 0.5, 0, h - 1.001),
      ix = Math.floor(x),
      iy = Math.floor(y),
      tx = x - ix,
      ty = y - iy,
      a = ((ix % w) + w) % w,
      b = (a + 1) % w,
      j = iy * w,
      k = j + w;
    return t
      ? lerp(lerp(t[px[j + a] >> sh], t[px[j + b] >> sh], tx), lerp(t[px[k + a] >> sh], t[px[k + b] >> sh], tx), ty)
      : lerp(lerp(px[j + a] & 255, px[j + b] & 255, tx), lerp(px[k + a] & 255, px[k + b] & 255, tx), ty);
  }
  /** how far it is to the shore, + on land. `cell`: how fine the mesh is that asks */
  function shore(x, y, z, cell, lo, la) {
    const u = lo / (2 * Math.PI) + 0.5,
      v = 0.5 - la / Math.PI;
    let d = look(M.E, M.w, M.h, T, u, v, true, 8);
    at.city = 0;
    at.sand = d > 1 ? look(M.E, M.w, M.h, null, u, v, true) / 255 : 0;
    if (C && Math.abs(lo - CITY.lo) < CITY.w) {
      const my = (0.5 * Math.log((1 + z) / (1 - z)) - CITY.m) / CITY.h;
      if (Math.abs(my) < 1) {
        const mx = (lo - CITY.lo) / CITY.w;
        at.city = s3(0, 0.05, Math.min(1 - Math.abs(mx), 1 - Math.abs(my)) / 2);
        d = lerp(d, look(C.d, C.w, C.h, TC, mx * 0.5 + 0.5, 0.5 - my * 0.5, false), at.city);
      }
    }
    if (d < 1) d = Volc.isle(x, y, z, d);
    at.rock = 0;
    if (Math.abs(d) < 5) {
      // rocky or sandy, in stretches of tens of km
      const f = R / 46,
        r = s3(0.44, 0.62, vnoise(x * f + 2.3, y * f + 7.7, z * f - 3.1)) * (1 - at.city);
      const d0 = 1 - s3(3, 5, Math.abs(d)); // it fades out inland: a sudden end was a wall along every rocky coast
      at.rock = r * d0;
      const k = 0.17 * (0.3 + 0.7 * r) * (1 - 0.9 * at.city);
      for (let wl = at.city > 0.5 ? 0.6 : 9, i = 0; i < 9 && wl > cell * 2.5 && wl > 0.05; i++, wl *= 0.5) {
        const g = R / wl,
          near = d0 * (1 - s3(1.6, 3, Math.abs(d) / wl)); // farther off it does not move the shore
        if (near <= 0) continue;
        d += near * (vnoise(x * g + 11.7, y * g - 6.1, z * g + 3.3) - 0.5) * 2 * wl * k;
      }
    }
    return (at.km = d);
  }
  /** the sea floor, below 0. deep: how deep the map has it here, km as drawn */
  function floor(x, y, z, d, deep) {
    const m = -d * 1000,
      f = R / 0.9;
    let h = 0.25 * (Math.cbrt((m + 6) * (m + 6)) - 3.302) * (1 + 0.9 * at.rock) * (1 + at.city * 0.8);
    if (m < 420 && at.city < 0.5) {
      const b = (m - 165) / 42;
      // the bar, with gaps where the rips run out
      h -= 2.1 * Math.exp(-b * b) * s3(0.36, 0.55, vnoise(x * f, y * f + 4.4, z * f)) * (1 - at.rock);
    }
    // rocks standing up from it
    if (at.rock > 0.01 && m < 900) h -= at.rock * Math.min(h * 0.5, 6) * s3(0.55, 0.85, vnoise(x * f * 6, y * f * 6 - 2.2, z * f * 6));
    h = Math.max(h, 0.05) / 1000;
    return -Math.max(h, deep * s3(3, 22, -d));
  }
  /** land: hill = its height by the map with ridges on it, rough 0..1 how mountainous. cell: as above */
  function land(x, y, z, cell, d, hill, rough, lo, la) {
    const N = (wl, o) => (wl > cell * 2.5 ? vnoise((x * R) / wl + o, (y * R) / wl - o * 1.7, (z * R) / wl + o * 0.6) : 0.5),
      wild = 1 - at.city;
    // streams: where a slow noise crosses its middle runs a line, and the ground falls towards it from both sides
    if (!Rivers.on && rough > 0.02 && wild > 0) {
      const k = Math.min(1, rough * 3) * wild;
      for (let i = 0, wl = 13, a = 0.34; i < 4 && wl > cell * 2.5; i++, wl *= 0.38, a *= 0.72) {
        const w = Math.abs(N(wl, 4.7 + i * 3.1) * 2 - 1);
        hill *= 1 - a * k * (1 - s3(0, 0.3, w));
      }
    }
    // up from the shore. Mountains start sooner behind cliffs
    const r = at.rock;
    // a volcano rises straight out of the sea
    const own = Volc.at.v ? 1 - 0.88 * Math.min(1, Volc.at.f * 5) : 1;
    hill *= s3(0.08 + 0.2 * (1 - r), lerp(9, 2.6, r) * own + 0.1, d) * wild;
    let h;
    const top = r > 0 ? 0.025 + 0.11 * N(5.3, 8.8) * s3(0.3, 1, r) : 0,
      sandy =
        0.0034 * s3(-0.012, 0.06, d) +
        0.0012 * s3(0.06, 0.16, d) +
        0.012 * s3(0.15, 0.42, d) * (0.78 + 0.8 * N(0.13, 1.9)) +
        0.007 * s3(0.35, 1.1, d),
      cliff = r > 0 ? 0.0024 * s3(0, 0.03, d) + top * s3(0.018, 0.03 + top * 0.95, d + 0.03 * (N(0.09, 6.6) - 0.5)) : 0;
    h = lerp(sandy, cliff, r);
    if (at.city > 0) {
      const open = la_(z) < OCEAN ? 1 : 0;
      h = lerp(h, open ? sandy : 0.0002 + 0.015 * s3(0, 0.03, d), at.city);
    }
    h = Math.max(h, 0.0002) + Math.max(hill, 0);
    if (wild > 0 && d > 0.8) {
      const in_ = s3(0.8, 4, d) * wild,
        low = 1 - Math.min(1, rough * 2.5);
      h += in_ * (0.034 * (N(2.7, 3.3) - 0.3) + 0.01 * (N(0.75, 9.1) - 0.3)) * low;
      // seas of sand: only where there are any, in patches a hundred km across
      const north = Math.abs(la_(z)),
        erg =
          (lo > 0.95 && lo < 1.95 && z > 0 ? 1 - s3(0.76, 0.82, north) : 1 - s3(0.52, 0.6, north)) *
          s3(0.5, 0.62, vnoise(x * 47 + 3.3, y * 47, z * 47 - 5.5)),
        du = in_ * s3(0.6, 0.95, at.sand) * low * (lo === undefined ? 1 : erg);
      if (du > 0.01) h += du * (dune(x, y, z, 1.15, 0.075, cell) + dune(z, x, y, 0.21, 0.01, cell));
      h = Math.max(h, 0.0145);
    }
    return Rivers.on && wild > 0.99 ? valley(x, y, z, cell, h, rough, lo, la) : h;
  }
  /** the valley of the nearest river and the river's bed in it */
  function valley(x, y, z, cell, h, rough, lo, la) {
    const q = Rivers.near(x, y, z, lo, la);
    if (q > REACH) return h;
    const r = Rivers.at,
      L = r.level * HEIGHT_EXAG,
      half = Math.max(r.half, cell * 0.8), // a mesh too coarse for the river has a flat for it at least
      out = q - half;
    if (out <= 0) return L - Math.min(0.0025, 0.0004 + (-out / half) * 0.006); // the water is laid over this (river.js)
    // from the bank up: a low step, a plain the water has laid down, and then the hills it runs between
    const tall = Math.max(0, h - L),
      plain = 0.04 + (0.08 + r.half * (1.2 + 2.6 * vnoise((x * R) / 3.1 + 2.2, (y * R) / 3.1, (z * R) / 3.1 - 4.4))) * (1 - 0.85 * rough),
      wide = Math.min(REACH - half - plain - 0.1, 0.35 + tall * (2.4 - 1.7 * rough)),
      bank = L + 0.0035 * s3(0, 0.02 + r.half * 0.05, out) + 0.006 * s3(0.03, plain, out),
      k = s3(plain * 0.6, plain + Math.max(wide, 0.3), out);
    return h > bank
      ? bank + (h - bank) * k * (0.45 + 0.35 * rough + (0.55 - 0.35 * rough) * k)
      : bank + (h - bank) * s3(half + 0.15, half + 2.5, q);
  }
  const la_ = z => Math.asin(clamp(z, -1, 1));
  /** long ridges across the wind, gentle on one side and steep on the other, that wander and run out */
  function dune(x, y, z, wl, tall, cell) {
    if (wl < cell * 4) return tall * 0.3;
    const g = R / (wl * 3.2),
      a = vnoise(x * g + 1.1, y * g + 5.2, z * g - 7.3),
      t = ((x * 0.34 + y * 0.52 + z * 0.78) * R) / wl + a * 2.6,
      q = t - Math.floor(t),
      f = q < 0.7 ? q / 0.7 : (1 - q) / 0.3;
    return tall * f * f * (3 - 2 * f) * (0.25 + 1.1 * vnoise(x * g * 0.6 - 3.3, y * g * 0.6, z * g * 0.6 + 2.9));
  }
  return {
    at,
    get on() {
      return !!M;
    },
    set(m, c, r) {
      M = m;
      C = c;
      Rivers.set(r || null);
    },
    rivers: Rivers,
    shore,
    floor,
    land,
  };
}
