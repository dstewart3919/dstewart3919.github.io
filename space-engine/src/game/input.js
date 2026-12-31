/* Hands: keys, the touch stick, dragging, pinching, aiming and firing. */
import { R, MOBILE, V3, state, clamp } from '../engine/world.js';
import { NEBULA } from '../worlds/worlds.js';
import { Ship } from '../ship/ship.js';
import { Blaster } from '../ship/blaster.js';
import { Jump } from '../jump/jump.js';
import * as Deep from '../deep/deepsky.js';
import { Sound } from '../ui/sound.js';
import * as Belt from '../worlds/belt.js';
import { Zoom } from '../map/zoom.js';
import * as Neb from '../deep/nebula.js';
import { Scope } from '../ui/scope.js';
import * as Galaxy from '../map/galaxy.js';
import { auto, syncAuto, zoomBy, openMap, odd } from './travel.js';
import { setMode, tip } from './panels.js';
import { $, camera, canvas, _e2 } from './stage.js';
import { play } from './play.js';

/* ---------- controls ---------- */
const keys = {};

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.key.toLowerCase()] = true;
  if (e.key === 'l') auto('launch');
  if (e.key === 'r') auto('return');
  if (e.key === 'm') setMode(state.mode === 'flight' ? 'strike' : 'flight');
  if (e.key === 'f' && state.mode === 'flight') fireFromShip();
  if (e.key === 'c' && state.mode === 'flight') $('bView').click();
  if (e.key === 'e') Blaster.hold(true);
});

addEventListener('keyup', e => {
  keys[e.key.toLowerCase()] = false;
  if (e.key.toLowerCase() === 'e') Blaster.hold(false);
});

addEventListener('blur', () => Blaster.hold(false));
const touchStick = { x: 0, y: 0 };

export function bindStick() {
  const el = $('stick'),
    knob = el.firstElementChild;
  let id = null;
  const move = e => {
    const r = el.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1,
      y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    touchStick.x = x;
    touchStick.y = -y;
    knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
  };
  el.addEventListener('pointerdown', e => {
    id = e.pointerId;
    el.setPointerCapture(id);
    Ship.auto = null;
    syncAuto();
    move(e);
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId === id) move(e);
  });
  const end = e => {
    if (e.pointerId !== id) return;
    id = null;
    touchStick.x = touchStick.y = 0;
    knob.style.transform = '';
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  const th = $('thr'),
    set = e => {
      const r = th.getBoundingClientRect();
      Ship.throttle = clamp(1 - (e.clientY - r.top - 8) / (r.height - 16), 0, 1);
      Ship.auto = null;
      syncAuto();
    };
  th.addEventListener('pointerdown', e => {
    th.setPointerCapture(e.pointerId);
    set(e);
  });
  th.addEventListener('pointermove', e => {
    if (e.buttons || e.pointerType === 'touch') set(e);
  });
  const b = $('boost');
  b.addEventListener('pointerdown', e => {
    b.setPointerCapture(e.pointerId);
    Ship.boost = true;
    b.classList.add('on');
  });
  const off = () => {
    Ship.boost = false;
    b.classList.remove('on');
  };
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  // the blasters fire for as long as the button is held
  const g = $('bBlast'),
    cease = () => {
      Blaster.hold(false);
      g.classList.remove('on');
    };
  g.addEventListener('pointerdown', e => {
    g.setPointerCapture(e.pointerId);
    Blaster.hold(true);
    g.classList.add('on');
  });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) g.addEventListener(k, cease);
}

export function readInput(dt) {
  const k = keys,
    x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0),
    y = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0);
  if (x || y || k.shift || k.control) {
    Ship.auto = Ship.auto && !(x || y) ? Ship.auto : null;
  }
  Ship.stick.x = clamp(touchStick.x + x, -1, 1);
  Ship.stick.y = clamp(touchStick.y + y, -1, 1);
  if (k.shift) Ship.throttle = Math.min(1, Ship.throttle + dt * 0.6);
  if (k.control || k.z) Ship.throttle = Math.max(0, Ship.throttle - dt * 0.8);
  if (!MOBILE) Ship.boost = !!k[' '];
}

// strike view: the same world from orbit. Drag to turn, pinch to zoom, tap or hold the Earth to fire.
let cutA = null;

const cutLine = (a, b) => {
  const l = $('cutline');
  l.hidden = !a;
  if (!a) return;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    n = Math.hypot(dx, dy);
  l.style.width = n + 'px';
  l.style.transform = `translate(${a.x}px,${a.y}px) rotate(${Math.atan2(dy, dx)}rad)`;
};

