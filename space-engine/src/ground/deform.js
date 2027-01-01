// Terrain deformation: the one record of everything that has been done to the planet's ground.
// The terrain asks it "how much lower (or higher) is the ground in this direction?" whenever it builds a
// patch, the ship asks the same thing for collisions, and the shader gets the hottest craters for glow.
// So an impact made from orbit is the same hole when you fly down into it: there is no second model.
//
// Craters are stored analytically (centre, radius, depth), not as a picture, so they are as sharp at
// 10 m as they are from space. A bore is a crater with steep walls that can be deepened in place.
import { R, clamp } from '../engine/num.js';
import { CAVES_OFF } from '../engine/settings.js';

/* True 3D ground (v118), after Unreal Engine's Mesh Terrain: the walls of large holes hang over. The ground stays one
   mesh, with a height for every direction; but each step in a hole's wall is also moved sideways, outwards, from
   nothing at its lip to the most at its foot. So the lip stands out over a hollow that goes back into the rock, and
   there are caves to fly into. lx, ly, lz (km) say how far a point of the ground has been moved. Who asks for the
   ground under or over a point in space, and not in a direction, asks terrain.js: sheets().
   fr: how far down its step the point is, 0..1; w: how much of that is wall; deep: how far into the hole */
const undercut = (fr, w, deep) => {
  let s;
  if (fr <= 1 - w) {
    const t = fr / (1 - w);
    s = 1 - t * t * (3 - 2 * t);
  } else {
    const t = clamp(((fr - 1 + w) / w - 0.22) / 0.5, 0, 1);
    s = t * t * (3 - 2 * t);
  }
  const d = clamp((deep - 0.02) / 0.2, 0, 1);
  return s * d * d * (3 - 2 * d);
};

