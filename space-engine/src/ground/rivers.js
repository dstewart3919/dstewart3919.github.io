/* Where the rivers run: the true courses of 1,700 rivers (assets/earth_rivers.bin, made by tools/make_rivers.py from
   Natural Earth), with the height of the water all the way down to the sea. The terrain generator asks how far it is to
   the nearest one and cuts its valley and its bed (landform.js); river.js lays the water in it. Used on the page and in
   the worker alike: no graphics library in here. Lengths km. */
import { R, HEIGHT_EXAG, clamp } from '../engine/num.js';

const CELL = 0.0025, // rad: about 16 km, the squares they are sorted into
  NU = Math.round((2 * Math.PI) / CELL),
  NV = Math.round(Math.PI / CELL);
export const REACH = 7; // a river is felt this far from its middle

/** buf: the file. Gives typed arrays, to be handed to the worker as they are */
export function readRivers(buf) {
  const d = new DataView(buf);
  if (d.getUint32(0, true) !== 0x31564952) throw new Error('not a file of rivers');
  const nr = d.getUint32(4, true),
    n = d.getUint32(8, true),
    head = 12 + nr * 16,
    way = new Int16Array(buf, head, n * 2),
    lv = new Uint16Array(buf, head + n * 4, n),
    br = new Uint16Array(buf, head + n * 6, n),
    lo = new Float64Array(n),
    la = new Float64Array(n),
    level = new Float32Array(n),
    half = new Float32Array(n),
    first = new Uint32Array(nr + 1),
    info = new Uint8Array(nr * 2);
  for (let r = 0; r < nr; r++) {
    const o = 12 + r * 16,
      a = d.getUint32(o + 8, true),
      m = d.getUint16(o + 12, true);
    first[r] = a;
    info[r * 2] = d.getUint8(o + 14);
    info[r * 2 + 1] = d.getUint8(o + 15);
    let x = d.getInt32(o, true),
      y = d.getInt32(o + 4, true);
    for (let i = a; i < a + m; i++) {
      x += way[i * 2];
      y += way[i * 2 + 1];
      lo[i] = x * 1e-6;
      la[i] = y * 1e-6;
      level[i] = lv[i] * 0.00025;
      half[i] = br[i] * 0.0005;
    }
  }
  first[nr] = n;
  // which pieces come near a square: a list for each, end to end
  const count = new Uint32Array(NU * NV + 1),
    each = f => {
      for (let r = 0; r < nr; r++)
        for (let i = first[r]; i < first[r + 1] - 1; i++) {
          const pad = (REACH + 1.5) / R,
            c = Math.max(0.05, Math.cos(Math.max(Math.abs(la[i]), Math.abs(la[i + 1])))),
            u0 = Math.floor((Math.min(lo[i], lo[i + 1]) - pad / c + Math.PI) / CELL),
            u1 = Math.floor((Math.max(lo[i], lo[i + 1]) + pad / c + Math.PI) / CELL),
            v0 = clamp(Math.floor((Math.min(la[i], la[i + 1]) - pad + Math.PI / 2) / CELL), 0, NV - 1),
            v1 = clamp(Math.floor((Math.max(la[i], la[i + 1]) + pad + Math.PI / 2) / CELL), 0, NV - 1);
          for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) f(v * NU + (((u % NU) + NU) % NU), i);
        }
    };
  each(k => count[k + 1]++);
  for (let k = 0; k < NU * NV; k++) count[k + 1] += count[k];
  const list = new Uint32Array(count[NU * NV]),
    at = count.slice();
  each((k, i) => (list[at[k]++] = i));
  return { lo, la, level, half, first, info, count, list };
}

