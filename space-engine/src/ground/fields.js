/* One ground from orbit down to a clod of dirt. The planet's shape and its great craters are formulas (height.js,
   deform.js). What small craft do is worked out in columns of earth (cells.js), in squares that are laid on the planet
   where something hits. This file lays them, runs them, and adds them to the planet's ground in the one place where
   everybody asks for it:
     the ground's shader   lifts the same patches of ground by them and colours what was dug up (WN_V, WN_F)
     the ship and the aim  ask moved(), which terrain.js adds to the height of the ground
   A square has no size of its own: its unit is a few metres for a shot from close by, and more for one from high up.
   When there are too many, the one furthest from you goes back into the planet's own record as plain craters. */
import { Budget } from '../engine/budget.js';
import * as THREE from 'three';
import { R, V3, V4, MOBILE } from '../engine/world.js';
import { Cells, N, CELL, SPAN, HALF } from './cells.js';
import { dug } from './atlas.js';

const MOST = 8, // squares at once, all worlds together
  HOT = 6, // craters that still glow
  G = 32; // the planet's ground is asked for at G + 1 places a side; between them it is a straight line

/* ---------- the graphics card's side: one stack of squares for all worlds ---------- */
const PER = 3; // pictures to a square, in one stack: a phone lets the ground use 16 stacks and it needs nearly all
//   0  how far the ground has moved, where it is, its tilt in x and z
//   1  open sky, kind, burn, raw
//   2  how deep below the old surface, how much lies loose
let W = null,
  gl = null,
  card = null;

const holder = { value: null },
  layers = Array.from({ length: MOST }, (_, i) => i * PER),
  all = []; // every square there is

export function setCard(renderer) {
  if (W) return;
  card = renderer;
  gl = renderer.getContext();
  const t = new THREE.DataArrayTexture(null, N, N, MOST * PER);
  t.format = THREE.RGBAFormat;
  t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.source.dataReady = false; // room only: a square is written before it is looked at
  t.needsUpdate = true;
  renderer.initTexture(t);
  holder.value = W = t;
}

const buf = Array.from({ length: PER }, () => new Float32Array(33 * 33 * 4));

