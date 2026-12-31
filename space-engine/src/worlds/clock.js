/* Time. The game starts on today's date and time runs as it does for you; it can be sped up to a day a second,
   stopped, or sent on to the next eclipse, sunrise, noon or night.
   Where everything stands at a date comes from orbits.js, through setWorlds (worlds.js): true orbits, true tilts, and
   each world turning at its own true pace, from Jupiter's ten hours to Venus's eight months. Every place in the game
   is fixed to the turning Earth, so when the Earth turns it is the sky that is moved.
   On the ground of a world you turn with it. High up you do not: you hang still among the stars and watch it turn
   below you. */
import { Quaternion } from 'three';
import * as Orb from './orbits.js';
import { V3, eye, sunDir, SUN_AT, SUN_KM, clamp, sstep, state, movers } from '../engine/world.js';
import { WORLDS, EARTH, MOON, COMET, Sys, setWorlds, moonAt } from './worlds.js';
import { sunShare } from '../engine/light.js';

const TAU = Math.PI * 2,
  Z = new V3(0, 0, 1);

export const Clock = {
  t: 0,
  rate: 1,
  to: null,
  nod: 0,
  show: false,
  get jd() {
    return Orb.START + this.t;
  },
  get skyAngle() {
    return -Orb.turn(this.jd);
  },
}; // t: days since the start. rate: seconds of the game's day per second. to: a time it is running on to. nod: how far north the Moon's path is nudged (radians), so that an eclipse passes over you. show: an eclipse is on, time eases down at its middle

const _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  _q = new Quaternion(),
  _qs = new Quaternion(),
  _qw = new Quaternion(),
  was = WORLDS.map(w => ({ C: w.C.clone(), Q: w.Q.clone() })),
  _o = {};

const sunAtT = (t, out) => {
  const jd = Orb.START + t,
    e = Orb.around('earth', jd, _o);
  return out.set(-e.x, -e.y, -e.z).applyAxisAngle(Z, -Orb.turn(jd));
};

/** the next time the Moon covers the sun as seen from a point on the Earth (unit direction). True new moons, but its
    path is nudged north or south so that it passes over exactly there. Only a Moon near enough to cover the whole sun
    will do */
export function nextEclipse(up) {
  const p = up.clone().multiplyScalar(EARTH.R),
    s = new V3(),
    m = new V3(),
    ahead = t => {
      sunAtT(t, s);
      moonAt(Orb.START + t, 0, m);
      return Math.atan2(s.x * m.y - s.y * m.x, s.x * m.x + s.y * m.y);
    }; // how far east of the sun the Moon stands
  let last = ahead(Clock.t + 0.15);
  for (let t = Clock.t + 0.65; t < Clock.t + 1500; t += 0.5) {
    const a = ahead(t);
    if (last < 0 && a >= 0 && a < 1) {
      // a new moon in this half day
      let bt = 0,
        bd = 9;
      for (let q = -0.8; q <= 0.3; q += 0.002) {
        sunAtT(t + q, s)
          .sub(p)
          .normalize();
        if (s.dot(up) < 0.36) continue;
        moonAt(Orb.START + t + q, 0, m).sub(p);
        const l = m.length();
        m.divideScalar(l);
        if (MOON.R / l < (SUN_KM / Orb.AU) * 1.022) continue;
        const d = Math.abs(m.x * s.y - m.y * s.x);
        if (d < bd) {
          bd = d;
          bt = t + q;
        }
      }
      if (bd < 0.0012 && bt > Clock.t + 0.12) {
        let nod = 0;
        for (let i = 0; i < 14; i++) {
          sunAtT(bt, s).sub(p).normalize();
          moonAt(Orb.START + bt, nod, m).sub(p);
          m.normalize();
          nod += Math.asin(s.z) - Math.asin(m.z);
        }
        return { t: bt, nod };
      }
    }
    last = a;
  }
  return null;
}

