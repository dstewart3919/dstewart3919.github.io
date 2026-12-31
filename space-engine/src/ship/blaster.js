/* The ship's blasters: hold the button and the Dagger's own turrets fire in turn, in pairs, a little over six times a
   second. Each bolt is real: it leaves the muzzle it was fired from, flies, and does something where it lands:
     the ground     digs a small hole, for good, in the same ground as everything else (destroy/blast.js)
     sea, cloud     throws up spray, burns a hole in a giant's clouds
     belt rocks, ring ice, pieces of a broken world, the sun
   The guns aim where the nose points, and swing a few degrees to follow a rock. What a bolt does grows with how far it
   had to go: a hole a few hundred metres wide close by, tens of km from orbit, so a hit always shows.
   Nothing is simulated in between: a bolt always starts from the ship as it is now and ends at its target as it is now,
   so it goes with both of them however fast they move. Drawn with the ship, one draw for all (energy.js). */
import { V3, eye, state, clamp, rand } from '../engine/world.js';
import { makeEnergy } from '../destroy/energy.js';
import { Ship } from './ship.js';
import { Jump } from '../jump/jump.js';
import * as Belt from '../worlds/belt.js';
import * as Ice from '../worlds/ringrocks.js';

// the turrets' muzzles on the model: metres, nose towards +z (dagger3.glb: side0, side1, nose0 and nose1)
const GUNS = [
    [new V3(8.6, 4.85, 2.6), new V3(-8.6, 4.85, 2.6)],
    [new V3(9.6, 4.9, -10.2), new V3(-9.6, 4.9, -10.2)],
    [new V3(0.35, 7.85, 12.6), new V3(-0.35, 5.85, 25.4)],
  ],
  EVERY = 0.155, // s between two pairs
  FAST = 2.6, // km/s, seen from the ship
  VIOLET = [0.5, 0.13, 1],
  HOT = [0.78, 0.5, 1], // at the muzzle
  FIRE = [1, 0.5, 0.14]; // where it lands

const near = new V3(), // where sparks in empty space are counted from: numbers there must stay small
  from = new V3();
const E = makeEnergy(eye, true),
  chips = makeEnergy(from, true);

/** drawn in the ship's own scene */
export const meshes = [...E.meshes, chips.meshes[1]];

const bolts = [],
  flashes = [],
  hits = [];

let on = false,
  wait = 0,
  turn = 0,
  idle = 9;

const _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  _p = new V3(),
  aimAt = new V3(); // where the guns point, true km

export const Blaster = {
  /** the button */
  hold(v) {
    on = v;
  },
  get firing() {
    return on && idle < 0.3;
  },
  /** seconds since the last shot */
  get idle() {
    return idle;
  },
  aimAt,
  locked: false, // there is something where they point
  clear() {
    bolts.length = flashes.length = hits.length = 0;
    on = false;
  },
};

/** what is in the way of a shot: { d: true km, at(out): where it is now, land(): what happens there } or null */
function target() {
  const S = Ship,
    w = S.at,
    f = S.f;
  if (S.belt && !(S.alt < 60)) {
    const r = Belt.aim(S.pos, f, 90);
    if (r)
      return {
        d: r.l,
        size: r.s,
        at: out => Belt.placeOf(r, out),
        land(p) {
          if (Belt.whole(r)) Belt.chip(r, f);
          return p;
        },
      };
  }
  if (w.rings) {
    const r = Ice.aim(S.pos, f);
    if (r)
      return {
        d: r.l,
        size: r.s,
        at: out => Ice.placeOf(r, S.pos, out),
        land(p) {
          if (!Ice.whole(r)) return;
          const all = Ice.chip(r);
          near.copy(p);
          chips.spark(_c.set(0, 0, 0), _b.copy(f).negate(), all ? 46 : 12, all ? 0.12 + r.s : 0.1 + r.s * 0.4, {
            col: [0.78, 0.9, 1],
            cold: true,
            size: 0.0012 + r.s * 0.03,
            life: all ? 2.4 : 1.1,
            wide: 1.5,
            g: 0,
          });
        },
      };
  }
  if (!w.end || !w.end.blast || S.under || (S.sh && S.sh.inside)) return null;
  const o = w.toLocal(S.pos, new V3());
  if (w.state.phase === 'gone') {
    const h = w.star || !w.end.pickPiece ? null : w.end.pickPiece(o, f);
    if (!h) return null;
    const v = h.P.v,
      at = h.at.clone(),
      t0 = state.t;
    return {
      d: at.distanceTo(o) * w.s,
      size: h.P.rad * w.s * 0.2,
      at: out => w.toWorld(_c.copy(at).addScaledVector(v, state.t - t0), out),
      land() {
        if (!h.P.doom) w.end.blast.piece({ P: h.P, at: at.clone().addScaledVector(v, state.t - t0) });
      },
    };
  }
  const dir = w.end.pick(o, f, 0.03);
  if (!dir) return null;
  const top = w.star ? 6371 * (w.G || 1) : 6371 + w.ground.groundAt(dir),
    d = _c.copy(dir).multiplyScalar(top).distanceTo(o) * w.s;
  if (!(d > 0.004) || d > w.R * 14) return null;
  return {
    d,
    ground: true,
    at: out => w.toWorld(out.copy(dir).multiplyScalar(w.star || !w.ground ? top : 6371 + w.ground.groundAt(dir)), out),
    land: () =>
      w.end.blast.ground(dir, w.end.blast.fine ? clamp(d * (d < 5 ? 0.036 : 0.024 + 0.06 / d), 0.009, 34) : clamp(d * 0.024, 0.12, 34), d),
  };
}

