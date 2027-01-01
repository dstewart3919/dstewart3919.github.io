/* Flight, autopilot, engines, re-entry, the hull (ship/). */
import { PESystem, Predator } from '../engine/predator.js';
import { Ship } from '../ship/ship.js';
import * as Comet from '../worlds/comet.js';
import { $ } from '../game/stage.js';

class SpaceShipSystem extends PESystem {
  static key = 'spaceShip';
  static needs = [];
  constructor() {
    super('spaceShip', { label: 'Ship', file: 'systems/ship.js', groups: ['ship', 'engines', 'flight', 'skip'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceShip', 'flight, autopilot, engines, re-entry', dt => this.update(dt), 90);
  }
  /** flight, autopilot, engines, re-entry */
  update(dt) {
    Ship.update(dt);
    {
      const p = Comet.watch();
      if (p) Ship.turnTo(p, dt, 1.2, false);
    }
  }
  line() {
    return `${Ship.alt.toFixed(1)} km up, ${Ship.speed.toFixed(2)} km/s${Ship.landed ? ', landed' : ''}`;
  }
}

Predator.auto(SpaceShipSystem, 'SpaceShip');