const _s = new V3();
let lag = 0; // how far the comet's orbit has still to be turned after a stay at another star

/** towards the sun at a time, seen from a world's own ground */
function sunOn(w, t, out) {
  const jd = Orb.START + t;
  if (w === EARTH) return sunAtT(t, out).normalize();
  setWorlds(jd, 0);
  out.copy(SUN_AT).sub(w.C).applyQuaternion(w.Qi).normalize();
  return out;
}

/** how long a day is there, from noon to noon, in Earth days */
const dayOf = w => {
  const s = w.name === 'comet' ? 0.5 : Orb.spinRate(w.name),
    y = w === MOON || !Orb.has(w.name) ? 0.98565 : 0.9856076686 / Math.pow(Orb.semi(w.name), 1.5);
  return Math.min(400, 360 / Math.max(1e-3, Math.abs(s - y)));
};

/** the next time the sun stands at a given height (sine) over a place of a world (unit direction in its own frame),
    going up or down */
export function nextSun(w, up, want, rising) {
  const s = _s,
    D = dayOf(w),
    n = 480;
  let found = null,
    last = sunOn(w, Clock.t + 0.01 * D, s).dot(up),
    b = 0,
    bh = -9;
  for (let i = 1; i <= n; i++) {
    const t = Clock.t + D * (0.01 + (i / n) * 1.04),
      h = sunOn(w, t, s).dot(up),
      v = h * (want > 0 ? 1 : -1);
    if (v > bh) {
      bh = v;
      b = t;
    }
    if (rising ? last < want && h >= want : last > want && h <= want) {
      found = t;
      break;
    }
    last = h;
  }
  setWorlds(Clock.jd, Clock.nod);
  return found === null ? b : found;
} // where the sun never gets that high or low: its highest or lowest

/** run on to a time over a few seconds. then: what to do there */
export function runTo(t, secs, then) {
  Clock.to = { from: Clock.t, t, k: 0, secs, then, back: Clock.rate };
  Clock.show = false;
}

/** the hour of the day at a place of a world (direction in its own frame), 0 to 24 as on the Earth, from where the sun
    is */
export function hour(w, up) {
  const lo = Math.atan2(up.y, up.x),
    s = Math.atan2(w.sun.y, w.sun.x),
    back = Orb.spinRate(w.name) < 0 ? -1 : 1;
  return (((12 + (back * (lo - s) * 24) / TAU) % 24) + 24) % 24;
}

const angle = q => 2 * Math.acos(clamp(Math.abs(q.w), 0, 1));

