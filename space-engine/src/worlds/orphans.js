/* What happens to the ones left behind. A moon goes round its planet because the planet pulls on it; take the planet
   away and it goes on in a straight line, alone. The same for every planet once the sun is gone. The direction is the
   true one, the way each was moving at that moment (orbits.js). The speed is not: at its true pace it would take days
   to see, so it is hundreds to thousands of times faster. Rebuild what was lost and they are drawn back. orbits.js
   adds the way each has gone (adrift). */
import * as Orb from './orbits.js';
import { EARTH, MOON, SUN, Sys } from './worlds.js';
import { Clock } from './clock.js';
import { sstep } from '../engine/world.js';

export const events = { moon() {}, planets() {} };

const FAST = 3500,
  MOONFAST = 850,
  K = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'ceres'],
  A = Orb.adrift,
  a = {},
  b = {};

const way = (f, jd) => {
  f(jd - 0.02, a);
  f(jd + 0.02, b);
  return { x: (b.x - a.x) / 0.04, y: (b.y - a.y) / 0.04, z: (b.z - a.z) / 0.04 };
}; // km a day

let sun = 0,
  moon = 0;

/** dt: seconds, days: how much of the calendar went by */
export function update(dt, days) {
  const lostSun = SUN.state.phase === 'gone' && !Sys.star,
    lostEarth = EARTH.state.phase === 'gone' && MOON.state.phase !== 'gone';
  if (lostSun && !A.sun) {
    const jd = Clock.jd;
    A.sun = jd;
    for (const k of K) A.v[k] = way((t, o) => Orb.around(k, t, o, undefined, true), jd);
    sun = 0;
    events.planets();
  } else if (!lostSun && A.sun) {
    A.sun = 0;
  }
  if (lostEarth && !A.moonAt) {
    A.moonAt = Clock.jd;
    A.v.moon = way((t, o) => Orb.moon(t, o, true), Clock.jd);
    moon = 0;
    events.moon();
  } else if (!lostEarth && A.moonAt && EARTH.state.phase !== 'gone') A.moonAt = 0;
  const go = (k, on, t, fast) => {
    const d = A.d[k];
    if (on) {
      const v = A.v[k],
        m = days + (dt / 86400) * fast * sstep(0, 12, t);
      d.x += v.x * m;
      d.y += v.y * m;
      d.z += v.z * m;
    } else if (d.x || d.y || d.z) {
      const e = Math.exp(-dt * 1.3);
      d.x *= e;
      d.y *= e;
      d.z *= e;
      if (Math.hypot(d.x, d.y, d.z) < 400) d.x = d.y = d.z = 0;
    }
  };
  if (A.sun) sun += dt;
  if (A.moonAt) moon += dt;
  for (const k of K) go(k, A.sun, sun, FAST);
  go('moon', A.moonAt, moon, MOONFAST);
}