/** part of a square, x y w h in cells, to its pictures. What was worked out in bytes is turned back into numbers */
function put(c, layer, x, y, w, h) {
  const { H, A, B } = c,
    [p, q, r] = buf;
  for (let j = 0, o = 0; j < h; j++)
    for (let i = 0, k = (y + j) * N + x; i < w; i++, k++, o += 4) {
      const a = k * 4;
      p[o] = H[k * 2];
      p[o + 1] = H[k * 2 + 1];
      p[o + 2] = (A[a] - 128) / 127; // 128: level, to the bit
      p[o + 3] = (A[a + 1] - 128) / 127;
      q[o] = A[a + 2] / 231;
      q[o + 1] = A[a + 3] / 255;
      q[o + 2] = B[a + 2] / 255;
      q[o + 3] = B[a + 3] / 255;
      r[o] = (B[a] / 255) ** 2 * 16;
      r[o + 1] = (B[a + 1] / 255) ** 2 * 1.2;
    }
  card.state.bindTexture(gl.TEXTURE_2D_ARRAY, card.properties.get(W).__webglTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  for (let l = 0; l < PER; l++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, x, y, layer + l, w, h, 1, gl.RGBA, gl.FLOAT, buf[l]);
}

/* ---------- what lies under the ground ----------
   Four layers from the top down, each a picture with its own height map (atlas.js) and the colour it should come out as
   (linear); how deep they lie (units), the dust, how strong it pulls, air. All from the Terrain Destruction System's
   table of grounds (its biomes.js), except Venus */
const soil = (lay, strata, dust, g = 9.81, air = 1) => ({
  lay: lay.map(l => l.slice(1)),
  pics: lay.map(l => dug(l[0])),
  strata,
  dust,
  g,
  air,
});

const EARTH = {
    meadow: soil(
      [
        ['topsoil', 0.084, 0.057, 0.035],
        ['clay', 0.268, 0.169, 0.09],
        ['rubble', 0.176, 0.151, 0.118],
        ['gneiss', 0.215, 0.195, 0.17],
      ],
      [0.55, 2.1, 3.6],
      [0.232, 0.178, 0.116],
    ),
    highlands: soil(
      [
        ['topsoil', 0.045, 0.032, 0.022],
        ['gravel', 0.12, 0.097, 0.073],
        ['rubble', 0.15, 0.142, 0.13],
        ['gneiss', 0.165, 0.158, 0.15],
      ],
      [0.8, 1.7, 2.7],
      [0.19, 0.155, 0.115],
    ),
    snow: soil(
      [
        ['drift', 0.42, 0.465, 0.53],
        ['gravel', 0.14, 0.12, 0.1],
        ['rubble', 0.205, 0.2, 0.192],
        ['gneiss', 0.18, 0.177, 0.177],
      ],
      [1.1, 1.9, 3.2],
      [0.46, 0.49, 0.53],
    ),
    desert: soil(
      [
        ['sand', 0.3, 0.205, 0.108],
        ['clay', 0.25, 0.132, 0.058],
        ['rubble', 0.285, 0.215, 0.135],
        ['sandstone', 0.345, 0.2, 0.1],
      ],
      [0.9, 2.4, 3.8],
      [0.37, 0.275, 0.175],
    ),
    badlands: soil(
      [
        ['gravel', 0.24, 0.12, 0.068],
        ['clay', 0.3, 0.175, 0.105],
        ['rubble', 0.24, 0.145, 0.095],
        ['banded', 0.245, 0.132, 0.08],
      ],
      [0.5, 1.7, 2.8],
      [0.44, 0.255, 0.155],
    ),
    volcanic: soil(
      [
        ['ash', 0.105, 0.1, 0.094],
        ['scoria', 0.098, 0.046, 0.03],
        ['rubble', 0.075, 0.069, 0.065],
        ['basalt', 0.062, 0.056, 0.054],
      ],
      [0.7, 1.6, 2.9],
      [0.15, 0.14, 0.132],
    ),
  },
  GREY = soil(
    [
      ['moon', 0.152, 0.15, 0.146],
      ['gravel', 0.18, 0.178, 0.173],
      ['rubble', 0.138, 0.136, 0.132],
      ['gneiss', 0.15, 0.147, 0.143],
    ],
    [1.6, 2.8, 4.2],
    [0.27, 0.265, 0.26],
    4.2,
    0,
  ),
  MARS = soil(
    [
      ['sand', 0.22, 0.104, 0.052],
      ['clay', 0.255, 0.122, 0.068],
      ['rubble', 0.195, 0.115, 0.077],
      ['banded', 0.235, 0.125, 0.078],
    ],
    [0.9, 2, 3.1],
    [0.36, 0.19, 0.1],
    6,
    0.4,
  ),
  VENUS = soil(
    [
      ['ash', 0.17, 0.105, 0.05],
      ['scoria', 0.2, 0.12, 0.06],
      ['rubble', 0.13, 0.085, 0.05],
      ['basalt', 0.12, 0.085, 0.06],
    ],
    [0.5, 1.2, 2.2],
    [0.3, 0.2, 0.1],
    9,
    1,
  );

// volcanoes with black ground round them: latitude, longitude, how far (degrees)
const VOLCANOES = [
  [19.5, -155.5, 1.6], // Hawaii
  [64.6, -18.5, 3.2], // Iceland
  [37.75, 15, 0.4], // Etna
  [46.2, -122.2, 0.35], // St Helens
  [35.36, 138.73, 0.4], // Fuji
  [-3.07, 37.35, 0.5], // Kilimanjaro
  [28.27, -16.64, 0.7], // Teide
  [-0.4, -91, 1], // Galapagos
  [-6.1, 105.42, 0.3], // Krakatoa
  [-1.47, 29.3, 0.7], // Virunga
  [40.82, 14.43, 0.2], // Vesuvius
  [56, 160.6, 1.4], // Kamchatka
];

/** what lies under a place. land: the colour of the map there, linear, or nothing (New York) */
export function soilOf(B, dir, land) {
  if (B.name === 'mars') return MARS;
  if (B.name === 'venus') return VENUS;
  if (B.airless) return GREY;
  if (B.name !== 'earth' || !dir) return EARTH.meadow;
  const la = Math.asin(Math.max(-1, Math.min(1, dir.z))) * 57.2958,
    lo = Math.atan2(dir.y, dir.x) * 57.2958;
  for (const [a, b, r] of VOLCANOES) if (Math.hypot(la - a, (lo - b) * Math.cos(a / 57.2958)) < r) return EARTH.volcanic;
  if (!land) return EARTH.meadow;
  const [r, g, b] = land,
    lum = (r + g + b) / 3;
  if (lum > 0.36 && r - b < 0.09) return EARTH.snow;
  if (r - b > 0.06 && lum > 0.12) return r > g * 1.3 ? EARTH.badlands : EARTH.desert;
  if (Math.abs(la) > 52 || (lum > 0.1 && r > g * 1.02)) return EARTH.highlands;
  return EARTH.meadow;
}

export const fieldUniforms = B => ({
  uWnN: { value: 0 },
  uWnO: { value: Array.from({ length: MOST }, () => V4()) }, // middle, from the eye (km), and km to a unit
  uWnX: { value: Array.from({ length: MOST }, () => V4()) }, // its two sides, 1 / km to a unit long, and its layer
  uWnZ: { value: Array.from({ length: MOST }, () => V4()) },
  uWnS: { value: Array.from({ length: MOST }, () => new V3()) }, // how deep its layers lie
  uWnH: { value: Array.from({ length: HOT }, () => V4()) }, // glowing floors: middle from the eye, radius
  uWnE: { value: new Float32Array(HOT) }, // and how hot
  uWnL: { value: Array.from({ length: MOST }, () => V4()) }, // the pictures of its four layers
  uWnT: { value: Array.from({ length: MOST * 4 }, () => new V3(1, 1, 1)) }, // and what turns each to its colour
  uWp: { value: V4() }, // this patch of ground: its middle from the eye, and the width of its cells (km)
  tWn: holder,
});

export function makeFields(B, U, natural, landAt = () => null) {
  const list = [], // the newest first: it knows what the older ones under it did
    hot = [],
    spots = []; // craters the mesh must be fine enough to show (terrain.js)
  const _d = new V3(),
    _p = new V3();

  /** where p (km from the world's middle) lies on a square, in its units, or false */
  function on(f, p, out, rim = HALF) {
    _d.subVectors(p, f.at);
    if (_d.lengthSq() > f.reach2) return false;
    out.x = _d.dot(f.X) / f.km;
    out.z = _d.dot(f.Z) / f.km;
    return Math.abs(out.x) < rim && Math.abs(out.z) < rim;
  }
  const _o = { x: 0, z: 0 };
  /** how far small craft have moved the ground in this direction, km */
  function moved(x, y, z) {
    for (const f of list) {
      if (x * f.dir.x + y * f.dir.y + z * f.dir.z < f.cos) continue;
      _p.set(x, y, z).multiplyScalar(f.top);
      if (on(f, _p, _o)) return f.cells.moved(_o.x, _o.z) * f.km;
    }
    return 0;
  }

  /** too many: the one furthest from any eye becomes plain craters in the world's own record */
  function letGo() {
    let far = null;
    for (const f of all) {
      f.d = f.home.eye.distanceTo(f.at) / f.km;
      if (!far || f.d > far.d) far = f;
    }
    far.drop(true);
  }
  function lay(dir, km) {
    if (!layers.length) letGo();
    const h = natural(dir.x, dir.y, dir.z),
      top = R + h,
      X = list.length ? list[0].X.clone() : new V3(0.3, 0.2, 1);
    X.addScaledVector(dir, -X.dot(dir)); // turned as little as can be from the last one: what is in the air keeps its way
    if (X.lengthSq() < 0.01) X.set(dir.y, -dir.x, 0);
    X.normalize();
    const reach = HALF * km * 1.7,
      f = {
        home: B,
        dir: dir.clone(),
        at: dir.clone().multiplyScalar(top),
        top,
        km,
        X,
        Y: dir.clone(),
        Z: new V3().crossVectors(X, dir).normalize(),
        reach2: reach * reach,
        cos: Math.cos((reach * 1.05) / R),
        layer: layers.pop(),
        cells: spare.pop() || new Cells(),
        craters: [],
        soil: soilOf(B, dir, landAt(dir)),
      };
    const g = new Float32Array((G + 1) * (G + 1));
    for (let j = 0, k = 0; j <= G; j++)
      for (let i = 0; i <= G; i++, k++) {
        _p.copy(f.at)
          .addScaledVector(f.X, ((i / G) * SPAN - HALF) * km)
          .addScaledVector(f.Z, ((j / G) * SPAN - HALF) * km)
          .normalize();
        const r = R + natural(_p.x, _p.y, _p.z);
        g[k] = _p.multiplyScalar(r).sub(f.at).dot(f.Y) / km;
      }
    // what older squares did here is taken over
    const under = list.filter(q => q.at.distanceTo(f.at) < (HALF * km + HALF * q.km) * 1.42),
      s = Math.max(0.2, Math.min(1, 0.03 / (km * B.s))); // the soil of a real field: past 30 m to a unit it is all rock below
    const from =
      under.length &&
      ((x, z, o) => {
        for (const q of under) {
          _p.copy(f.at)
            .addScaledVector(f.X, x * km)
            .addScaledVector(f.Z, z * km);
          if (!on(q, _p, _o)) continue;
          const c = q.cells;
          if (!c.mod[Math.min(7, ((_o.z + HALF) / CELL) >> 5) * 8 + Math.min(7, ((_o.x + HALF) / CELL) >> 5)]) continue;
          const k = q.km / km,
            y = c.at(_o.x, _o.z, c.h0);
          o.base = (c.at(_o.x, _o.z, c.base) - y) * k;
          o.orig = (c.at(_o.x, _o.z, c.orig) - y) * k;
          o.loose = c.at(_o.x, _o.z, c.loose) * k;
          o.kind = c.at(_o.x, _o.z, c.kind);
          o.burn = c.at(_o.x, _o.z, c.burn);
          o.raw = c.at(_o.x, _o.z, c.raw);
          return true;
        }
        return false;
      });
    f.strata = f.soil.strata.map(v => v * s);
    f.cells.lay(g, G, f.strata, from);
    f.drop = keep => {
      layers.push(f.layer);
      spare.push(f.cells);
      list.splice(list.indexOf(f), 1);
      all.splice(all.indexOf(f), 1);
      for (const c of f.craters) {
        const i = spots.indexOf(c);
        if (i >= 0) spots.splice(i, 1);
      }
      if (keep) self.onDrop(f);
    };
    list.unshift(f);
    all.push(f);
    return f;
  }

  const self = {
    list,
    spots,
    moved,
    version: 0, // goes up when the ground has been moved
    onDrop: () => {}, // a square goes: blast.js writes its craters into the world's record
    /** the square to work on for a hole of radius r (km) at dir, and where on it. Laid now if there is none */
    square(dir, r) {
      const want = Math.pow(2, Math.round(Math.log2(r / 6))); // R is 4.2 to 8.5 units: fourteen to twenty-seven columns
      _p.copy(dir).multiplyScalar(R + natural(dir.x, dir.y, dir.z));
      let f = null;
      for (const q of list)
        if (on(q, _p, _o, HALF - (2.75 * r) / q.km)) {
          if (q.km < want * 2.9 && q.km > want / 2.9) f = q;
          break; // only the newest counts: it lies over the others
        }
      if (!f) {
        f = lay(dir, want);
        _o.x = _o.z = 0;
      }
      return { f, x: _o.x, z: _o.z };
    },
    /** a crater: dug, remembered, glowing */
    crater(at, r, D, heat) {
      self.version++;
      const { f, x, z } = at,
        R0 = r / f.km,
        was = Math.max(0, f.cells.depth(x, z)); // in a hole that is there already it bites less, or a held trigger would drill a shaft
      f.cells.crater(x, z, R0, D * R0 * Math.max(0.12, 1 - was / (R0 * 1.5)), { burn: heat ? 1 : 0.4 });
      _p.copy(f.at)
        .addScaledVector(f.X, x * f.km)
        .addScaledVector(f.Z, z * f.km)
        .normalize();
      const near = f.craters.find(c => Math.hypot(c.x - _p.x, c.y - _p.y, c.z - _p.z) < c.a * 0.7);
      if (near) near.r = Math.min(near.r * 1.05, r * 2.2);
      else {
        const c = { x: _p.x, y: _p.y, z: _p.z, r, a: r / R };
        f.craters.push(c);
        spots.unshift(c);
        if (spots.length > (MOBILE ? 14 : 26)) spots.pop();
      }
      if (heat) {
        if (hot.length >= HOT) hot.pop();
        hot.unshift({ f, x, z, r: r * 0.5, h: heat });
      }
    },
    update(dt, eye, budget = MOBILE ? 9000 : 26000) {
      const n = (U.uWnN.value = B.state.phase === 'alive' || B.state.phase === 'cracking' ? list.length : 0);
      if (!n) return;
      for (let i = 0; i < n; i++) {
        const f = list[i],
          c = f.cells;
        if (dt > 0 && c.busy) {
          c.runJobs(dt);
          c.slump(budget / (i + 1));
          self.version++;
        }
        // digging goes on every frame; its pictures follow thirty times a second at most
        f.wait = (f.wait || 0) - dt;
        if (f.wait <= 0.004 && (c.dirty.indexOf(1) < 0 || Budget.take('dig')) && c.flush((x, y, w, h) => put(c, f.layer, x, y, w, h)))
          f.wait = 1 / 30;
        U.uWnO.value[i].set(f.at.x - eye.x, f.at.y - eye.y, f.at.z - eye.z, f.km);
        U.uWnX.value[i].set(f.X.x / f.km, f.X.y / f.km, f.X.z / f.km, f.layer);
        U.uWnZ.value[i].set(f.Z.x / f.km, f.Z.y / f.km, f.Z.z / f.km, 0);
        U.uWnS.value[i].set(...f.strata);
        const { pics, lay } = f.soil;
        U.uWnL.value[i].set(pics[0].layer, pics[1].layer, pics[2].layer, pics[3].layer);
        for (let l = 0; l < 4; l++) {
          const c = lay[l],
            m = pics[l].mean;
          U.uWnT.value[i * 4 + l].set(c[0] / m[0], c[1] / m[1], c[2] / m[2]);
        }
      }
      for (let i = hot.length - 1; i >= 0; i--) {
        hot[i].h -= dt * 0.2;
        if (hot[i].h <= 0.2 || !list.includes(hot[i].f)) hot.splice(i, 1);
      }
      for (let i = 0; i < HOT; i++) {
        const o = hot[i];
        U.uWnE.value[i] = o ? o.h : 0;
        if (!o) continue;
        const f = o.f;
        _p.copy(f.at)
          .addScaledVector(f.X, o.x * f.km)
          .addScaledVector(f.Z, o.z * f.km)
          .addScaledVector(f.Y, f.cells.height(o.x, o.z) * f.km)
          .sub(eye);
        U.uWnH.value[i].set(_p.x, _p.y, _p.z, o.r);
      }
    },
    clear() {
      while (list.length) list[0].drop(false);
      self.version++;
      spots.length = hot.length = 0;
      U.uWnN.value = 0;
    },
  };
  return self;
}

const spare = [];

/* ---------- shaders ---------- */
const HEAD = `
uniform int uWnN; uniform vec4 uWnO[${MOST}], uWnX[${MOST}], uWnZ[${MOST}], uWp; uniform highp sampler2DArray tWn;
#define WN_AT(q) (((q)/${CELL}+${(N / 2).toFixed(1)})/${N}.0)
// which square is p (km from the eye) on, and where on it
int wnFind(vec3 p, out vec2 q){
  for(int i=0;i<${MOST};i++){
    if(i>=uWnN) break;
    vec3 d=p-uWnO[i].xyz;
    if(dot(d,d)>uWnO[i].w*uWnO[i].w*${((HALF * 1.7) ** 2).toFixed(1)}) continue;
    q=vec2(dot(d,uWnX[i].xyz),dot(d,uWnZ[i].xyz));
    if(max(abs(q.x),abs(q.y))<${HALF.toFixed(2)}) return i;
  }
  return -1;
}
`;

/** for the ground's vertices: how far small craft have moved the ground here, km. A patch too coarse to show it stays
    as it is, or single corners would stand out as spikes */
export const WN_V =
  HEAD +
  `
float wnLift(vec3 p){
  vec2 q;
  int i=wnFind(p,q);
  if(i<0) return 0.0;
  float km=uWnO[i].w, k=1.0-smoothstep(5.0,11.0,uWp.w/(km*${CELL}));
  return k<=0.0 ? 0.0 : textureLod(tWn,vec3(WN_AT(q),uWnX[i].w),0.0).r*km*k;
}
`;

/** for its pixels: wnLook() finds the square and tilts the ground, wnEarth() gives what lies open there */
export const WN_F =
  HEAD +
  `
uniform vec3 uWnS[${MOST}], uWnT[${MOST * 4}]; uniform vec4 uWnL[${MOST}], uWnH[${HOT}]; uniform float uWnE[${HOT}];
vec4 gWa=vec4(0.0); vec2 gWb=vec2(0.0);   // open sky, kind, burn, raw | depth, loose
vec3 gWq=vec3(0.0), gWp=vec3(0.0);   // where on the square, with its height | where from the eye
int gWi=-1;
float gWh=0.5;                       // height of the material there
void wnLook(vec3 p, vec3 up, inout vec3 N){
  gWp=p;
  vec2 q;
  int i=wnFind(p,q);
  if(i<0) return;
  float L=uWnX[i].w, km=uWnO[i].w;
  vec2 t=WN_AT(q);
  gWi=i;
  vec4 h4=textureLod(tWn,vec3(t,L),0.0);
  gWa=textureLod(tWn,vec3(t,L+1.0),0.0);
  gWb=textureLod(tWn,vec3(t,L+2.0),0.0).xy;
  float y=h4.g;
  gWq=vec3(q.x,y,q.y);
  // nothing at all at the border: a step there, however small, shows as a line of dots
  float rim=max(abs(q.x),abs(q.y)), in1=1.0-smoothstep(${(HALF - 4).toFixed(2)},${(HALF - 0.5).toFixed(2)},rim);
  vec2 s=h4.zw*in1;
  s*=step(0.002,dot(abs(s),vec2(1.0)));
  gWb*=in1;
  gWa.zw*=in1;
  vec3 X=uWnX[i].xyz*km, Z=uWnZ[i].xyz*km;
  N=normalize(N+(X*s.x+Z*s.y)/sqrt(max(0.03,1.0-dot(s,s))));
  // the rim's own shadow, and that of every heap: a short walk towards the sun
  vec3 S=vec3(dot(uSun,X),dot(uSun,up),dot(uSun,Z));
  if(S.y>0.02 && S.y<0.93){
    float d=0.35, sh=1.0;
    for(int k=0;k<7;k++){
      vec3 r=vec3(q.x,y+0.06,q.y)+S*d;
      if(max(abs(r.x),abs(r.z))>${HALF.toFixed(2)}) break;
      sh=min(sh,1.0-smoothstep(0.0,0.10*d+0.06,textureLod(tWn,vec3(WN_AT(r.xz),L),0.0).g-r.y));
      d*=1.62;
    }
    gShade*=mix(1.0,sh,in1);
  }
}
vec4 triG(float layer, vec3 p, vec3 w);
/* the layers of dug earth, blended by their own height so that stones poke through soil. alb: the untouched ground.
   Returns how much of that is gone */
float wnEarth(vec3 N, vec3 up, inout vec3 alb, inout vec3 n){
  float d=gWb.x, lo=gWb.y, burnt=gWa.z, raw=gWa.w;
  if(max(max(d,lo),max(burnt,raw))<0.004) return 0.0;
  vec3 X=uWnX[gWi].xyz*uWnO[gWi].w, Z=uWnZ[gWi].xyz*uWnO[gWi].w, S=uWnS[gWi], P=gWq;
  vec4 m4=vno4(P*0.23);
  float m=m4.x-0.5, m3=vno(P*0.9)-0.5;
  d=max(0.0,d+(m*0.9+m3*0.8)*min(d,1.0));
  float L=smoothstep(0.08,0.36,lo+m3*0.22), so=1.0-L, r=smoothstep(0.35,0.85,gWa.y+m*0.5);
  float s1=1.0-smoothstep(S.x*0.8,S.x*1.25,d), s2=1.0-smoothstep(S.y*0.88,S.y*1.12,d), s3=1.0-smoothstep(S.z*0.9,S.z*1.1,d);
  float gone=max(max(smoothstep(0.02,0.16,d),L),smoothstep(0.35,0.75,raw+m3*0.5));
  vec4 W=vec4(s1*so+L*(1.0-r),(s2-s1)*so,(s3-s2)*so+L*r,(1.0-s3)*so);
  vec3 w=vec3(abs(dot(N,X)),abs(dot(N,up)),abs(dot(N,Z)));
  w=w*w;
  w*=w;
  w/=w.x+w.y+w.z;
  const vec4 K=vec4(0.27,0.208,0.238,0.115);
  vec4 pics=uWnL[gWi];
  vec3 c=vec3(0.0);
  float hh=0.0, ww=0.0;
  for(int i=0;i<4;i++){
    float a=W[i];
    if(a<0.035) continue;
    vec4 t=triG(pics[i],P*K[i],w);
    float k=a*a*(0.08+t.a*t.a*1.6)+a*0.02;
    c+=pow(t.rgb,vec3(2.2))*uWnT[gWi*4+i]*k;
    hh+=t.a*k;
    ww+=k;
  }
  c/=max(ww,1e-4);
  hh/=max(ww,1e-4);
  gWh=hh;
  c*=1.0+m*0.36;
  c*=mix(vec3(1.0),clamp(alb/max(dot(alb,vec3(0.33)),0.004),0.5,1.8),0.4);   // it takes after the country it lies in
  // the top layer is the same stuff as the ground beside it, turned over: about as bright. What lies deeper, less so
  c*=mix(1.0,clamp(1.2*dot(alb,vec3(0.33))/max(dot(c,vec3(0.33)),0.004),0.3,1.7),clamp(W.x*0.75+(W.y+W.z)*0.5,0.0,0.85));
  float bed=0.5+0.5*sin((P.y+m*2.2)*3.1)*sin((P.y*0.37+m3)*3.1);   // the bedrock lies in beds
  c*=mix(1.0,0.76+0.42*bed,W.w*(1.0-w.y));
  // its relief, as a tilt
  vec3 px=dFdx(gWp), py=dFdy(gWp), r1=cross(py,N), r2=cross(N,px);
  float dj=dot(px,r1);
  vec3 b=normalize(abs(dj)*N-0.10*uWnO[gWi].w*sign(dj)*(dFdx(hh)*r1+dFdy(hh)*r2));
  n=normalize(mix(n,b,gone*smoothstep(0.12,0.35,abs(dj)/max(length(cross(px,py)),1e-20))));
  float ao=gWa.x;
  c*=mix(1.0,ao*ao,0.75)*(0.72+0.45*hh);
  alb=mix(alb*mix(1.0,ao,0.5),c,gone);
  alb=mix(alb,alb*vec3(0.17,0.155,0.15)+0.004,clamp(burnt*(0.80+0.6*m3),0.0,1.0));
  return gone;
}
// the floor of a fresh hole still glows between the stones
float wnGlow(){
  float e=0.0;
  for(int i=0;i<${HOT};i++){
    if(uWnE[i]<=0.0) continue;
    float t=length(gWp-uWnH[i].xyz)/uWnH[i].w;
    if(t<1.6) e=max(e,uWnE[i]*(1.0-smoothstep(0.1,1.6,t)));
  }
  return max(0.0,e*(1.55-1.7*gWh)-0.12);
}
`;

/** dig in a square nobody sees, a little at a time while the game loads: the browser turns code it has run into faster
    code, and without this it did so in the middle of your first shot. The square is kept for that shot */
export async function practice(nap) {
  const c = spare.pop() || new Cells(),
    g = new Float32Array((G + 1) * (G + 1)).map((_, i) => Math.sin(i * 0.1) * 0.5);
  c.lay(g, G, [1, 3, 6, 12], null);
  await nap();
  for (let i = 0; i < 4; i++) {
    c.crater(i * 3 - 4, 2 - i, 5, 2.4, {});
    for (let k = 0; k < 4; k++) {
      c.runJobs(0.05);
      c.slump(4000);
      await nap();
      c.flush(() => {});
      await nap();
    }
  }
  spare.push(c);
}