/** move everything by one step. S: the ship; view: { w, orbit } the world strike view looks at. comet: comet.js */
export function step(dt, S, view, comet) {
  const t0 = Clock.t;
  if (Clock.to) {
    const q = Clock.to;
    q.k = Math.min(1, q.k + dt / q.secs);
    const e = sstep(0, 1, q.k);
    Clock.t = q.from + (q.t - q.from) * e;
    if (q.nod !== undefined) Clock.nod = q.nod0 + (q.nod - q.nod0) * e;
    if (q.k >= 1) {
      Clock.to = null;
      if (q.then) q.then();
    }
  } else Clock.t += (dt * Clock.rate) / 86400;
  if (Clock.show) {
    const p = eclipsing();
    Clock.rate = 24 + 340 * sstep(0.0007, 0.006, p);
    if (p > 0.03 || Clock.to) {
      Clock.show = false;
      Clock.rate = 1;
    }
  }
  const dT = Clock.t - t0,
    w = S.at;
  if (dT || Clock.fresh !== 1) {
    Clock.fresh = 1;
    const d = -((Orb.turn(Clock.jd) - Orb.turn(Orb.START + t0)) % TAU); // how far the sky turned
    WORLDS.forEach((q, i) => {
      was[i].C.copy(q.C);
      was[i].Q.copy(q.Q);
    });
    setWorlds(Clock.jd, Clock.nod);
    if (d && !Sys.star) comet.turn(d);
    if (Sys.star) lag += d;
    else if (lag) {
      comet.turn(lag);
      lag = 0;
    }
    const me = was[WORLDS.indexOf(w)];
    _qs.setFromAxisAngle(Z, d);
    if (me && w !== COMET && w.sys === undefined && !w.far && !Sys.star) {
      _qw.copy(w.Q).multiply(_q.copy(me.Q).invert());
      if (w.star) _qw.copy(_qs); // how the ship's own world has turned in here
      const free = S.landed ? 0 : w.star ? 1 : sstep(0.012, 0.08, S.alt / w.R);
      if (free > 0) {
        if (angle(_q.copy(_qs).multiply(_qw.clone().invert())) < 1) _qw.slerp(_qs, free);
        else if (free > 0.5) _qw.copy(_qs);
      }
      _b.copy(w.C).sub(me.C);
      S.carried(w, me.C, _b, _qw);
      for (const f of movers) f(me.C, _b, _qw);
    }
    if (view) {
      const v = view.w,
        r = Orb.spinRate(v.name);
      view.orbit.yaw -= (r * dT * Math.PI) / 180;
    }
  }
  // who stands in whose light
  const e = EARTH.light.uOcc.value,
    m = MOON.light.uOcc.value;
  e.set(MOON.C.x, MOON.C.y, MOON.C.z, MOON.state.phase === 'gone' ? 0 : MOON.R);
  MOON.toLocal(EARTH.C, _c);
  m.set(_c.x, _c.y, _c.z, EARTH.state.phase === 'gone' ? 0 : EARTH.R / MOON.s);
  MOON.light.uRed.value.set(0.1, 0.026, 0.012);
  return dT;
}

/** how far apart the sun and the Moon stand from the camera, radians */
const eclipsing = () => Math.acos(clamp(_a.copy(MOON.C).sub(eye).normalize().dot(_c.copy(SUN_AT).sub(eye).normalize()), -1, 1));
/** 0..1: how much of the sun is showing at a point (Earth-centred km) near world w */
export function share(w, p) {
  return w.light ? sunShare(w, w.toLocal(p, _a), w.sun) : 1;
}
/* With the larger sky (state.big) the sun and the Moon are drawn far larger than life. So that they cover each other
   when they truly do, the gap between them is stretched as they come close, and the Moon is drawn just larger than the
   sun */
export const meet = { k: 0, dir: new V3(), grow: 1 };

/** where the Moon is drawn from here (an offset in km to add), and how much larger */
export function meeting(sunSize, moonSize) {
  if (!state.big) {
    meet.k = 0;
    meet.grow = 1;
    return meet;
  }
  _a.subVectors(MOON.C, eye);
  const l = _a.length();
  _a.divideScalar(l);
  const c = clamp(_a.dot(sunDir), -1, 1),
    d = Math.acos(c),
    here_ = (1 - sstep(4e4, 1.6e5, eye.length())) * sstep(6e4, 2e5, l);
  meet.k = here_ * Math.exp(-d / 0.22);
  if (meet.k < 0.002 || d < 1e-9) {
    meet.grow = 1;
    meet.dir.set(0, 0, 0);
    return meet;
  }
  const f = d + 0.12 * (1 - Math.exp(-d / 0.015)) * meet.k,
    axis = _b.crossVectors(sunDir, _a).normalize();
  _c.copy(sunDir).applyAxisAngle(axis, f);
  meet.dir.copy(_c).sub(_a).multiplyScalar(l);
  meet.grow = 1 + (Math.max(1, (sunSize * 1.13) / Math.max(moonSize, 1e-6)) - 1) * Math.min(1, meet.k * 1.25);
  return meet;
}

/** the date and what it is called */
export const date = () => new Date(Orb.msOf(Clock.jd));
export const nowT = () => Orb.jdOf(Date.now()) - Orb.START;
