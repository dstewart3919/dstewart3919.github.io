/* Where the sun stands, its skin, corona and flares (sun/sun.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { placeSun, sunView } from '../worlds/worlds.js';
import * as Sun from '../sun/sun.js';
import { camera, here, $, renderer } from '../game/stage.js';

class SpaceSunSystem extends PESystem {
  static key = 'spaceSun';
  static needs = ['spaceWorlds'];
  constructor() {
    super('spaceSun', { label: 'Sun', file: 'systems/sun.js', groups: ['sun', 'sky'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceSun', 'the sun: place, skin, corona', dt => this.update(dt), 230);
  }
  /** the sun: place, skin, corona */
  update(dt) {
    {
      const px = (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
      sunView.least = 1.3 / px;
    }
    placeSun(here());
    Sun.update(dt, renderer.domElement.height);
  }
  line() {
    return `near ${Sun.near.toFixed(2)}`;
  }
}

Predator.auto(SpaceSunSystem, 'SpaceSun');
