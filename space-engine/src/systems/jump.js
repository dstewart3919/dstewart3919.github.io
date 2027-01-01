/* Plotting a jump, the charge, the tunnel, the arrival, and the tear left in space (jump/). */
import { PESystem, Predator } from '../engine/predator.js';
import { state, clamp } from '../engine/world.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Rift from '../jump/rift.js';
import { Sound } from '../ui/sound.js';
import { play } from '../game/play.js';
import { clear, syncAuto, fit, landfall } from '../game/travel.js';
import { tip } from '../game/panels.js';
import { _up, _e2, camera } from '../game/stage.js';

class SpaceJumpSystem extends PESystem {
  static key = 'spaceJump';
  static needs = ['spaceShip'];
  constructor() {
    super('spaceJump', { label: 'Jump drive', file: 'systems/jump.js', groups: ['plot'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceJump', 'plotting, charge, tunnel, arrival', dt => this.update(dt), 50);
    R.core.step('spaceJump', 'the tunnel runs the way the ship goes; the tear it leaves', dt => this.later(dt), 140);
  }
  /** plotting, charge, tunnel, arrival */
  update(dt) {
    if (Jump.wait) {
      if (Ship.auto !== 'launch' && Ship.alt < clear(Ship.at)) Jump.wait = null;
      else if (Ship.alt >= clear(Ship.at)) {
        const w = Jump.wait;
        Ship.auto = null;
        Jump.held = (Jump.held || 0) + dt;
        if (w === play.failed) {
          Jump.wait = null;
          tip('Could not load ' + w.the + '. Check the connection and try again.');
          syncAuto();
        } else if (fit(w) || (w.awake && Jump.held > 25)) Jump.start(w, Ship.at);
      }
    } // taking the stick calls it off
    if (Jump.on) {
      Jump.update(dt, landfall, () => Ship.at.awake && Ship.at.ground.ready());
      if (Jump.phase === 'charge') {
        state.shake = Math.max(state.shake, 0.55 * Jump.push);
        if (Jump.t > 2.8 && !Jump.went) {
          // gone: the ripple it leaves
          Jump.went = true;
          const w = Ship.at,
            p = w.toLocal(_up.copy(Ship.camPos).addScaledVector(Ship.f, 1.7), _e2).clone();
          w.Waves.pulse(p, 1.25);
          w.Waves.pulse(p, 0.7, 0.28);
          Sound.boom(0.8, 3, 0.7, 0);
          state.shake = 1;
        }
        if (Jump.t < 1) Jump.went = false;
      } else if (Jump.phase === 'tunnel') state.shake = Math.max(state.shake, 0.1 + 0.6 * Math.exp(-Jump.t * 3));
      else if (Jump.phase === 'out' && !Jump.rang) {
        Jump.rang = true;
        state.shake = 0.6;
        const w = Ship.at;
        w.Waves.pulse(w.toLocal(_up.copy(Ship.pos).addScaledVector(Ship.f, 2), _e2).clone(), 0.55);
        Rift.leave(Ship.pos.clone(), Ship.u, clamp(Ship.speed * 0.13, 1, 4e5), Jump.U.uTint.value, Jump.U.uFrom.value);
      }
      if (Jump.phase !== 'out') Jump.rang = false;
    }
  }
  /** the tunnel runs the way the ship goes; the tear it leaves */
  later(dt) {
    if (Jump.on) {
      const p = _up.copy(Ship.f).multiplyScalar(1e4).applyMatrix4(camera.matrixWorldInverse),
        m = Jump.U.uMid.value;
      if (p.z < -1e3)
        (p.applyMatrix4(camera.projectionMatrix), m.set(clamp(p.x * 0.5 + 0.5, 0.05, 0.95), clamp(p.y * 0.5 + 0.5, 0.05, 0.95)));
    } // the tunnel runs the way the ship is going
    Rift.update(dt, Jump, Ship, camera, state.mode === 'flight');
  }
  line() {
    return Jump.on ? Jump.phase : Jump.wait ? 'plotting ' + Jump.wait.name : 'idle';
  }
}

Predator.auto(SpaceJumpSystem, 'SpaceJump');
