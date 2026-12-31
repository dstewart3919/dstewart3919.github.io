/* The drill beam's dig. It has no mesh and no hole of its own kind: it presses bites into the world's one record of
   damage (deform.js), as every other weapon does, so the ground, the sea, the lava, the ship and the broken pieces all
   see the same hole. The bites go down along the beam, so the hole leans the way the beam does.
     A line that meets the core: down to the core, and no further.
     Any other line: down as far as DEEP, then it bursts out of the far side.
     A line close to the edge: one open groove from side to side.
   The old shaft, a tube with a wall of its own (up to v103), is the switch space-engine-drill = tube (weapons.js). */
import { R, V3, clamp, rand } from '../engine/world.js';

const DEEP = R * 0.4,
  GROOVE = R * 0.17; // ground over the beam thinner than this comes off all the way along

/** o: the beam's nearest point to the middle, d: its direction, s0 and s1: from where to where along it (km from o),
    core: it ends on the core. Returns { bites, step(k, now): dig up to share k of the way, 0 to 1 } */
export function makeDig({ Deform, Earth }, o, d, s0, s1, rho, core) {
  const at = s => o.clone().addScaledVector(d, s),
    over = s => R - at(s).length(), // how much ground lies over the beam there
    bites = [],
    most = R - o.length();
  const bite = (s, depth, r, from, to) => {
    const n = at(s).normalize();
    // a little off the line each time, so that the sides come out torn and not turned on a lathe
    n.addScaledVector(new V3().randomDirection(), (r / R) * 0.13).normalize();
    bites.push({ n, depth, r, from, to, c: null });
  };
  /** a hole from the ground at s down along the beam. way: 1 in, -1 for the far end, dug from the inside */
  const hole = (s, way, deep, wide, a, b) => {
    const top = at(s).normalize(),
      last = (wide * 1.25) / R;
    let q = s,
      n = 0;
    const steps = [];
    for (; n < 60; n++) {
      const h = over(q) + rho * 0.6;
      if (h > deep || top.angleTo(at(q).normalize()) > last) break;
      if (!steps.length || at(q).distanceTo(at(steps[steps.length - 1])) > wide * 0.5) steps.push(q);
      q += way * rho * 0.4;
    }
    steps.forEach((p, i) => {
      const f = i / Math.max(1, steps.length);
      bite(
        p,
        Math.min(deep * 0.55, over(p) + rho * 0.6),
        wide * rand(0.92, 1.08) * (1 - 0.18 * f),
        a + (b - a) * f * 0.5,
        a + (b - a) * (0.35 + f * 0.5),
      );
    });
    bite(q, deep, wide * 0.8, a, b); // and straight down from where the slope ends
  };
  if (!core && most < GROOVE) {
    const L = s1 - s0,
      n = Math.ceil(L / (rho * 0.62));
    for (let i = 0; i <= n; i++) {
      const s = s0 + (L * i) / n;
      bite(s, over(s) + rho * rand(0.75, 1), rho * rand(1.35, 1.75), clamp(i / n - 0.12, 0, 1), clamp(i / n + 0.05, 0.05, 1));
    }
  } else if (core) hole(s0, 1, R * 0.5, rho * 1.45, 0, 1);
  else {
    const deep = Math.min(DEEP, most * 0.9);
    hole(s0, 1, deep, rho * 1.4, 0, 0.85);
    hole(s1, -1, deep * 0.8, rho * 1.75, 0.85, 1);
  }
  return {
    bites,
    step(k, now) {
      for (const b of bites) {
        if (k < b.from || (b.c && b.c.depth >= b.depth)) continue;
        const f = clamp((k - b.from) / Math.max(1e-3, b.to - b.from), 0, 1);
        if (!b.c) b.c = Deform.bite(b.n, b.r, b.depth, now, Earth.isSea(b.n));
        Deform.sink(b.c, b.depth * f, now);
        Earth.invalidate(b.n, (b.r * 3.8) / R);
      }
    },
  };
}
