/* Cockpit dials, readouts, name tags, and what is heard (game/panels.js, ui/). */
import { PESystem, Predator } from '../engine/predator.js';
import { state } from '../engine/world.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Nav from '../ui/nav.js';
import { fmtAlt, fmtSpd, hud } from '../game/panels.js';
import { camera } from '../game/stage.js';
import { hear } from '../game/events.js';

class SpaceScreenSystem extends PESystem {
  static key = 'spaceScreen';
  static needs = ['spaceJump', 'spaceShip'];
  constructor() {
    super('spaceScreen', { label: 'Screen and sound', file: 'systems/screen.js', groups: ['mute'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceScreen', 'cockpit dials, readouts, name tags, sound', dt => this.update(dt), 270);
  }
  /** cockpit dials, readouts, name tags, sound */
  update(dt) {
    if (state.mode === 'flight' && Ship.inside) {
      const w = Nav.target();
      Ship.dash(dt, {
        alt: fmtAlt(Ship.alt),
        spd: Jump.phase === 'tunnel' ? 'Hyper' : fmtSpd(Ship.speed),
        regime: Ship.regime(),
        target: w ? w.title : '',
        dist: w ? Nav.fmtKm(Nav.far(w)) : '',
        burn: Ship.burn,
        heat: Ship.glow,
        ship: Ship,
        jump: Jump.on,
      });
    }
    hud(dt);
    Nav.draw(camera, dt);
    hear();
  }
  line() {
    return Ship.inside ? 'cockpit' : 'outside';
  }
}

Predator.auto(SpaceScreenSystem, 'SpaceScreen');
