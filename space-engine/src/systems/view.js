/* Where the eye is, what shakes it, how wide it sees; the telescope and the way out to the star map. */
import { PESystem, Predator } from '../engine/predator.js';
import { R, eye, sunDir, state, sstep } from '../engine/world.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Feel from '../ship/feel.js';
import { Zoom, hand as handOf } from '../map/zoom.js';
import * as Swift from '../jump/swift.js';
import { Scope } from '../ui/scope.js';
import { play } from '../game/play.js';
import { HOLD, holding, screenDir, pointerDir } from '../game/input.js';
import { toTheMap, pulled } from '../game/travel.js';
import { _up, sky, _q, camera, here, _e, $, fov } from '../game/stage.js';

class SpaceViewSystem extends PESystem {
  static key = 'spaceView';
  static needs = ['spaceJump', 'spaceShip'];
  constructor() {
    super('spaceView', { label: 'View', file: 'systems/view.js', groups: ['map'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceView', 'where the eye is: behind the ship, in it, or in orbit', dt => this.update(dt), 100);
    R.core.step('spaceView', 'shaking, telescope, width of the view', dt => this.later(dt), 130);
  }
  /** where the eye is: behind the ship, in it, or in orbit */
  update(dt) {
    if (state.mode === 'flight') {
      eye.copy(Ship.camPos);
      camera.quaternion.copy(Ship.camQ);
      if (Jump.on && Zoom.on) Zoom.reset();
      if (Zoom.update(dt, camera, Ship)) play.swap = () => toTheMap(Ship.at, false);
      pulled();
    } else {
      const D = play.aim.end;
      if (play.dive && play.dive.w === play.aim) {
        D.orbit.dist = Math.exp(Math.log(D.orbit.dist) + (Math.log(play.dive.to) - Math.log(D.orbit.dist)) * (1 - Math.exp(-dt * 2.4)));
        if (Math.abs(D.orbit.dist / play.dive.to - 1) < 0.02) play.dive = null;
      } else play.dive = null;
      if (
        !play.dive &&
        !play.swap &&
        play.aim.state.phase !== 'cut' &&
        !(play.aim.star && play.aim.state.phase !== 'alive') &&
        D.orbit.dist > R * 109 * (play.aim.star ? Math.max(1, play.aim.G) : 1) &&
        !Jump.on
      ) {
        const w = play.aim;
        play.swap = () => toTheMap(w, true);
      }
      D.cameraUpdate(camera);
      camera.updateMatrixWorld();
      if (HOLD(play.weapon) && play.aim.state.phase === 'gone') {
        const q = holding && [...ptrs.values()][0];
        D.beamPiece(q ? D.pickPiece(play.aim.eye, screenDir(q.x, q.y)) : null, dt, camera, play.weapon);
      } else if (HOLD(play.weapon)) D.Weapons.laser(holding ? pointerDir : null, dt, camera, play.weapon);
      else D.Weapons.laser(null);
    }
  }
  /** shaking, telescope, width of the view */
  later(dt) {
    if (state.shake > 0.001)
      camera.quaternion.multiply(
        _q.setFromEuler(_e.set((Math.random() - 0.5) * 0.012 * state.shake, (Math.random() - 0.5) * 0.012 * state.shake, 0)),
      );
    Swift.update(dt, Ship, sky);
    if (Jump.on) Scope.close();
    Scope.update(dt, camera, _up.copy(eye).sub(here().C).normalize(), { sun: sunDir });
    {
      const z = Scope.z > 1.03;
      if ($('bScope').hidden === z) $('bScope').hidden = !z;
      if (z) {
        const t = 'Zoom ' + (Scope.z < 10 ? Scope.z.toFixed(1) : Math.round(Scope.z)) + '×';
        if ($('bScope').firstChild.nodeValue !== t) $('bScope').firstChild.nodeValue = t;
      }
      // 0.08 km long: from further it is a small part of a pixel
      Ship.setVisible(state.mode === 'flight' ? Scope.z < 1.25 && Zoom.S < 2.7 : Ship.pos.distanceTo(eye) < 1500);
    }
    {
      let want =
        fov + (state.mode === 'flight' ? 30 * Jump.push * Jump.push + 9 * (Feel.Feel.sling - 1) + (Ship.inside ? 0.5 : 1) * Ship.fovK : 0);
      if (Zoom.on) want += ((innerWidth < innerHeight ? 62 : 48) - want) * sstep(1.5, handOf(Ship.at), Zoom.S);
      else if (state.mode !== 'flight' && !play.aim.star)
        want += ((innerWidth < innerHeight ? 62 : 48) - want) * sstep(20, 100, play.aim.end.orbit.dist / R);
      if (state.zoom > 1) want = (Math.atan(Math.tan((want * Math.PI) / 360) / state.zoom) * 360) / Math.PI;
      if (Math.abs(camera.fov - want) > want * 1e-4) {
        camera.fov = want;
        camera.updateProjectionMatrix();
      }
    } // the view stretches as the drive pulls
    camera.position.set(0, 0, 0);
    camera.updateMatrixWorld(true);
  }
  line() {
    return `${camera.fov.toFixed(0)} degrees, zoom ${state.zoom || 1}`;
  }
}

Predator.auto(SpaceViewSystem, 'SpaceView');
