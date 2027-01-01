/* Which worlds there are, where they stand as seen from the eye, and loading one when you set off for it (worlds/). */
import { PESystem, Predator } from '../engine/predator.js';
import { eye, state } from '../engine/world.js';
import { WORLDS, up as made } from '../worlds/worlds.js';
import * as Orbs from '../worlds/orbs.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Nav from '../ui/nav.js';
import * as Comet from '../worlds/comet.js';
import { play } from '../game/play.js';
import { follow } from '../game/travel.js';
import { here, $ } from '../game/stage.js';

class SpaceWorldsSystem extends PESystem {
  static key = 'spaceWorlds';
  static needs = ['spaceJump', 'spaceShip'];
  constructor() {
    super('spaceWorlds', { label: 'Worlds', file: 'systems/worlds.js', groups: ['prime'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceWorlds', 'what the ship is carried along by', dt => this.update(dt), 80);
    R.core.step('spaceWorlds', 'every world is placed from the eye', dt => this.later(dt), 110);
    R.core.step('spaceWorlds', 'far worlds; a world is made when you set off for it', dt => this.last(dt), 170);
  }
  /** what the ship is carried along by */
  update(dt) {
    follow(dt);
    Comet.carry(dt, Ship, Jump.on && Jump.phase !== 'out');
  }
  /** every world is placed from the eye */
  later(dt) {
    Ship.anchor();
    for (const w of WORLDS) {
      w.track();
      w.watched = state.mode !== 'flight' && w === play.aim;
    }
  }
  /** far worlds; a world is made when you set off for it */
  last(dt) {
    for (const w of made()) Nav.place(w);
    Orbs.update(Nav.swell, Ship.at.far && state.mode === 'flight');
    {
      const g = Ship.at,
        near = Jump.to || Jump.wait || Ship.goal() || g;
      for (const w of [g, near])
        if (!w.awake && !w.coming && w !== play.failed)
          w.raise().catch(() => {
            play.failed = w;
            setTimeout(() => (play.failed = null), 8000);
          });
    } // a world is made when you set off for it
  }
  line() {
    return `${made().length} of ${WORLDS.length} made, at ${here().name}`;
  }
}

Predator.auto(SpaceWorldsSystem, 'SpaceWorlds');
