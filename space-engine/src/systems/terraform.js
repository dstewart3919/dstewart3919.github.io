/* Air, clouds, sea, ice and life of a world that is being changed (worlds/terra.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { state } from '../engine/world.js';
import { Ship } from '../ship/ship.js';
import * as Terra from '../worlds/terra.js';
import { here } from '../game/stage.js';

class SpaceTerraformSystem extends PESystem {
  static key = 'spaceTerraform';
  static needs = ['spaceShip'];
  constructor() {
    super('spaceTerraform', { label: 'Terraforming', file: 'systems/terraform.js', groups: [] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceTerraform', 'air, sea, ice and life of a changed world', dt => this.update(dt), 180);
  }
  /** air, sea, ice and life of a changed world */
  update(dt) {
    Terra.update(dt, here(), w => {
      if (Ship.at === w && state.mode === 'flight' && !Ship.landed) return;
      if (Ship.at === w) Ship.reground();
    });
  }
  line() {
    return 'ready';
  }
}

Predator.auto(SpaceTerraformSystem, 'SpaceTerraform');
