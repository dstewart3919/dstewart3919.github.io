/* The ship’s blasters, the mark that shows where they point, and the countdown to a jump (ship/blaster.js,
   ui/countdown.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { eye, state } from '../engine/world.js';
import { Jump } from '../jump/jump.js';
import { Sound } from '../ui/sound.js';
import { Zoom } from '../map/zoom.js';
import * as Blasters from '../ship/blaster.js';
import * as Countdown from '../ui/countdown.js';
import { clear, fit } from '../game/travel.js';
import { _up, camera, $ } from '../game/stage.js';

/** the mark where the blasters point */
function aimMark(show) {
  const m = $('aim');
  if (show) {
    const p = _up.copy(Blasters.Blaster.aimAt).sub(eye).applyMatrix4(camera.matrixWorldInverse);
    show = p.z < 0;
    if (show) {
      p.applyMatrix4(camera.projectionMatrix);
      m.style.transform = `translate(${((p.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - p.y * 0.5) * innerHeight).toFixed(1)}px)`;
      m.classList.toggle('lock', Blasters.Blaster.locked);
    }
  }
  if (m.hidden === show) m.hidden = !show;
}

class SpaceGunsSystem extends PESystem {
  static key = 'spaceGuns';
  static needs = ['spaceJump', 'spaceView'];
  constructor() {
    super('spaceGuns', { label: 'Blasters', file: 'systems/guns.js', groups: [] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceGuns', 'blasters, their mark, the countdown to a jump', dt => this.update(dt), 150);
  }
  /** blasters, their mark, the countdown to a jump */
  update(dt) {
    {
      const fl = state.mode === 'flight',
        can = fl && !Jump.on && Zoom.S < 2.7,
        px = 1 / (innerHeight * Math.min(devicePixelRatio, 1.5) * 0.5 * camera.projectionMatrix.elements[5]);
      Blasters.update(dt, can, px, Sound);
      aimMark(can && Blasters.Blaster.idle < 2);
      Countdown.update(dt, fl, clear, fit, () => Sound.tick(0.32, 0.35));
    }
  }
  line() {
    return `idle for ${Math.min(99, Blasters.Blaster.idle).toFixed(0)} s`;
  }
}

Predator.auto(SpaceGunsSystem, 'SpaceGuns');
