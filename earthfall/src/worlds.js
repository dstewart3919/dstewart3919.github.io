/* The worlds. Each has its own damage record, fire, lava, sea, ground, weapons and end, all made by the same code (deform.js, fire.js,
   terrain.js, destroy.js), so whatever can be done to the Earth can be done to the Moon, and each keeps its own damage.

   Every world works in its own units: its middle is 0,0,0 and its radius is always R (6371). A smaller world is the same
   thing drawn at a smaller scale: `s` is its true size over the Earth's and `C` is where it is (km, Earth-centred).
   `eye` is the camera seen from inside those units. For the Earth s = 1 and C = 0, so its units are kilometres.
   A new planet is one more makeWorld() call with its maps. */
import { R, V3, state, eye, sunDir, llToDir, HOME, HEIGHT_EXAG } from './world.js';
import { makeDeform } from './deform.js';
import { makeFire } from './fire.js';
import { Weather } from './weather.js';
import { makeLava } from './lava.js';
import { makeWaves } from './waves.js';
import { makeSea } from './sea.js';
import { makeTerrain } from './terrain.js';

const NOAIR = { hit() {}, clear() {} }; // weather for a world without any
function makeWorld(o) {
  const B = { name: o.name, title: o.title, s: o.s, C: o.C, top: o.top, first: !!o.first, airless: !!o.airless, home: o.home, Deform: makeDeform(), Fire: makeFire(o.airless), Weather: o.airless ? NOAIR : Weather };
  B.R = R * o.s; // true radius, km
  if (o.first) { B.state = state; B.eye = eye; }
  else { B.eye = new V3(); B.state = Object.create(state, { integ: { value: 1, writable: true }, phase: { value: 'alive', writable: true }, crack: { value: 0, writable: true }, atmoK: { value: 1, writable: true }, shake: { get: () => state.shake, set: v => { state.shake = v; } } }); } // the clock and the shaking are shared, the rest is its own
  B.toLocal = (p, out) => out.copy(p).sub(B.C).divideScalar(B.s); B.toWorld = (p, out) => out.copy(p).multiplyScalar(B.s).add(B.C);
  B.setEye = p => { B.eye.copy(p); if (!o.first) B.toWorld(p, eye); };
  B.track = () => { if (!o.first) B.toLocal(eye, B.eye); }; // call when the camera has moved
  B.Waves = makeWaves(); B.Lava = makeLava(B); B.Sea = makeSea(B); B.ground = makeTerrain(B, o); const _l = new V3();
  B.groundAt = up => B.ground.groundAt(up) * B.s; // true km above the sphere
  B.altitude = p => (B.state.phase === 'gone' ? p.distanceTo(B.C) : B.ground.altitude(B.toLocal(p, _l)) * B.s); // of a point in space, true km
  return B;
}
export const EARTH = makeWorld({ name: 'earth', title: 'Earth', s: 1, C: new V3(), top: 14, first: true, home: llToDir(HOME.lat, HOME.lon) });
// 384,400 km away, up in New York's evening sky, its near side turned to the Earth (the maps are rolled to suit). Home there: the Sea of Tranquility
const MOON_LON = -29;
export const MOON = makeWorld({ name: 'moon', title: 'Moon', s: 1737.4 / R, C: llToDir(0, MOON_LON).multiplyScalar(384400), top: 11.5 * HEIGHT_EXAG / (1737.4 / R), airless: true, share: EARTH.ground, home: llToDir(0.67, MOON_LON + 180 + 23.47) });
export const WORLDS = [EARTH, MOON];
/** the world a point is at: the one whose surface is nearest, counted in its own radii */
export function worldAt(p) { let best = EARTH, d = 1e30; for (const w of WORLDS) { const q = p.distanceTo(w.C) / w.R; if (q < d) { d = q; best = w; } } return best; }