export const STARONLY = ['throwstar', 'throwearth', 'throwjupiter'];
export let pointerDir = null;
export let holding = false;
export const HOLD = w => ['laser', 'powerful', 'mega', 'cryo', 'arc'].includes(w); // held down and dragged
export const ptrs = new Map();
let pinch = 0,
  moved = 0;

export function screenDir(x, y) {
  const nx = (x / innerWidth) * 2 - 1,
    ny = 1 - (y / innerHeight) * 2,
    t = Math.tan((camera.fov * Math.PI) / 360);
  return new V3(nx * t * camera.aspect, ny * t, -1).normalize().applyQuaternion(camera.quaternion);
}

/* in flight, dragging the picture looks around */
let gaze = null,
  out = 1; // out: pinching together with nothing left to zoom out of opens the map

canvas.addEventListener('pointerdown', e => {
  if (state.mode === 'flight') {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      gaze = null;
      pinch = 0;
    } else if (ptrs.size === 1) gaze = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  if (state.mode !== 'strike') return;
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  moved = 0;
  if (play.weapon === 'slice' && play.aim.state.phase !== 'gone') {
    cutA = ptrs.size === 1 ? { x: e.clientX, y: e.clientY } : null;
    cutLine(null);
    if (cutA) return;
  }
  holding = ptrs.size === 1;
  pointerDir = play.aim.end.pick(play.aim.eye, screenDir(e.clientX, e.clientY));
});

canvas.addEventListener('pointermove', e => {
  if (state.mode === 'flight' && ptrs.size === 2 && ptrs.has(e.pointerId)) {
    const p = ptrs.get(e.pointerId);
    p.x = e.clientX;
    p.y = e.clientY;
    const [a, b] = [...ptrs.values()],
      d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
    if (pinch && !Jump.on) {
      const f = Math.pow(d / pinch, 1.7);
      if (Galaxy.Map.on || Zoom.on || (!Scope.on && f < 1 && !Ship.at.far)) zoomBy(Math.pow(f, 1.3));
      else if (!Scope.on && f < 1) {
        out *= f;
        if (out < 0.42) {
          out = 1;
          ptrs.clear();
          play.swap = openMap;
          return;
        }
      } else {
        out = 1;
        Scope.pinch(f);
      }
    }
    pinch = d;
    return;
  }
  if (gaze && e.pointerId === gaze.id && Scope.on) {
    Scope.drag(e.clientX - gaze.x, e.clientY - gaze.y, innerHeight, camera.fov);
    gaze.x = e.clientX;
    gaze.y = e.clientY;
    return;
  }
  if (gaze && e.pointerId === gaze.id) {
    const k = Ship.inside ? 0.0042 : 0.0062,
      s = Ship.inside ? 1 : -1;
    Ship.lookX = clamp(Ship.lookX + (e.clientX - gaze.x) * k * (Ship.inside ? 1 : s), Ship.inside ? -2.4 : -6.4, Ship.inside ? 2.4 : 6.4);
    Ship.lookY = clamp(Ship.lookY + (e.clientY - gaze.y) * k * (Ship.inside ? 1 : -1), -1.2, 1.2);
    gaze.x = e.clientX;
    gaze.y = e.clientY;
    Ship.lookT = 0;
    return;
  }
  const p = ptrs.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (cutA && ptrs.size === 1) {
    cutLine(cutA, p);
    return;
  }
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()],
      d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) {
      play.dive = null;
      play.aim.end.orbit.dist *= pinch / d;
    }
    pinch = d;
    holding = false;
    if (play.weapon === 'slice') {
      play.aim.end.orbit.yaw -= dx * 0.003;
      play.aim.end.orbit.pitch += dy * 0.003;
    }
    return;
  }
  moved += Math.abs(dx) + Math.abs(dy);
  if (HOLD(play.weapon) && pointerDir) {
    pointerDir = play.aim.end.pick(play.aim.eye, screenDir(e.clientX, e.clientY));
    return;
  }
  if (moved > 8) {
    play.aim.end.orbit.yaw -= dx * 0.005;
    play.aim.end.orbit.pitch += dy * 0.005;
    holding = false;
  }
});

