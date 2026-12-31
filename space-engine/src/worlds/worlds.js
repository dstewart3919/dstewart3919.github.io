/* The worlds. Each has its own damage record, fire, lava, sea, ground, weapons and end, all made by the same code
   (deform.js, fire.js, terrain.js, destroy.js), so whatever can be done to the Earth can be done to the Moon, and each
   keeps its own damage.

   Every world works in its own units: its middle is 0,0,0 and its radius is always R (6371). A smaller world is the
   same thing drawn at a smaller scale: `s` is its true size over the Earth's and `C` is where it is (km,
   Earth-centred).
   `eye` is the camera seen from inside those units. For the Earth s = 1 and C = 0, so its units are kilometres.
   A new planet is one more makeWorld() call with its maps. */
import { RELIEF_OLD } from '../engine/settings.js';
import { R, V3, state, eye, sunDir, sunPos, SUN_DIST, SUN_AT, SUN_KM, AU, llToDir, HOME, HEIGHT_EXAG } from '../engine/world.js';
import { Group, Quaternion, Euler, Matrix4 } from 'three';
import * as Orb from './orbits.js';
import { BRS } from '../deep/blackhole.js';
import { makeDeform } from '../ground/deform.js';
import { makeFire } from '../ground/fire.js';
import { Weather } from '../air/weather.js';
import { makeLava } from '../ground/lava.js';
import { makeWaves } from '../destroy/waves.js';
import { makeSea } from '../ground/sea.js';
import { makeSurf } from '../ground/surf.js';
import { makeVolcano } from '../ground/volcano.js';
import { makeRiver } from '../ground/river.js';
import { makeTerrain } from '../ground/terrain.js';
import { makeLight } from '../engine/light.js';

const ZED = new V3(0, 0, 1);

/* Every world but the Earth is turned in here: by its true tilt and by the hour of its own day (setWorlds). Q takes a
   direction from its own frame out into ours, Qi back in */
const frames = B => {
  B.Q = new Quaternion();
  B.Qi = new Quaternion();
  B.sun = sunDir.clone();
  B.inw = (v, out = v.clone()) => (B.first ? out.copy(v) : out.copy(v).applyQuaternion(B.Qi));
  B.outw = (v, out = v.clone()) => (B.first ? out.copy(v) : out.copy(v).applyQuaternion(B.Q));
  B.aimSun = () => {
    B.sun.copy(SUN_AT).sub(B.C).normalize();
    if (!B.first) B.sun.applyQuaternion(B.Qi);
  };
  B.pole = new V3(0, 0, 1);
};

const NOAIR = { hit() {}, clear() {} }; // weather for a world without any
/* A world starts as a light shell: a name, a place, and its damage and fire records. Its ground, weapons, lava and
   sea, and the maps they need, are only made when it is wanted (raise): the Earth at the start, the Moon soon after,
   the others when you set off for them. Until then, and from very far away, it is a small lit ball in the sky
   (orbs.js). */
let ctx = null;
export const setup = c => {
  ctx = c;
}; // { renderer, scene, end(B), warm(B) }: given by main.js

