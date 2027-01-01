/* Nebula, pulsar, places of gas, the brown dwarf (deep/). */
import { PESystem, Predator } from '../engine/predator.js';
import { eye, state } from '../engine/world.js';
import { NEBULA, PULSAR, Sys } from '../worlds/worlds.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Deep from '../deep/deepsky.js';
import * as Comet from '../worlds/comet.js';
import * as Neb from '../deep/nebula.js';
import * as Pulsar from '../deep/pulsar.js';
import { _e2, camera, here, renderer, named } from '../game/stage.js';

class SpaceDeepSystem extends PESystem {
  static key = 'spaceDeep';
  static needs = ['spaceJump', 'spaceShip', 'spaceWorlds'];
  constructor() {
    super('spaceDeep', { label: 'Deep space', file: 'systems/deep.js', groups: [] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceDeep', 'nebula, pulsar, brown dwarf', dt => this.update(dt), 220);
  }
  /** nebula, pulsar, brown dwarf */
  update(dt) {
    Deep.Ignite.update(dt);
    {
      const w = here();
      if (w.ball && w.deep !== 'hole') {
        // the hole has its own rules (plunge.js)
        const d = _e2.copy(Ship.pos).sub(w.C),
          l = d.length(),
          lo = w.R * w.ball * 1.06;
        if (l < lo) Ship.pos.copy(w.C).addScaledVector(d.divideScalar(l || 1), lo);
      }
    } /* a brown dwarf is a ball of gas you cannot fly into (yet) */
    {
      const away = here().far;
      Comet.group.visible = !away && !Sys.star;
      if (here() === NEBULA) {
        Neb.Live.update(
          dt,
          _e2
            .copy(state.mode === 'flight' ? Ship.pos : eye)
            .sub(NEBULA.C)
            .divideScalar(NEBULA.R),
          Ship.f,
        );
        NEBULA.Waves.update(dt);
      }
      Neb.update(here(), (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360));
      {
        const u = 1 / ((renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360));
        Pulsar.update(here(), dt, camera, u);
        PULSAR.beat = Pulsar.now.k;
        PULSAR.lamp.set(0.5, 0.62, 1).multiplyScalar(0.35 + 1.5 * Pulsar.now.k);
        named.visible = !away && !Sys.star;
      }
      if (!away && Jump.to === NEBULA) Neb.load().catch(() => {});
    }
  }
  line() {
    return here().deep || 'none here';
  }
}

Predator.auto(SpaceDeepSystem, 'SpaceDeep');
