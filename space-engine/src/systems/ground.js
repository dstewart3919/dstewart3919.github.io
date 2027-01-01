/* Patches of ground for every world: made in a worker, let down by fire, dug by small craft (ground/terrain.js,
   fields.js). Live map tiles. */
import { PESystem, Predator } from '../engine/predator.js';
import { MOBILE, state } from '../engine/world.js';
import { EARTH, up as made } from '../worlds/worlds.js';
import { Ship } from '../ship/ship.js';
import { Tiles } from '../ground/tiles.js';
import { Jump } from '../jump/jump.js';
import * as Glass from '../picture/lens.js';
import { Wade } from '../ship/wade.js';
import { camera, here, $ } from '../game/stage.js';

class SpaceGroundSystem extends PESystem {
  static key = 'spaceGround';
  static needs = ['spaceJump', 'spaceShip', 'spaceWorlds'];
  constructor() {
    super('spaceGround', {
      label: 'Ground',
      file: 'systems/ground.js',
      groups: ['ground', 'land', 'look', 'relief', 'mats', 'photo', 'sink', 'lead'],
    });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceGround', 'patches of ground, burning, dug earth; live map tiles', dt => this.update(dt), 190);
  }
  /** patches of ground, burning, dug earth; live map tiles */
  update(dt) {
    {
      const h = here();
      if (EARTH.Surf) {
        const f = Glass.update(
          dt,
          EARTH.eye,
          camera.quaternion,
          camera,
          state.mode === 'flight' && Ship.at === EARTH && !Jump.on && Wade.on,
        );
        EARTH.ground.U.uSub.value = f < 1 ? 1 : 0; // its floor is drawn as soon as any of the picture is under water
      }
      for (const w of made()) w.inFlight = w === h && state.mode === 'flight' && !Ship.landed && !Jump.on;
      for (const w of made()) if (w.ground.group.visible || w === h) w.ground.update(w === h ? (Jump.full ? 14 : MOBILE ? 4 : 6) : 0.5);
    }
    Tiles.update();
  }
  line() {
    return (g =>
      `${g.patches} patches, ${g.building} on their way, late ${g.late}, made ${g.fresh + g.again}, of those with used memory ${g.reused}`)(
      here().ground ? here().ground.stats : { late: 0 },
    );
  }
}

Predator.auto(SpaceGroundSystem, 'SpaceGround');
