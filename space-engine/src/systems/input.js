/* Stick, keys and buttons, read once a frame (game/input.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { state } from '../engine/world.js';
import { readInput } from '../game/input.js';
import { camera } from '../game/stage.js';

class SpaceInputSystem extends PESystem {
  static key = 'spaceInput';
  static needs = [];
  constructor() {
    super('spaceInput', { label: 'Input', file: 'systems/input.js', groups: [] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceInput', 'stick, keys and buttons', dt => this.update(dt), 40);
  }
  /** stick, keys and buttons */
  update(dt) {
    // one world: the ship keeps flying and rocks keep falling whichever camera is in use
    if (state.mode === 'flight') readInput(dt);
  }
  line() {
    return state.mode;
  }
}

Predator.auto(SpaceInputSystem, 'SpaceInput');