function makeWorld(o) {
  const B = {
    name: o.name,
    title: o.title,
    the: o.the,
    air: o.air || null,
    sky: o.sky,
    from: o.from,
    au: o.au || 1,
    gas: !!o.gas,
    small: !!o.small,
    solid: !!o.solid,
    rings: o.rings || null,
    belt: !!o.belt,
    orb: o.orb,
    sys: o.sys,
    floor: o.gas ? 1.5 : 0,
    s: o.s,
    C: o.C,
    top: o.top,
    first: !!o.first,
    airless: !!o.airless,
    home: o.home.clone(),
    pads: [o.home, ...(o.pads || []).map(([la, lo]) => llToDir(la, lo))],
    awake: false,
    coming: null,
    Deform: makeDeform(),
    Fire: makeFire(o.airless),
    Weather: o.airless ? NOAIR : Weather,
  };
  B.R = B.R0 = R * o.s;
  B.s0 = o.s; // true radius, km. R0, s0: as it was born; a giant can be peeled (peel.js)
  B.light = makeLight();
  frames(B); // sun: towards the sun, seen from its own ground
  if (o.first) {
    B.state = state;
    B.eye = eye;
  } else {
    B.eye = new V3();
    B.state = Object.create(state, {
      integ: { value: 1, writable: true },
      phase: { value: 'alive', writable: true },
      crack: { value: 0, writable: true },
      atmoK: { value: 1, writable: true },
      shake: {
        get: () => state.shake,
        set: v => {
          state.shake = v;
        },
      },
    });
  } // the clock and the shaking are shared, the rest is its own
  B.toLocal = (p, out) => {
    out.copy(p).sub(B.C).divideScalar(B.s);
    return o.first ? out : out.applyQuaternion(B.Qi);
  };
  B.toWorld = (p, out) => {
    out.copy(p).multiplyScalar(B.s);
    if (!o.first) out.applyQuaternion(B.Q);
    return out.add(B.C);
  };
  B.setEye = p => {
    B.eye.copy(p);
    if (!o.first) B.toWorld(p, eye);
  };
  B.track = () => {
    if (!o.first) B.toLocal(eye, B.eye);
    B.aimSun();
  }; // call when the camera has moved
  B.Waves = makeWaves();
  B.ground = B.end = B.Lava = B.Sea = null;
  const _l = new V3();
  B.groundAt = up => (B.awake ? B.ground.groundAt(up) * B.s : 0); // true km above the sphere
  B.altitude = p =>
    B.state.phase === 'gone' || !B.awake
      ? p.distanceTo(B.C) - (B.awake ? 0 : B.R)
      : (B.cut && B.cut.on ? B.cut.alt : B.ground.altitude)(B.toLocal(p, _l)) * B.s; // of a point in space, true km
  /** make the world itself. Safe to call again: gives the same promise until it is there, and tries again if the maps
      could not be fetched */
  /** only its shaders and weapons, without its maps: done early, in quiet moments, so that going there later costs
      little (main.js) */
  B.prime = () => {
    if (B.ground) return false;
    B.Lava = makeLava(B);
    B.Sea = makeSea(B);
    B.ground = makeTerrain(B, o);
    B.Surf = makeSurf(B);
    B.River = makeRiver(B);
    B.Volcano = makeVolcano(B);
    B.end = ctx.end(B);
    return true;
  };
  B.raise = (tick = () => {}) =>
    B.coming ||
    (B.coming = (async () => {
      B.prime();
      const got = await B.ground.init(tick, ctx.renderer);
      ctx.scene.add(B.ground.group, B.end.group);
      if (B.ground.extra) ctx.scene.add(B.ground.extra);
      B.track();
      B.awake = true;
      if (!o.first) await ctx.warm(B);
      return got;
    })().catch(e => {
      B.coming = null;
      throw e;
    }));
  return B;
}

export const EARTH = makeWorld({
  name: 'earth',
  title: 'Earth',
  s: 1,
  C: new V3(),
  top: 14,
  first: true,
  home: llToDir(HOME.lat, HOME.lon),
  the: 'the Earth',
  sky: 0.0085,
  air: {
    R: [5.8e-3, 13.5e-3, 33.1e-3],
    M: [4.0e-3, 4.0e-3, 4.0e-3],
    Mc: [1, 1, 1],
    H: [8, 1.2],
    clouds: 1,
    base: -1.5,
    km: 110,
    ozone: 1,
    ms: [0.055, 0.085, 0.14],
    low: 'Troposphere',
  },
});

// Its near side is turned to the Earth (its maps are rolled: the middle of the near side is at MOON_LON + 180). Home
// there: the Sea of Tranquility
const MOON_LON = -29;

export const MOON = makeWorld({
  name: 'moon',
  title: 'Moon',
  s: 1737.4 / R,
  C: new V3(),
  top: (11.5 * HEIGHT_EXAG) / (1737.4 / R),
  airless: true,
  relief: RELIEF_OLD ? null : { lo: -9.5, span: 21, pits: 0.25, deep: 1, kind: 'moon' },
  share: () => EARTH.ground,
  home: llToDir(0.67, MOON_LON + 180 + 23.47),
  pads: [
    [26.1, 3.6],
    [-43.3, -11.4],
    [9.6, -20.1],
    [-19.4, -92.8],
    [-20.4, 129.1],
    [28, 147],
    [5, -160],
  ].map(([a, b]) => [a, b + MOON_LON + 180]),
  the: 'the Moon',
  sky: 0.021,
});

