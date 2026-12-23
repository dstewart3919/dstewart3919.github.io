/* The worlds. Each has its own damage record, fire, lava, sea, ground, weapons and end, all made by the same code (deform.js, fire.js,
   terrain.js, destroy.js), so whatever can be done to the Earth can be done to the Moon, and each keeps its own damage.

   Every world works in its own units: its middle is 0,0,0 and its radius is always R (6371). A smaller world is the same
   thing drawn at a smaller scale: `s` is its true size over the Earth's and `C` is where it is (km, Earth-centred).
   `eye` is the camera seen from inside those units. For the Earth s = 1 and C = 0, so its units are kilometres.
   A new planet is one more makeWorld() call with its maps. */
import { R, V3, state, eye, sunDir, sunPos, SUN_DIST, sstep, llToDir, HOME, HEIGHT_EXAG } from './world.js';
import { makeDeform } from './deform.js';
import { makeFire } from './fire.js';
import { Weather } from './weather.js';
import { makeLava } from './lava.js';
import { makeWaves } from './waves.js';
import { makeSea } from './sea.js';
import { makeTerrain } from './terrain.js';

const NOAIR = { hit() {}, clear() {} }; // weather for a world without any
function makeWorld(o) {
  const B = { name: o.name, title: o.title, the: o.the, air: o.air || null, sky: o.sky, from: o.from, low: o.low, s: o.s, C: o.C, top: o.top, first: !!o.first, airless: !!o.airless, home: o.home, Deform: makeDeform(), Fire: makeFire(o.airless), Weather: o.airless ? NOAIR : Weather };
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
export const EARTH = makeWorld({ name: 'earth', title: 'Earth', s: 1, C: new V3(), top: 14, first: true, home: llToDir(HOME.lat, HOME.lon), the: 'the Earth', sky: 0.0085,
  air: { R: [5.8e-3, 13.5e-3, 33.1e-3], M: [4.0e-3, 4.0e-3, 4.0e-3], Mc: [1, 1, 1], H: [8, 1.2], clouds: 1, base: -1.5, km: 110, low: 'Troposphere' } });
// 384,400 km away, up in New York's evening sky, its near side turned to the Earth (the maps are rolled to suit). Home there: the Sea of Tranquility
const MOON_LON = -29;
export const MOON = makeWorld({ name: 'moon', title: 'Moon', s: 1737.4 / R, C: llToDir(0, MOON_LON).multiplyScalar(384400), top: 11.5 * HEIGHT_EXAG / (1737.4 / R), airless: true, share: EARTH.ground, home: llToDir(0.67, MOON_LON + 180 + 23.47), the: 'the Moon', sky: 0.021 });
/* Mars at its average distance, 225 million km. Colour: Solar System Scope's map (CC BY 4.0). Heights: NASA's laser altimeter (MOLA). It has air: thin, full of dust,
   butterscotch by day. Home there: the rim of Valles Marineris. air.R, M: how strongly a km of its own units scatters and dims light (gas, dust), Mc: the dust's colour, H: how high each reaches */
export const MARS = makeWorld({ name: 'mars', title: 'Mars', s: 3389.5 / R, C: llToDir(38, -38).multiplyScalar(2.25e8), top: 21.3 * HEIGHT_EXAG / (3389.5 / R), airless: true, dusty: true, share: EARTH.ground, home: llToDir(-6.6, -73.5), the: 'Mars', sky: 0.0085,
  maps: { color: 'assets/mars_color.webp', elev: 'assets/mars_elev.png', key: 'mars' }, relief: { lo: -8.5, span: 30, pits: 0.66, deep: 0.55 },
  air: { R: [0.5e-3, 0.55e-3, 0.6e-3], M: [5.2e-3, 5.8e-3, 7.0e-3], Mc: [1.0, 0.66, 0.40], H: [20.8, 19], clouds: 0, base: -26, km: 80, low: 'Thin air' } });
export const WORLDS = [EARTH, MOON, MARS];
/** The sun is drawn closer and smaller than life, so it can be flown to. Far from the Earth it comes along: every world sees it in the same direction, which is where all light comes from */
const _sA = new V3();
export function placeSun() { _sA.set(0, 0, 0); let far = 1; for (const w of [EARTH, MARS]) { const k = sstep(4e6, 3e7, eye.distanceTo(w.C)); if (k < 1) { _sA.copy(w.C).multiplyScalar(1 - k).addScaledVector(eye, k); far = 0; break; } } if (far) _sA.copy(eye); sunPos.copy(_sA).addScaledVector(sunDir, SUN_DIST); }
/** the world a point is at: the one whose surface is nearest, counted in its own radii */
export function worldAt(p) { let best = EARTH, d = 1e30; for (const w of WORLDS) { const q = p.distanceTo(w.C) / w.R; if (q < d) { d = q; best = w; } } return best; }
