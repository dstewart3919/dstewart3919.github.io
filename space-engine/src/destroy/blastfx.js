/* The look of a blaster bolt's hit (what it does to the ground: blast.js). Everything is measured in r, the radius of
   the hole, and every part has a time of its own, so that a hit grows, rises and thins out instead of sitting there:
     0.00 s  a flash, gone in a few hundredths
     0.05 s  a small ragged fireball
     0.10 s  dirt thrown out in long curves that fall back, with stones in it, and thin sparks
     0.30 s  dust running outwards over the ground
     1 to 4 s  brown smoke that climbs, leans with the wind and thins out
   Water: a column of white water that rises and falls back, and mist. No air: only the dirt and the stones. */
import { MOBILE, V3, rand } from '../engine/world.js';
import { Lamp } from '../air/skyfall.js';

const EARTH = -2, // what billow.js draws for a heat below zero
  WATER = -3;

/** the colour of the dirt a world throws up */
const SOIL = {
  earth: [0.23, 0.155, 0.095],
  mars: [0.34, 0.15, 0.07],
  venus: [0.27, 0.17, 0.08],
  io: [0.4, 0.33, 0.12],
  comet: [0.24, 0.26, 0.29],
};

const AIRY = ['earth', 'mars', 'venus', 'titan', 'exo'];
export const soilOf = B => SOIL[B.name] || [0.21, 0.205, 0.2];

export function makeBlastFx({ B, Energy, Puff, items, rubble }) {
  const v = new V3(),
    side = new V3(),
    q = new V3(),
    wind = new V3();

  /** a direction: up, leaning out by `out` */
  const lean = (up, out) => {
    side.randomDirection();
    side.addScaledVector(up, -side.dot(up)).normalize();
    return v.copy(up).addScaledVector(side, out).normalize();
  };

  function flash(p, r, col) {
    const at = p.clone(),
      true_ = B.toWorld(at, new V3()),
      km = r * B.s,
      seed = Math.random();
    let t = 0;
    items.push({
      update(dt) {
        t += dt;
        if (t >= 0.3) return false;
        const k = Math.max(0, 1 - t / 0.09),
          l = Math.pow(1 - t / 0.3, 2);
        if (k > 0) Energy.flare(0, at, r * (0.7 + 7 * t), [1, 0.72, 0.4], k, 0, seed);
        Lamp.sky(true_, km * km * 5 * l, km * 1.1, col);
      },
    });
  }

  /** p: on the ground. first: a new hole, not one that grows: a bigger throw */
  function land(p, up, r, first) {
    Puff.floor(p.length());
    const air = AIRY.includes(B.name),
      k = (first ? 1 : 0.55) * (MOBILE ? 0.8 : 1),
      n = c => Math.max(1, Math.round(c * k)),
      from = (h, w) =>
        q
          .copy(p)
          .addScaledVector(up, r * h)
          .addScaledVector(side, r * w);
    wind.set(-up.y, up.x, 0).multiplyScalar(r * 0.28);
    flash(q.copy(p).addScaledVector(up, r * 0.25), r, [1, 0.55, 0.24]);
    if (air)
      for (let i = n(6); i--;) {
        lean(up, rand(0.1, 1.3)).multiplyScalar(r * rand(1.2, 3));
        Puff.add(from(0.1, rand(0, 0.3)), v, r * 0.16, r * rand(0.4, 0.62), rand(0.4, 0.85), rand(0.9, 1.25), i & 1 ? 0.7 : 0, 2.6);
      }
    for (let i = n(11); i--;) {
      lean(up, rand(0.15, 1.15)).multiplyScalar(r * rand(3.2, 7.5));
      Puff.add(
        from(0.05, 0.25),
        v,
        r * rand(0.05, 0.1),
        r * rand(0.16, 0.3),
        rand(0.8, 1.5),
        EARTH,
        2.6,
        air ? 0.7 : 0.02,
        rand(0, 0.06),
        r * 7,
      );
    }
    if (air) {
      for (let i = n(6); i--;) {
        lean(up, rand(3, 7)).multiplyScalar(r * rand(2, 3.6));
        Puff.add(from(0.12, 0.5), v, r * 0.2, r * rand(0.5, 0.85), rand(1.3, 2.3), EARTH, 0, 2.1, rand(0.02, 0.12));
      }
      for (let i = n(5); i--;) {
        lean(up, rand(0, 0.35))
          .multiplyScalar(r * rand(0.9, 2))
          .add(wind);
        Puff.add(from(0.3, rand(0, 0.3)), v, r * 0.28, r * rand(0.8, 1.25), rand(2.2, 4.2), i & 1 ? 0.1 : EARTH, 0, 0.55, rand(0.08, 0.3));
      }
    }
    const D = rubble();
    for (let i = n(12); i--;) {
      lean(up, rand(0.2, 1.3));
      D.spawn(
        from(0.2, 0.3),
        v.multiplyScalar(r * rand(2.4, 7)),
        r * (i % 4 ? rand(0.018, 0.04) : rand(0.05, 0.09)),
        1,
        rand(1.6, 3.4),
        r * 7,
      );
    }
    Energy.spark(from(0.15, 0), up, n(9), r * 13, { size: r * 0.011, life: 0.6, wide: 1.1, g: r * 9 });
  }

  function water(p, up, r, first) {
    Puff.floor(p.length());
    const k = (first ? 1 : 0.6) * (MOBILE ? 0.8 : 1),
      n = c => Math.max(1, Math.round(c * k)),
      from = (h, w) =>
        q
          .copy(p)
          .addScaledVector(up, r * h)
          .addScaledVector(side, r * w);
    flash(q.copy(p).addScaledVector(up, r * 0.5), r * 0.6, [1, 0.7, 0.5]);
    for (let i = n(12); i--;) {
      const mid = i % 3 > 0;
      lean(up, mid ? rand(0, 0.16) : rand(0.3, 0.8)).multiplyScalar(r * (mid ? rand(4, 8.5) : rand(2.5, 4.5)));
      Puff.add(from(0, rand(0, 0.25)), v, r * rand(0.08, 0.14), r * rand(0.22, 0.42), rand(1.1, 2), WATER, 2, 0.5, rand(0, 0.08), r * 7);
    }
    for (let i = n(6); i--;) {
      lean(up, i & 1 ? rand(3, 7) : rand(0, 0.5)).multiplyScalar(r * rand(1, 2.4));
      Puff.add(from(0.1, 0.3), v, r * 0.2, r * rand(0.6, 1), rand(1.4, 2.8), WATER, 0, 1.6, rand(0.03, 0.25));
    }
  }

  return { land, water, flash };
}
