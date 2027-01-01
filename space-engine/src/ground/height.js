/* The height of the ground, and the mesh of one patch of it. No graphics library in here, so the page and the
   background worker (ground.worker.js) run the very same code and give the very same ground. terrain.js uses it on the
   page.
   o: { airless, s (the world's scale), relief }. relief: { lo, span (km: the map's lowest point and range), pits
   (0..1, the share of places without a small crater), deep }. Deform: the world's damage record (deform.js). */
import { R, HEIGHT_EXAG, clamp } from '../engine/num.js';
import { makeLand } from './landform.js';
import { makeDry } from './dry.js';
import * as Volc from './volcanoes.js';
import { crests, gullies, noise, G as G_ } from './erode.js';

const lerp = (a, b, t) => a + (b - a) * t;
export const SEG = 32; // cells per patch side

export const FACES = [
  // [normal, u axis, v axis]; u x v = normal
  [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  [
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, 1],
  ],
  [
    [0, 1, 0],
    [-1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [0, 1, 0],
    [-1, 0, 0],
  ],
  [
    [0, 0, -1],
    [0, 1, 0],
    [1, 0, 0],
  ],
];

export function makeHeight(cfg, Deform) {
  const G = !!(cfg.relief && cfg.relief.gas),
    s = cfg.s,
    rel = cfg.relief || { lo: -9.5, span: 21, pits: 0.35, deep: 1 },
    volc = Volc.makeVolcanoes(cfg.airless ? rel.kind : 'earth', s);
  let EW = 0,
    EH = 0,
    E = null, // elevation map, 0..255 (the Moon's: 0..65535)
    // the Earth's finer map (tools/make_rivers.py): how rough the land is, worked out from it. With it E is 255 *
    // sqrt(height / 6.6 km)
    EG = null;
  let BW = 0,
    BH = 0,
    BM = null; // the sea floor (the Earth only): 255 at sea level, 0 about 8 km down. NASA / GEBCO
  const BED_EXAG = 3; // drawn three times as deep as it is, or trenches and ridges would be lost beside craters tens of km deep
  /** how far below sea level the sea floor is here, km as drawn. 0 without a map */
  function bedAt(lo, la) {
    if (!BM) return 0;
    const u = (lo / (2 * Math.PI) + 0.5) * BW - 0.5,
      v = clamp((0.5 - la / Math.PI) * BH - 0.5, 0, BH - 1.001),
      ix = Math.floor(u),
      iy = Math.floor(v),
      tx = u - ix,
      ty = v - iy,
      a = ((ix % BW) + BW) % BW,
      b = (a + 1) % BW;
    const p = BM[iy * BW + a],
      q = BM[iy * BW + b],
      r = BM[(iy + 1) * BW + a],
      s2 = BM[(iy + 1) * BW + b];
    return ((255 - lerp(lerp(p, q, tx), lerp(r, s2, tx), ty)) / 255) * 8 * BED_EXAG;
  }
  function cubic(a, b, c, d, t) {
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  /** smooth (bicubic) elevation 0..1 along a unit direction */
  // The height map stores sea level as 24 of 255, not 0: take that off, so the sea is at 0 and land starts there
  const SEA = 24.5 / 255,
    elevAt = (x, y, z, lo, la) => (cfg.airless ? 1 : Math.max(0, (rawElev(x, y, z, lo, la) - SEA) / (1 - SEA)));
  function rawElev(x, y, z, lo = Math.atan2(y, x), la = Math.asin(clamp(z, -1, 1))) {
    const u = (lo / (2 * Math.PI) + 0.5) * EW - 0.5,
      v = (0.5 - la / Math.PI) * EH - 0.5;
    const ix = Math.floor(u),
      iy = Math.floor(v),
      tx = u - ix,
      ty = v - iy;
    // the sixteen heights round it: columns go round the world, rows stop at the poles. Written out, as loading asks for
    // millions
    const x1 = ((ix % EW) + EW) % EW,
      x0 = x1 ? x1 - 1 : EW - 1,
      x2 = x1 + 1 === EW ? 0 : x1 + 1,
      x3 = x2 + 1 === EW ? 0 : x2 + 1,
      last = EH - 1,
      y1 = (iy < 0 ? 0 : iy > last ? last : iy) * EW,
      y0 = (iy < 1 ? 0 : iy - 1 > last ? last : iy - 1) * EW,
      y2 = (iy < -1 ? 0 : iy + 1 > last ? last : iy + 1) * EW,
      y3 = (iy < -2 ? 0 : iy + 2 > last ? last : iy + 2) * EW,
      e = E;
    return (
      Math.max(
        0,
        cubic(
          cubic(e[y0 + x0], e[y0 + x1], e[y0 + x2], e[y0 + x3], tx),
          cubic(e[y1 + x0], e[y1 + x1], e[y1 + x2], e[y1 + x3], tx),
          cubic(e[y2 + x0], e[y2 + x1], e[y2 + x2], e[y2 + x3], tx),
          cubic(e[y3 + x0], e[y3 + x1], e[y3 + x2], e[y3 + x3], tx),
          ty,
        ),
      ) / 255
    );
  }
  function hash3(x, y, z) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y, z) {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      iz = Math.floor(z);
    let tx = x - ix,
      ty = y - iy,
      tz = z - iz;
    tx = tx * tx * (3 - 2 * tx);
    ty = ty * ty * (3 - 2 * ty);
    tz = tz * tz * (3 - 2 * tz);
    // the eight corners of the cell, as hash3 gives them; what they share is worked out once
    const X = Math.imul(ix, 374761393),
      X1 = Math.imul(ix + 1, 374761393),
      Y = Math.imul(iy, 668265263),
      Y1 = Math.imul(iy + 1, 668265263),
      Z = Math.imul(iz, 2147483647),
      Z1 = Math.imul(iz + 1, 2147483647);
    return lerp(
      lerp(lerp(mix3(X ^ Y ^ Z), mix3(X1 ^ Y ^ Z), tx), lerp(mix3(X ^ Y1 ^ Z), mix3(X1 ^ Y1 ^ Z), tx), ty),
      lerp(lerp(mix3(X ^ Y ^ Z1), mix3(X1 ^ Y ^ Z1), tx), lerp(mix3(X ^ Y1 ^ Z1), mix3(X1 ^ Y1 ^ Z1), tx), ty),
      tz,
    );
  }
  function mix3(h) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  // the terrain generator (landform.js). Off until it has its map (setLand): then the ground is as it was up to v107
  const Land = makeLand(vnoise);
  /* ---------- deformed ground ----------
   Natural height, changed by whatever the deformation record (deform.js) says happened here. */
  const _s = { cut: 0, rim: 0, burn: 0, r: 0 };
  /** fills out.h (km above the sphere), out.cut (km removed) and out.burn (0..1 scorched) */
  function sampleGround(x, y, z, cell, out, hills = cell) {
    const lo = Math.atan2(y, x),
      la = Math.asin(clamp(z, -1, 1));
    let h = naturalHeight(x, y, z, hills, lo, la),
      floor = 0; // the sea's, below 0, where nothing has happened to it: out.h is that, and out.wet says that the sea lies over it
    out.lo = lo;
    out.la = la;
    out.wet = false;
    out.lx = out.ly = out.lz = 0;
    if (Land.on && h < 0) {
      floor = h;
      h = 0;
      out.wet = true;
    }
    if (!Deform.list.length && !Deform.melted) {
      out.h = h + floor;
      out.cut = out.burn = 0;
      return out;
    }
    Deform.sample(x, y, z, _s, lo, la);
    if (_s.wet && h > 0.0015) {
      _s.cut = _s.dry;
      _s.burn = _s.dryBurn;
      _s.rim = _s.dryRim;
    } // the sea runs back into a hole in the sea bed, not over the land beside it: a crater on the shore stays a crater on its land side
    if (_s.cut <= 0 && _s.rim <= 0) {
      out.h = h + floor;
      out.cut = 0;
      out.burn = _s.burn;
      return out;
    }
    // land: a blaster's hole in low ground by the coast. The height map has that at 0 like the sea, blast.js knows better
    if (!G && !cfg.airless && h === 0 && _s.burn <= 1.5 && !_s.land) {
      const e1 = Math.min(1, Math.max(0, (_s.soft - 40) / 80)),
        e2 = Math.min(1, _s.hard / 12),
        dry = Math.max(e1 * e1 * (3 - 2 * e1), e2 * e2 * (3 - 2 * e2));
      if (dry <= 0) {
        out.h = floor;
        out.cut = 0;
        out.burn = 0;
        return out;
      }
      if (dry < 1) {
        _s.cut *= dry;
        _s.burn *= dry;
        _s.rim *= dry;
      }
      out.wet = false;
      h = Math.min(floor, -bedAt(lo, la)) * dry; /* where the sea is gone, the real sea floor: trenches, ridges, shelves */
    } /* the sea stays where the ground under it has only sagged or burnt: it used to vanish over the whole sag round a crater, leaving a flat orange sea bed a thousand km wide, and burning coasts came out as dry squares the size of the fire's grid. A real hole (hard) or a deep enough sag (soft) is dry, and the sea pours over its edge */
    if (_s.burn > 1.5) {
      out.wet = false;
      out.h = -_s.cut;
      out.cut = _s.cut;
      out.burn = 2;
      return out;
    } // flooded: flat water
    // broken rock on the cut faces: lumps sized to the crater, left out where the mesh is too coarse to show them
    let rough = 0;
    for (let wl = Math.max(_s.r * 0.22, 0.05), amp = 1, i = 0; i < 4 && wl > cell * 2.5; i++, wl *= 0.4, amp *= 0.45) {
      const f = R / wl;
      rough += (vnoise(x * f + 3.1, y * f + 8.2, z * f - 5.5) - 0.5) * amp;
    }
    out.h =
      (h < 0 ? h : h * Math.max(0, 1 - _s.cut / (rel.tall ? 1e9 : cfg.airless ? 90 : 1.2))) -
      _s.cut +
      _s.rim * (0.7 + 0.6 * vnoise((x * R) / 3, (y * R) / 3, (z * R) / 3)) +
      rough * Math.min(_s.cut * 0.22 + _s.rim * 0.5, _s.r * 0.05);
    out.cut = _s.cut;
    out.burn = _s.burn;
    if (_s.lx || _s.ly || _s.lz) {
      // where the mesh is too coarse to show a wall it must not be folded over either
      const t = Math.min(1, Math.max(0, (cell / _s.r - 0.005) / 0.009)),
        k = 1 - t * t * (3 - 2 * t);
      out.lx = _s.lx * k;
      out.ly = _s.ly * k;
      out.lz = _s.lz * k;
    }
    return out;
  }
  /** how rough the land is, on a map a quarter as fine: how much its heights vary within 25 km. 0..255, 255 *
      sqrt(spread / 0.7 km) */
  function roughness() {
    const w = EW >> 2,
      h = EH >> 2,
      a = new Float32Array(w * h),
      b = new Float32Array(w * h),
      g = new Uint8Array(w * h),
      K = new Float32Array(256);
    for (let v = 0; v < 256; v++) K[v] = 6.6 * (v / 255) ** 2; // (0.0003: what the picture's own packing adds)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let s = 0,
          q = 0;
        for (let y = 0; y < 4; y++)
          for (let x = 0; x < 4; x++) {
            const k = K[E[(j * 4 + y) * EW + i * 4 + x]];
            s += k;
            q += k * k;
          }
        a[j * w + i] = s / 16;
        b[j * w + i] = q / 16;
      }
    const W = [0.5, 1, 0.5];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let s = 0,
          q = 0,
          n = 0;
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++) {
            const k = clamp(j + y, 0, h - 1) * w + ((i + x + w) % w),
              f = W[x + 1] * W[y + 1];
            s += a[k] * f;
            q += b[k] * f;
            n += f;
          }
        s /= n;
        g[j * w + i] = Math.min(255, 255 * Math.sqrt(Math.sqrt(Math.max(0, q / n - s * s - 0.0003)) / 0.7));
      }
    EG = g;
  }
  /** how rough the land is round here: the spread of its heights, km */
  function roughAt(lo, la) {
    const w = EW >> 2,
      h = EH >> 2,
      u = (lo / (2 * Math.PI) + 0.5) * w - 0.5,
      v = clamp((0.5 - la / Math.PI) * h - 0.5, 0, h - 1.001),
      ix = Math.floor(u),
      iy = Math.floor(v),
      tx = u - ix,
      ty = v - iy,
      a = ((ix % w) + w) % w,
      b = (a + 1) % w,
      j = iy * w,
      g = lerp(lerp(EG[j + a], EG[j + b], tx), lerp(EG[j + w + a], EG[j + w + b], tx), ty) / 255;
    return 0.7 * g * g;
  }
  /** the Earth's land: the map's heights, crests as wild as the map says it is there, and what water has cut into them */
  function relief(x, y, z, cell, sd, lo, la) {
    const v = rawElev(x, y, z, lo, la),
      top = 6.6 * HEIGHT_EXAG,
      km0 = top * v * v,
      // the map's own slope, over 3 km
      st = 3 / R,
      c = Math.max(0.05, Math.cos(la)),
      ve = rawElev(x, y, z, lo + st / c, la),
      vn = rawElev(x, y, z, lo, Math.min(la + st, 1.5707)),
      ge = (top * ve * ve - km0) / 3,
      gn = (top * vn * vn - km0) / 3,
      cl = Math.cos(lo),
      sl = Math.sin(lo);
    G_.x = -sl * ge - Math.sin(la) * cl * gn;
    G_.y = cl * ge - Math.sin(la) * sl * gn;
    G_.z = Math.cos(la) * gn;
    const km = volc.cone(x, y, z, lo, la, km0, G_, noise), // a volcano's cone, where there is one
      own = 1 - 0.85 * Math.sqrt(Volc.at.f), // its flanks are its own: the map's roughness here is the mountain itself
      S = sd * HEIGHT_EXAG * own,
      wild = clamp(S * 3.2 - 0.12, 0, 1);
    let h = crests(x, y, z, cell, S + 0.012, wild);
    h += gullies(x, y, z, cell, 5.6, 1.15, 0.35 + 0.5 * wild, 0.02 + 0.15 * wild);
    h = Math.max(km + h, km * 0.3);
    const dry = Land.at.sand * wild;
    if (dry > 0.15 && cell < 0.4) {
      // dry and rough: the beds of rock show as steps, hard ones as cliffs, soft ones as slopes under them
      const T = 0.2 + 0.09 * noise(x * 310, y * 310, z * 310),
        q = h / T + 0.35 * noise(x * 1400, y * 1400, z * 1400),
        i = Math.floor(q),
        t = q - i,
        c = t < 0.62 ? t * 0.45 : 0.279 + (t - 0.62) * 1.897;
      h += (c - t) * T * Math.min(1, (dry - 0.15) * 3);
    }
    return h;
  }
  const _g0 = { h: 0, cut: 0, burn: 0 };
  const isSea = d =>
    !cfg.airless &&
    (Land.on ? Land.shore(d.x, d.y, d.z, 0.01, Math.atan2(d.y, d.x), Math.asin(clamp(d.z, -1, 1))) < 0 : elevAt(d.x, d.y, d.z) <= 0.003);
  /* water put there by the player (terra.js): the surface you see and stand on is the sea wherever it covers the
     ground. aH keeps the bed, so the shader knows how deep it is */
  let sea = -1e4;
  const top = g => (g.wet ? Math.max(0, sea) : g.h < sea && g.h > sea - 200 ? sea : g.h);
  function heightAt(x, y, z, cell = 0) {
    return top(sampleGround(x, y, z, cell, _g0));
  }
  /** the ground itself, the sea's floor where there is sea: for a ship under water */
  function floorAt(x, y, z, cell = 0) {
    return sampleGround(x, y, z, cell, _g0).h;
  }
  /** terrain height in km above the sphere along unit direction (x,y,z). `cell` = spacing of the mesh asking,
    so detail finer than the mesh can show is left out. */
  function naturalHeight(x, y, z, cell = 0, lo, la) {
    if (G) return cloudTop(x, y, z, cell);
    if (cfg.airless) return moonHeight(x, y, z, cell, lo, la);
    if (EG && Land.on) {
      const d = Land.shore(x, y, z, cell, lo, la);
      if (d < 0) return Land.floor(x, y, z, d, bedAt(lo, la));
      const sd = roughAt(lo, la);
      Volc.at.v = null;
      const l = Land.land(x, y, z, cell, d, relief(x, y, z, cell, sd, lo, la), clamp(sd * 4.5 - 0.05, 0, 1), lo, la);
      return Volc.at.v ? volc.crater(l, noise, x, y, z) : l;
    }
    const e = elevAt(x, y, z, lo, la);
    if (Land.on) {
      const d = Land.shore(x, y, z, cell, lo, la);
      if (d < 0) return Land.floor(x, y, z, d, bedAt(lo, la));
      return Land.land(x, y, z, cell, d, hillsAt(x, y, z, cell, e, 1), clamp(e * 6 - 0.05, 0, 1));
    }
    if (e < 0.0015) return 0; // ocean
    const land = clamp((e - 0.0015) / 0.012, 0, 1),
      h = hillsAt(x, y, z, cell, e, land);
    // the bundled city picture sits on flat ground: generated hills under real streets would look wrong
    const c = x * CITY[0] + y * CITY[1] + z * CITY[2],
      flat = c > 0.99996 ? 1 : c < 0.99992 ? 0 : (c - 0.99992) / 0.00004;
    return Math.max(0.002, h * (1 - flat) + 0.012 * flat) * land;
  }
  /** the map's height with ridges on it */
  function hillsAt(x, y, z, cell, e, land) {
    const rough = clamp(e * 6 - 0.05, 0, 1) * land; // lowlands stay flat
    let h = e * 8.85 * HEIGHT_EXAG,
      wl = 40,
      amp = 1.9,
      prev = 1;
    for (let i = 0; i < 12 && wl > cell * 2.5; i++, wl *= 0.5, amp *= 0.55) {
      const f = R / wl,
        n = vnoise(x * f + 17.3, y * f - 4.1, z * f + 9.7);
      let r = 1 - Math.abs(n * 2 - 1);
      r *= r; // sharp ridges; valleys stay smooth because each octave is scaled by the one before
      h += (r - 0.35) * amp * rough * (i ? 0.35 + 0.65 * prev : 1);
      prev = r;
    }
    return h;
  }
  /* a giant has no ground: this is the top of its clouds, heaped up in domes and long rolls along the wind */
  function cloudTop(x, y, z, cell) {
    let h = 0;
    for (let wl = 420, amp = 1.7, i = 0; i < 9 && wl > cell * 2.5; i++, wl *= 0.5, amp *= 0.52) {
      const f = R / wl,
        n = vnoise(x * f + 5.1, y * f - 3.3, z * f * 2.1 + 1.7),
        b = 1 - Math.abs(n * 2 - 1);
      h += (b * b * 0.5 + n * 0.5 - 0.5) * amp;
    }
    return h;
  }
  /* the Moon: measured heights (NASA LOLA), then craters of every smaller size. Each octave cuts space into cells with
     at most one bowl in each, so a crater costs one lookup; rolling regolith fills in between */
  const dry = rel.kind
    ? makeDry(rel.kind, { raw: rawElev, s, lo: rel.lo, span: rel.span, pits: rel.pits, deep: rel.deep, vnoise, hash3, volc })
    : null;
  function moonHeight(x, y, z, cell, lo, la) {
    if (dry) return dry(x, y, z, cell, lo, la);
    let h = ((((rawElev(x, y, z, lo, la) * 255) / 65535) * rel.span + rel.lo) * HEIGHT_EXAG) / s;
    for (let wl = 170, i = 0; i < 9 && wl > cell * 3; i++, wl *= 0.45) {
      const f = R / wl,
        ox = i * 17.3 + 5,
        px = x * f + ox,
        py = y * f - ox,
        pz = z * f + ox * 2,
        ix = Math.floor(px),
        iy = Math.floor(py),
        iz = Math.floor(pz),
        q = hash3(ix, iy, iz);
      if (q < rel.pits) continue;
      const rr = 0.16 + 0.22 * hash3(iy, iz, ix),
        m = 1 - 2 * rr * 1.25,
        cx = ix + 0.5 + (hash3(iz, ix, iy) - 0.5) * m,
        cy = iy + 0.5 + (hash3(ix + 9, iy, iz) - 0.5) * m,
        cz = iz + 0.5 + (hash3(ix, iy + 9, iz) - 0.5) * m;
      const ex = px - cx,
        ey = py - cy,
        ez = pz - cz,
        t = Math.sqrt(ex * ex + ey * ey + ez * ez) / rr;
      if (t > 1.25) continue;
      const age = (0.35 + (0.65 * (q - rel.pits)) / (1 - rel.pits)) * rel.deep,
        dep = wl * rr * 0.2 * age;
      h += t < 1 ? dep * (t * t * 1.28 - 1) : dep * 0.28 * Math.pow(1 - (t - 1) / 0.25, 2);
    }
    for (let wl = 26, amp = 0.55, i = 0; i < 8 && wl > cell * 2.5; i++, wl *= 0.45, amp *= 0.5) {
      const f = R / wl;
      h += (vnoise(x * f + 3.7, y * f + 9.1, z * f - 6.3) - 0.5) * amp;
    }
    return h;
  }
  // centre of the New York inset
  const CITY = [Math.cos(0.7106) * Math.cos(-1.2908), Math.cos(0.7106) * Math.sin(-1.2908), Math.sin(0.7106)];

  /** the mesh of a patch: positions (from its centre C), normals, map coordinates, height, cut and burn. n: { face, a,
      b, size, width, C: [x, y, z], dir: [x, y, z] } */
  const _gs = { h: 0, cut: 0, burn: 0 };
  function patch(n) {
    const [fn, fu, fv] = FACES[n.face],
      n1 = SEG + 1,
      n3 = SEG + 3,
      cell = n.width / SEG,
      Cx = n.C[0],
      Cy = n.C[1],
      Cz = n.C[2];
    const grid = new Float32Array(n3 * n3 * 3),
      hs = new Float32Array(n3 * n3),
      cuts = new Float32Array(n3 * n3),
      burns = new Float32Array(n3 * n3),
      shores = new Float32Array(n3 * n3).fill(9),
      uvs = new Float32Array(n3 * n3 * 2);
    const uC = Math.atan2(n.dir[1], n.dir[0]) / (2 * Math.PI) + 0.5;
    let lean = false;
    for (let j = 0, k = 0; j < n3; j++)
      for (let i = 0; i < n3; i++, k++) {
        // one extra ring, used for normals
        const pa = n.a + ((i - 1) / SEG) * n.size,
          pb = n.b + ((j - 1) / SEG) * n.size;
        let x = fn[0] + pa * fu[0] + pb * fv[0],
          y = fn[1] + pa * fu[1] + pb * fv[1],
          z = fn[2] + pa * fu[2] + pb * fv[2];
        const il = 1 / Math.sqrt(x * x + y * y + z * z);
        x *= il;
        y *= il;
        z *= il;
        const sg = sampleGround(x, y, z, cell, _gs, n.hills || cell),
          h = sg.h,
          r = R + top(sg);
        if (Land.on) shores[k] = Land.at.km;
        cuts[k] = sg.cut;
        burns[k] = sg.burn;
        grid[k * 3] = x * r - Cx + sg.lx;
        grid[k * 3 + 1] = y * r - Cy + sg.ly;
        grid[k * 3 + 2] = z * r - Cz + sg.lz;
        if (sg.lx || sg.ly || sg.lz) lean = true;
        hs[k] = h;
        let u = sg.lo / (2 * Math.PI) + 0.5;
        if (u - uC > 0.5) u -= 1;
        else if (uC - u > 0.5) u += 1; // keep the seam out of the patch
        if (Math.abs(z) > 0.999999) u = uC;
        uvs[k * 2] = u;
        uvs[k * 2 + 1] = sg.la / Math.PI + 0.5;
      }
    const nv = n1 * n1 + n1 * 4,
      pos = new Float32Array(nv * 3),
      nor = new Float32Array(nv * 3),
      uv = new Float32Array(nv * 2),
      aH = new Float32Array(nv),
      aCut = new Float32Array(nv),
      aBurn = new Float32Array(nv),
      aS = new Float32Array(nv); // how far it is to the shore, km, + on land
    let far = 0,
      lo = 1e9,
      hi = -1e9; // the lowest and highest point of it above the round world: what the horizon can hide (terrain.js)
    for (let j = 0, k = 0; j < n1; j++)
      for (let i = 0; i < n1; i++, k++) {
        const g = (j + 1) * n3 + i + 1,
          e = (g + 1) * 3,
          w = (g - 1) * 3,
          nn = (g + n3) * 3,
          so = (g - n3) * 3;
        pos[k * 3] = grid[g * 3];
        pos[k * 3 + 1] = grid[g * 3 + 1];
        pos[k * 3 + 2] = grid[g * 3 + 2];
        const h = Math.hypot(pos[k * 3] + Cx, pos[k * 3 + 1] + Cy, pos[k * 3 + 2] + Cz) - R;
        if (h < lo) lo = h;
        if (h > hi) hi = h;
        const ax = grid[e] - grid[w],
          ay = grid[e + 1] - grid[w + 1],
          az = grid[e + 2] - grid[w + 2],
          bx = grid[nn] - grid[so],
          by = grid[nn + 1] - grid[so + 1],
          bz = grid[nn + 2] - grid[so + 2];
        let x = ay * bz - az * by,
          y = az * bx - ax * bz,
          z = ax * by - ay * bx;
        const l = Math.sqrt(x * x + y * y + z * z) || 1;
        nor[k * 3] = x / l;
        nor[k * 3 + 1] = y / l;
        nor[k * 3 + 2] = z / l;
        uv[k * 2] = uvs[g * 2];
        uv[k * 2 + 1] = uvs[g * 2 + 1];
        aH[k] = hs[g];
        aCut[k] = cuts[g];
        aBurn[k] = burns[g];
        aS[k] = shores[g];
      }
    // skirts: a dropped copy of each edge hides the cracks between patches of different detail
    const drop = Math.max(n.width * 0.12, (n.hills || 0) * 0.6); // hills: a fine patch among far coarser ones (terrain.js)
    let k = n1 * n1;
    for (let ed = 0; ed < 4; ed++)
      for (let t = 0; t < n1; t++, k++) {
        const q = edge(ed, t),
          x = pos[q * 3] + Cx,
          y = pos[q * 3 + 1] + Cy,
          z = pos[q * 3 + 2] + Cz,
          l = Math.sqrt(x * x + y * y + z * z) || 1;
        // down; but into the rock where walls hang over, or they would hang through the hollows like curtains
        pos[k * 3] = pos[q * 3] - (lean ? nor[q * 3] * 0.4 : x / l) * drop;
        pos[k * 3 + 1] = pos[q * 3 + 1] - (lean ? nor[q * 3 + 1] * 0.4 : y / l) * drop;
        pos[k * 3 + 2] = pos[q * 3 + 2] - (lean ? nor[q * 3 + 2] * 0.4 : z / l) * drop;
        nor[k * 3] = nor[q * 3];
        nor[k * 3 + 1] = nor[q * 3 + 1];
        nor[k * 3 + 2] = nor[q * 3 + 2];
        uv[k * 2] = uv[q * 2];
        uv[k * 2 + 1] = uv[q * 2 + 1];
        aH[k] = aH[q];
        aCut[k] = aCut[q];
        aBurn[k] = aBurn[q];
        aS[k] = aS[q];
      }
    // is there sea on it (surf.js)? 1: some, or land low enough for the wash. 2: nothing else, and too deep to see the
    // floor
    let sea = 0;
    if (Land.on) {
      let low = 1e9,
        high = -1e9,
        cut = 0;
      for (let q = 0; q < aH.length; q++) {
        if (aH[q] < low) low = aH[q];
        if (aH[q] > high) high = aH[q];
        if (aCut[q] > cut) cut = aCut[q];
      }
      sea = low >= 0.0045 ? 0 : high < -0.036 && cut < 0.001 ? 2 : 1;
    }
    for (let q = 0; q < nv; q++) {
      const x = pos[q * 3],
        y = pos[q * 3 + 1],
        z = pos[q * 3 + 2];
      far = Math.max(far, x * x + y * y + z * z);
    }
    return {
      pos,
      nor,
      uv,
      aH,
      aCut,
      aBurn,
      aS,
      sea,
      far: Math.sqrt(far),
      lo,
      hi,
      ...(lean || n.hills ? NONE : thin(pos, nor, aCut, n.C, n.dir, aH)),
    };
  }
  /** rows j0..j1 of the ground under a lava window (lava.js), N cells across */
  const _lb = { h: 0, cut: 0, burn: 0 },
    _ld = { x: 0, y: 0, z: 0 };
  function bed(w, j0, j1, out, o = 0) {
    for (let j = j0; j < j1; j++)
      for (let i = 0; i < w.N; i++, o += 4) {
        const p = (((i + 0.5) / w.N) * 2 - 1) * w.half,
          q = (((j + 0.5) / w.N) * 2 - 1) * w.half;
        let x = w.c[0] + w.t[0] * p + w.b[0] * q,
          y = w.c[1] + w.t[1] * p + w.b[1] * q,
          z = w.c[2] + w.t[2] * p + w.b[2] * q;
        const il = 1 / Math.sqrt(x * x + y * y + z * z);
        _ld.x = x *= il;
        _ld.y = y *= il;
        _ld.z = z *= il;
        const g = sampleGround(x, y, z, w.cell, _lb);
        out[o] = clamp(g.wet && !w.deep ? 0 : g.h, -R * 0.97, 80) * w.k; // deep: the sea floor is asked for, not the sea (shore.js)
        out[o + 1] = g.cut > w.cell * 0.02 && g.burn < 1.5 ? 1 : 0;
        out[o + 2] = g.burn > 1.5 || (g.cut < 0.01 && isSea(_ld)) ? 1 : 0;
        out[o + 3] = g.wet ? 1 : 0;
        if (w.deep) out[o + 1] = Land.at.km;
      }
    return out;
  }
  const _ta = { h: 0, cut: 0, burn: 0 };
  return {
    /** how high a patch's own mesh would stand at a point, by the same sum (terrain.js: sink) */
    topAt: (x, y, z, cell, hills) => top(sampleGround(x, y, z, cell, _ta, hills || cell)),
    setSea(v) {
      sea = v;
    },
    natural: (x, y, z) => naturalHeight(x, y, z, 60, Math.atan2(y, x), Math.asin(clamp(z, -1, 1))),
    /** fine: it is the Earth's finer map */
    setMap(e, w, h, fine = false) {
      E = e;
      EW = w;
      EH = h;
      EG = null;
      if (fine) roughness();
      if (dry) volc.settle((x, y, z) => ((((rawElev(x, y, z) * 255) / 65535) * rel.span + rel.lo) * HEIGHT_EXAG) / s);
    },
    setLand(m, c, r) {
      Land.set(m, c, r);
    },
    get land() {
      return Land;
    },
    volc,
    /** the water of the rivers round a place (rivers.js) */
    rivers: a =>
      Land.rivers.on
        ? Land.rivers.ribbons(a.C, a.r, (x, y, z) => Land.shore(x, y, z, 0.05, Math.atan2(y, x), Math.asin(clamp(z, -1, 1))))
        : null,
    /** the lava of a volcano (volcanoes.js): i, its number */
    lava(i) {
      const v = volc.list[i],
        g = Volc.lavaOf(
          v,
          (x, y, z, c) => naturalHeight(x, y, z, c, Math.atan2(y, x), Math.asin(clamp(z, -1, 1))),
          (x, y, z) =>
            cfg.airless
              ? naturalHeight(x, y, z, 0.05, Math.atan2(y, x), Math.asin(clamp(z, -1, 1))) - sea
              : Land.shore(x, y, z, 0.05, Math.atan2(y, x), Math.asin(clamp(z, -1, 1))),
          cfg.airless ? sea : 0,
        );
      return {
        pos: new Float32Array(g.pos),
        lav: new Float32Array(g.lav),
        kin: new Float32Array(g.kin),
        idx: new Uint32Array(g.idx),
        ends: g.ends,
        lake: g.lake,
      };
    },
    setBed(b, w, h) {
      BM = b;
      BW = w;
      BH = h;
    },
    /** a world that is no ball (the comet): how far its ground stands out, as a share of its radius, on a coarse map of
        directions. The pieces it breaks into are cut from a ball and then drawn out to this (cut.js) */
    outline() {
      const w = EW >> 1,
        h = EH >> 1,
        g = new Float32Array(w * h),
        k = (rel.span * HEIGHT_EXAG) / s / 65535 / R,
        o = (rel.lo * HEIGHT_EXAG) / s / R;
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const a = j * 2 * EW + i * 2;
          g[j * w + i] = 0.25 * (E[a] + E[a + 1] + E[a + EW] + E[a + EW + 1]) * k + o;
        }
      return { g, w, h };
    },
    get map() {
      return { E, EW, EH, fine: !!EG };
    },
    elevAt,
    sampleGround,
    isSea,
    heightAt,
    floorAt,
    vnoise,
    patch,
    bed,
  };
}

