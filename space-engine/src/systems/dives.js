/* Down into a giant, into the sun, into the black hole, out over the edge of the sun’s reach (ship/depths.js,
   sun/sundive.js, deep/). */
import { PESystem, Predator } from '../engine/predator.js';
import { state } from '../engine/world.js';
import { Ship } from '../ship/ship.js';
import * as Depths from '../ship/depths.js';
import * as SunDive from '../sun/sundive.js';
import * as Plunge from '../deep/plunge.js';
import * as Edge from '../deep/edge.js';
import { camera, here, $ } from '../game/stage.js';

class SpaceDivesSystem extends PESystem {
  static key = 'spaceDives';
  static needs = ['spaceShip'];
  constructor() {
    super('spaceDives', { label: 'Dives', file: 'systems/dives.js', groups: ['plunge', 'hole'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceDives', 'into a giant, the sun, the black hole; the edge of the sun’s reach', dt => this.update(dt), 160);
  }
  /** into a giant, the sun, the black hole; the edge of the sun’s reach */
  update(dt) {
    Depths.update(dt, Ship, camera, state.mode === 'flight');
    SunDive.update(dt, Ship, camera, state.mode === 'flight');
    if (state.mode === 'flight') Plunge.draw(camera, Ship);
    Edge.update(dt, here(), Ship, camera, state.mode === 'flight');
  }
  line() {
    return Depths.now.k > 0 ? `${(Depths.now.k * 100).toFixed(0)}% in` : 'none';
  }
}

Predator.auto(SpaceDivesSystem, 'SpaceDives');
