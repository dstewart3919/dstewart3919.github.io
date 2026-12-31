/* What the ship and its weapons do to the sea. After the Sea State Ocean app's low jet and its blasts, four or five
   times their size, as the ship is.
     jet      low and fast over the water: the pressure under the hull presses a trench, two walls of white water stand
              up on either side and meet in a plume behind, their crests torn by gusts; it falls back as curtains and
              drifts off as mist. Past the speed of sound the shock draws a V on the sea
     blast    a hit on the surface: a crown and a column, a ring of mist that rolls out, waves
     charge   a hit under water: a flash and a cloud of bubbles, then the sea over it domes up, bursts and falls back
     plunge   the ship going in, or coming out
   All of it is thrown into one pool of white water (spume.js) and pushed into the water itself (ground/wake.js). */
import { MOBILE, V3, clamp, rand as rr, R } from '../engine/world.js';
import { SPLASH_OLD } from '../engine/settings.js';
import { Lens } from '../picture/lens.js';
import { makeSpume, MIST, SHEET, DROPS, BUBBLE } from './spume.js';

const D = MOBILE ? 0.62 : 1, // how many puffs
  G = 9.81e-3, // km/s2
  TAU = 6.2832,
  many = (n, f) => {
    const k = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    for (let i = 0; i < k; i++) f((i + Math.random()) / k, i);
  };

/** how hard the sea answers along the way: broad surges with spikes on top, so that the wall has a torn crest */
const lat = Array.from({ length: 256 }, () => Math.random()),
  vn = x => {
    const i = Math.floor(x),
      t = x - i,
      f = t * t * (3 - 2 * t);
    return lat[i & 255] * (1 - f) + lat[(i + 1) & 255] * f;
  },
  gust = m => 0.55 + 1.2 * vn(m / 47) ** 2 + 0.45 * vn(m / 13 + 90) ** 2;