/* Mars. Colour: Solar System Scope's map (CC BY 4.0). Heights: NASA's laser altimeter (MOLA). It has air: thin, full
   of dust, butterscotch by day. Home there: the rim of Valles Marineris. air.R, M: how strongly a km of its own units
   scatters and dims light (gas, dust), Mc: the dust's colour, H: how high each reaches */
export const MARS = makeWorld({
  name: 'mars',
  title: 'Mars',
  s: 3389.5 / R,
  C: new V3(),
  top: (21.3 * HEIGHT_EXAG) / (3389.5 / R),
  airless: true,
  dusty: true,
  share: () => EARTH.ground,
  home: llToDir(-6.6, -73.5),
  pads: [
    [18.4, -128],
    [-4.6, 137.4],
    [18.4, 77.5],
    [-37, 71],
    [-14, 175],
    [-7, -26],
    [2, -101],
  ],
  the: 'Mars',
  au: 1.52,
  sky: 0.0085,
  maps: { color: 'assets/mars_color.webp', elev: 'assets/mars_elev.png', key: 'mars' },
  relief: RELIEF_OLD ? { lo: -8.5, span: 30, pits: 0.66, deep: 0.55 } : { lo: -8.5, span: 30, pits: 0.6, deep: 0.75, kind: 'mars' },
  air: {
    R: [0.5e-3, 0.55e-3, 0.6e-3],
    M: [5.2e-3, 5.8e-3, 7.0e-3],
    Mc: [1.0, 0.66, 0.4],
    H: [20.8, 19],
    clouds: 0,
    base: -26,
    km: 80,
    ms: [0.1, 0.062, 0.036],
    low: 'Thin air',
  },
});

/* The other planets, at true size. Where they are and how they are turned: setWorlds, below.
   Colour maps: Solar System Scope (CC BY 4.0). There are no height maps in the game for Mercury and Venus: their hills
   are estimated from the brightness of the maps, plus craters. The giants have no ground at all: what you reach is the
   top of their clouds, and the ship floats there. au: distance from the sun */
const share = () => EARTH.ground,
  size = km => km / R;

export const MERCURY = makeWorld({
  name: 'mercury',
  title: 'Mercury',
  the: 'Mercury',
  s: size(2439.7),
  C: new V3(),
  top: 14,
  airless: true,
  tone: 0.5,
  share,
  au: 0.39,
  sky: 0.0045,
  home: llToDir(-10, -118),
  maps: { color: 'assets/mercury_color.webp', elev: 'assets/mercury_elev.png', key: 'mercury' },
  relief: RELIEF_OLD ? { lo: -3.5, span: 7, pits: 0.3, deep: 1 } : { lo: -3.5, span: 7, pits: 0.28, deep: 1, kind: 'mercury' },
});

export const VENUS = makeWorld({
  name: 'venus',
  title: 'Venus',
  the: 'Venus',
  s: size(6051.8),
  C: new V3(),
  top: 20,
  airless: true,
  dusty: true,
  hazy: true,
  share,
  au: 0.72,
  sky: 0.0075,
  home: llToDir(2, -128),
  maps: { color: 'assets/venus_color.webp', elev: 'assets/venus_elev.png', key: 'venus' },
  relief: RELIEF_OLD ? { lo: -1.5, span: 9, pits: 0.93, deep: 0.5 } : { lo: -1.5, span: 9, pits: 0.95, deep: 0.8, kind: 'venus' },
  air: {
    R: [1.5e-3, 2.2e-3, 3.4e-3],
    M: [7e-3, 9e-3, 14e-3],
    Mc: [1.0, 0.62, 0.28],
    H: [16.7, 15],
    clouds: 0,
    base: -4,
    km: 160,
    ms: [0.075, 0.04, 0.014],
    shell: { map: 'assets/venus_clouds.webp', h: 62, k: 0.985 },
    low: 'Under the clouds',
  },
});

const giant = (o, air) =>
  makeWorld({
    airless: true,
    gas: true,
    share,
    top: 6,
    relief: { gas: true },
    ...o,
    maps: { color: o.map, key: o.name, painted: !!o.sys },
    air: { R: [0.4e-3, 0.7e-3, 1.4e-3], clouds: 0, base: -3, km: 700, low: 'In the haze', ...air },
  });

