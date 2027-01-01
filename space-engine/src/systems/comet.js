/* The comet on its orbit, its gas, tails and rocks (worlds/comet.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { R, sstep } from '../engine/world.js';
import * as Comet from '../worlds/comet.js';
import { camera, here, renderer } from '../game/stage.js';

class SpaceCometSystem extends PESystem {
  static key = 'spaceComet';
  static needs = [];
  constructor() {
    super('spaceComet', { label: 'Comet', file: 'systems/comet.js', groups: [] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceComet', 'the comet, its gas and tails', dt => this.update(dt), 210);
  }
  /** the comet, its gas and tails */
  update(dt) {
    {
      const w = here(),
        a = Math.max(0, (w.eye.length() - R) * w.s),
        air = w.air ? Math.min(1, Math.exp(-a / 30) * w.state.atmoK * (w.airK ?? 1) * 1.3) : 0;
      Comet.update(
        dt,
        camera,
        (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360),
        air * sstep(-0.22, 0.15, w.eye.clone().normalize().dot(w.sun)),
      );
    }
  }
  line() {
    return Comet.group.visible ? 'shown' : 'hidden';
  }
}

Predator.auto(SpaceCometSystem, 'SpaceComet');
