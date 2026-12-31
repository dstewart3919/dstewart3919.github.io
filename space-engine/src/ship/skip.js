/* Skipping off the air, like a stone off a pond. Come in fast and shallow and the air is a floor: the ship digs in,
   burns, and is thrown up again; it arcs over and comes down for the next one.
     by hand     fly down into the top of the air at a shallow angle, fast (about 1 to 20 degrees, over 4.5 km/s). Hold
                 the nose down and it digs in and stays in instead.
     by button   "Skip the air" in orbit: down, four bounces, then the ship is yours again on the way up.
   The way the ship points is turned along a curve, and everything else (speed, heat, the trail) follows from the
   flying itself.
   localStorage space-engine-skip = off: the air only burns, as up to v83. */
import { SKIP_OFF } from '../engine/settings.js';
import * as THREE from 'three';
import { V3, state, clamp, sstep } from '../engine/world.js';

export const OFF = SKIP_OFF;

// phase: null, 'touch' (in the air, turning up) or 'arc' (thrown clear, coming over). n: how many so far. k: how hard
// it burns now, 0 to 1
export const Skip = { phase: null, n: 0, t: 0, e0: 0, e1: 0, rest: 0, k: 0 };
export const events = { touch() {}, over() {} };

const LAST = 4,
  BAND = 0.62,
  LOW = 0.36,
  TOUCH = 1.5,
  ax = new V3(),
  q = new THREE.Quaternion();

const has = w => w.air && !w.gas && !w.star && w.state.phase === 'alive' && w.state.atmoK * (w.airK ?? 1) > 0.25;
/** can it be done from here? */
export const can = S => !OFF && !S.landed && has(S.at) && S.alt > S.at.air.km * 0.5 && S.alt < 2600;

const tilt = (S, up, by) => {
  if (Math.abs(by) < 1e-6) return;
  ax.crossVectors(S.f, up);
  if (ax.lengthSq() < 1e-6) return;
  q.setFromAxisAngle(ax.normalize(), by);
  S.q.premultiply(q).normalize();
  if (S.vd) S.vd.applyQuaternion(q);
  S.axes();
};

export function reset() {
  Skip.phase = null;
  Skip.n = 0;
  Skip.k = 0;
}

/** before the ship steers. Returns null, or { thr, boost } when it is flying itself down to the first one */
export function steer(S, dt, up, pitch, inShaft) {
  Skip.k *= Math.exp(-dt * 2.2);
  Skip.rest -= dt;
  const w = S.at,
    auto = S.auto === 'skip';
  if (OFF || !has(w) || inShaft || S.under || (S.auto && !auto)) {
    if (auto) S.auto = null;
    reset();
    return null;
  }
  const H = w.air.km,
    elev = Math.asin(clamp(S.f.dot(up), -1, 1)),
    out = auto ? { thr: 1, boost: true } : null;
  if (auto) S.throttle = 1;
  if (!auto && Math.abs(pitch) > 0.35) {
    if (Skip.phase) {
      Skip.phase = null;
      Skip.rest = 2.5;
    }
    Skip.n = 0;
    return null;
  } // the stick has the last word
  if (!Skip.phase) {
    if (S.alt < H * BAND && S.alt > H * LOW && S.speed > 4.5 && elev < -0.012 && elev > -0.42 && Skip.rest <= 0) {
      Skip.phase = 'touch';
      Skip.t = 0;
      Skip.n++;
      Skip.e0 = elev;
      Skip.e1 = clamp(-elev * 1.15 + 0.08, 0.18, 0.42) * Math.pow(0.95, Skip.n - 1);
      events.touch(S, Skip.n);
    } else if (auto) {
      const want = S.alt > H * 1.6 ? -0.55 : S.alt > H * 0.82 ? -0.38 : S.alt < H * LOW ? 0.45 : -0.2;
      tilt(S, up, clamp((want - elev) * 1.6, -0.7, 0.7) * dt);
    } else if (S.alt > H * 2.2 || S.speed < 3) Skip.n = 0;
  } else if (Skip.phase === 'touch') {
    Skip.t += dt;
    const x = Math.min(1, Skip.t / TOUCH),
      want = Skip.e0 + (Skip.e1 - Skip.e0) * sstep(0, 1, x),
      b = Math.sin(Math.PI * Math.min(1, x * 1.05 + 0.02));
    tilt(S, up, clamp(want - elev, -1.6 * dt, 1.6 * dt));
    Skip.k = Math.max(Skip.k, b);
    S.heat = Math.max(S.heat, 0.98 * b);
    S.speed *= 1 - 0.07 * Math.min(1, dt / TOUCH);
    state.shake = Math.max(state.shake, 0.75 * b);
    if (x >= 1) {
      Skip.phase = 'arc';
      Skip.t = 0;
      if (auto && Skip.n >= LAST) {
        S.auto = null;
        S.throttle = 0.6;
        events.over(S);
        reset();
        Skip.rest = 6;
      }
    }
  } else {
    Skip.t += dt;
    if (elev > -Skip.e1 * 0.92) tilt(S, up, (-Skip.e1 / (2.9 + (0.35 * H) / 100)) * dt * (0.55 + 0.9 * sstep(0.2, 2.2, Skip.t)));
    if ((S.alt < H * BAND && elev < -0.012) || Skip.t > 16) {
      Skip.phase = null;
      if (Skip.t > 16) Skip.n = 0;
    }
  }
  return out;
}

export const place = S =>
  Skip.phase === 'touch'
    ? 'Bounce ' + Skip.n
    : Skip.phase === 'arc'
      ? 'Thrown clear of the air'
      : S.auto === 'skip'
        ? 'Autopilot: coming in shallow'
        : null;