export const JUPITER = giant(
  {
    name: 'jupiter',
    title: 'Jupiter',
    the: 'Jupiter',
    s: size(69911),
    C: new V3(),
    au: 5.2,
    sky: 0.011,
    map: 'assets/jupiter_color.webp',
    home: llToDir(11, -122),
    from: llToDir(-12, -80),
  },
  { M: [0.7e-2, 0.9e-2, 1.2e-2], Mc: [1.0, 0.86, 0.7], H: [5, 3.4], ms: [0.1, 0.09, 0.075] },
);

export const SATURN = giant(
  {
    name: 'saturn',
    title: 'Saturn',
    the: 'Saturn',
    s: size(58232),
    C: new V3(),
    au: 9.5,
    sky: 0.0085,
    map: 'assets/saturn_color.webp',
    home: llToDir(24, -126),
    from: llToDir(24, -70),
    rings: { map: 'assets/saturn_ring.png', r0: 1.239, r1: 2.27 },
  },
  { M: [0.9e-2, 1.05e-2, 1.4e-2], Mc: [1.0, 0.88, 0.66], H: [6, 4.4], ms: [0.11, 0.095, 0.07] },
);

export const URANUS = giant(
  {
    name: 'uranus',
    title: 'Uranus',
    the: 'Uranus',
    s: size(25362),
    C: new V3(),
    au: 19.2,
    sky: 0.0045,
    map: 'assets/uranus_color.webp',
    home: llToDir(12, -120),
    from: llToDir(10, -80),
  },
  { R: [0.8e-3, 2.6e-3, 3.6e-3], M: [0.8e-2, 0.8e-2, 0.85e-2], Mc: [0.66, 0.95, 1.0], H: [7, 5.4], ms: [0.055, 0.1, 0.11], km: 400 },
);

export const NEPTUNE = giant(
  {
    name: 'neptune',
    title: 'Neptune',
    the: 'Neptune',
    s: size(24622),
    C: new V3(),
    au: 30,
    sky: 0.0042,
    map: 'assets/neptune_color.webp',
    home: llToDir(-14, -122),
    from: llToDir(-8, -84),
  },
  { R: [0.6e-3, 1.8e-3, 4.6e-3], M: [0.8e-2, 0.85e-2, 1.0e-2], Mc: [0.45, 0.68, 1.0], H: [7, 5.2], ms: [0.03, 0.06, 0.13], km: 400 },
);

/* The comet: far bigger than any real one, wider than the Moon, at the user's wish. It is the one world that
   moves (comet.js). small: too small to be drawn as a ball from afar */
export const COMET = makeWorld({
  name: 'comet',
  title: 'Comet',
  the: 'the comet',
  s: size(664),
  C: (d =>
    d
      .applyAxisAngle(ZED, 1.05)
      .setZ(d.z * 0.2 + 0.62)
      .setLength(0.95e8))(sunDir.clone()),
  top: 20581,
  airless: true,
  small: true,
  tone: 0.62,
  share,
  sky: 0,
  home: llToDir(10, -150),
  from: llToDir(10, -120),
  maps: { color: 'assets/comet_color.webp', elev: 'assets/comet_elev.png', key: 'comet', glow: 'assets/comet_glow.webp' },
  solid: true, // rock right through: no core, no melt inside (v98)
  relief: { lo: 0, span: 1424.5, pits: 0.72, deep: 0.5, tall: true },
}); // v96: a flat, angular slab about 5,000 km long, jagged since v97 (tools/make_comet3.py; it was 400 km long). glow: light in the gaps, the blocks' relief, open sky

/* Ceres, the biggest thing in the asteroid belt (belt.js) and the smallest round world. Maps: tools/make_ceres.py (its
   craters are made up, its landmarks are not) */
export const CERES = makeWorld({
  name: 'ceres',
  title: 'Ceres',
  the: 'Ceres',
  s: size(469.7),
  C: new V3(),
  top: 80,
  airless: true,
  tone: 1.15,
  share,
  orb: 3,
  au: 2.77,
  sky: 0,
  belt: true,
  home: llToDir(19.2, -122.5),
  pads: [
    [-10.9, -42.5],
    [-9, 118],
    [33, -45],
    [-40, -70],
    [20, 2],
    [-35, 80],
  ],
  maps: { color: 'assets/ceres_color.webp', elev: 'assets/ceres_elev.png', key: 'ceres' },
  relief: RELIEF_OLD ? { lo: -4, span: 8.9, pits: 0.3, deep: 0.8 } : { lo: -4, span: 8.9, pits: 0.3, deep: 0.8, kind: 'ice' },
});

