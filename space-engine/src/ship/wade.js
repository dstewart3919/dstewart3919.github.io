/* The ship and the sea: point down into it under power and you are under water; fly up out of it and you are back in
   the air. While it is under, heights are over the sea's floor (ground.sub), it is slower, and it flies as before.
   The picture down there: picture/undersea.js. What it does to the water: seafx.js. */
import * as THREE from 'three';
import { SPLASH_OLD } from '../engine/settings.js';
import { R, V3, clamp, sstep } from '../engine/world.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _at = new V3();
const LOW = -0.016; // the eye stays this far under the waves, km
const BAND = 0.06;
let since = 99, // s since the ship came up
  lift = 0, // how far the eye is pushed, km
  slow = 0;

export const Wade = {
  on: false, // the eye may go through the surface
  /** down in the sea of w, if there is one to go into just now */
  open(w) {
    return !SPLASH_OLD && !!w.Surf && w.Surf.near > 0.6 && w.ground.calmSea() && w.state.phase === 'alive';
  },
  /** once a frame, before the ship is kept off the ground */
  step(S, w, up, thr, gear, dt) {
    const out = S.f.dot(up) > -0.06;
    const h = S.pos.length() - R; // km over the sea's level
    if (!S.sub) {
      const dive = S.f.dot(up);
      if (
        S.auto ||
        !this.open(w) ||
        dive > -0.1 ||
        thr < 0.05 ||
        S.alt > gear + 0.002 + S.speed * -dive * dt * 1.5 ||
        !w.ground.isWater(up) ||
        w.ground.floorAt(up) > -0.03
      )
        return;
      S.sub = true;
      w.ground.sub = true;
      w.Surf.fx.plunge(S.pos, S.f, S.speed * Math.max(0.3, -dive), true);
      S.alt = w.altitude(S.pos);
      return;
    }
    if ((h > 0.003 && out) || h > 0.05 || !this.open(w)) this.leave(S, w, h > 0.003);
  },
  leave(S, w, splash) {
    if (!S.sub) return;
    S.sub = false;
    if (w.ground) w.ground.sub = false;
    if (splash && w.Surf) w.Surf.fx.plunge(S.pos, S.f, S.speed, false);
    if (S.at === w) S.alt = w.altitude(S.pos);
  },
  /** its top speed under water, km/s */
  top(S) {
    return 0.05 + 0.13 * clamp(S.alt / 1.6, 0, 1);
  },
  /** The eye goes through the surface as the ship did, behind it, and slowly, so that the waterline is seen to cross
      the glass (picture/lens.js). It is only pushed where it would stay behind: down to just under the waves while the
      ship is under water, and up out of it once the ship is in the air */
  eye(S, w, dt) {
    since = S.sub ? 0 : since + dt;
    const h = S.camPos.length() - R,
      live = w.Surf && w.Surf.near > 0.5 && (S.sub || since < 6);
    this.on = live && (S.sub || since < 3 || h + lift < 0.02);
    const want = !this.on ? 0 : S.sub ? Math.min(0, LOW - h) : Math.max(0, 0.014 - h);
    lift += (want - lift) * (1 - Math.exp(-dt * (this.on ? 1.35 : 2.2)));
    if (Math.abs(lift) < 1e-5 && !want) lift = 0;
    slow += ((this.on ? 1 : 0) - slow) * (1 - Math.exp(-dt * 5));
    let g = h + lift;
    // near the surface it moves more slowly: heights within BAND of it are drawn together
    if (slow > 0.001 && Math.abs(g) < BAND) g += (Math.sign(g) * BAND * Math.pow(Math.abs(g) / BAND, 2.2) - g) * slow;
    if (g === h) return;
    S.camPos.addScaledVector(S.camPos, (g - h) / (R + h));
    const k = sstep(0.004, 0.05, Math.abs(g - h));
    if (k > 0) {
      _at.copy(S.pos).addScaledVector(S.f, 0.45);
      S.camQ.slerp(_q.setFromRotationMatrix(_m.lookAt(S.camPos, _at, S.u)), k); // and it goes on looking at the ship
    }
  },
  /** the hull down there: what is left of the sun, blue from all sides, and its own lights */
  light(S, sun, fill, up) {
    const d = Math.max(0, R - S.pos.length()),
      day = clamp(S.at.sun.dot(up) * 3 + 0.2, 0, 1);
    sun.color.setRGB(Math.exp(-9 * d) * 0.7, Math.exp(-2.5 * d) * 0.95, Math.exp(-1.5 * d));
    sun.intensity = 2.6 * day;
    fill.position.copy(up);
    fill.color.setRGB(0.05 + 0.12 * day * Math.exp(-9 * d), 0.07 + 0.5 * day * Math.exp(-2.5 * d), 0.09 + 0.75 * day * Math.exp(-1.5 * d));
    fill.groundColor.copy(fill.color).multiplyScalar(0.45);
    fill.intensity = 1.6;
  },
  place(S) {
    const d = (R - S.pos.length()) * 1000,
      a = S.alt * 1000;
    if (S.landed) return 'On the sea floor';
    if (a < 40 && d > 60) return 'Skimming the sea floor';
    return d < 200
      ? 'Under water, in the sunlight'
      : d < 1000
        ? 'Under water, in the twilight'
        : d < 4000
          ? 'Under water, in the dark'
          : 'In the abyss';
  },
};
