/* Drawing a frame, the loop, and the resolution that keeps it smooth. */
import { Budget } from '../engine/budget.js';
import { state } from '../engine/world.js';
import { Predator } from '../engine/predator.js';
import { Ship, scene as front } from '../ship/ship.js';
import { Zoom, Veil } from '../map/zoom.js';
import * as Galaxy from '../map/galaxy.js';
import { play } from './play.js';
import { renderer, world, camera, fx, here, resize } from './stage.js';
import { step } from './step.js';
import { inwards } from './travel.js';

const scaleNow = () => (Galaxy.Map.on ? Galaxy.Map.S : state.mode === 'flight' ? Zoom.S : Math.log10(play.aim.end.orbit.dist * play.aim.s));

function after(dt) {
  Veil.draw(renderer, scaleNow(), dt);
  if (play.swap) {
    const f = play.swap;
    play.swap = null;
    Veil.take(renderer, scaleNow());
    f();
  }
} // changing from one view to the other happens between two pictures: the last one is kept and melts away

const X = { world, front, camera, fx, here: null, after: () => after(play.tookDt) }; // what every pass is handed

export function render() {
  if (!Predator.R) Predator.start(play);
  X.here = here();
  Predator.render(play, X);
}

/* Changing the resolution wipes the canvas, so it is only ever done at the start of a frame, right before the picture
   is drawn again. Done after drawing, it shows as one black frame. */
let last = 0;
/* Resolution against frame rate on slow devices. Two things it must not do: go up and down for ever (each time going
   up fails, the next try waits twice as long), and blur the picture for nothing: in low power mode a phone holds every
   page to 30 frames a second, and fewer pixels do not help. So after each step down it checks that the step paid off */
/* v74: every change of size remakes all the working pictures, a stall of its own. Trying to go back up is a blind try
   (a phone held to its screen's rate cannot tell how much it has in hand), and where the view is heavy (low over the
   Earth) the try fails, comes straight back down, and is tried again:
   two stalls each time, for ever more rarely but never done. So a try that fails is remembered for that place (world,
   height band, view): there the next try waits 12,000 frames; anywhere else, 400 as before. state.paceOld puts back
   the old rule (each failure doubles the wait everywhere). */
const where = () => state.mode + ':' + here().name + ':' + (state.mode === 'flight' ? Math.floor(Math.log2(Math.max(1, Ship.alt)) / 2) : 0);

const pace = {
  slow: 0,
  fast: 0,
  sum: 0,
  n: 0,
  wait: 400,
  since: 1e9,
  was: 0,
  limit: 0.03,
  bad: new Set(),
  rose: false,
  win: 0,
  full: 0,
  late: 0,
  rough: 0,
  /** how long the last frame took, s. True: change size before the next one */
  tick(dt) {
    this.sum += dt;
    this.n++;
    this.since++;
    if (dt > this.limit) {
      this.slow++;
      this.fast = 0;
    } else {
      if (dt < 0.019) this.fast++;
      this.slow = Math.max(0, this.slow - 1);
    }
    if (this.was && this.since === 32 && play.scale < 0.75) {
      const now = this.sum / this.n,
        was = this.was;
      this.was = 0;
      if (was > 0.031 && was < 0.0365 && now > was * 0.94) {
        this.limit = 0.042;
        this.slow = 0;
        play.scale = Math.min(1, play.scale / 0.7225);
        return true;
      }
    } // two steps down and no quicker: it is held at 30. Take the pixels back
    if (this.slow > 40 && play.scale > 0.55) {
      this.was = this.was || this.sum / this.n;
      if (this.since < 900) {
        this.wait = Math.min(12000, this.wait * 2);
        if (this.rose) this.bad.add(where());
      }
      this.rose = false;
      play.scale *= 0.85;
      this.reset();
      return true;
    }
    /* v115: just too heavy for 60 a second, a phone shows some frames at 60 and some at 30. That is never slow enough
       for the rule above, stands still perfectly and jerks as soon as you move. Two seconds and more of it: a little
       fewer pixels. Held to 30 (low power mode) there are no full frames, so nothing happens */
    if (!state.paceOld) {
      this.win++;
      if (dt < 0.0195) this.full++;
      else if (dt > 0.026 && dt < 0.055) this.late++;
      if (this.win >= 90) {
        this.rough = this.full > 25 && this.late > 9 ? this.rough + 1 : 0;
        this.win = this.full = this.late = 0;
        if (this.rough >= 2 && play.scale > 0.72) {
          this.was = 0;
          if (this.rose && this.since < 900) this.bad.add(where());
          this.rose = false;
          play.scale *= 0.92;
          this.reset();
          return true;
        }
      }
    }
    if (this.fast > (state.paceOld ? this.wait : this.bad.has(where()) ? 12000 : 400) && play.scale < 1) {
      this.was = 0;
      this.rose = true;
      play.scale = Math.min(1, play.scale / 0.9);
      this.reset();
      return true;
    }
    if (this.n > 240) {
      this.sum *= 0.5;
      this.n *= 0.5;
    }
    return false;
  },
  reset() {
    this.slow = this.fast = this.sum = this.n = this.since = this.win = this.full = this.late = this.rough = 0;
  },
};

export function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000 || 0.016,
    dt = Math.min(0.05, raw);
  last = now;
  if (raw < 0.5 && !Galaxy.Map.on && pace.tick(raw)) play.resized = true; // a long gap is the page coming back, not a slow frame
  if (play.resized) {
    play.resized = false;
    resize();
  }
  if (Galaxy.Map.on) mapFrame(dt);
  else {
    step(dt, raw);
    Budget.serve();
    render();
  }
}

export function mapFrame(dt) {
  Galaxy.update(dt, innerWidth, innerHeight, renderer.getPixelRatio());
  inwards(dt);
  Galaxy.render(renderer);
  after(dt);
}