/* The sun is a place too, but has no ground to dig and no weapons work on it: it draws itself (sun.js), and here it
   only answers the questions every world is asked. The ship floats 600 km over its surface at the lowest */
const nothing = () => {},
  none = () => null;
const _lift = new V3(); // lift: how far the sun's surface stands out just there (sun.js)

const bodiless = (o, floor, high) => {
  const B = {
    small: false,
    air: null,
    rings: null,
    airless: true,
    first: false,
    au: 1,
    sky: 0,
    top: 0,
    awake: true,
    coming: null,
    G: 1,
    floor,
    eye: new V3(),
    light: makeLight(),
    s: o.R / R,
    state: Object.create(state, {
      integ: { value: 1, writable: true },
      phase: { value: 'alive', writable: true },
      crack: { value: 0, writable: true },
      atmoK: { value: 1, writable: true },
      shake: {
        get: () => state.shake,
        set: v => {
          state.shake = v;
        },
      },
    }),
    Deform: makeDeform(),
    Fire: makeFire(true),
    Weather: NOAIR,
    Waves: makeWaves(),
    Lava: { update: nothing, hit: nothing, clear: nothing },
    Sea: { update: nothing, hit: nothing, clear: nothing },
    raise: async () => true,
    groundAt: () => 0,
    ground: {
      group: new Group(),
      stats: { patches: 0, building: 0 },
      update: nothing,
      settle: nothing,
      ready: () => true,
      groundAt: () => 0,
      altitude: p => p.length() - R,
      isSea: () => false,
    },
    end: {
      group: new Group(),
      orbit: { dist: R * 3 },
      Weapons: { laser: nothing },
      update: nothing,
      showShip: nothing,
      startOrbitFrom: nothing,
      cameraUpdate: nothing,
      pick: none,
      pickPiece: none,
      rebuild: nothing,
      cometHit: nothing,
    },
    ...o,
  };
  frames(B);
  B.toLocal = (p, out) => out.copy(p).sub(B.C).divideScalar(B.s);
  B.toWorld = (p, out) => out.copy(p).multiplyScalar(B.s).add(B.C);
  B.track = () => {
    B.toLocal(eye, B.eye);
    B.sun.copy(sunDir);
  };
  B.setEye = p => B.toWorld(p, eye);
  B.altitude = high || (p => p.distanceTo(B.C) - B.R * B.G * (1 + (B.lift ? B.lift(_lift.subVectors(p, B.C)) : 0)));
  return B;
};

/** G: how many times its size it is now (star.js) */
export const SUN = bodiless(
  { name: 'sun', title: 'Sun', the: 'the sun', star: true, gas: true, R: SUN_KM, C: SUN_AT, home: llToDir(4, 34), from: llToDir(4, 34) },
  600,
);

/* The nebula (nebula.js). far: in another part of the galaxy, so it can only be jumped to. Where it stands in here
   means nothing; the panel says how far such places are. Speed there is that of deep space */
export const NEBULA = bodiless(
  {
    name: 'nebula',
    title: 'Nebula',
    the: 'the nebula',
    far: true,
    gas: true,
    R: 1.6e7,
    C: new V3(3.1e11, 2.2e11, 1.2e11),
    where: 'another part of the galaxy',
    home: new V3(0.62, -0.66, 0.42).normalize(),
    from: new V3(0.62, -0.66, 0.42).normalize(),
  },
  1,
  () => 6.1e6,
);

/* The two worlds of other stars: one of rock, 1.2 times the Earth, one of gas. Their maps are painted when you go
   there (exo.js) */
export const EXO = makeWorld({
  name: 'exo',
  title: 'Planet',
  the: 'the planet',
  sys: true,
  s: size(7600),
  C: new V3(-1.2e10, -1.4e10, 0.91e10),
  top: 16,
  airless: true,
  tone: 0.8,
  share,
  orb: 2,
  au: 1,
  sky: 0,
  home: llToDir(10, 0),
  maps: { key: 'exo', painted: true },
  relief: RELIEF_OLD ? { lo: -5, span: 13, pits: 0.72, deep: 0.6 } : { lo: -5, span: 13, pits: 0.72, deep: 0.6, kind: 'exo' },
});