const pUp = e => {
  if (state.mode === 'flight') {
    ptrs.delete(e.pointerId);
    pinch = 0;
    if (gaze && e.pointerId === gaze.id) gaze = null;
    return;
  }
  if (!ptrs.delete(e.pointerId)) return;
  pinch = 0;
  if (cutA) {
    const a = cutA;
    cutA = null;
    cutLine(null);
    holding = false;
    pointerDir = null;
    if (e.type !== 'pointerup') return;
    if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 50) tip('Draw a line right across ' + play.aim.the + ' to cut it in two.');
    else if (play.aim.state.phase === 'cut') tip('It is already cut. Wait for the halves to come back.');
    else if (
      !((play.aim.end.slicer.sound = k => {
        if (k === 'cut') Sound.whoosh(0.25, 1.4);
        else if (k === 'open') {
          Sound.boom(0.7, 6, 0.35, 0);
          Sound.boom(0.4, 8, 0.6, 1.5);
        } else
          for (const [l, q, d, t] of [
            [1, 7, 0.15, 0],
            [0.8, 6, 0.4, 0.5],
            [0.5, 8, 0.6, 1.6],
          ])
            Sound.boom(l, q, d, t);
      }),
      play.aim.end.slicer).start(play.aim.eye, screenDir(a.x, a.y), screenDir(e.clientX, e.clientY))
    )
      tip('Draw the line across the middle of ' + play.aim.the + '.');
    return;
  }
  if (state.mode === 'strike' && play.aim.state.phase === 'gone' && moved < 9) {
    const h = play.aim.end.pickPiece(play.aim.eye, screenDir(e.clientX, e.clientY));
    if (h && !HOLD(play.weapon)) play.aim.end.shootPiece(h, play.weapon === 'moon' ? 420 : play.weapon === 'meteor' ? 90 : 190);
  } else if (state.mode === 'strike' && moved < 9 && pointerDir && !HOLD(play.weapon)) {
    play.aim.end.Weapons[play.weapon](pointerDir);
    Sound.whoosh(0.16, 1.6);
  }
  holding = false;
  pointerDir = null;
};

canvas.addEventListener('pointerup', pUp);
canvas.addEventListener('pointercancel', pUp);

canvas.addEventListener(
  'wheel',
  e => {
    if (state.mode === 'flight' && !Jump.on) {
      const f = Math.exp(-e.deltaY * 0.0016);
      if (Zoom.on || (!Scope.on && f < 1 && !odd(Ship.at))) zoomBy(f);
      else Scope.pinch(f);
    }
    if (state.mode === 'strike') {
      play.dive = null;
      play.aim.end.orbit.dist *= Math.exp(e.deltaY * 0.001);
    }
  },
  { passive: true },
);

/** fire from the ship at the ground it is pointing at (or the ground ahead, if it is pointing at the sky) */
export function fireFromShip() {
  if (Ship.belt && !(Ship.alt < 60)) {
    const r = Belt.aim(Ship.pos, Ship.f);
    if (r) {
      Belt.shoot(Ship, r);
      return;
    }
  }
  if (Ship.at.deep === 'hole') {
    tip('Nothing you fire at it comes back.');
    return;
  }
  if (Ship.at.deep && Ship.at.deep !== 'dwarf' && Ship.at.deep !== 'out') {
    if (Deep.Ignite.start(Ship.at, _e2.copy(Ship.pos).addScaledVector(Ship.f, (Ship.at.deepR || Ship.at.R) * 0.05))) {
      Sound.boom(0.5, 3, 0.6, 0);
      tip('The gas catches: a front of light is spreading through it.');
    }
    return;
  }
  if (Ship.at === NEBULA) {
    Neb.Live.shoot(_e2.copy(Ship.pos).sub(NEBULA.C).divideScalar(NEBULA.R), Ship.f);
    return;
  }
  const w = Ship.at,
    s = w.s,
    D = w.end;
  if (w.state.phase !== 'alive' || w.star) return;
  const o = w.toLocal(Ship.pos, new V3()),
    f = Ship.f,
    at = D.pick(o, f); // the ground as it is now, so you can fire down into a hole
  const target = at ? at.multiplyScalar(R + w.ground.groundAt(at)) : o.clone().addScaledVector(f, Math.max(20, Ship.alt * 6) / s);
  const from = o
      .clone()
      .addScaledVector(Ship.u, 0.02 / s)
      .addScaledVector(f, 0.1 / s),
    far = from.distanceTo(target) * s > 2500;
  if (far) D.Weapons.asteroid(target.normalize(), from, 60 / s);
  else D.Weapons.asteroid(target.normalize(), from, (1.2 + Math.random() * 0.8) / s, 0.004);
}
