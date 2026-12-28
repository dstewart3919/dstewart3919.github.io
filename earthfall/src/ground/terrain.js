// The ground of a world (makeTerrain; worlds.js makes the Earth and the Moon from it): a cube-sphere quadtree of
// terrain patches that refines as the camera gets closer.
// Heights come from a NASA elevation map plus fractal detail; colour from NASA Blue Marble imagery,
// with close-up ground materials made in the parallax texture tool.
import { groundShaders, NCR, NT, NICE } from './terrain_shader.js';
import * as THREE from 'three';
import { tRock } from './pom.js';
import { setOf, numbers } from '../engine/materials.js';
import { W } from '../air/weather.js';
import { makeHeight, patchIndex, FACES } from './height.js';
import { makeJobs } from './groundjobs.js';
import { squash, squashSoon } from '../engine/squash.js';
import { heights, feed, nextFrame } from '../engine/maps.js';
import { NOISE_GLSL, tNz } from '../engine/noise.js';
import { cutUniforms } from '../destroy/slice.js';
import { gasUniforms, makeGas } from './gasfx.js';
import { Lamp } from '../air/skyfall.js';
import { U as STORM } from '../air/storms.js';
import {
  R,
  MOBILE,
  V3,
  clamp,
  loadImage,
  loadTex,
  imagePixels,
  flat,
  LOG_PARS_V,
  LOG_V,
  LOG_PARS_F,
  LOG_F,
  swap,
  V4,
} from '../engine/world.js';

/** towards the Moon, from the Earth (clock.js moves it) */
export const MOONWARD = new V3(0.87462, -0.48481, 0);