export const EXOG = giant(
  {
    name: 'exog',
    title: 'Giant',
    the: 'the giant',
    sys: true,
    s: size(66000),
    C: new V3(-1.2e10, -1.4e10, 0.92e10),
    orb: 5,
    au: 3,
    sky: 0,
    home: llToDir(12, 0),
  },
  { M: [0.75e-2, 0.9e-2, 1.15e-2], Mc: [0.92, 0.9, 0.88], H: [5.5, 3.8], ms: [0.09, 0.09, 0.09] },
);

/** A pulsar (pulsar.js), far off as the nebula is. way: how it is lit: from its own middle */
export const PULSAR = bodiless(
  {
    name: 'pulsar',
    title: 'Pulsar',
    the: 'the pulsar',
    far: true,
    gas: true,
    R: 12,
    reach: 5e5,
    C: new V3(-2.2e10, 1.7e10, -0.9e10),
    home: new V3(0.467, -0.747, 0.471).normalize(),
    from: new V3(0.467, -0.747, 0.471).normalize(),
    out: 130,
    pace: 60,
    where: '950 light years',
  },
  1,
);

/** the edge of the sun's reach (edge.js): 120 times as far as the Earth, the way the sun itself is going. Its middle
    is a point in the wall */
const _nose = new V3(Math.cos(-0.3054) * Math.cos(4.4401), Math.cos(-0.3054) * Math.sin(4.4401), Math.sin(-0.3054)).applyAxisAngle(
  ZED,
  -Orb.turn(Orb.START),
);

export const EDGE = bodiless(
  {
    name: 'edge',
    title: "Edge of the sun's reach",
    the: "the edge of the sun's reach",
    far: true,
    gas: true,
    edge: true,
    R: 2.4e6,
    reach: 900,
    C: _nose.clone().multiplyScalar(1.8e10),
    home: _nose.clone().negate(),
    from: _nose
      .clone()
      .negate()
      .addScaledVector(new V3(-_nose.y, _nose.x, 0), 0.42)
      .normalize(),
    out: 0.95,
    pace: 9e4,
    where: '18 billion km out',
  },
  1,
  () => 6.1e6,
);

/* Deep space (deepsky.js): places of gas, each a volume worked out from formulas. deep: which one. Jump only, like the
   nebula. They are added at the end of WORLDS so that the older places keep their numbers */
const deepPlace = (name, title, the, deep, where, home, o = {}) =>
  bodiless(
    {
      name,
      title,
      the,
      far: true,
      gas: true,
      deep,
      R: 1.6e7,
      where,
      home: new V3(...home).normalize(),
      from: new V3(...home).normalize(),
      ...o,
    },
    1,
    () => 6.1e6,
  );

const PILLARS = deepPlace('pillars', 'Pillars', 'the pillars', 'pillars', 'a star nursery, 6,500 light years', [1, 0.25, 0.12], {
  C: new V3(-3.4e11, 2.6e11, 1.5e11),
  out: 1.06,
});

const DISC = deepPlace('disc', 'Planet-forming disc', 'the disc', 'disc', 'a young star, 450 light years', [0.78, 0.2, 0.6], {
  C: new V3(2.4e11, -3.3e11, 0.9e11),
  out: 1.05,
});

const JETS = deepPlace('jets', 'Newborn star', 'the newborn star', 'jets', 'inside a cloud, 1,400 light years', [1, 0.15, 0.3], {
  C: new V3(-2.6e11, -2.9e11, 1.8e11),
  out: 1.08,
});

const SHELLS = deepPlace(
  'shells',
  "Dying star's shells",
  "the dying star's shells",
  'shells',
  'a dying star, 650 light years',
  [0.7, 0.45, 0.55],
  { C: new V3(1.9e11, 3.5e11, -1.6e11), out: 1.1 },
);

const DARK = deepPlace('cloud', 'Dark cloud', 'the dark cloud', 'cloud', 'a cloud of dust, 500 light years', [0.8, -0.5, 0.33], {
  C: new V3(-1.5e11, 3.6e11, -2.1e11),
  out: 1.3,
});

