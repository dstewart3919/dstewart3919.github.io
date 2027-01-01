/* How much sunlight there is where the eye is: stars that fade by day, flare, rays, dirt, exposure. */
import { PESystem, Predator } from '../engine/predator.js';
import { R, eye, sunPos, state, sstep } from '../engine/world.js';
import { SUN, WORLDS } from '../worlds/worlds.js';
import * as Orbs from '../worlds/orbs.js';
import * as Sun from '../sun/sun.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Depths from '../ship/depths.js';
import * as Storms from '../air/storms.js';
import * as Star from '../sun/star.js';
import * as Feel from '../ship/feel.js';
import { Zoom } from '../map/zoom.js';
import * as Shed from '../ship/shed.js';
import { Light } from '../engine/light.js';
import { share } from '../worlds/clock.js';
import { follow } from '../game/travel.js';
import { _up, _e2, sky, camera, here, $, renderer, named, fx } from '../game/stage.js';

class SpaceLightSystem extends PESystem {
  static key = 'spaceLight';
  static needs = ['spaceAir', 'spaceDives', 'spaceJump', 'spaceShip', 'spaceSun', 'spaceTime', 'spaceView', 'spaceWorlds'];
  constructor() {
    super('spaceLight', { label: 'Light in the lens', file: 'systems/light.js', groups: ['glare', 'lens'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceLight', 'how much light reaches the lens: stars, flare, exposure', dt => this.update(dt), 240);
  }
  /** how much light reaches the lens: stars, flare, exposure */
  update(dt) {
    // stars fade in daylight air; the flare and rays follow how much sun reaches the lens
    for (const w of WORLDS) w.track();
    const lit = Math.max(Light.col.x, Light.col.y, Light.col.z),
      seen = share(here(), eye); /* how much sunlight there is here: less in an eclipse, none once the sun is dead */
    const sw = here(),
      alt = Math.max(0, (sw.eye.length() - R) * sw.s),
      air = sw.air ? Math.exp(-alt / 30) * sw.state.atmoK * (sw.airK ?? 1) : 0,
      bright = Math.min(1, lit) * (0.04 + 0.96 * seen),
      day = sstep(-0.1, 0.2, sw.eye.clone().normalize().dot(sw.sun)) * bright;
    sky.material.uniforms.uK.value =
      1 - 0.985 * Math.min(1, air * 1.4) * sstep(-0.32, 0.02, sw.eye.clone().normalize().dot(sw.sun)) * sstep(0.02, 0.5, bright);
    if (sw.deep === 'out') sky.material.uniforms.uK.value *= 0.05;
    if (sw.deep === 'hole') sky.material.uniforms.uK.value = 0; // its own bent sky is drawn in post
    // above the galaxy there are almost no stars round you
    sky.material.uniforms.uT.value = state.t % 1000;
    sky.material.uniforms.uTw.value = air;
    sky.material.uniforms.uZ.value = state.zoom;
    {
      const fl = state.mode === 'flight',
        out = sw.air && sw.state.phase !== 'gone' ? sstep(sw.air.km * 0.6, sw.air.km * 1.6, alt) : 1;
      Feel.update(
        dt,
        Ship,
        sw,
        out,
        fl && !Zoom.on,
        (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360),
        _up.set(0, 0, -1).applyQuaternion(camera.quaternion),
        seen * Math.min(1, lit),
        Jump.on,
      );
      const night = sw.air ? Math.max(out, 1 - sstep(-0.3, -0.1, sw.eye.clone().normalize().dot(sw.sun))) : 1;
      sky.material.uniforms.uDeep.value = Feel.Feel.dark * night * (1 - Sun.near);
      sky.material.uniforms.uK.value *= 1 - 0.3 * (Feel.Feel.glare || 0) * out;
    }
    fx.dirt = state.dirty ? 1 : state.mode === 'flight' ? Math.min(1, Ship.scuff) : 0;
    fx.sunAngR = Sun.size;
    fx.flare = fx.rays =
      (1 - sstep(0.1, 0.32, Sun.size * (state.zoom > 1 ? Math.pow(state.zoom, 0.8) : 1))) *
      (SUN.state.phase === 'gone' ? Math.exp(-Star.debug.t / 2) : 1) *
      (sw.far ? 0.5 : 1);
    fx.heat = state.mode === 'flight' ? Ship.heat * 0.3 : 0;
    const facing = Math.max(0, _up.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(_e2.subVectors(sunPos, eye).normalize()));
    fx.air = air;
    if (Depths.now.k > 0) {
      fx.flare *= 1 - Depths.now.k;
      fx.rays *= 1 - Depths.now.k;
    }
    fx.dim = sw.far || SUN.state.phase === 'gone' ? 0 : 1;
    fx.hot = state.mode === 'flight' && !Jump.full ? Shed.Shed.sun * (Ship.inside ? 0.6 : 1) * (1 - Depths.now.k) : 0;
    fx.exposure =
      ((1.0 - 0.25 * air * day + 0.9 * (1 - day) * Math.exp(-alt / 200) * (sw.air ? 1 : sw.star || sw.far ? 0 : 0.4)) *
        (state.mode === 'flight' ? 1 - 0.42 * Storms.now.wind : 1)) /
      (1 + Math.pow(Math.min(fx.sunAngR, 0.06) * 11 * facing, 2));
    fx.exposure += (1 - fx.exposure) * Math.max(Sun.near, Depths.now.as ? Depths.now.k : 0);
    {
      // brightness area by area (local.js): eased in and out, and not where the whole picture is one light
      const to = Jump.on || Zoom.on || sw.far || sw.star || sw.deep ? 0 : 1 - Depths.now.k;
      fx.settle += (Math.max(0, to) - fx.settle) * (1 - Math.exp(-dt * 2));
    }
    sky.material.uniforms.uK.value *= 1 - 0.86 * Sun.near;
    {
      const u = named.material.uniforms,
        s = sky.material.uniforms;
      u.uK.value = s.uK.value;
      u.uT.value = s.uT.value;
      u.uTw.value = air;
      u.uPx.value = renderer.domElement.height / 844;
      Orbs.points(camera, s.uK.value, renderer.domElement.height);
    } // the eye adapts near the sun, and the stars go out
  }
  line() {
    return `exposure ${fx.exposure.toFixed(2)}, air ${(fx.air || 0).toFixed(2)}`;
  }
}

Predator.auto(SpaceLightSystem, 'SpaceLight');