const M = new V3();
/** where a muzzle is now, true km */
const muzzle = (g, out) => out.copy(g).applyMatrix4(Ship.model.matrixWorld).add(eye);

function fire(sound) {
  const T = target(),
    pair = GUNS[turn++ % GUNS.length],
    far = T ? T.d : 4;
  Blaster.locked = !!T;
  const time = T ? clamp(far / FAST, 0.05, 0.8 + 0.25 * Math.log10(1 + far / FAST)) : 1.5;
  Ship.model.updateWorldMatrix(true, false);
  pair.forEach((g, i) => {
    muzzle(g, M);
    bolts.push({
      T,
      lands: i === 0, // two bolts, one hole
      off: M.clone().sub(Ship.pos),
      way: Ship.f.clone(),
      t: -i * 0.018,
      time,
      steady: T ? Math.min(1, (FAST * time) / far) : 1,
      jit: new V3().randomDirection().multiplyScalar(T ? Math.min(far * 0.0035, T.size ? T.size * 0.4 : 1e9) : 0),
    });
    flashes.push({ g, t: -i * 0.018, seed: Math.random() });
  });
  if (sound) sound.blaster(T ? 1 : 0.85);
}

/** where a bolt is, k: how much of its way it has come */
function along(b, k, out) {
  _a.copy(Ship.pos).add(b.off);
  if (!b.T) {
    out.copy(_a).addScaledVector(b.way, FAST * b.time * k);
    // beside the black hole even light goes round the bend
    if (Ship.at.deep === 'hole') out.addScaledVector(_b.copy(Ship.at.C).sub(Ship.pos).normalize(), FAST * b.time * 0.4 * k * k);
    return out;
  }
  b.T.at(_b).add(b.jit);
  return out.copy(_a).lerp(_b, b.steady * k + (1 - b.steady) * k * k * k);
}

/** once a frame, when the ship and the camera are where they will be drawn. can: the ship may fire. px: how much one
    pixel is at a distance of 1. sound: Sound */
export function update(dt, can, px, sound) {
  idle += dt;
  wait -= dt;
  if (!can || !Ship.model) {
    on = on && can;
    if (Jump.on || !can) bolts.length = 0;
  } else if (on && wait <= 0) {
    wait = Math.max(EVERY + wait, EVERY * 0.6);
    idle = 0;
    fire(sound);
  }
  aimAt.copy(Ship.pos).addScaledVector(Ship.f, 4);
  if (on && bolts.length) {
    const T = bolts[bolts.length - 1].T;
    if (T) T.at(aimAt);
  }
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.t += dt;
    if (b.t <= 0) continue;
    const k = Math.min(1, b.t / b.time);
    along(b, k, _p);
    along(b, Math.max(0, k - 0.02 / b.time), _c);
    // a streak as long as it flies in a fiftieth of a second, but at least as long as a bolt is
    const l = _p.distanceTo(_c),
      least = 0.034;
    if (l < least && l > 1e-6)
      _c.sub(_p)
        .multiplyScalar(least / l)
        .add(_p);
    const d = _p.distanceTo(eye),
      w = Math.max(0.0026, d * 0.0021),
      fade = b.T ? 1 : 1 - k * k;
    E.line(_c, _p, w * 0.6, w, VIOLET, fade);
    if (k < 1) continue;
    bolts.splice(i, 1);
    if (!b.T) continue;
    if (!b.T.ground) hits.push({ b, t: 0, seed: Math.random(), size: clamp(0.012 + (b.T.size || 0) * 0.5, 0.012, b.T.d * 0.05 + 0.01) });
    if (b.lands) b.T.land(_p);
    if (b.lands && sound) sound.zap(clamp(1.1 - Math.log10(1 + b.T.d) * 0.36, 0.08, 1));
  }
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    h.t += dt / 0.24;
    if (h.t >= 1) {
      hits.splice(i, 1);
      continue;
    }
    h.b.T.at(_p).add(h.b.jit);
    _p.addScaledVector(_c.copy(eye).sub(_p).normalize(), (h.b.T.size || 0) * 0.9); // on the side that faces you
    E.flare(0, _p, h.size * (0.6 + 0.6 * h.t), FIRE, (1 - h.t) ** 2, 0, h.seed);
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const q = flashes[i];
    q.t += dt;
    if (q.t > 0.07) flashes.splice(i, 1);
    else if (q.t > 0 && can) E.flare(3, muzzle(q.g, _p), 0.014, HOT, 1 - q.t / 0.07, 0, q.seed);
  }
  E.update(dt, px);
  from.copy(eye).sub(near);
  chips.update(dt, px);
}

/** for tests */
export const debug = { bolts, hits, target };