const DWARF = deepPlace('dwarf', 'Brown dwarf', 'the brown dwarf', 'dwarf', 'a failed star, 6.5 light years', [0.9, 0.3, 0.3], {
  C: new V3(3.6e11, 0.8e11, -2.4e11),
  R: 1.2e6,
  out: 0.5,
  ball: 0.12,
});

const BEYOND = deepPlace('beyond', 'Above the galaxy', 'the space above the galaxy', 'out', '60,000 light years up', [0.0, 0.3, 1], {
  C: new V3(0.6e11, -1.2e11, 4.2e11),
  out: 1.02,
});

/* the black hole in the middle of the galaxy, true to size: the place reaches 14 of its radii out. Drawn by
   blackhole.js, not as a cloud of gas. The ship cannot pass 2 radii */
export const HOLE = deepPlace(
  'hole',
  'Sagittarius A*',
  'the black hole',
  'hole',
  'the middle of the galaxy, 26,000 light years',
  [1, 0.2, -0.1],
  { C: new V3(-4.4e11, -0.6e11, -2.2e11), R: 1.227e7 / BRS, out: 0.93, ball: BRS * 1.9 },
);

PULSAR.deep = 'wreck';
PULSAR.deepR = 4.2e5; // what the supernova left round it

export const WORLDS = [
  EARTH,
  MOON,
  MARS,
  MERCURY,
  VENUS,
  JUPITER,
  SATURN,
  URANUS,
  NEPTUNE,
  COMET,
  SUN,
  NEBULA,
  CERES,
  PULSAR,
  EXO,
  EXOG,
  EDGE,
  PILLARS,
  DISC,
  JETS,
  SHELLS,
  DARK,
  DWARF,
  BEYOND,
  HOLE,
];

/** which sun we are at: null for our own, or a star from stars.js. at: where in here such places stand (one at a time:
    exo.js) */
export const Sys = { star: null, plan: null, at: new V3(-1.2e10, -1.4e10, 0.9e10) };
/** is a world here, in the system we are in? */
export const hereabouts = w => (w.far ? false : Sys.star ? !!w.sys || !!w.star : !w.sys);
/** set by comet.js while it carries the ship: the world the ship counts as being at */
export const hold = { w: null };
/** the ones that have been made */
export const up = () => WORLDS.filter(w => w.awake && !w.star && !w.far);
/** How the sun is seen from here. dist: how far off it looks (km from its middle), scale: how much larger it is then
    drawn. With the larger sky (state.big) it is nine times larger than life far off; that eases off as you come in,
    and within 2.6 million km everything is true */
export const sunView = { dir: new V3(), dist: AU, scale: 1, size: 0.041, least: 0.0012 };
export const sunSwell = d =>
  // true size, but never less than a point of light
  state.big ? Math.max(1, Math.min(8.9, Math.pow(d / 2.6e6, 0.75))) : Math.max(1, (sunView.least * d) / SUN_KM);

/** where every world is at a date, and how it is turned. nod: how far north the Moon is nudged near new moon
    (clock.js), radians */
const _o = {},
  _e0 = {},
  _qz = new Quaternion(),
  _qe = new Quaternion(),
  _eu = new Euler(),
  _x = new V3(),
  _y = new V3(),
  _z = new V3(),
  _mb = new Matrix4(),
  MOON_NEAR = new Quaternion().setFromAxisAngle(ZED, (-(MOON_LON + 180) * Math.PI) / 180);