function hsh(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function vn(x, y, z) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z),
    fx = x - xi,
    fy = y - yi,
    fz = z - zi,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    w = fz * fz * (3 - 2 * fz),
    L = (a, b, t) => a + (b - a) * t;
  return L(
    L(L(hsh(xi, yi, zi), hsh(xi + 1, yi, zi), u), L(hsh(xi, yi + 1, zi), hsh(xi + 1, yi + 1, zi), u), v),
    L(L(hsh(xi, yi, zi + 1), hsh(xi + 1, yi, zi + 1), u), L(hsh(xi, yi + 1, zi + 1), hsh(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}

/** km of ground eaten by fire along a unit direction: the fire's coarse grid (256 x 128), smoothed, then made lumpy so
    it reads as eroded rock */
export function meltAt(m, x, y, z, lo = Math.atan2(y, x), la = Math.asin(clamp(z, -1, 1))) {
  const W = 256,
    H = 128; // lo, la: its longitude and latitude, if the caller has them already
  const u = (lo / (2 * Math.PI) + 0.5) * W - 0.5,
    v = clamp((la / Math.PI + 0.5) * H - 0.5, 0, H - 1.001),
    i0 = Math.floor(u),
    j0 = Math.floor(v),
    fu = u - i0,
    fv = v - j0,
    a = ((i0 % W) + W) % W,
    b = (a + 1) % W;
  const s = (m[j0 * W + a] * (1 - fu) + m[j0 * W + b] * fu) * (1 - fv) + (m[(j0 + 1) * W + a] * (1 - fu) + m[(j0 + 1) * W + b] * fu) * fv;
  return s <= 0.01 ? 0 : s * (0.35 + 1.1 * vn(x * 34, y * 34, z * 34)) * (0.8 + 0.4 * vn(x * 140, y * 140, z * 140));
}

const LEAN = 0.065; // the most a wall is moved, in radii of its hole. A step is twice as wide as that
let serial = 0; // every crater gets a number, so the worker can tell which it already has
const _q = { cut: 0, rim: 0, burn: 0, r: 0 };
const CELL = 5,
  NX = 360 / CELL,
  NY = 180 / CELL; // lookup grid, degrees
const dist = (x, y, z) => Math.sqrt(x * x + y * y + z * z); // Math.hypot is many times slower
const MID = new Float64Array(NX * NY * 3); // the middle of every cell

for (let j = 0; j < NY; j++) {
  const la = (((j + 0.5) * CELL - 90) * Math.PI) / 180,
    cl = Math.cos(la),
    sl = Math.sin(la);
  for (let i = 0; i < NX; i++) {
    const lo = (((i + 0.5) * CELL - 180) * Math.PI) / 180;
    MID.set([cl * Math.cos(lo), cl * Math.sin(lo), sl], (j * NX + i) * 3);
  }
}

const cellAt = (lo, la) =>
  clamp(Math.floor(((la * 180) / Math.PI + 90) / CELL), 0, NY - 1) * NX + clamp(Math.floor(((lo * 180) / Math.PI + 180) / CELL), 0, NX - 1);

export const makeDeform = () => ({
  list: [], // { x, y, z, a (angular radius), r (km), depth (km), rim (km), bore, t0 (time of last heating), big }
  grid: Array.from({ length: NX * NY }, () => []),
  maxCut: 0, // deepest cut so far, km
  cellOf(x, y, z) {
    return cellAt(Math.atan2(y, x), Math.asin(clamp(z, -1, 1)));
  },
  /** add a crater. radius and depth in km. Returns it. */
  add(dir, r, depth, now, bore = false, gouge = false) {
    this.version++;
    const floor = bore ? 0 : this.sample(dir.x, dir.y, dir.z, _q).cut;
    // a hit inside an existing crater digs that one deeper instead; big rocks dig a third of the way to the core each time
    if (!bore && !gouge)
      for (const c of this.grid[this.cellOf(dir.x, dir.y, dir.z)])
        if (!c.bore && !c.gouge && c.r >= r * 0.6 && dist(c.x - dir.x, c.y - dir.y, c.z - dir.z) < c.a * 0.5) {
          this.dig(c, r > 100 ? R * 0.34 : depth, now);
          return c;
        }
    const c = {
      seed: Math.random() * 90,
      x: dir.x,
      y: dir.y,
      z: dir.z,
      r,
      a: r / R,
      total: 0,
      depth: 0,
      rim: bore ? 0 : Math.min(depth * 0.1, 6),
      bore,
      gouge,
      t0: now,
      through: false,
      lean: bore || CAVES_OFF ? 0 : LEAN,
    }; // gouge: a bite of its own, never deepened in place, so it can never become a shaft
    c.stack = floor > depth * 0.3; // it landed in ground already dug out: this one is dug down from that floor, not from the old surface
    this.dig(c, depth, now);
    if (c.stack) this.maxCut = Math.max(this.maxCut, Math.min(R * 0.97, floor + depth));
    return this.file(c);
  },
  /** a bite whose floor is given outright, below the ground as it was born (drill.js): bites that overlap make one
      hole, and never add up. It starts flat; sink() lowers it */
  bite(dir, r, depth, now, sea) {
    this.version++;
    const c = {
      seed: Math.random() * 90,
      x: dir.x,
      y: dir.y,
      z: dir.z,
      r,
      a: r / R,
      total: 0,
      depth: 0,
      rim: 0,
      bore: false,
      gouge: true,
      t0: now,
      through: false,
      sea,
    };
    return this.file(c);
  },
  sink(c, depth, now) {
    if (depth <= c.depth) return;
    this.version++;
    c.depth = c.total = Math.min(depth, R * 0.97);
    c.rim = Math.min(c.depth * 0.1, 6);
    c.t0 = now;
    c.wetT = 0;
    c.lim = undefined;
    this.maxCut = Math.max(this.maxCut, c.depth);
  },
  file(c) {
    if (c.id === undefined) c.id = ++serial;
    this.list.push(c);
    // file it under every grid cell it can affect: the scorch ends at 2.6 radii, but a ragged outline can carry that out
    // to 3.8
    const reach = c.a * 3.8 + 0.075,
      cr = Math.cos(Math.min(reach, Math.PI));
    for (let q = 0, o = 0; q < NX * NY; q++, o += 3) if (MID[o] * c.x + MID[o + 1] * c.y + MID[o + 2] * c.z >= cr) this.grid[q].push(c);
    return c;
  },
  /** Mould the ground: a soft dent that ADDS to whatever is there. Dents melt into each other, so dragging a beam cuts
      a trench and repeated hits scoop the planet into any shape (Worldshatter's smooth carving, on a heightfield). */
  /** the sea runs back into holes in its bed, unless they are so deep that it boils away. Returns the ones whose level
      has moved */
  flood(dt) {
    let moved = null;
    for (const c of this.list) {
      if (!c.sea || c.through || c.lim <= 0) continue;
      if ((c.floor || c.depth) > 260) continue;
      c.wetT = (c.wetT || 0) + dt;
      if (c.wetT < 2) continue;
      const f = clamp((c.wetT - 2) / (7 + c.depth * 0.12), 0, 1),
        lim = c.depth * (1 - f) * (1 - f);
      if (c.lim === undefined || c.lim > 1e8 || c.lim - lim > Math.max(1.5, c.depth * 0.05) || f === 1) {
        c.lim = f === 1 ? 0 : lim;
        this.version++;
        (moved = moved || []).push(c);
      }
    }
    return moved;
  },
  version: 0, // goes up with every change, so the break-up knows whether its pieces are still up to date
  mold(dir, r, depth, now) {
    this.version++;
    for (const c of this.grid[this.cellOf(dir.x, dir.y, dir.z)])
      if (c.soft && c.r > r * 0.6 && c.r < r * 1.7 && dist(c.x - dir.x, c.y - dir.y, c.z - dir.z) < c.a * 0.4) {
        c.wetT = 0;
        c.lim = undefined;
        c.depth = Math.min(c.depth + depth, R * 0.93);
        c.total = c.depth;
        c.t0 = now;
        this.maxCut = Math.max(this.maxCut, c.depth);
        return c;
      }
    const c = {
      seed: Math.random() * 90,
      soft: true,
      x: dir.x,
      y: dir.y,
      z: dir.z,
      r,
      a: r / R,
      total: depth,
      depth,
      rim: 0,
      bore: false,
      t0: now,
      through: false,
    };
    this.maxCut = Math.max(this.maxCut, depth);
    return this.file(c);
  },
  /** put ground back inside an angle: every hole there gets shallower by the share k, and is forgotten once it is gone */
  heal(dir, ang, k) {
    this.version++;
    let n = 0;
    for (const c of this.list) {
      if (c.through || Math.acos(clamp(c.x * dir.x + c.y * dir.y + c.z * dir.z, -1, 1)) > ang) continue;
      c.depth *= 1 - k;
      c.total = c.depth;
      c.rim *= 1 - k;
      n++;
      if (c.depth < 0.4) c.dead = true;
    }
    if (this.list.some(c => c.dead)) {
      this.list = this.list.filter(c => !c.dead);
      this.grid.forEach((g, i) => {
        if (g.some(c => c.dead)) this.grid[i] = g.filter(c => !c.dead);
      });
    }
    return n;
  },
  /** forget one hole: the ground there is as it was before it */
  drop(c) {
    this.version++;
    c.dead = true;
    this.list = this.list.filter(q => q !== c);
    this.grid.forEach((g, i) => {
      if (g.includes(c)) this.grid[i] = g.filter(q => q !== c);
    });
  },
  melted: false,
  extra: null, // extra(x, y, z) -> km of ground eaten by fire there (set by the fire model)
  /** a beam held on one spot: deepen the bore that is already there, or start one */
  bore(dir, r, addDepth, now) {
    for (const c of this.grid[this.cellOf(dir.x, dir.y, dir.z)])
      if (c.bore && dist(c.x - dir.x, c.y - dir.y, c.z - dir.z) < c.a * 0.4) {
        this.dig(c, addDepth, now);
        return c;
      }
    return this.add(dir, r, addDepth, now, true);
  },
  /** deepen a crater. The pit itself stops near the planet's centre; keep digging and it comes out the far side */
  dig(c, more, now) {
    this.version++;
    c.wetT = 0;
    c.lim = undefined;
    c.total += more;
    c.depth = Math.min(c.total, R * 0.97);
    c.t0 = now;
    this.maxCut = Math.max(this.maxCut, c.depth);
    if (!c.through && c.total >= R * 1.98) {
      c.through = true;
      c.rho = c.bore ? c.r : c.r * 0.5;
      this.tunnels.push(c);
    } // a hole clean through
  },
  small: [], // the newest holes of the blasters: the ground is made fine enough to show them (visit in terrain.js)
  tunnels: [],
  /** distance to the wall if point p (km, planet-centred) is inside a through-hole, else -1 */
  inTunnel(p) {
    for (const c of this.tunnels) {
      const X = p.x - (c.ox || 0),
        Y = p.y - (c.oy || 0),
        Z = p.z - (c.oz || 0),
        k = X * c.x + Y * c.y + Z * c.z,
        end = c.s1 === undefined ? 1e9 : c.s1,
        d = dist(X - c.x * k, Y - c.y * k, Z - c.z * k),
        rho = c.drill ? c.rho * 0.8 : c.rho;
      if (d < rho && k < end) return Math.min(rho - d, end - k);
    }
    return -1;
  },
  /** a straight shaft along any line, not only through the middle. o: the line's nearest point to the planet's centre,
      d: its direction, rho: radius, s1: how far along the line it reaches, from o (km). mouths: where it opens on the
      ground */
  drill(o, d, rho, s1, now) {
    const c = {
      drill: true,
      bore: true,
      ox: o.x,
      oy: o.y,
      oz: o.z,
      x: d.x,
      y: d.y,
      z: d.z,
      rho,
      r: rho,
      a: rho / R,
      depth: R,
      s1,
      t0: now,
      through: true,
      mouths: [],
    };
    this.tunnels.push(c);
    this.version++;
    return c;
  },
  /** open mouths of shafts in the sea: the water runs into them */
  drains() {
    const out = [];
    for (const c of this.tunnels) if (c.mouths) for (const m of c.mouths) if (m.sea) out.push(m);
    return out;
  },
  /** ground change along a unit direction: out.cut (km lower), out.rim (km higher), out.burn (0..1 scorched), out.r
      (size of the crater that matters most, km) */
  /** take over another record's craters (the worker's copy of the page's). Only new ones have to be filed again */
  sync(list) {
    const known = this.byId || (this.byId = new Map()),
      seen = new Set();
    let gone = false;
    for (const c of list) {
      seen.add(c.id);
      const k = known.get(c.id);
      if (k) Object.assign(k, c);
    }
    for (const id of known.keys())
      if (!seen.has(id)) {
        known.delete(id);
        gone = true;
      }
    if (gone) {
      this.list = this.list.filter(c => known.has(c.id));
      this.grid.forEach((g, i) => {
        if (g.length) this.grid[i] = g.filter(c => known.has(c.id));
      });
    }
    for (const c of list)
      if (!known.has(c.id)) {
        known.set(c.id, c);
        this.file(c);
      }
    if (this.list.some((c, i) => c.id !== list[i].id)) {
      const at = new Map(list.map((c, i) => [c.id, i]));
      this.list.sort((p, q) => at.get(p.id) - at.get(q.id));
    }
  },
  /** lo, la: longitude and latitude, if the caller has them already */
  sample(x, y, z, out, lo = Math.atan2(y, x), la = Math.asin(clamp(z, -1, 1))) {
    out.cut = out.rim = out.burn = 0;
    out.r = 0;
    out.wet = false;
    out.land = false;
    out.melt = 0;
    out.soft = 0;
    out.hard = 0;
    out.lx = out.ly = out.lz = 0;
    let soft = 0,
      stack = 0,
      sea = 1e9;
    const L = this.grid[cellAt(lo, la)];
    for (let k = 0; k < L.length; k++) {
      const c = L[k],
        qx = x - c.x,
        qy = y - c.y,
        qz = z - c.z,
        q2 = qx * qx + qy * qy + qz * qz;
      if (q2 >= 14.44 * c.a * c.a) continue;
      let t = Math.sqrt(q2) / c.a; // distance in crater radii
      // not the wide sag round a big crater: the sea never left that (height.js), and marking it as water just run
      // back in painted foam over a quarter of an ocean
      if (c.sea && c.lim < sea && t < (c.soft ? 1.6 : 1.3) && !(c.soft && c.r > 300)) sea = c.lim;
      if (c.soft && c.r > 1200) {
        const px = (x - c.x) / c.a,
          py = (y - c.y) / c.a,
          pz = (z - c.z) / c.a,
          s = c.seed; // a dent this size shows its outline from orbit: make it wander
        t *=
          0.7 + 0.42 * vn(px * 1.7 + s, py * 1.7 + s * 1.7, pz * 1.7 + s * 0.6) + 0.26 * vn(px * 6 + s * 2.1, py * 6 + s, pz * 6 + s * 1.3);
      }
      if (c.soft) {
        if (t < 1.6) {
          const u = 1 - (t * t) / 2.56;
          soft += c.depth * u * u * u;
          if (!out.r) out.r = c.r;
        }
        const b = t < 1.3 ? 1 : 1 - (t - 1.3) / 1.3;
        if (b > out.burn) out.burn = b;
        continue;
      }
      let chunk = 0,
        over = 0;
      // tiny: made by the blasters (blast.js). A hole like the big ones in every way, only small
      if (!c.bore && (c.r > 12 || c.tiny)) {
        // a real hole is not a bowl: the edge is ragged where slabs came away, and the walls drop in broken steps
        const px = (x - c.x) / c.a,
          py = (y - c.y) / c.a,
          pz = (z - c.z) / c.a,
          s = c.seed;
        const lobe = vn(px * 1.5 + s, py * 1.5 + s * 1.7, pz * 1.5 + s * 0.6),
          bite = vn(px * 4.2 + s * 2.1, py * 4.2 + s, pz * 4.2 + s * 1.3);
        t = t * (0.72 + 0.56 * lobe) + (bite - 0.5) * 0.22;
        if (t < 0) t = 0;
        chunk = bite;
      }
      if (t >= 2.6) continue;
      if (c.tiny && !c.sea) out.land = true;
      if (t < 1) {
        const u = 1 - (c.bore ? t * t * t * t : t * t);
        let p = c.bore ? u : u * u;
        if (!c.bore && (c.r > 12 || c.tiny)) {
          const v = p * 5 + chunk * 1.6,
            fl = Math.floor(v),
            fr = v - fl,
            w = c.r < 250 ? 0.14 : c.r > 1100 ? 0.6 : 0.14 + (0.46 * (c.r - 250)) / 850,
            e = fr <= 1 - w ? 0 : (fr - 1 + w) / w,
            st = Math.min(1, (fl + e * e * (3 - 2 * e)) / 5 + 0.04);
          if (c.lean && fl < 5) {
            const s = c.seed,
              px = qx / c.a,
              py = qy / c.a,
              pz = qz / c.a,
              n = clamp((vn(px * 2.6 + s * 3.1, py * 2.6 + s * 0.7, pz * 2.6 + s) - 0.34) / 0.3, 0, 1); // hollows here, sheer walls there
            over = c.lean * undercut(fr, w, p) * n * n * (3 - 2 * n);
          }
          p = p + (st - p) * 0.6;
        } /* the bigger the hole, the wider each step's face: from orbit the ground's mesh is too coarse for sheer cliffs, and they came out as saw teeth */ // blocks missing, not a smooth slope
        const d = c.depth * p;
        if (c.stack) {
          stack += d;
          out.r = c.r;
        } else if (d > out.cut) {
          out.cut = d;
          out.r = c.r;
          const q = over > 0 ? (over * c.r) / Math.sqrt(q2) : 0;
          out.lx = qx * q;
          out.ly = qy * q;
          out.lz = qz * q;
        }
      }
      if (c.rim) {
        const e = (t - 1.05) / 0.24,
          h = c.rim * Math.exp(-e * e);
        if (h > out.rim) out.rim = h;
      }
      // 1.3: open ground that shows from any height, however shallow (cutK in terrain_shader.js)
      const b = t < 1.15 ? (c.tiny && t < 1.02 ? 1.3 : 1) : 1 - (t - 1.15) / 1.45;
      if (b > out.burn) out.burn = b;
      if (!out.r) out.r = c.r;
    }
    out.hard = out.cut + stack;
    out.soft = soft;
    if (soft > 0) out.cut = Math.max(out.cut, soft) + 0.6 * Math.min(out.cut, soft); // soft dents add to each other and deepen hard craters
    out.cut += stack;
    if (this.extra) {
      const m = this.extra(x, y, z, lo, la);
      if (m > 0) {
        out.cut += m;
        out.melt = m;
        const b = Math.min(1, m / 6);
        if (b > out.burn) out.burn = b;
        if (!out.r) out.r = 200;
      }
    } // ground eaten by fire
    if (out.cut > R * 0.97) out.cut = R * 0.97;
    if (out.cut > sea && out.cut < 300) {
      out.wet = true;
      out.dry = out.cut;
      out.dryBurn = out.burn;
      out.dryRim = out.rim;
      out.cut = sea;
      out.burn = sea > 0 ? 2 : 0;
      out.rim = 0;
      return out;
    } /* only a hole the sea can fill: where something far deeper has been dug through the same spot, the water drains away. (A small flooded crater used to put the old surface back over a pit thousands of km deep.) dry: what is there without the water, for ground that is land (height.js) */ // under water: the surface of the sea, not the bed. burn 2 tells the shader
    if (out.cut > 0.02) out.rim *= Math.max(0, 1 - out.cut / (out.rim + 0.02)); // no rim standing inside another hole
    return out;
  },
  /** how hot is a crater now? fresh ones glow, big ones stay molten for good */
  heat(c, now) {
    if (c.tiny) return 0.75 * Math.exp(-(now - c.t0) / 5); // a small hole cools in seconds
    const age = now - c.t0,
      tau = 20 + Math.min(c.r, 400) * 0.25;
    return Math.max(c.r > 80 || c.depth > 60 ? 0.3 : 0, Math.exp(-age / tau));
  },
  clear() {
    this.melted = false;
    this.list.length = 0;
    this.small.length = 0;
    this.tunnels.length = 0;
    this.grid.forEach(g => (g.length = 0));
    this.maxCut = 0;
  },
});
