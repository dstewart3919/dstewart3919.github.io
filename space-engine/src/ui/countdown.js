/* The countdown to light speed: a ring that empties and a number, from the moment a jump is asked for until the ship is
   gone. Three parts follow one another, and the number is all of them together:
     climb   the autopilot always climbs the same way, so how long is left follows from how high the ship is (CLIMB)
     plot    the world at the far end is loaded and its shaders are built. How long that takes depends on the device: it
             is timed each time, and the next countdown uses what it took before
     charge  the drive winds up. This part is exact, so it is shown in tenths
   While it is an estimate the number only ever goes down: faster if things go well, slower if they do not. */
import { clamp } from '../engine/world.js';
import { keep, PLOT } from '../engine/settings.js';
import { Jump, CHARGE, hue } from '../jump/jump.js';
import { Ship } from '../ship/ship.js';

const $ = id => document.getElementById(id);

// km up, seconds since take-off: as measured (all worlds climb alike to within a second)
// prettier-ignore
const CLIMB = [[0, 0], [0.01, 0.5], [0.23, 3], [0.47, 4.5], [0.98, 6], [2.11, 8.5], [4.05, 11.5], [7.55, 15], [13.1, 18.5], [22, 22], [33.9, 25], [51.6, 28], [78.5, 31], [111, 33.5], [137, 35], [300, 39]];

const timeAt = km => {
  for (let i = 1; i < CLIMB.length; i++)
    if (km <= CLIMB[i][0]) {
      const [a, s] = CLIMB[i - 1],
        [b, t] = CLIMB[i];
      return s + ((t - s) * (km - a)) / (b - a);
    }
  return CLIMB[CLIMB.length - 1][1];
};

/** what the two halves of the plotting took on this device: the maps, then the shaders, s */
const took = (() => {
  const p = (PLOT || '').split(',').map(Number);
  return p.length === 2 && p.every(v => v >= 0 && v < 40) ? p : [2.5, 6];
})();

const W = { w: null, maps: 0, kit: 0, all: 0, shown: 0 };

function learn(k, secs) {
  took[k] += (clamp(secs, 0, 25) - took[k]) * 0.5;
  keep('plot', took.map(v => v.toFixed(1)).join());
}

/** clear: how high the ship must be before it can jump (km), ready: is that world ready to be jumped to? */
function left(w, clear, ready, dt) {
  const climb = Ship.alt < clear ? Math.max(0.4, timeAt(clear) - timeAt(Math.max(0, Ship.alt))) : 0;
  if (ready) return climb;
  let plot;
  if (!w.awake) {
    W.maps += dt;
    plot = Math.max(0.8, took[0] - W.maps) + took[1];
  } else {
    if (W.maps && !W.kit) learn(0, W.maps);
    W.kit += dt;
    plot = Math.max(0.6, took[1] - W.kit);
    if (!climb) plot = Math.min(plot, Math.max(0.2, 25 - (Jump.held || 0))); // it goes then in any case
  }
  return Math.max(climb, plot);
}

const text = (id, s) => {
  if ($(id).textContent !== s) $(id).textContent = s;
};

let tick = 0;

/** once a frame. on: in flight. clear(w), fit(w): see travel.js. sound(k): one of the last seconds has gone */
export function update(dt, on, clear, fit, sound) {
  const box = $('count'),
    charge = Jump.phase === 'charge',
    w = charge ? Jump.to : Jump.wait;
  if (!on || !w) {
    if (!box.hidden) box.hidden = true;
    W.w = null;
    return;
  }
  if (W.w !== w) {
    W.w = w;
    W.maps = W.kit = W.all = 0;
    W.shown = 1e9;
    tick = 0;
    box.style.setProperty('--c', `rgb(${hue(w).map(v => Math.round(255 * Math.min(1, 0.25 + 0.8 * v)))})`);
    text('countTo', 'Light speed to ' + (Jump.name || w.the));
  }
  if (charge) {
    if (W.kit > 0.3) learn(1, W.kit);
    W.kit = W.maps = 0;
  }
  const t = charge ? Jump.left : left(w, clear(Ship.at), fit(w), dt) + CHARGE;
  // an estimate that turns out too low waits, it never goes back up
  W.shown = W.shown > 1e8 ? t : charge ? Math.max(t, W.shown - dt * 9) : clamp(t, W.shown - dt * 3, W.shown - dt * 0.12);
  W.all = Math.max(W.all, W.shown, CHARGE);
  const s = W.shown;
  text(
    'countN',
    charge && s < 9.95
      ? Math.max(0, s).toFixed(1)
      : s < 59.5
        ? String(Math.max(1, Math.ceil(s)))
        : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'),
  );
  text('countOf', charge ? 'Charging the drive' : Ship.alt < clear(Ship.at) ? 'Climbing clear' : 'Plotting the course');
  $('countRing').style.strokeDashoffset = (100 * (1 - clamp(s / W.all, 0, 1))).toFixed(1);
  if (box.classList.contains('go') !== charge) box.classList.toggle('go', charge);
  if (box.hidden) box.hidden = false;
  if (charge && Math.ceil(s) !== tick && s < 3.2) {
    tick = Math.ceil(s);
    if (tick > 0) sound(tick);
  }
}

export const debug = { W, took, timeAt };