export function setWorlds(jd, nod = 0) {
  const th = -Orb.turn(jd),
    ours = (p, out) => out.set(p.x, p.y, p.z).applyAxisAngle(ZED, th),
    e = Orb.around('earth', jd, _e0);
  _qz.setFromAxisAngle(ZED, th);
  ours({ x: -e.x, y: -e.y, z: -e.z }, SUN_AT);
  for (const w of WORLDS)
    if (Orb.has(w.name) && w !== EARTH) {
      const p = Orb.around(w.name, jd, _o);
      p.x -= e.x;
      p.y -= e.y;
      p.z -= e.z;
      ours(p, w.C);
      const [a, b, c] = Orb.stand(w.name, jd);
      w.Q.copy(_qz)
        .multiply(_qe.setFromAxisAngle(ZED, a))
        .multiply(_qe.setFromEuler(_eu.set(b, 0, 0)))
        .multiply(_qe.setFromAxisAngle(ZED, c));
    }
  moonAt(jd, nod, MOON.C);
  _x.copy(MOON.C).normalize().negate();
  _z.set(Orb.POLE.x, Orb.POLE.y, Orb.POLE.z).applyAxisAngle(ZED, th);
  _z.addScaledVector(_x, -_z.dot(_x)).normalize();
  _y.crossVectors(_z, _x);
  MOON.Q.setFromRotationMatrix(_mb.makeBasis(_x, _y, _z)).multiply(MOON_NEAR); // always the same face to us
  if (Sys.star) SUN_AT.copy(Sys.at);
  for (const w of WORLDS) {
    // spun up by a weapon
    if (w.spinA && (w === MOON || (Orb.has(w.name) && w !== EARTH))) w.Q.multiply(_qe.setFromAxisAngle(ZED, w.spinA));
    w.Qi.copy(w.Q).invert();
    w.pole.set(0, 0, 1).applyQuaternion(w.Q);
  }
}

/** the Moon at a date, in our frame */
export function moonAt(jd, nod, out) {
  const m = Orb.moon(jd, _o);
  out.set(m.x, m.y, m.z);
  if (nod) {
    const e = Orb.around('earth', jd, _e0),
      l = out.length(),
      c = Math.max(0, -(out.x * e.x + out.y * e.y + out.z * e.z) / l / Math.hypot(e.x, e.y, e.z));
    out.z += l * nod * Math.pow(c, 40);
    out.setLength(l);
  }
  return out.applyAxisAngle(ZED, -Orb.turn(jd));
}

const _sA = new V3();

/** which way it lies from the camera, and where to draw it */
export function placeSun(at = null) {
  if (at && at.deep && at !== PULSAR) {
    sunDir
      .copy(at.lightAt || at.C)
      .sub(eye)
      .normalize();
    sunPos.copy(eye).addScaledVector(sunDir, SUN_DIST);
    sunView.dist = 1e12;
    sunView.scale = 1e-6;
    sunView.size = 1e-6;
    return;
  } // deep space: the light comes from the place's own star
  if (at === PULSAR) {
    sunDir.subVectors(PULSAR.C, eye).normalize();
    sunPos.copy(eye).addScaledVector(sunDir, SUN_DIST);
    sunView.dist = 1e12;
    sunView.scale = 1e-6;
    sunView.size = 1e-6;
    return;
  }
  if (eye.distanceTo(NEBULA.C) < NEBULA.R * 6) {
    sunDir.set(0.02, 0.05, 0.02).multiplyScalar(NEBULA.R).add(NEBULA.C).sub(eye).normalize();
    sunPos.copy(eye).addScaledVector(sunDir, SUN_DIST);
    sunView.dist = 1e12;
    sunView.scale = 1e-6;
    sunView.size = 1e-6;
    return;
  } /* there, the light comes from the young stars in the middle */
  _sA.subVectors(SUN_AT, eye);
  const d = _sA.length(),
    own = at === SUN;
  sunDir.copy(_sA).divideScalar(d);
  const D = d < 4.8e7 || (own && d < 4e8) ? d : (SUN_DIST * d) / AU;
  sunPos.copy(eye).addScaledVector(sunDir, D);
  sunView.dir.copy(sunDir);
  {
    const w = sunSwell(d),
      G = SUN.G;
    sunView.dist = d / (G >= 1 ? Math.max(w, G) : w * G);
  }
  sunView.scale = D / sunView.dist;
  sunView.size = SUN_KM / sunView.dist;
}

/** the world a point is at: the one whose surface is nearest, counted in its own radii */
export function worldAt(p) {
  if (hold.w) return hold.w;
  let best = Sys.star ? EXO : EARTH,
    d = 1e30;
  for (const w of WORLDS) {
    if (!w.far && !hereabouts(w)) continue;
    const q = p.distanceTo(w.C) / w.R / (w.star ? Math.max(1, w.G) : 1);
    if ((w.star && q > 12) || (w.far && q > (w.reach || 6))) continue; // so large that it would claim half of space
    if (q < d) {
      d = q;
      best = w;
    }
  }
  return best;
}

setWorlds(Orb.START);
for (const w of WORLDS) w.track();
