/* The date, the turning sky, orbits, moons and planets that have lost what they circled (worlds/clock.js, orphans.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { state } from '../engine/world.js';
import { MOON } from '../worlds/worlds.js';
import { Weather } from '../air/weather.js';
import { Ship } from '../ship/ship.js';
import * as Orphans from '../worlds/orphans.js';
import * as Comet from '../worlds/comet.js';
import { Clock, step as turnClock } from '../worlds/clock.js';
import { Scope } from '../ui/scope.js';
import { MOONWARD } from '../ground/terrain.js';
import { play } from '../game/play.js';
import { _e2, sky, _q, $ } from '../game/stage.js';

class SpaceTimeSystem extends PESystem {
  static key = 'spaceTime';
  static needs = ['spaceShip', 'spaceView', 'spaceWorlds'];
  constructor() {
    super('spaceTime', { label: 'Time', file: 'systems/time.js', groups: [] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceTime', 'the date, the turning sky, orbits', dt => this.update(dt), 60);
  }
  /** the date, the turning sky, orbits */
  update(dt) {
    {
      const a0 = Clock.skyAngle;
      Orphans.update(dt, (Clock.rate * dt) / 86400);
      const dT = turnClock(dt, Ship, state.mode === 'flight' ? null : { w: play.aim, orbit: play.aim.end.orbit }, Comet);
      MOONWARD.copy(MOON.C).normalize();
      sky.rotation.z = Clock.skyAngle;
      if (dT) Scope.carried(_q.setFromAxisAngle(_e2.set(0, 0, 1), Clock.skyAngle - a0));
      if (Math.abs(dT) > 2e-4) Weather.hurry(dT, dt);
    }
  }
  line() {
    return `${Clock.rate} times as fast`;
  }
}

Predator.auto(SpaceTimeSystem, 'SpaceTime');
