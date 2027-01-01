/* Meteors, storms, ring ice, belt rocks, solar wind, dust under the ship, trails, the front of a blast, the sound
   barrier: what the ship meets on its way, and what it does to ship, screen and sound. */
import { PESystem, Predator } from '../engine/predator.js';
import { V3, state, clamp, sstep } from '../engine/world.js';
import { EARTH, COMET, SUN, Sys, up as made } from '../worlds/worlds.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Trails from '../air/trails.js';
import * as Skyfall from '../air/skyfall.js';
import * as Wash from '../ship/wash.js';
import { Sound } from '../ui/sound.js';
import * as Ice from '../worlds/ringrocks.js';
import * as Belt from '../worlds/belt.js';
import * as Storms from '../air/storms.js';
import * as Mach from '../ship/mach.js';
import { Storm } from '../air/skyglow.js';
import { Light } from '../engine/light.js';
import * as Wx from '../deep/spaceweather.js';
import { _up, _e2, sky, camera, here, $, renderer, fx } from '../game/stage.js';

class SpaceAirSystem extends PESystem {
  static key = 'spaceAir';
  static needs = ['spaceJump', 'spaceShip', 'spaceWorlds'];
  constructor() {
    super('spaceAir', { label: 'Air and what flies in it', file: 'systems/air.js', groups: ['fields'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceAir', 'the lamp of whatever burns in the sky is put out', dt => this.update(dt), 30);
    R.core.step(
      'spaceAir',
      'meteors, storms, ice, rocks, solar wind, dust, trails, blast waves, the sound barrier',
      dt => this.later(dt),
      200,
    );
  }
  /** the lamp of whatever burns in the sky is put out */
  update(dt) {
    Skyfall.Lamp.begin();
  }
  /** meteors, storms, ice, rocks, solar wind, dust, trails, blast waves, the sound barrier */
  later(dt) {
    {
      const fl = state.mode === 'flight',
        w = Ship.at,
        look = _e2.set(0, 0, -1).applyQuaternion(camera.quaternion);
      Skyfall.update(dt, w, Ship.alt, look, fl && !Jump.on);
      Skyfall.hits(
        dt,
        (k, km, d) => {
          if (fl && !Jump.on) {
            state.shake = Math.max(state.shake, 1.1 * k);
          }
          const out = !fl,
            loud = out ? clamp(0.25 + km / 500, 0.25, 0.9) : clamp(k * 1.3, 0.05, 1);
          if (!Jump.on)
            Sound.boom(loud, clamp(1.2 + Math.log10(1 + km * 4) * 1.3, 1.2, 5), out ? 0.62 : clamp(Math.log10(1 + d) * 0.38, 0.05, 0.85));
        },
        !fl,
      );
      if (w.awake) Storms.update(dt, w, Ship, fl);
      if (w.state.phase !== 'gone') Ice.update(dt);
      else Ice.group.visible = false;
      Belt.update(dt, !!here().far || !!Sys.star);
      Ship.scuff = Math.max(0, Ship.scuff - dt / 28);
      if (Ship.struck) {
        const s = Ship.struck;
        Ship.scuff = Math.min(1, Ship.scuff + 0.5);
        Ship.struck = 0;
        state.shake = Math.max(state.shake, 0.9);
        Sound.boom(clamp(0.25 + s * 2, 0.25, 0.8), 0.8, 0.35);
      }
      Storm.update(dt, !Sys.star && !w.far && SUN.state.phase === 'alive' && !Jump.on);
      Wx.now.gale = Storm.k;
      Wx.update(
        dt,
        Ship,
        w,
        fl,
        Jump.on ? (Jump.full ? 'full' : 'on') : false,
        1 / ((renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360)),
        Math.max(Belt.on() ? 0.6 : 0, w === COMET ? 1 : 0),
      );
      Wash.update(dt, Ship, fl && !Ship.sub ? Ship.burn : 0, Ship.alt, 0.006);
      fx.ship = Ship.sub ? Ship : null;
      Trails.update((innerHeight * 0.5) / Math.tan((camera.fov * Math.PI) / 360));
      for (const q of made()) {
        if (q.star || q.far) continue;
        if (q.state.phase !== 'gone') {
          q.front = 0;
          continue;
        }
        if (q.front === undefined) q.front = 1e9;
        if (q.front > 9) continue;
        q.front += dt; // seconds since it burst
        const d = Ship.pos.distanceTo(q.C) / q.R;
        if (q.front < 9 && 1 + q.front * 0.95 >= d) {
          q.front = 1e9;
          if (fl && !Jump.on) {
            const k = clamp(1.12 - d / 9, 0.12, 1) * (q.air || q.gas ? 1 : 0.7);
            Ship.blast(k, _e2.copy(Ship.pos).sub(q.C).normalize().clone(), q.R * 0.3 * k);
            state.shake = Math.max(state.shake, 1.0 + 1.1 * k);
            q.Waves.pulse(new V3(0, 0, 0), 0.9 * k);
            Sound.boom(0.35 + 0.6 * k, 3.4, q.air ? 0.72 : 0.9, 0);
          }
        }
      }
      {
        const inAir =
            fl && w.air && w.state.phase !== 'gone' && !Jump.on
              ? Math.exp(-Math.max(0, Ship.alt) / (w === EARTH ? 16 : 11)) * w.state.atmoK * (w.airK ?? 1)
              : 0,
          bang = Mach.update(
            dt,
            Ship,
            inAir > 0.05 && !Ship.under ? Math.min(1, inAir * 1.25) : 0,
            Math.min(1, Math.max(Light.col.x, Light.col.z)) * sstep(-0.12, 0.2, w.eye.clone().normalize().dot(w.sun)),
            camera.aspect,
            Ship.inside,
          );
        if (inAir > 0.05) Ship.boom = 0; // mach.js cracks at the crossing itself; the older one is for air too thin for a cone
        if (bang) {
          Sound.sonic();
          Ship.vapour();
          state.shake = Math.max(state.shake, 0.75 * Math.min(1, inAir * 1.5));
          w.Waves.pulse(w.toLocal(Ship.pos, _up).clone(), 0.3 + 0.35 * inAir);
        }
      }
      if (Ship.boom) {
        Ship.boom = 0;
        if (fl) {
          Sound.sonic();
          Ship.vapour();
          state.shake = Math.max(state.shake, 0.6);
          w.Waves.pulse(w.toLocal(Ship.pos, _up).clone(), 0.5);
        }
      }
    }
  }
  line() {
    return `storm ${Storms.now.wind.toFixed(2)}, scratches on the glass ${Ship.scuff.toFixed(2)}`;
  }
}

Predator.auto(SpaceAirSystem, 'SpaceAir');
