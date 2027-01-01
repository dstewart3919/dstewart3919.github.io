/* Weapons, hits, fire, breaking worlds and stars up, and the light they throw on others (destroy/, sun/star.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { state } from '../engine/world.js';
import { up as made } from '../worlds/worlds.js';
import { Ship } from '../ship/ship.js';
import * as Star from '../sun/star.js';
import * as Glare from '../destroy/glare.js';
import { play } from '../game/play.js';
import { camera, here } from '../game/stage.js';

class SpaceDestructionSystem extends PESystem {
  static key = 'spaceDestruction';
  static needs = ['spaceShip', 'spaceWorlds'];
  constructor() {
    super('spaceDestruction', {
      label: 'Destruction',
      file: 'systems/destruction.js',
      groups: ['strike', 'drill', 'cells', 'collapse', 'infall'],
    });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceDestruction', 'the halves of a sliced world move, before the ship', dt => this.update(dt), 70);
    R.core.step('spaceDestruction', 'weapons, hits, fire, wreckage; the sun as well', dt => this.later(dt), 120);
  }
  /** the halves of a sliced world move, before the ship */
  update(dt) {
    for (const w of made()) if (w.cut) w.cut.tick(dt);
  }
  /** weapons, hits, fire, wreckage; the sun as well */
  later(dt) {
    for (const w of made()) {
      w.end.showShip(Ship.pos, state.mode !== 'flight' && w === play.aim && Ship.at === w);
      w.end.update(dt, camera);
    }
    Star.update(dt, camera, Ship, here());
    Glare.update(dt); // both worlds go on, whichever you are looking at
  }
  line() {
    return (
      made()
        .filter(w => w.state.phase !== 'alive')
        .map(w => w.name + ' ' + w.state.phase)
        .join(', ') || 'all worlds whole'
    );
  }
}

Predator.auto(SpaceDestructionSystem, 'SpaceDestruction');