export function makeTerrain(B, cfg) {
  const TURN = new THREE.Matrix3(); // from the world's own frame to everyone's: only the Moon turns
  const { eye: worldEye, state, Deform, Fire } = B,
    eye = new V3(); // the eye as the ground sees it. The same, except on a world cut in two: then it is told from the half you are over
  const fireTex = Fire.tex;

  const MAX_LEVEL = 15; // finest patches are about 300 m wide (10 m cells)
  const SPLIT = MOBILE ? 1.6 : 2.0; // split a patch when closer than this many patch widths
  /* ---------- height field: height.js, shared with the worker ---------- */
  const H = makeHeight({ airless: cfg.airless, s: B.s, relief: cfg.relief }, Deform),
    { elevAt, sampleGround, isSea, heightAt, vnoise } = H,
    Jobs = makeJobs(B);
  let E = null; // the height map, once it is loaded
  function setMap(e, w, h) {
    E = e;
    H.setMap(e, w, h);
    if (cfg.relief && cfg.relief.tall) Deform.shape = H.outline();
    Jobs.map({ airless: cfg.airless, s: B.s, relief: cfg.relief }, H.map);
  }
  const _g = new V3();
  let surface = null; // set while live map tiles are showing: the ground comes from them instead
  function setSurface(fn) {
    surface = fn;
  }
  function groundAt(dir) {
    return surface ? surface(dir) : heightAt(dir.x, dir.y, dir.z, 0.008) + (B.Gas && B.Gas.busy ? B.Gas.heightAt(dir.x, dir.y, dir.z) : 0);
  }
  /** height of point p (world) above the terrain */
  function altitude(p) {
    const r = p.length(),
      wall = r < R + 60 ? Deform.inTunnel(p) : -1;
    if (wall >= 0) return wall;
    _g.copy(p).divideScalar(r);
    return r - R - groundAt(_g);
  }

  /* ---------- material ---------- */
  const scar = document.createElement('canvas');
  scar.width = 1024;
  scar.height = 512;
  const scarCtx = scar.getContext('2d');
  const U = {
    tNz,
    ...(cfg.gas ? gasUniforms() : {}),
    ...cutUniforms(),
    ...Lamp.U,
    ...STORM,
    uFireOn: { value: 0 },
    tDay: { value: null },
    tSharp: { value: null },
    uShC: { value: new THREE.Vector4(0, 0, 1, 0) },
    ...B.Waves.U,
    ...B.Lava.U,
    ...B.Sea.U,
    tNight: { value: null },
    tRing: { value: null },
    uKind: { value: new THREE.Vector4(cfg.airless ? 1 : 0, cfg.dusty ? 1 : 0, cfg.hazy ? 1 : 0, 0) },
    uFill: { value: cfg.small ? new V3(0.13, 0.17, 0.23) : new V3(0.01, 0.012, 0.016) },
    uRing: { value: cfg.rings ? new V3(cfg.rings.r0, cfg.rings.r1, 1) : new V3(1, 2, 0) },
    tWater: { value: null },
    tCloudMap: { value: null },
    ...W,
    ...numbers(setOf(cfg)),
    tGround: { value: null },
    tRock,
    tScar: { value: new THREE.CanvasTexture(scar) },
    tCity: { value: null },
    uSeam: { value: 0 },
    // New York inset (NASA HLS, 30 m): centre longitude, half width (radians), centre and half height in Mercator y
    // the hottest craters, for glow and firelight: xyz = centre direction, w = angular radius | x = heat
    tFire: { value: fireTex },
    // the planned break-up: first-level fracture sites, and the sites each of those pieces will break along (w = which
    // piece)
    uS1: { value: Array.from({ length: 20 }, () => new V3()) },
    uS2: { value: Array.from({ length: 100 }, () => V4()) },
    uKid: { value: new Int32Array(40) },
    uN1: { value: 0 },
    uTun: { value: Array.from({ length: NT }, () => V4()) }, // through-holes and drilled shafts: axis, radius (km)
    // a point on the axis, how far along it the hole reaches
    uTunO: { value: Array.from({ length: NT }, () => new THREE.Vector4(0, 0, 0, 1e9)) },
    uCr: { value: Array.from({ length: NCR }, () => V4()) },
    uCrH: { value: Array.from({ length: NCR }, () => V4()) },
    uCity: { value: new THREE.Vector4(-1.2908448330057671, 0.008436894333371027, 0.7792622402459056, 0.007669903939428124) },
    uScar: { value: 0 }, // 1 once anything has been drawn into the scar map
    uCityAt: {
      value: new V3(Math.cos(-1.29084483) / Math.cosh(0.77926224), Math.sin(-1.29084483) / Math.cosh(0.77926224), Math.tanh(0.77926224)),
    }, // the same middle, as a direction
    uSun: { value: B.sun },
    ...B.light,
    uMoon: { value: MOONWARD },
    uTurn: { value: TURN },
    uTe: { value: new THREE.Vector4(-1e4, 0, 0, 0) },
    uOff: { value: new V3() },
    uEyeUp: { value: new V3() },
    uTime: { value: 0 },
    uCrack: { value: 0 },
    uHeave: { value: 0 },
    uFlat: { value: 0 },
    uBurnt: { value: V4() },
    uCold: { value: 0 },
    uBs: { value: new THREE.Vector2(B.s, 1 / B.s) },
    uTone: { value: cfg.tone || 1 },
    uFrost: { value: V4() },
    uIce: { value: Array.from({ length: NICE }, () => new THREE.Vector4(0, 0, 1, 0)) },
    uIceN: { value: 0 },
    uShat: { value: V4() },
    uVac: { value: new THREE.Vector2() },
    uBulge: { value: new THREE.Vector4(1, 0, 0, 0) },
    uPeel: { value: 0 },
    uPeelIce: { value: cfg.name === 'uranus' || cfg.name === 'neptune' ? 1 : 0 },
    uBo: { value: Array.from({ length: 10 }, () => V4()) },
    uBoT: { value: new Float32Array(10) },
    uBoN: { value: 0 },
  };
  // places where the city lights have gone out: middle, how far (km), and for how long. They go area by area,
  // flickering, the near ones first
  let boAt = 0;
  function blackout(dir, r) {
    if (!dir) {
      U.uBoN.value = boAt = 0;
      return;
    }
    const L = U.uBo.value,
      T = U.uBoT.value,
      n = U.uBoN.value;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(L[i].x - dir.x, L[i].y - dir.y, L[i].z - dir.z) * R;
      if (d < L[i].w * 0.4) {
        if (r > L[i].w) {
          T[i] = Math.min(T[i], 0.8);
          L[i].w = r;
        } else L[i].w = Math.min(4200, L[i].w * 1.004);
        return;
      }
    }
    const i = n < 10 ? n : boAt++ % 10;
    L[i].set(dir.x, dir.y, dir.z, r);
    T[i] = 0;
    U.uBoN.value = Math.min(10, n + 1);
  }
  const lamps = dt => {
    const T = U.uBoT.value;
    for (let i = 0; i < U.uBoN.value; i++) T[i] += dt;
  };
  const { VERT, GROUND_GLSL, FRAG } = groundShaders(cfg.gas, !!(cfg.maps && cfg.maps.glow));
  const material = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG });
  const quick = flat(material);
  // for patches not right under you, while the world has no holes through it: hidden ground is then not shaded at all
  // (world.js: FLAT_V)
  quick.fragmentShader = swap(quick.fragmentShader, /if\(bored\(Pp\)[^;]*;/, '');
  /* The same two for a world nothing has happened to yet: the same text with everything damage can do fixed at nothing
     (CLEAN, terrain_shader.js), so it is far shorter. The picture is the same. At the first hit the full ones, built
     long before, take over; Rebuild brings these back */
  const slim = state.groundAll
    ? null
    : [material, quick].map(m => {
        const q = m.clone();
        q.uniforms = U;
        q.fragmentShader = '#define CLEAN\n' + m.fragmentShader;
        return q;
      });
  const untouched = () =>
    !Deform.list.length &&
    !Deform.tunnels.length &&
    !(B.cut || U.uScar.value || U.uFireOn.value || U.uCrack.value || U.uHeave.value || U.uFlat.value) &&
    !(U.uIceN.value || U.uLvN.value || U.uWvN.value || U.uBoN.value || U.uSeaOn.value || U.uPeel.value || U.uN1.value) &&
    !(U.uFrost.value.w || U.uBurnt.value.w || U.uBulge.value.w || U.uVac.value.x || U.uVac.value.y || (U.uGsN && U.uGsN.value)) &&
    U.uTe.value.x < -9000 &&
    U.uTe.value.y <= 0.001 &&
    U.uTe.value.z <= 0.001;
  let pristine = false;

  /* ---------- patches ---------- */
  const group = new THREE.Group();
  group.scale.setScalar(B.s);
  const _a = new V3(),
    index = new THREE.BufferAttribute(patchIndex(), 1); // every patch has the same triangles, so they share one list
  const P = 64; // detail textures repeat every 64 km / integer scales
  class Node {
    constructor(face, level, a, b, parent) {
      this.face = face;
      this.level = level;
      this.a = a;
      this.b = b;
      this.size = 2 / (1 << level);
      this.parent = parent;
      this.children = null;
      this.mesh = null;
      this.queued = false;
      this.job = 0; // job: the number of the work under way for it in the worker
      this.dir = this.point(a + this.size / 2, b + this.size / 2, new V3());
      this.width = (R * Math.PI) / 2 / (1 << level); // approximate edge length in km
      this.center = this.dir
        .clone()
        .multiplyScalar(R + (E ? (cfg.gas ? heightAt(this.dir.x, this.dir.y, this.dir.z, 0.008) : groundAt(this.dir)) : 0));
    }
    point(a, b, out) {
      const [n, u, v] = FACES[this.face];
      return out.set(n[0] + a * u[0] + b * v[0], n[1] + a * u[1] + b * v[1], n[2] + a * u[2] + b * v[2]).normalize();
    }
    get order() {
      return {
        face: this.face,
        a: this.a,
        b: this.b,
        size: this.size,
        width: this.width,
        C: this.center.toArray(),
        dir: this.dir.toArray(),
      };
    }
    /** make it here and now */
    build() {
      this.job = 0;
      this.dirty = false;
      this.take(H.patch(this.order));
    }
    /** have the worker make it. Until it comes the old ground, or the coarser patch above it, stays in view */
    ask() {
      const job = (this.job = ++asked);
      this.dirty = false;
      Jobs.run(
        'patch',
        this.order,
        p => {
          if (this.job === job) done.push([this, p, job]);
        },
        () => {
          if (this.job === job) {
            this.job = 0;
            this.dirty = !!this.mesh;
            if (this.mesh && !this.queued) {
              this.queued = true;
              queue.push(this);
            }
          }
        },
      );
    }
    drop() {
      const g = this.mesh.geometry;
      g.setIndex(null);
      g.dispose();
    } // the shared list must outlive it
    take(p) {
      const C = this.center,
        geo = new THREE.BufferGeometry(),
        put = (k, a, n) => geo.setAttribute(k, new THREE.BufferAttribute(a, n));
      put('position', p.pos, 3);
      put('normal', p.nor, 3);
      put('uv', p.uv, 2);
      put('aH', p.aH, 1);
      put('aCut', p.aCut, 1);
      put('aBurn', p.aBurn, 1);
      geo.setIndex(index);
      geo.boundingSphere = new THREE.Sphere(new V3(), p.far + (cfg.gas ? 2400 : 0)); // a giant's clouds heave (gasfx.js)
      this.hi = p.hi;
      this.far = p.far;
      lowest = Math.min(lowest, p.lo);
      if (this.mesh) {
        this.drop();
        this.mesh.geometry = geo;
        return;
      } // rebuilt after the ground changed
      const m = (this.mesh = new THREE.Mesh(geo, material));
      m.matrixAutoUpdate = false;
      m.visible = false;
      const off = new V3(((C.x % P) + P) % P, ((C.y % P) + P) % P, ((C.z % P) + P) % P),
        up = C.clone();
      m.onBeforeRender = () => {
        U.uOff.value.copy(off);
        U.uEyeUp.value.copy(up);
        m.material.uniformsNeedUpdate = true;
      };
      group.add(m);
    }
    dispose() {
      this.gone = true;
      this.job = 0;
      if (this.children) {
        this.children.forEach(c => c.dispose());
        this.children = null;
      }
      if (this.mesh) {
        group.remove(this.mesh);
        this.drop();
        this.mesh = null;
      }
    }
    hide() {
      if (this.mesh) this.mesh.visible = false;
      if (this.children) this.children.forEach(c => c.hide());
    }
  }
  let roots = [],
    queue = [],
    asked = 0,
    sync = false;
  const done = [],
    AHEAD = 30; // done: patches back from the worker. AHEAD: how many it is given at a time
  const stats = { patches: 0, building: 0 };

  const lodEye = new V3(),
    tall = cfg.relief && cfg.relief.tall ? 20581 : 0; // the comet: a slab, not a ball. How far its tips stand out, in its own km
  let whole = true,
    lowest = 0; // the lowest ground made so far: a round world of that size hides whatever its horizon hides
  /** v95: is all of it below the horizon? By its own highest point, so nothing that could be seen is left out. (The
      rough test in visit decides what is worth splitting; about half of what passed it was never on the screen) */
  function sunk(n, ang, eyeLen) {
    const r = R + lowest - 0.1 - Math.max(0, eyeLen - R) / 5000;
    return ang - Math.asin(clamp(n.far / R, 0, 1)) > Math.acos(clamp(r / eyeLen, 0, 1)) + Math.acos(clamp(r / (R + n.hi), 0, 1));
  }
  function visit(n, eyeLen, eyeDirV) {
    const d = _a.subVectors(n.center, lodEye).length();
    // behind the horizon? (angle between patch and camera vs how far the camera can see)
    const ang = Math.acos(clamp(n.dir.dot(eyeDirV), -1, 1)),
      horizon =
        Math.acos(clamp((R - Deform.maxCut) / (eyeLen + 2), 0, 1)) +
        (Deform.maxCut > 1 ? Math.acos(1 - Deform.maxCut / R) : 0) +
        (B.cut ? 0.6 : 0.035) +
        (n.width * 0.8) / R +
        // a tip that stands far out is seen from beyond the round world's horizon
        (tall ? Math.acos(R / (R + (n.hi === undefined ? tall : n.hi))) : 0);
    const hidden = n.level > 1 && ang > horizon + 0.05;
    let near = d;
    if (zoomed > 1.3 && d > 1e-6) {
      const a = Math.acos(clamp(_a.subVectors(n.center, eye).dot(_fw) / d, -1, 1));
      if (a < 0.95 / zoomed + (n.width * 0.8) / d) near = d / zoomed;
    } /* in the telescope: finer, but only what it is pointed at */
    const want =
      !hidden && n.level < MAX_LEVEL && near < (tall ? (n.width * n.center.length()) / R : n.width) * (n.children ? SPLIT * 1.15 : SPLIT);
    if (want) {
      if (!n.children) {
        const h = n.size / 2;
        n.children = [
          new Node(n.face, n.level + 1, n.a, n.b, n),
          new Node(n.face, n.level + 1, n.a + h, n.b, n),
          new Node(n.face, n.level + 1, n.a, n.b + h, n),
          new Node(n.face, n.level + 1, n.a + h, n.b + h, n),
        ];
      }
      let ready = true;
      for (const c of n.children)
        if (!c.mesh) {
          ready = false;
          if (!c.queued && (sync || !c.job)) {
            c.queued = true;
            queue.push(c);
          }
          c.prio = _a.subVectors(c.center, eye).length() / c.width;
        }
      if (ready) {
        if (n.mesh) n.mesh.visible = false;
        for (const c of n.children) visit(c, eyeLen, eyeDirV);
        return;
      }
      for (const c of n.children) c.hide();
    } else if (n.children) {
      n.children.forEach(c => c.dispose());
      n.children = null;
    }
    if (n.mesh) {
      n.mesh.visible = !hidden && !(pristine && sunk(n, ang, eyeLen));
      n.mesh.material = pristine ? slim[d > n.width * 1.3 ? 1 : 0] : whole && d > n.width * 1.3 ? quick : material;
      n.mesh.position.subVectors(n.center, eye);
      n.mesh.updateMatrix();
      n.mesh.matrixWorldNeedsUpdate = true;
      if (!hidden) stats.patches++;
    }
  }
  if (cfg.gas) B.Gas = makeGas(U);
  let zoomed = 1;
  const _fw = new V3(),
    _ed = new V3(),
    _mt = new THREE.Matrix4();
  /** is the ground in view as fine as it should be? */
  const ready = () => !queue.length && !Jobs.busy;
  function update(budgetMs = 5) {
    U.uBs.value.set(B.s, 1 / B.s);
    U.uTime.value = state.t;
    U.uCrack.value = state.crack;
    if (!B.first) TURN.setFromMatrix4(_mt.makeRotationFromQuaternion(B.Q));
    U.uFireOn.value = Fire.any ? 1 : 0;
    if (surface) return; // live tiles are drawing the ground
    group.visible = state.phase !== 'gone';
    eye.copy(worldEye);
    if (B.cut && B.cut.on) B.cut.seen(eye);
    if (!group.visible) return;
    stats.patches = 0;
    whole = !Deform.tunnels.length && !B.cut;
    pristine = !!slim && untouched();
    let came = 0;
    {
      const t0 = performance.now();
      while (done.length && (sync || came < 2 || performance.now() - t0 < 2.5)) {
        const [n, p, job] = done.shift();
        if (n.gone || n.job !== job) continue;
        n.job = 0;
        n.take(p);
        came++;
      }
    } // back from the worker: in before the walk, so the next level down is asked for straight away
    lodEye.copy(eye);
    if (B.Gas && B.Gas.busy) {
      _ed.copy(eye).normalize();
      lodEye.addScaledVector(_ed, -B.Gas.heightAt(_ed.x, _ed.y, _ed.z));
    } /* down in a pit, the clouds under you are as near as ever */
    const el = lodEye.length();
    _ed.copy(eye).divideScalar(el);
    zoomed = state.zoom;
    if (zoomed > 1.3) B.inw(state.look, _fw);
    for (const r of roots) visit(r, el, _ed);
    // the most urgent missing patches first: from the worker if there is one, or here, within the time budget
    queue = queue.filter(n => !n.gone && (!n.parent || (n.parent.children && n.parent.children.includes(n))) && (!n.mesh || n.dirty));
    queue.sort((p, q) => p.prio - q.prio);
    const t0 = performance.now();
    let built = 0;
    if (Jobs.on && !sync) {
      for (let i = 0; i < queue.length && flying() < AHEAD;) {
        const n = queue[i];
        if (n.job) {
          i++;
          continue;
        }
        queue.splice(i, 1);
        n.queued = false;
        n.ask();
        fly.add(n);
      } // one already on its way is asked for again once it is back
    } else {
      while (queue.length && (performance.now() - t0 < budgetMs || built < 1)) {
        const n = queue.shift();
        n.queued = false;
        n.build();
        built++;
      }
    }
    stats.building = queue.length + flying();
    return built + came;
  }
  const fly = new Set(),
    flying = () => {
      for (const n of fly) if (!n.job) fly.delete(n);
      return fly.size;
    };
  /** build everything needed for the current view right now (used at start and by tests) */
  function settle(maxPasses = 300) {
    sync = true;
    for (const n of fly)
      if (n.job && n.mesh && !n.gone && !n.queued) {
        n.dirty = true;
        n.queued = true;
        queue.push(n);
      }
    try {
      for (let i = 0; i < maxPasses; i++) if (!update(1e9)) break;
    } finally {
      sync = false;
    }
  }

  /** the ground changed within `ang` radians of `dir` (a new crater): rebuild the patches that cover it */
  function invalidate(dir, ang) {
    const walk = n => {
      if (Math.acos(clamp(n.dir.dot(dir), -1, 1)) > ang + (n.level ? (n.width * 0.75) / R : 1.0)) return;
      if (n.mesh && !n.dirty) {
        n.dirty = true;
        n.prio = _a.subVectors(n.center, eye).length() / n.width;
        if (!n.queued) {
          n.queued = true;
          queue.push(n);
        }
      }
      if (n.children) n.children.forEach(walk);
    };
    roots.forEach(walk);
  }
  /* a hole clean through the planet: the terrain is opened at both ends (see uTun) and a tube of rock joins them */
  const tubes = new THREE.Group();
  group.add(tubes);
  const tubeMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uSun: U.uSun,
      uTime: U.uTime,
      uHeat: { value: 1 },
      uPurple: { value: 0 },
      uReach: { value: 1e9 },
      uAx: { value: new V3() },
      tGround: { value: null },
      tNz,
    },
    vertexShader:
      LOG_PARS_V +
      `varying vec3 vPl, vN; void main(){ vPl=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `
