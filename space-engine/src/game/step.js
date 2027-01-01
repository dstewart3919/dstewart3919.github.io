/* One step of the game: the clock moves on, then every system does its share, in order (systems/, engine/predator.js). */
import { Budget } from '../engine/budget.js';
import { Predator } from '../engine/predator.js';
import '../systems/index.js';
import { state } from '../engine/world.js';
import { play } from './play.js';

export function step(dt, raw = dt) {
  if (!Predator.R) Predator.start(play);
  Budget.begin(raw);
  play.tookDt = dt;
  state.t += dt;
  Predator.update(play, dt, state.t, state);
}
