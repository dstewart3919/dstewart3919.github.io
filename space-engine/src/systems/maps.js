/* The sharper Earth that follows the ship (ground/sharp.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { makeSharp } from '../ground/sharp.js';
import { state } from '../engine/world.js';
import { EARTH, hereabouts } from '../worlds/worlds.js';
import { Jump } from '../jump/jump.js';
import { play } from '../game/play.js';
import { $, renderer, _shd } from '../game/stage.js';

class SpaceMapsSystem extends PESystem {
  static key = 'spaceMaps';
  static needs = ['spaceJump', 'spaceWorlds'];
  constructor() {
    super('spaceMaps', { label: 'Satellite map', file: 'systems/maps.js', groups: ['sharp'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceMaps', 'the sharper Earth under the ship', dt => this.update(dt), 260);
  }
  /** the sharper Earth under the ship */
  update(dt) {
    if (EARTH.ground && EARTH.ground.U.tDay.value) {
      if (!play.Sharp) play.Sharp = makeSharp(renderer, EARTH.ground.U);
      const e = EARTH.eye,
        l = e.length();
      play.Sharp.update(
        _shd.copy(e).divideScalar(l || 1),
        l - EARTH.R,
        state.sharp && EARTH.state.phase === 'alive' && !Jump.on && hereabouts(EARTH),
      );
    }
  }
  line() {
    return play.Sharp ? `${play.Sharp.info.laid} tiles laid, ${play.Sharp.info.failed} failed` : 'none';
  }
}

Predator.auto(SpaceMapsSystem, 'SpaceMaps');