const n1 = SEG + 1,
  edge = (e, t) => (e === 0 ? t : e === 1 ? n1 * (n1 - 1) + t : e === 2 ? t * n1 : t * n1 + n1 - 1);

const NONE = { aMo: new Float32Array(n1 * n1 + n1 * 4), tile: null, off: [1e9, 1e9, 1e9], deep: null, wet: null };
/** km: heights from here down to there are kept in a picture too, where there is sea (landcache.js: groundH) */
export const DEEP = 0.5;

/** the two directions a patch's normals are told by, square to its middle. The same sum as in the shader
    (terrain_shader.js: groundN) */
function across(d) {
  const a = Math.abs(d[2]) < 0.9 ? [-d[1], d[0], 0] : [0, -d[2], d[1]],
    l = Math.hypot(...a),
    e = a.map(v => v / l);
  return [e, [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]];
}

/* A patch can be drawn with every 2nd, 4th or 8th of its points (v121, after Unreal Engine's Landscape), as its fine
   shape is then told by a picture of its normals, a tile of 33 by 33 (landcache.js keeps them). off: how far its
   outline is off then, km at most. aMo: how far each point has to sink or rise to lie on the ground made of every 2nd,
   so that the one can slide into the other. Not for ground that is cut, or hangs over */
function thin(pos, nor, aCut, C, dir, aH) {
  for (let q = 0; q < n1 * n1; q++) if (aCut[q] > 0.001) return NONE;
  const aMo = new Float32Array(n1 * n1 + n1 * 4),
    off = [0, 0, 0],
    wet = [false, false, false],
    l = Math.hypot(...dir),
    d = dir.map(v => v / l),
    [e1, e2] = across(d),
    tile = new Uint8Array(n1 * n1 * 4);
  for (let q = 0; q < n1 * n1; q++) {
    const x = nor[q * 3],
      y = nor[q * 3 + 1],
      z = nor[q * 3 + 2];
    if (x * d[0] + y * d[1] + z * d[2] < 0.05) return NONE;
    const a = Math.round((clamp(x * e1[0] + y * e1[1] + z * e1[2], -1, 1) * 0.5 + 0.5) * 65535),
      b = Math.round((clamp(x * e2[0] + y * e2[1] + z * e2[2], -1, 1) * 0.5 + 0.5) * 65535);
    tile[q * 4] = a >> 8;
    tile[q * 4 + 1] = b >> 8;
    tile[q * 4 + 2] = a & 255;
    tile[q * 4 + 3] = b & 255;
  }
  for (let k = 0; k < 3; k++) {
    const s = 2 << k;
    for (let j = 0; j < n1; j++)
      for (let i = 0; i < n1; i++) {
        if (i % s === 0 && j % s === 0) continue;
        const i0 = Math.min(SEG - s, i - (i % s)),
          j0 = Math.min(SEG - s, j - (j % s)),
          u = (i - i0) / s,
          v = (j - j0) / s,
          A = (j0 * n1 + i0) * 3,
          B = A + s * 3,
          D = A + s * n1 * 3,
          E = D + s * 3,
          q = (j * n1 + i) * 3;
        let m = 0;
        const ux = pos[q] + C[0],
          uy = pos[q + 1] + C[1],
          uz = pos[q + 2] + C[2],
          ul = Math.hypot(ux, uy, uz) || 1;
        for (let t = 0; t < 3; t++) {
          const a = pos[A + t],
            b = pos[B + t],
            c = pos[D + t],
            e = pos[E + t],
            at = u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v);
          m += ((at - pos[q + t]) * (t === 0 ? ux : t === 1 ? uy : uz)) / ul;
        }
        if (k === 0) aMo[j * n1 + i] = m;
        off[k] = Math.max(off[k], Math.abs(m));
        // the sea's colour goes by how deep it is: where that changes fast it needs a picture of its own, or pale lines stand
        // between patches
        const g = o => clamp(aH[o / 3], -DEEP, DEEP),
          h = u + v <= 1 ? g(A) + (g(B) - g(A)) * u + (g(D) - g(A)) * v : g(E) + (g(D) - g(E)) * (1 - u) + (g(B) - g(E)) * (1 - v);
        if (aH[q / 3] < 0.02 && Math.abs(h - g(q)) > 0.004) wet[k] = true;
      }
  }
  for (let e = 0, k = n1 * n1; e < 4; e++) for (let t = 0; t < n1; t++, k++) aMo[k] = aMo[edge(e, t)];
  let deep = null;
  if (wet.some(Boolean)) {
    deep = new Uint8Array(n1 * n1 * 4);
    for (let q = 0; q < n1 * n1; q++) {
      const a = Math.round((clamp(aH[q] / DEEP, -1, 1) * 0.5 + 0.5) * 65535);
      deep[q * 4] = a >> 8;
      deep[q * 4 + 2] = a & 255;
    }
  }
  return { aMo, tile, off, deep, wet };
}

/** the triangles of a patch: the same for every one of them. s: with every s-th of its points */
export function patchIndex(s = 1) {
  const idx = [],
    start = n1 * n1;
  for (let j = 0; j < SEG; j += s)
    for (let i = 0; i < SEG; i += s) {
      const q = j * n1 + i,
        up = n1 * s;
      idx.push(q, q + s, q + up, q + s, q + up + s, q + up);
    }
  for (let e = 0; e < 4; e++)
    for (let t = 0; t < SEG; t += s) {
      const s0 = edge(e, t),
        s1 = edge(e, t + s),
        k0 = start + e * n1 + t,
        k1 = k0 + s;
      idx.push(s0, k0, s1, s1, k0, k1, s0, s1, k0, s1, k1, k0);
    }
  return new Uint16Array(idx);
}