export function makeRivers(vnoise) {
  let D = null;
  /** what the last call of near() found. d: from its middle; half: half its breadth; level: of its water, not yet
      stretched like the land; seg, t: where along it */
  const at = { d: 1e9, half: 0, level: 0, seg: -1, t: 0 };
  /** a river does not run in straight lines from one point of the map to the next: how far off it is here, km */
  const _w = { x: 0, y: 0 };
  function bend(x, y, z) {
    const f = R / 5.2,
      g = R / 1.7,
      h = R / 0.62;
    _w.x =
      (vnoise(x * f + 1.3, y * f + 8.1, z * f - 2.7) - 0.5) * 2.3 +
      (vnoise(x * g - 4.1, y * g + 2.2, z * g + 6.4) - 0.5) * 0.74 +
      (vnoise(x * h + 7.7, y * h - 1.4, z * h + 3.8) - 0.5) * 0.17;
    _w.y =
      (vnoise(x * f - 6.2, y * f + 3.4, z * f + 9.6) - 0.5) * 2.3 +
      (vnoise(x * g + 5.8, y * g - 7.3, z * g + 0.9) - 0.5) * 0.74 +
      (vnoise(x * h - 2.9, y * h + 6.1, z * h - 8.5) - 0.5) * 0.17;
    return _w;
  }
  function near(x, y, z, lo, la) {
    at.d = 1e9;
    at.seg = -1;
    if (!D) return 1e9;
    const k = clamp(Math.floor((la + Math.PI / 2) / CELL), 0, NV - 1) * NU + clamp(Math.floor((lo + Math.PI) / CELL), 0, NU - 1),
      a = D.count[k],
      b = D.count[k + 1];
    if (a === b) return 1e9;
    const w = bend(x, y, z),
      c = Math.cos(la) * R,
      LO = D.lo,
      LA = D.la;
    let best = 1e9;
    for (let q = a; q < b; q++) {
      const i = D.list[q];
      let ax = LO[i] - lo;
      if (ax > Math.PI) ax -= 2 * Math.PI;
      else if (ax < -Math.PI) ax += 2 * Math.PI;
      ax = ax * c - w.x;
      const ay = (LA[i] - la) * R - w.y,
        dx = (LO[i + 1] - LO[i]) * c,
        dy = (LA[i + 1] - LA[i]) * R,
        t = clamp(-(ax * dx + ay * dy) / (dx * dx + dy * dy + 1e-12), 0, 1),
        px = ax + dx * t,
        py = ay + dy * t,
        d = Math.sqrt(px * px + py * py),
        // where two meet, the broader one counts
        e = d - (D.half[i] + (D.half[i + 1] - D.half[i]) * t);
      if (e < best) {
        best = e;
        at.d = d;
        at.seg = i;
        at.t = t;
      }
    }
    if (at.seg >= 0) {
      const i = at.seg;
      at.half = D.half[i] + (D.half[i + 1] - D.half[i]) * at.t;
      at.level = D.level[i] + (D.level[i + 1] - D.level[i]) * at.t;
    }
    return at.d;
  }
  /** the water's surface of every river within `r` km of a place: a ribbon along each. C: a unit vector, the middle;
      the positions are from C * R. shore: how far it is to the sea, for where the river ends in it. Gives pos (xyz),
      river (across -1..1, km along it, half its breadth, how steep: m a km) and how much it shows (0 at its ends) */
  function ribbons(C, r, shore) {
    if (!D) return null;
    const lo0 = Math.atan2(C[1], C[0]),
      la0 = Math.asin(clamp(C[2], -1, 1)),
      c0 = Math.max(0.05, Math.cos(la0)),
      seen = new Set(),
      v0 = clamp(Math.floor((la0 - r / R + Math.PI / 2) / CELL), 0, NV - 1),
      v1 = clamp(Math.floor((la0 + r / R + Math.PI / 2) / CELL), 0, NV - 1),
      u0 = Math.floor((lo0 - r / R / c0 + Math.PI) / CELL),
      u1 = Math.floor((lo0 + r / R / c0 + Math.PI) / CELL);
    for (let v = v0; v <= v1; v++)
      for (let u = u0; u <= u1; u++) {
        const k = v * NU + (((u % NU) + NU) % NU);
        for (let q = D.count[k]; q < D.count[k + 1]; q++) seen.add(D.list[q]);
      }
    const segs = [...seen].sort((a, b) => a - b),
      pos = [],
      riv = [],
      show = [],
      idx = [];
    // the spot whose bent place is on the line: found by going back and forth a few times
    const P = { x: 0, y: 0, z: 0, e: 0, n: 0 },
      place = (lo, la) => {
        let e = 0,
          n = 0,
          x = 0,
          y = 0,
          z = 0;
        const c = Math.max(0.02, Math.cos(la));
        for (let k = 0; k < 5; k++) {
          const a = lo + e / (R * c),
            b = la + n / R,
            cb = Math.cos(b);
          x = cb * Math.cos(a);
          y = cb * Math.sin(a);
          z = Math.sin(b);
          if (k === 4) break;
          const w = bend(x, y, z);
          e = -w.x;
          n = -w.y;
        }
        P.x = x;
        P.y = y;
        P.z = z;
      };
    let run = null,
      last = -2;
    const end = () => {
      if (!run || run.length < 2) return;
      const n = run.length,
        b0 = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const p = run[i],
          a = run[Math.max(0, i - 1)],
          b = run[Math.min(n - 1, i + 1)];
        // across: square to the way on and to the upright
        let tx = b.x - a.x,
          ty = b.y - a.y,
          tz = b.z - a.z;
        let sx = ty * p.z - tz * p.y,
          sy = tz * p.x - tx * p.z,
          sz = tx * p.y - ty * p.x;
        const l = Math.hypot(sx, sy, sz) || 1,
          h = R + p.level * HEIGHT_EXAG + 0.0004,
          w = p.half * 1.12;
        for (const s of [-1, 1]) {
          pos.push(p.x * h - C[0] * R + (s * w * sx) / l, p.y * h - C[1] * R + (s * w * sy) / l, p.z * h - C[2] * R + (s * w * sz) / l);
          riv.push(s * 1.12, p.along, p.half, p.steep);
          show.push(p.show);
        }
        if (i) {
          const k = b0 + i * 2;
          idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
        }
      }
    };
    let along = 0;
    for (const i of segs) {
      if (i !== last + 1 || D.first.includes(i)) {
        end();
        run = [];
        along = (i * 7.13) % 500;
      }
      const dx = (D.lo[i + 1] - D.lo[i]) * Math.cos(D.la[i]) * R,
        dy = (D.la[i + 1] - D.la[i]) * R,
        len = Math.hypot(dx, dy) || 1e-6,
        far = Math.hypot((D.lo[i] - lo0) * c0, D.la[i] - la0) * R,
        n = Math.max(1, Math.ceil(len / (far < 14 ? 0.11 : far < 30 ? 0.25 : 0.6))),
        steep = ((D.level[i] - D.level[i + 1]) * 1000) / len;
      for (let k = run.length ? 1 : 0; k <= n; k++) {
        const t = k / n;
        place(D.lo[i] + (D.lo[i + 1] - D.lo[i]) * t, D.la[i] + (D.la[i + 1] - D.la[i]) * t);
        run.push({
          x: P.x,
          y: P.y,
          z: P.z,
          level: D.level[i] + (D.level[i + 1] - D.level[i]) * t,
          half: D.half[i] + (D.half[i + 1] - D.half[i]) * t,
          along: along + len * t,
          steep,
          show: shore ? clamp((shore(P.x, P.y, P.z) + 0.05) / 0.25, 0, 1) : 1,
        });
      }
      along += len;
      last = i;
    }
    end();
    if (!idx.length) return null;
    return { pos: new Float32Array(pos), riv: new Float32Array(riv), show: new Float32Array(show), idx: new Uint32Array(idx) };
  }
  return {
    at,
    near,
    ribbons,
    bend,
    get on() {
      return !!D;
    },
    get data() {
      return D;
    },
    set(d) {
      D = d;
    },
  };
}