uniform vec3 uSun;
uniform vec3 uAx;
uniform float uTime, uHeat, uPurple, uReach;
uniform highp sampler2DArray tGround;
varying vec3 vPl, vN;
` +
      NOISE_GLSL +
      `
void main(){ float ahead=uReach-dot(vPl,uAx); if(ahead<0.0) discard; ` +
      LOG_F +
      ` float depth=1.0-length(vPl)/${R}.0; vec3 n=-normalize(vN)*(gl_FrontFacing?-1.0:1.0);
  vec3 w=pow(abs(normalize(vN)),vec3(4.0));
  w/=w.x+w.y+w.z;
  vec3 q=vPl/900.0;
  float tx=texture(tGround,vec3(q.yz,4.0)).a*w.x+texture(tGround,vec3(q.zx,4.0)).a*w.y+texture(tGround,vec3(q.xy,4.0)).a*w.z;
  float wob=vno(vPl*0.0016)*9.0+vno(vPl*0.005)*4.0, band=0.5+0.5*sin(depth*${R}.0*0.006+wob+tx*4.0);
  vec3 rock=mix(vec3(0.20,0.15,0.11),vec3(0.075,0.062,0.058),band)*(0.5+1.1*tx);
  float molten=smoothstep(0.36,0.46,depth); rock=mix(rock,vec3(0.055,0.022,0.014),molten); // past the crust the walls are melt
  vec3 col=rock*(max(dot(n,uSun),0.0)*1.6+0.2);
  {
    float m1=vno(vPl*0.0022+uTime*0.12), m2=1.0-abs(vno(vPl*0.006+m1*3.0-uTime*0.1)*2.0-1.0), mh=clamp(0.2+0.6*m1+0.6*m2*m2-0.3*tx,0.0,1.2);
    col+=mix(vec3(0.55,0.05,0.005),vec3(2.8,1.0,0.14),mh*mh)*molten;
  }
  col+=vec3(2.6,0.5,5.2)*uPurple*(exp(-ahead/500.0)*step(uReach,1e8)*2.0+0.35*smoothstep(0.35,0.75,vno(vPl*0.008+uTime*0.4)));   // the drill's own glow, brightest where it is cutting
  col+=mix(vec3(1.6,0.42,0.06),vec3(1.1,0.22,1.7),clamp(uPurple*1.5,0.0,1.0))*uHeat*(0.05+0.6*smoothstep(0.45,0.8,vno(vPl*0.006+vec3(0.0,0.0,uTime*0.15))))*(0.3+0.7*tx);   // fresh walls glow, in flowing streaks
  gl_FragColor=vec4(col,1.0); }`,
  });
  /* the tube's own shape: a rough, broken wall, from ground to ground (or to the core), built round the line it was
     cut along */
  const AROUND = 56,
    ALONG = 44,
    _q0 = new V3(),
    _p0 = new V3();
  function shape(m) {
    const c = m.userData.c,
      ax = new V3(c.x, c.y, c.z),
      o = new V3(c.ox || 0, c.oy || 0, c.oz || 0),
      e1 = new V3(ax.y, -ax.x, 0.1).cross(ax).normalize(),
      e2 = new V3().crossVectors(ax, e1),
      pos = m.geometry.attributes.position.array,
      core = c.core || 0;
    /* where the wall meets the ground: walk in along it from outside until the point is under the surface, then close
       in on the spot */
    const under = (q, s) => {
      _p0.copy(q).addScaledVector(ax, s);
      const l = _p0.length();
      _p0.divideScalar(l);
      return l <= R + clamp(heightAt(_p0.x, _p0.y, _p0.z, c.rho * 0.1), -R * 0.97, 80);
    };
    const end = (q, sign) => {
      const top = Math.sqrt(Math.max(1, (R + 60) ** 2 - q.lengthSq())),
        ST = 26;
      let a = top,
        b = 0;
      for (let i = 1; i <= ST; i++) {
        const s = top * (1 - i / ST);
        if (under(q, sign * s)) {
          b = s;
          break;
        }
        a = s;
      }
      for (let i = 0; i < 7; i++) {
        const m = (a + b) / 2;
        if (under(q, sign * m)) b = m;
        else a = m;
      }
      return sign * Math.max(1, b - (c.drill ? 0 : c.rho * 0.05));
    };
    for (let a = 0; a <= AROUND; a++) {
      const th = (a / AROUND) * Math.PI * 2,
        C = Math.cos(th),
        S = Math.sin(th);
      _q0
        .copy(o)
        .addScaledVector(e1, C * c.rho)
        .addScaledVector(e2, S * c.rho);
      const s0 = end(_q0, -1),
        s1 = core ? -Math.sqrt(Math.max(0, core * core - _q0.lengthSq())) + 30 : end(_q0, 1);
      for (let b = 0; b <= ALONG; b++) {
        const s = s0 + ((s1 - s0) * b) / ALONG,
          f = 2.1 / c.rho;
        _p0.copy(_q0).addScaledVector(ax, s);
        const n = vnoise(_p0.x * f + 5, _p0.y * f, _p0.z * f) * 0.7 + vnoise(_p0.x * f * 2.7, _p0.y * f * 2.7 + 9, _p0.z * f * 2.7) * 0.3,
          g = c.rho * 0.42 * n;
        _p0.addScaledVector(e1, C * g).addScaledVector(e2, S * g);
        const k = (a * (ALONG + 1) + b) * 3;
        pos[k] = _p0.x;
        pos[k + 1] = _p0.y;
        pos[k + 2] = _p0.z;
      }
    }
    m.geometry.attributes.position.needsUpdate = true;
    m.geometry.computeVertexNormals();
    c.ver = Deform.version;
  }
  let nextTun = 0,
    checkT = 0;
  const slots = new Array(NT).fill(null);
  function addTunnel(c) {
    const i = nextTun++ % NT;
    if (slots[i]) {
      const old = slots[i];
      Deform.tunnels = Deform.tunnels.filter(q => q !== old.userData.c);
      [old, old.userData.cap].forEach(q => {
        if (q) {
          tubes.remove(q);
          q.geometry.dispose();
        }
      });
    } // the oldest hole closes to make room
    const idx = [];
    for (let a = 0; a < AROUND; a++)
      for (let b = 0; b < ALONG; b++) {
        const p = a * (ALONG + 1) + b,
          q = p + ALONG + 1;
        idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((AROUND + 1) * (ALONG + 1) * 3), 3));
    g.setIndex(idx);
    const mat = tubeMat.clone();
    Object.assign(mat.uniforms, { uSun: U.uSun, uTime: U.uTime, tGround: U.tGround, tNz });
    mat.uniforms.uAx.value.set(c.x, c.y, c.z);
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.userData.c = c;
    slots[i] = m;
    tubes.add(m);
    shape(m);
    U.uTun.value[i].set(c.x, c.y, c.z, c.rho);
    U.uTunO.value[i].set(c.ox || 0, c.oy || 0, c.oz || 0, c.drill ? c.s1 : 1e9);
    c.slot = i;
    if (c.drill) return m;
    const d = new V3(c.x, c.y, c.z);
    Deform.add(d.clone().negate(), c.rho * 1.5, c.rho * 0.5, c.t0); // the far mouth breaks out in a crater
    invalidate(d, (c.r * 2.7) / R);
    invalidate(d.negate(), (c.rho * 4) / R);
    return m;
  }
  /** a patch of the core, seen at the bottom of a shaft that stops there. mat: the core's own material (core.js) */
  function capTunnel(m, mat) {
    const c = m.userData.c,
      ax = new V3(c.x, c.y, c.z),
      o = new V3(c.ox, c.oy, c.oz),
      e1 = new V3(ax.y, -ax.x, 0.1).cross(ax).normalize(),
      e2 = new V3().crossVectors(ax, e1),
      pos = [],
      idx = [],
      K = 14,
      A = 40;
    for (let r = 0; r <= K; r++)
      for (let a = 0; a <= A; a++) {
        const w = (r / K) * c.rho * 1.6,
          th = (a / A) * 6.2832;
        _q0
          .copy(o)
          .addScaledVector(e1, Math.cos(th) * w)
          .addScaledVector(e2, Math.sin(th) * w);
        const l = _q0.length();
        if (l > c.core * 0.999) _q0.multiplyScalar((c.core * 0.999) / l);
        _q0.addScaledVector(ax, -Math.sqrt(Math.max(0, c.core * c.core - _q0.lengthSq())));
        pos.push(_q0.x / c.core, _q0.y / c.core, _q0.z / c.core);
      }
    for (let r = 0; r < K; r++)
      for (let a = 0; a < A; a++) {
        const p = r * (A + 1) + a,
          q = p + A + 1;
        idx.push(p, p + 1, q, q, p + 1, q + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.slice(), 3));
    g.setIndex(idx);
    const cap = new THREE.Mesh(g, mat);
    cap.scale.setScalar(c.core);
    cap.frustumCulled = false;
    m.userData.cap = cap;
    tubes.add(cap);
  }
  /** how far along its line a shaft has got so far (while it is being drilled) */
  function reachTunnel(m, s) {
    const c = m.userData.c;
    if (slots[c.slot] !== m) return;
    U.uTunO.value[c.slot].w = s;
    m.material.uniforms.uReach.value = s;
    if (m.userData.cap) m.userData.cap.visible = s >= c.s1;
  }
  /** set which craters glow (called every frame by the game) */
  /* where the cold beam has been: patches of ice, which last a while and then shrink away */
  const ice = [];
  function iceAt(dir, ang) {
    const near = ice.find(o => o.d.dot(dir) > Math.cos(o.a * 0.55));
    if (near) {
      near.a = Math.max(near.a, Math.min(near.a + ang * 0.06, ang * 1.5));
      near.d.lerp(dir, 0.05).normalize();
      near.t = 0;
      return;
    }
    if (ice.length >= NICE) ice.shift();
    ice.push({ d: dir.clone(), a: ang * 0.35, t: 0 });
  }
  function thaw(dt) {
    if (!ice.length && !U.uIceN.value) return;
    for (let i = ice.length - 1; i >= 0; i--) {
      const o = ice[i];
      o.t += dt;
      if (o.t > 40) o.a -= dt * 0.006;
      if (o.a < 0.01) ice.splice(i, 1);
    }
    ice.forEach((o, i) => U.uIce.value[i].set(o.d.x, o.d.y, o.d.z, o.a));
    U.uIceN.value = ice.length;
  }
  function setHeat(craters, now) {
    tubes.position.copy(eye).negate();
    for (const m of slots)
      if (m) {
        const c = m.userData.c,
          u = m.material.uniforms;
        u.uHeat.value = Math.max(0.2, Deform.heat(c, now), state.phase === 'alive' ? 0 : 1.8);
        u.uPurple.value = c.drill ? Math.exp(-(now - c.t0) / 5) : 0;
      }
    if (now - checkT > 0.12 || now < checkT) {
      checkT = now;
      const m = slots.find(m => m && m.userData.c.ver !== Deform.version);
      if (m) shape(m);
    } // the ground at a mouth has moved: the tube follows it
    const hot = craters
      .map(c => ({ c, h: Deform.heat(c, now) }))
      .filter(o => o.h > 0.004)
      .sort((p, q) => q.h * q.c.r - p.h * p.c.r)
      .slice(0, NCR);
    for (let i = 0; i < NCR; i++) {
      const o = hot[i];
      if (o) {
        U.uCr.value[i].set(o.c.x, o.c.y, o.c.z, o.c.a);
        U.uCrH.value[i].x = o.h;
      } else U.uCrH.value[i].x = 0;
    }
  }
  /** put the planet back as it was */
  /** let a shaft close behind the drill */
  function closeTunnel(m) {
    const c = m.userData.c;
    if (slots[c.slot] !== m) return;
    slots[c.slot] = null;
    Deform.tunnels = Deform.tunnels.filter(q => q !== c);
    for (const q of [m, m.userData.cap])
      if (q) {
        tubes.remove(q);
        q.geometry.dispose();
      }
    U.uTun.value[c.slot].set(0, 0, 0, 0);
    U.uTunO.value[c.slot].set(0, 0, 0, 1e9);
  }
  function restore() {
    U.uScar.value = 0;
    if (B.Gas) B.Gas.clear();
    Fire.reset();
    B.Waves.clear();
    B.Lava.clear();
    B.Sea.clear();
    Deform.clear();
    tubes.children.forEach(m => m.geometry.dispose());
    tubes.clear();
    slots.fill(null);
    nextTun = 0;
    U.uTun.value.forEach(v => v.set(0, 0, 0, 0));
    U.uTunO.value.forEach(v => v.set(0, 0, 0, 1e9));
    resetScars();
    roots.forEach(r => r.dispose());
    queue = [];
    roots = FACES.map((_, f) => new Node(f, 0, -1, -1, null));
    roots.forEach(r => r.build());
    setHeat([], 0);
  }

  /* ---------- damage ---------- */
  /** molten (blue channel): this is a fissure, open to the melt below */
  function scarAt(dir, radiusKm, heat = 1, scorch = 1, molten = 0) {
    if (cfg.gas && state.phase !== 'cracking') return; // cloud does not char
    const u = (Math.atan2(dir.y, dir.x) / (2 * Math.PI) + 0.5) * scar.width,
      v = (0.5 - Math.asin(clamp(dir.z, -1, 1)) / Math.PI) * scar.height;
    const ry = (radiusKm / (Math.PI * R)) * scar.height,
      rx = ry / Math.max(0.15, Math.sqrt(1 - dir.z * dir.z));
    U.uScar.value = 1;
    scarCtx.globalCompositeOperation = 'lighter';
    for (const dx of [-scar.width, 0, scar.width]) {
      scarCtx.save();
      scarCtx.translate(u + dx, v);
      scarCtx.scale(rx / ry, 1);
      const g = scarCtx.createRadialGradient(0, 0, 0, 0, 0, ry);
      g.addColorStop(0, `rgba(${(255 * heat) | 0},${(255 * scorch) | 0},${(255 * molten) | 0},1)`);
      g.addColorStop(0.6, `rgba(${(200 * heat) | 0},${(220 * scorch) | 0},${(190 * molten) | 0},0.6)`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      scarCtx.fillStyle = g;
      scarCtx.beginPath();
      scarCtx.arc(0, 0, ry, 0, 7);
      scarCtx.fill();
      scarCtx.restore();
    }
    U.tScar.value.needsUpdate = true;
    hot = 200;
  }
  let coolAcc = 0,
    // hot: cooling steps still to do. The fade stops by itself once the numbers stop changing (about 90 s after the
    // last scar), and a map with nothing left to cool is not painted and sent to the graphics card twice a second
    hot = 0;
  function coolScars(dt) {
    // heat (red) fades, scorch (green) stays
    coolAcc += dt;
    if (coolAcc < 0.5) return;
    coolAcc = 0;
    if (hot <= 0) return;
    hot--;
    scarCtx.globalCompositeOperation = 'multiply';
    scarCtx.fillStyle = 'rgb(232,255,246)';
    scarCtx.fillRect(0, 0, scar.width, scar.height);
    U.tScar.value.needsUpdate = true;
  }
  function resetScars() {
    scarCtx.globalCompositeOperation = 'source-over';
    scarCtx.fillStyle = '#000';
    scarCtx.fillRect(0, 0, scar.width, scar.height);
    U.tScar.value.needsUpdate = true;
    hot = 0;
  }

  /** the maps of a world without seas (cfg.maps; the Moon's if there are none given); the ground and rock atlases are
      the Earth's (cfg.share) */
  async function initMoon(onProgress, renderer) {
    if (cfg.gas) {
      let t = null;
      if (!cfg.maps.painted) {
        t = await loadTex(cfg.maps.color);
        t.wrapS = THREE.RepeatWrapping;
        t.anisotropy = 8;
        await feed(renderer, t);
        t = await squashSoon(renderer, t, cfg.maps.key, nextFrame);
      }
      const black = new THREE.DataTexture(new Uint8Array(4), 1, 1);
      black.needsUpdate = true;
      U.tDay.value = t || B.paint(renderer).day;
      U.tNight.value = U.tWater.value = U.tCity.value = U.tCloudMap.value = black;
      U.tGround.value = cfg.share().U.tGround.value;
      setMap(new Uint8Array(2), 1, 1);
      if (cfg.rings) await makeRings();
      resetScars();
      Fire.init(() => true);
      roots = FACES.map((_, f) => new Node(f, 0, -1, -1, null));
      roots.forEach(r => r.build());
      onProgress();
      return;
    }
    const M = cfg.maps || { color: 'assets/moon_color.webp', elev: 'assets/moon_elev.png', key: 'moon' };
    const P = M.painted ? B.paint(renderer) : null,
      [day0, im] = P ? [P.day, null] : await Promise.all([loadTex(M.color), heights(M.elev)]);
    let day = day0;
    day.wrapS = THREE.RepeatWrapping;
    day.anisotropy = 8;
    if (!P) {
      await feed(renderer, day);
      day = await squashSoon(renderer, day, M.key, nextFrame);
    }
    const black = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    black.needsUpdate = true;
    U.tDay.value = day;
    U.tNight.value = U.tWater.value = U.tCity.value = black;
    if (M.glow)
      loadTex(M.glow)
        .then(t => {
          t.wrapS = THREE.RepeatWrapping;
          U.tNight.value = t;
          U.uSeam.value = 1;
        })
        .catch(() => {});
    U.tCloudMap.value = cfg.share().U.tCloudMap.value;
    U.tGround.value = cfg.share().U.tGround.value;
    if (cfg.air && cfg.air.shell) {
      const c = await loadTex(cfg.air.shell.map);
      c.wrapS = THREE.RepeatWrapping;
      cfg.air.shell.tex = await feed(renderer, c);
    }
    if (P) setMap(P.elev, P.w, P.h);
    else setMap(im.E, im.w, im.h);
    resetScars();
    Fire.init(() => true);
    roots = FACES.map((_, f) => new Node(f, 0, -1, -1, null));
    roots.forEach(r => r.build());
    onProgress();
  }
  /* rings: a flat sheet round the equator, lit through and through, dark where the planet's shadow falls. Close up it
     breaks into grains */
  let extra = null;
  const eyeL = new V3(); // the camera, in units of the world as it was born: the rings stay as they are when it is peeled
  async function makeRings() {
    const r = cfg.rings,
      t = await new THREE.TextureLoader().loadAsync(r.map);
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    U.tRing.value = t;
    const g = new THREE.RingGeometry(r.r0 * R, r.r1 * R, 180, 12);
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { tRing: U.tRing, uSun: U.uSun, uEyeL: { value: eyeL }, tNz, uLpP: Lamp.U.uLpP, uLpC: Lamp.U.uLpC },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader:
          LOG_PARS_V +
          `varying vec3 vP, vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; ` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          NOISE_GLSL +
          `uniform sampler2D tRing; uniform vec3 uSun, uEyeL; uniform vec4 uLpP[3]; uniform vec3 uLpC[3]; varying vec3 vP, vW; void main(){ ` +
          LOG_F +
          `
 float r=length(vP.xy)/${R}.0, x=(r-${r.r0.toFixed(4)})/${(r.r1 - r.r0).toFixed(4)};
 vec4 c=texture2D(tRing,vec2(x,0.5));
 float d=length(vP-uEyeL);
 c.a*=smoothstep(1.2,9.0,d);
 float fine=1.0-smoothstep(300.0,6000.0,d);
 if(fine>0.0) c.a*=mix(1.0,0.45+1.1*vno(vec3(r*9000.0,0.0,0.0))*(0.88+0.24*vno(vec3(vP.xy*0.09,2.0))),fine);
      vec3 p=vP/${R}.0;
      float b=dot(p,uSun), sh=b<0.0 ? smoothstep(0.985,1.01,length(p-uSun*b)) : 1.0;
      float same=step(0.0,uEyeL.z*uSun.z), mu=dot(normalize(vP-uEyeL),uSun);
      vec3 k=pow(c.rgb*1.5,vec3(1.6));
      gl_FragColor=vec4(k*(same>0.5 ? 1.15 : 0.55+0.5*(1.0-c.a))*(1.0+0.9*pow(max(mu,0.0),8.0))*(sh*0.985+0.015),clamp(c.a,0.0,1.0)*(1.0-0.0*sh));
      if(uLpC[2].b>0.0){
        vec3 q=uLpP[2].xyz-vW;
        vec3 F=uLpC[2]/(dot(q,q)+uLpP[2].w);
        gl_FragColor.rgb+=k*F/max(1.0,max(F.r,F.b)/1.6)*0.9;
      }
      }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 4;
    extra = new THREE.Group();
    extra.add(m);
    m.onBeforeRender = () => {};
    extra.userData.place = () => {
      m.position.copy(worldEye).negate();
      const g = B.s0 / B.s;
      m.scale.setScalar(g);
      eyeL.copy(worldEye).divideScalar(g);
    };
  }
  async function init(onProgress, renderer) {
    if (cfg.airless) return initMoon(onProgress, renderer);
    const L = new THREE.TextureLoader(),
      tex = async (url, srgb) => {
        const t = await L.loadAsync(url);
        t.wrapS = THREE.RepeatWrapping;
        t.anisotropy = 8;
        onProgress();
        return t;
      };
    tex('assets/nyc.jpg').then(t => {
      t.wrapS = THREE.ClampToEdgeWrapping;
      U.tCity.value = squash(renderer, t, 'city');
    });
    const [day, night, water, cloud, elevIm, groundIm, kitIm] = await Promise.all([
      tex('assets/earth_day.jpg'),
      tex('assets/earth_night.webp'),
      tex('assets/earth_water.webp'),
      tex('assets/earth_clouds.webp'),
      loadImage('assets/earth_elev.png').then(i => (onProgress(), i)),
      loadImage('assets/ground.webp').then(i => (onProgress(), i)),
      loadImage('assets/matkit.webp').then(i => (onProgress(), i)),
    ]);
    cloud.generateMipmaps = false;
    cloud.minFilter = THREE.LinearFilter;
    const sky = squash(renderer, cloud, 'clouds');
    U.tDay.value = squash(renderer, day, 'day');
    U.tNight.value = squash(renderer, night, 'night');
    U.tWater.value = squash(renderer, water, 'water');
    U.tCloudMap.value = sky;
    {
      const px = imagePixels(elevIm),
        e = new Uint8Array(elevIm.naturalWidth * elevIm.naturalHeight);
      for (let i = 0; i < e.length; i++) e[i] = px[i * 4];
      setMap(e, elevIm.naturalWidth, elevIm.naturalHeight);
    }
    loadImage('assets/earth_bath.png')
      .then(im => {
        const px = imagePixels(im),
          b = new Uint8Array(im.naturalWidth * im.naturalHeight);
        for (let i = 0; i < b.length; i++) b[i] = px[i * 4];
        H.setBed(b, im.naturalWidth, im.naturalHeight);
        Jobs.seabed(b, im.naturalWidth, im.naturalHeight);
      })
      .catch(() => {}); // the sea floor, for where the sea is gone. Without it the bed is flat, as before
    const gs = groundIm.naturalWidth,
      gp = imagePixels(groundIm),
      kp = imagePixels(kitIm), // the Material Manager's follow the game's own (materials.js)
      all = new Uint8Array(gp.length + kp.length);
    all.set(gp);
    all.set(kp, gp.length);
    const ga = new THREE.DataArrayTexture(all, gs, gs, all.length / (gs * gs * 4));
    ga.format = THREE.RGBAFormat;
    ga.wrapS = ga.wrapT = THREE.RepeatWrapping;
    ga.minFilter = THREE.LinearMipmapLinearFilter;
    ga.magFilter = THREE.LinearFilter;
    ga.generateMipmaps = true;
    ga.anisotropy = 4;
    ga.needsUpdate = true;
    U.tGround.value = ga;
    resetScars();
    Fire.init((x, y, z) => elevAt(x, y, z) > 0.003);
    roots = FACES.map((_, f) => new Node(f, 0, -1, -1, null));
    roots.forEach(r => r.build());
    return { cloud: sky };
  }
  /** water over the ground, up to this height (own units): every patch is remade, the nearest first */
  let seaAt = -1e4;
  function setSea(v) {
    seaAt = v;
    H.setSea(v);
    Jobs.sea(v);
    invalidate(worldEye.clone().normalize(), 4);
  }
  /** new maps for the same body (exo.js). Rebuild it afterwards */
  function remake(renderer) {
    const P = B.paint(renderer);
    U.tDay.value = P.day;
    if (!cfg.gas) {
      setMap(P.elev, P.w, P.h);
      api.levels = null;
    }
  }
  const api = {
    iceAt,
    thaw,
    noIce: () => (ice.length = 0),
    remake,
    setSea,
    get sea() {
      return seaAt;
    },
    natural: H.natural,
    init,
    ready,
    get extra() {
      return extra;
    },
    Jobs,
    bed: H.bed,
    sampleGround,
    isSea,
    heightAt,
    setSurface,
    groundAt,
    altitude,
    U,
    quick,
    slim,
    get pristine() {
      return pristine;
    },
    material,
    GROUND_GLSL,
    group,
    stats,
    update,
    settle,
    invalidate,
    addTunnel,
    capTunnel,
    reachTunnel,
    closeTunnel,
    setHeat,
    blackout,
    lamps,
    restore,
    scarAt,
    coolScars,
    resetScars,
  };
  return api;
}