export function makeSeaFx(B) {
  const Spume = makeSpume(),
    up = new V3(),
    f = new V3(),
    l = new V3(),
    p = new V3(),
    q = new V3(),
    v = new V3(),
    e1 = new V3(),
    e2 = new V3(),
    prev = { on: false, x: 0, y: 0, p: new V3() },
    here = { x: 0, y: 0 },
    due = [];
  const STILL = { line() {}, push() {} };
  let base = R, // how far from the world's middle the water is that was last thrown up
    way = 0, // m flown low over water
    owed = 0,
    now = 0;
  const at = (t, fn) => due.push({ t: now + t, fn }),
    /** a and b square to `up` */
    square = u => {
      e1.set(0, 0, 1).cross(u);
      if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0);
      e1.normalize();
      e2.crossVectors(u, e1);
    };

  function jet(dt, Ship, W) {
    const J = B.Surf.wake.U,
      a = Ship.alt,
      sp = Ship.speed;
    up.copy(Ship.pos).normalize();
    // the sea, or a river (river.js): the same spray stands up from both, but only the sea has the grid of waves
    const sea0 = B.ground.isWater(up),
      L = sea0 || !B.River ? null : B.River.level(up);
    base = R + (L || 0);
    const over = !SPLASH_OLD && !Ship.sub && !Ship.landed && a < 0.4 && Ship.push + sp > 0.03 && B.Surf.near > 0.6 && (sea0 || L !== null);
    const str = over ? clamp(1.25 - a / 0.11, 0, 1.1) * clamp(sp / 0.2, 0.35, 1.35) * clamp((sp - 0.04) / 0.05, 0, 1) : 0,
      mach = sp / 0.34,
      shock = over && mach > 1.02 ? clamp((mach - 1.02) * 6, 0, 1) * clamp(1.2 - a / 0.33, 0, 1) : 0;
    // skimming the waves throws drops on the glass
    if (str > 0.7 && a < 0.022) Lens.spray(0.3 * clamp((0.022 - a) / 0.012, 0, 1) * clamp(sp / 0.2, 0, 1));
    J.uJwB.value.x += (str - J.uJwB.value.x) * Math.min(1, dt * 8);
    J.uJwB.value.y += (shock - J.uJwB.value.y) * Math.min(1, dt * 6);
    J.uJwB.value.z = 1 / Math.sqrt(Math.max(mach * mach - 1, 0.05));
    if (J.uJwB.value.x < 0.004) J.uJwB.value.x = 0;
    if (J.uJwB.value.y < 0.004) J.uJwB.value.y = 0;
    if (!over) {
      prev.on = false;
      return;
    }
    f.copy(Ship.vd || Ship.f)
      .addScaledVector(up, -(Ship.vd || Ship.f).dot(up))
      .normalize();
    l.crossVectors(f, up); // to the right
    if (L !== null) {
      B.River.wake(up, f, str, sp);
      W = STILL;
    }
    const sea = p.copy(up).multiplyScalar(base),
      x = B.Surf.mapX(sea),
      y = B.Surf.mapY(sea),
      fx = B.Surf.mapX(f),
      fy = B.Surf.mapY(f),
      n = Math.hypot(fx, fy) || 1;
    J.uJwA.value.set(x, y, fx / n, fy / n);
    if (!prev.on || Math.hypot(x - prev.x, y - prev.y) > 2) {
      Object.assign(prev, { on: true, x, y });
      prev.p.copy(sea);
      return;
    }
    const km = Math.hypot(x - prev.x, y - prev.y),
      m = km * 1000;
    if (str > 0.02 && m > 0.05) {
      const lx = fy / n,
        ly = -fx / n,
        lag = 0.012 + a * 0.25,
        x0 = prev.x - (fx / n) * lag,
        y0 = prev.y - (fy / n) * lag,
        x1 = x - (fx / n) * lag,
        y1 = y - (fy / n) * lag,
        pk = m / (m + 26);
      // the trench, with lips, and the two walls it throws up
      W.line(x0, y0, x1, y1, -30, -5 * str * pk, -26 * str * pk, 0.42 * str);
      W.line(x0, y0, x1, y1, 17, -2.4 * str * pk, -16 * str * pk, 0.25 * str);
      for (const s of [-1, 1])
        W.line(
          x0 + lx * s * 0.037,
          y0 + ly * s * 0.037,
          x1 + lx * s * 0.037,
          y1 + ly * s * 0.037,
          11,
          4 * str * pk,
          12 * str * pk,
          1.05 * str * gust(way),
        );
      const rise = Math.min(0.46 * sp, 0.16) * str, // km/s
        // the faster, the fewer to a metre, and each larger
        k = D * Math.min(1, (MOBILE ? 200 : 420) / Math.max((m / Math.max(dt, 1e-3)) * 1.3, 1)),
        big = Math.min(1.9, 1 / Math.sqrt(Math.max(k / D, 0.2)));
      const from = t =>
        q
          .copy(prev.p)
          .lerp(sea, t)
          .addScaledVector(f, -lag - 0.012);
      many(m * 1.0 * k, t => {
        // the walls: up and outwards on both sides, leaning along with the ship
        const g = gust(way + m * t),
          s = Math.random() < 0.5 ? -1 : 1,
          h = Math.pow(Math.random(), 0.8),
          solid = Math.random() < 0.8;
        from(t).addScaledVector(l, s * rr(0.028, 0.041));
        v.copy(f)
          .multiplyScalar(sp * rr(0.05, 0.22))
          .addScaledVector(l, s * rise * rr(0.12, 0.42))
          .addScaledVector(up, rise * g * (0.16 + 0.86 * h));
        Spume.add(
          q,
          v,
          rr(0.0032, 0.0062) * big,
          rr(0.003, 0.0075) * big,
          rr(1.8, 3.8),
          solid ? 0.97 : 0.5,
          rr(0.75, 1.25),
          G * rr(0.6, 1),
          solid ? SHEET : MIST,
          0,
          0.42,
        );
      });
      many(m * 0.03 * k, t => {
        // the mist that is left hanging, long after
        const s = Math.random() < 0.5 ? -1 : 1;
        from(t)
          .addScaledVector(l, s * rr(0.03, 0.06))
          .addScaledVector(up, 0.01);
        v.copy(f)
          .multiplyScalar(sp * rr(0.02, 0.1))
          .addScaledVector(l, s * rr(0.002, 0.01))
          .addScaledVector(up, rise * rr(0.15, 0.5));
        Spume.add(
          q,
          v,
          rr(0.006, 0.01) * big,
          rr(0.007, 0.012) * big,
          rr(4, 7),
          0.32,
          rr(0.3, 0.5),
          G * rr(0.05, 0.12),
          MIST,
          rr(1, 2.4),
          0.2,
        );
      });
      many(m * 0.1 * k, t => {
        // a low skirt that starts under the hull and fans out
        const s = Math.random() < 0.5 ? -1 : 1;
        from(t)
          .addScaledVector(f, 0.03)
          .addScaledVector(l, s * rr(0.01, 0.024));
        v.copy(f)
          .multiplyScalar(sp * rr(0.1, 0.35))
          .addScaledVector(l, s * rr(0.05, 0.13) * str)
          .addScaledVector(up, rr(0.001, 0.007) * str);
        Spume.add(q, v, rr(0.003, 0.006) * big, rr(0.008, 0.018) * big, rr(0.9, 1.7), 0.3, rr(0.9, 1.5), G * 0.2, MIST);
      });
      many(m * 0.3 * k, t => {
        const s = Math.random() < 0.5 ? -1 : 1;
        from(t).addScaledVector(l, s * rr(0.024, 0.042));
        v.copy(f)
          .multiplyScalar(sp * rr(0, 0.25))
          .addScaledVector(l, s * rr(-0.1, 0.6) * rise)
          .addScaledVector(up, rise * rr(0.35, 1.15));
        Spume.add(q, v, rr(0.005, 0.011), 0.003, rr(1.8, 3.6), 0.95, rr(0.12, 0.3), G, DROPS);
      });
    }
    {
      // slow and low, the engines blow the water flat and drive spray out from under the hull
      const blow = clamp(1 - a / 0.13, 0, 1) * clamp(Ship.burn - 0.3, 0, 1.5) * clamp(1.2 - sp / 0.12, 0, 1);
      if (blow > 0.02) {
        W.push(x, y, 26, -7 * blow * dt, 0, 0.6 * blow);
        W.push(x, y, -44, 0, -5 * blow * dt, 0.5 * blow);
        owed += dt * 70 * D * blow;
        square(up);
        while (owed > 1) {
          owed--;
          const t = Math.random() * TAU,
            r = rr(0.012, 0.03);
          l.copy(e1).multiplyScalar(Math.cos(t)).addScaledVector(e2, Math.sin(t));
          q.copy(sea).addScaledVector(l, r);
          v.copy(l)
            .multiplyScalar(rr(0.02, 0.06) * (0.5 + blow))
            .addScaledVector(up, rr(0.001, 0.012) * blow);
          const solid = Math.random() < 0.35;
          Spume.add(
            q,
            v,
            rr(0.002, 0.0045),
            rr(0.005, 0.012),
            rr(1.1, 2.6),
            solid ? 0.7 : 0.34,
            rr(0.7, 1.3),
            G * rr(0.2, 0.5),
            solid ? DROPS : MIST,
            0,
            0.3,
          );
        }
      }
    }
    way += m;
    prev.x = x;
    prev.y = y;
    prev.p.copy(sea);
  }

  /** a ring of mist that rolls out along the water. c: middle, on the surface; r: km; s: km/s */
  function surge(c, u, r, s, n, thick = 0.5, slow = 1) {
    square(u);
    many(n * D, t => {
      const a = t * TAU,
        k = s * (0.45 + 0.6 * Math.pow(Math.random(), 1.4));
      f.copy(e1).multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a));
      q.copy(c)
        .addScaledVector(f, rr(0.45, 1) * r)
        .addScaledVector(u, rr(0.04, 0.12) * r);
      v.copy(f)
        .multiplyScalar(k)
        .addScaledVector(u, rr(0, 0.1) * s);
      Spume.add(q, v, rr(0.1, 0.22) * r, (rr(0.1, 0.24) * r) / slow, rr(3.6, 7.5) * slow, thick, rr(0.4, 0.7) / slow, G * 0.012);
    });
  }
  /** fingers of white water thrown up over a short while. V: km/s. lean: how far they splay, rad; wide: how broad its
      foot */
  function column(c, u, r, V, T, n, lean, wide, t0, slow = 1) {
    square(u);
    const nf = 13,
      fi = [];
    for (let i = 0; i < nf; i++) {
      const a = (i / nf) * TAU + rr(-0.3, 0.3),
        o = lean * (i < 4 ? rr(0, 0.35) : rr(0.55, 1.05));
      fi.push([Math.cos(a), Math.sin(a), o, rr(0.62, 1.08) * (1 - (0.3 * o * Math.random()) / Math.max(lean, 0.01))]);
    }
    const throw_ = (lo, hi) => {
      const g = fi[(Math.random() * nf) | 0],
        w = rr(0.1, 1) * wide * r,
        s = V * g[3] * rr(lo, hi);
      f.copy(e1).multiplyScalar(g[0]).addScaledVector(e2, g[1]);
      q.copy(c)
        .addScaledVector(f, w)
        .addScaledVector(u, rr(0, 0.08) * r);
      v.copy(f)
        .multiplyScalar(Math.sin(g[2]) * s)
        .addScaledVector(u, Math.cos(g[2]) * s);
      return t0 + T * Math.random() ** 1.5;
    };
    many(n * D, () => {
      const d = throw_(0.4, 1);
      Spume.add(
        q,
        v,
        rr(0.08, 0.16) * r,
        (rr(0.07, 0.15) * r) / slow,
        rr(3.0, 5.4) * slow,
        0.86,
        rr(0.35, 0.6) / slow,
        G * rr(0.5, 0.75),
        MIST,
        d,
        0.4,
      );
    });
    many(n * 0.55 * D, () => {
      const d = throw_(0.55, 1.05);
      Spume.add(
        q,
        v,
        rr(0.1, 0.19) * r,
        (rr(0.09, 0.18) * r) / slow,
        rr(1.1, 2.4) * slow,
        0.95,
        rr(0.15, 0.3) / slow,
        G * rr(0.8, 1),
        SHEET,
        d * 0.6,
        0.8,
      );
    });
    many(n * 0.7 * D, () => {
      const d = throw_(0.5, 1.25);
      Spume.add(q, v, rr(0.1, 0.24) * r, (0.04 * r) / slow, rr(2.2, 4.6) * slow, 0.9, rr(0.08, 0.25) / slow, G, DROPS, d, 0);
    });
  }
  /** where a spot of the sea is on the map, km */
  const spot = c => {
    here.x = B.Surf.mapX(c);
    here.y = B.Surf.mapY(c);
    return here;
  };
  /** what it does to the water: small hits on the grid, great ones as rings */
  function waves(c, r, k, t0) {
    const W = B.Surf.wake,
      { x, y } = spot(c),
      m = r * 1000;
    if (m < 90) {
      W.during(t0, t0 + 0.12, (t, dt) => W.push(x, y, m * 0.85, (-Math.min(m * 0.5, 14) * k * dt) / 0.12, 0, 1.2));
      W.during(t0 + 0.45, t0 + 0.7, (t, dt) => W.push(x, y, m * 0.6, (Math.min(m * 0.3, 8) * k * dt) / 0.25, 0, 0.9));
      W.during(t0 + 1.8, t0 + 4.5, () => W.push(x, y, m * 1.2, 0, 0, 0.75));
    } else W.ring(x, y, r, k);
  }

  return {
    Spume,
    /** a hit on the water. dir: where; m: how big, metres. k: how much of the full show (a held trigger) */
    blast(dir, m, k = 1) {
      const r = m / 1000,
        c = dir.clone().normalize().multiplyScalar(R),
        u = dir.clone().normalize(),
        slow = Math.max(1, Math.sqrt(m / 40)),
        V = Math.sqrt(2 * G * r * 3.2) * 1.25;
      column(c, u, r, V, 0.3 * slow, 90 * k, 0.8, 0.7, 0, slow);
      waves(c, r, k, 0);
      at(0.1, () => surge(c, u, r, 2.0 * Math.sqrt(G * r), 34 * k, 0.5, slow));
      const t = (0.3 + 0.9 * Math.sqrt(m / 9.81) * 0.35) * 1; // the hole fills and throws a jet up its middle
      if (k > 0.6) column(c, u, r, V * 0.85, 0.35 * slow, 30 * k, 0.1, 0.12, t, slow);
      if (k > 0.6) at(t + 1.4 * slow, () => surge(c, u, r * 0.7, Math.sqrt(G * r), 20 * k, 0.38, slow));
    },
    /** a rock out of the sky, km wide: a wall of water all round the hole, then a column, kilometres high */
    big(dir, km) {
      const u = dir.clone().normalize(),
        c = u.clone().multiplyScalar(R),
        r = km * 0.6,
        slow = Math.sqrt((r * 1000) / 40),
        V = Math.sqrt(2 * G * r * 3.4) * 1.25;
      column(c, u, r * 1.3, V, 0.6 * slow, 150, 0.95, 1.05, 0, slow);
      column(c, u, r, V * 1.25, 0.8 * slow, 70, 0.14, 0.2, 1.1 * slow, slow);
      B.Surf.wake.ring(B.Surf.mapX(c), B.Surf.mapY(c), r);
      at(0.3, () => surge(c, u, r * 1.4, 2.2 * Math.sqrt(G * r), 60, 0.6, slow));
      at(3 * slow, () => surge(c, u, r * 1.2, 1.3 * Math.sqrt(G * r), 40, 0.45, slow));
    },
    /** a charge going off `deep` metres under */
    charge(dir, m, deep, k = 1) {
      const r = m / 1000,
        u = dir.clone().normalize(),
        c = u.clone().multiplyScalar(R),
        under = u.clone().multiplyScalar(R - deep / 1000),
        sh = clamp(1.12 - deep / (m * 2.4), 0, 1),
        slow = Math.max(1, Math.sqrt(m / 40)),
        lag = 0.1 + deep * 0.006,
        V = Math.sqrt(2 * G * r * 4.6 * Math.max(sh, 0.05)) * 1.25;
      many(80 * D * k, () => {
        f.randomDirection();
        q.copy(under).addScaledVector(f, r * 0.12);
        v.copy(f).multiplyScalar(rr(0.5, 2.6) * r);
        Spume.add(q, v, rr(0.1, 0.24) * r, rr(0.05, 0.14) * r, rr(3, 8), 0.8, 2.2, -G * 0.35, BUBBLE);
      });
      if (sh <= 0) return;
      const W = B.Surf.wake,
        { x, y } = spot(c);
      if (m < 90) {
        // the dome: the whole patch of sea lifts, then the gas vents and leaves a hole
        W.during(lag, lag + 0.22, (t, dt) =>
          W.push(x, y, m * 0.95, 0, ((Math.min(1.1 * Math.sqrt(9.81 * m), 34) * sh * dt) / 0.22) * 2.2, 1.1),
        );
        W.during(lag + 0.75, lag + 1.0, (t, dt) => W.push(x, y, m * 0.62, (-Math.min(0.5 * m, 13) * sh * dt) / 0.25, 0, 0.8));
        W.during(lag + 1.6, lag + 4.4, () => W.push(x, y, m * 1.15, 0, 0, 0.7));
      } else at(lag, () => W.ring(x, y, r, 0.35 + 0.65 * sh));
      column(c, u, r, V, 0.65 * slow, 120 * k * (0.5 + 0.5 * sh), 0.52, 0.4, lag + 0.16, slow);
      at(lag + 0.5, () => surge(c, u, r * 0.9, 1.1 * Math.sqrt(G * r) * sh, 26 * k, 0.45, slow));
      at(lag + (V / G) * 0.95, () => surge(c, u, r * 1.1, 0.95 * Math.sqrt(G * r), 34 * sh * k, 0.4, slow));
    },
    /** the ship breaks the surface. in_: going down. s: km/s */
    plunge(pos, along, s, in_) {
      const u = pos.clone().normalize(),
        c = u.clone().multiplyScalar(R),
        r = 0.026 + s * 0.09;
      column(c, u, r, 0.02 + s * 0.28, 0.3, in_ ? 95 : 70, in_ ? 0.95 : 0.6, 0.8, 0);
      surge(c, u, r, 0.03 + s * 0.12, 26, 0.5);
      waves(c, r, 1, 0);
      many(46 * D, () => {
        // it takes air down with it
        f.randomDirection();
        q.copy(c)
          .addScaledVector(f, r * 0.4)
          .addScaledVector(u, -0.012);
        v.copy(along)
          .multiplyScalar(s * rr(0.1, 0.7))
          .addScaledVector(f, 0.01);
        Spume.add(q, v, rr(0.003, 0.009), 0.003, rr(2, 6), 0.75, 1.2, -G * 0.6, BUBBLE);
      });
    },
    clear() {
      Spume.clear();
      B.Surf.wake.clear();
      due.length = 0;
      prev.on = false;
    },
    /** Ship: when it is at this world, else null */
    update(dt, Ship, sunIn) {
      now += dt;
      for (let i = due.length - 1; i >= 0; i--)
        if (now >= due[i].t) {
          const d = due[i];
          due.splice(i, 1);
          d.fn();
        }
      if (Ship) {
        if (Ship.sub) {
          // a trail of bubbles from the engines and the wingtips
          owed += dt * D * (10 + 260 * Ship.speed) * clamp(Ship.push + 0.15, 0, 1.4);
          up.copy(Ship.pos).normalize();
          while (owed > 1) {
            owed--;
            const w = Math.random();
            q.copy(Ship.pos)
              .addScaledVector(Ship.f, w < 0.6 ? -0.03 : -0.01)
              .addScaledVector(Ship.r, w < 0.6 ? rr(-0.012, 0.012) : (Math.random() < 0.5 ? -1 : 1) * 0.036);
            v.copy(Ship.f).multiplyScalar(-rr(0.004, 0.03) * (w < 0.6 ? 1 : 0.2));
            v.x += rr(-0.003, 0.003);
            v.y += rr(-0.003, 0.003);
            v.z += rr(-0.003, 0.003);
            Spume.add(q, v, rr(0.0012, 0.004), 0.0022, rr(2, 5), w < 0.6 ? 0.8 : 0.5, 1.3, -G * 0.4, BUBBLE);
          }
        }
        jet(dt, Ship, B.Surf.wake);
      }
      const h = up.copy(B.eye).normalize().dot(B.sun),
        day = clamp((h + 0.1) / 0.3, 0, 1);
      Spume.update(dt, B.eye, sunIn, day * day * (3 - 2 * day), clamp(h / 0.35, 0, 1), base, B.Surf.deep);
    },
  };
}
