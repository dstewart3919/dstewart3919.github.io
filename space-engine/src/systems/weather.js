/* Winds, clouds and the holes that hits tear in them (air/weather.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { state } from '../engine/world.js';
import { Weather } from '../air/weather.js';
import { $ } from '../game/stage.js';

class SpaceWeatherSystem extends PESystem {
  static key = 'spaceWeather';
  static needs = [];
  constructor() {
    super('spaceWeather', { label: 'Weather', file: 'systems/weather.js', groups: ['clouds'] });
  }
  init(R) {
    this.R = R;
    R.core.step('spaceWeather', 'winds carry the clouds', dt => this.update(dt), 20);
  }
  /** winds carry the clouds */
  update(dt) {
    Weather.update(dt);
  }
  line() {
    return `the clouds’ clock at ${state.t.toFixed(0)} s`;
  }
}

Predator.auto(SpaceWeatherSystem, 'SpaceWeather');
