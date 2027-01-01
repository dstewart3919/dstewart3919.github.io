/* Lava, the sea, rivers, volcanoes, the sea near by with its waves, wake and spray (ground/). */
import { PESystem, Predator } from '../engine/predator.js';
import { state } from '../engine/world.js';
import { EARTH, up as made } from '../worlds/worlds.js';
import { Ship, scene as front } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import { _e2, snow, camera, here, $, renderer } from '../game/stage.js';

class SpaceWaterSystem extends PESystem {
  static key = 'spaceWater';
  static needs = ['spaceJump', 'spaceShip', 'spaceWorlds'];
  constructor() {
    super('spaceWater', { label: 'Lava and water', file: 'systems/water.js', groups: ['water', 'splash', 'volcano'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceWater', 'lava, sea, rivers, volcanoes, the sea near by', dt => this.update(dt), 250);
  }
  /** lava, sea, rivers, volcanoes, the sea near by */
  update(dt) {
    for (const w of made()) {
      if (w !== here() && w.eye.length() > w.R * 80) continue; // too far off to see: its lava and waves wait
      w.Lava.update(dt, renderer);
      w.Sea.update(dt, renderer);
      if (w.River) w.River.update();
      if (w.Volcano) w.Volcano.update(dt, renderer);
      if (w.Surf)
        w.Surf.update(
          dt,
          renderer,
          w.ground.calmSea(),
          state.mode === 'flight' && Ship.at === w && !Jump.on ? Ship : null,
          _e2.copy(w.sun).transformDirection(camera.matrixWorldInverse),
        );
    }
    // drawn with the ship, so that it can stand before it
    if (EARTH.Surf && !EARTH.Surf.fx.Spume.mesh.parent) front.add(EARTH.Surf.fx.Spume.mesh);
    if (EARTH.Surf) snow.update(here() === EARTH && EARTH.Surf.deep > 0, EARTH.eye, renderer.domElement.height);
  }
  line() {
    return made()
      .filter(w => w.Lava)
      .map(w => `${w.name} ${w.Lava.wins ? w.Lava.wins.length : 0} pools`)
      .join(', ');
  }
}

Predator.auto(SpaceWaterSystem, 'SpaceWater');
