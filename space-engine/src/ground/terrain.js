// The ground of a world (makeTerrain; worlds.js makes the Earth and the Moon from it): a cube-sphere quadtree of
// terrain patches that refines as the camera gets closer.
// Heights come from a NASA elevation map plus fractal detail; colour from NASA Blue Marble imagery,
// with close-up ground materials made in the parallax texture tool.
import { Budget } from '../engine/budget.js';
import { NYC_WATER } from './nycwater.js';
import { groundShaders, NCR, NT, NICE } from './terrain_shader.js';
import * as THREE from 'three';
import { tRock } from './pom.js';
import { Atlas, begin as beginAtlas, also, COVER } from './atlas.js';
import { setOf, numbers } from '../engine/materials.js';
import { W } from '../air/weather.js';
import { makeHeight, patchIndex, FACES, SEG } from './height.js';
import { makeFields, fieldUniforms, setCard } from './fields.js';
import { makeJobs } from './groundjobs.js';
import { lookOf } from './landlook.js';
import { makeLandShade, uniforms as shadeUniforms } from './landshade.js';
import { makeLandCache, painter, uniforms as keptUniforms, Tiles } from './landcache.js';
import { readRivers } from './rivers.js';
import { squashSoon } from '../engine/squash.js';
import { heights, feed, nextFrame } from '../engine/maps.js';
import { NOISE_GLSL, tNz } from '../engine/noise.js';
import * as Switch from '../engine/settings.js';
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
  twin,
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
    { elevAt, sampleGround, isSea, vnoise } = H,
    /** the ground as it is: the planet's own, and what small craft have done to it (fields.js) */
    heightAt = (x, y, z, cell) => H.heightAt(x, y, z, cell) + (Fields && Fields.list.length ? Fields.moved(x, y, z) : 0),
    Jobs = makeJobs(B);
  /** is it water you see there? isSea goes by the height map, which has low coasts and all of New York at 0 like the
      sea. This goes by the pictures: the photo of New York, and the map of the world's water */
  let wet = null,
    seas = null, // { px, w, h }
    lands = null; // the same for the colour of the land
  /** what colour the land is there, linear, or null */
  const landAt = d => {
    if (!lands || d.dot(U.uCityAt.value) > 0.9998) return null;
    const i = Math.min(511, ((Math.atan2(d.y, d.x) / (2 * Math.PI) + 0.5) * 512) | 0),
      j = Math.min(255, ((0.5 - Math.asin(clamp(d.z, -1, 1)) / Math.PI) * 256) | 0),
      k = (j * 512 + i) * 4;
    return [0, 1, 2].map(q => Math.pow(lands[k + q] / 255, 2.2));
  };
  const isWater = d => {
    if (!isSea(d)) return false;
    if (H.land.on) return true; // it goes by the true shore

    if (d.dot(U.uCityAt.value) > 0.9998) {
      const c = U.uCity.value,
        x = (((Math.atan2(d.y, d.x) - c.x) / c.y) * 0.5 + 0.5) * 256,
        y = (0.5 - ((0.5 * Math.log((1 + d.z) / (1 - d.z)) - c.z) / c.w) * 0.5) * 256;
      if (x >= 0 && x < 256 && y >= 0 && y < 256) {
        wet ||= Uint8Array.from(atob(NYC_WATER), q => q.charCodeAt(0));
        const i = (y | 0) * 256 + (x | 0);
        return !!((wet[i >> 3] >> (7 - (i & 7))) & 1);
      }
    }
    if (!seas) return true;
    const i = Math.min(seas.w - 1, ((Math.atan2(d.y, d.x) / (2 * Math.PI) + 0.5) * seas.w) | 0),
      j = Math.min(seas.h - 1, ((0.5 - Math.asin(clamp(d.z, -1, 1)) / Math.PI) * seas.h) | 0);
    return seas.px[j * seas.w + i] > 110;
  };
  let Fields = null;
  let E = null; // the height map, once it is loaded
  function setMap(e, w, h, fine = false) {
    E = e;
    H.setMap(e, w, h, fine);
    if (cfg.relief && cfg.relief.tall) Deform.shape = H.outline();
    Jobs.map({ airless: cfg.airless, s: B.s, relief: cfg.relief }, H.map);
  }
  const _g = new V3();
  let surface = null; // set while live map tiles are showing: the ground comes from them instead
  function setSurface(fn) {
    surface = fn;
  }
  let sub = false; // the ship is under the sea: it is the floor that counts
  function groundAt(dir) {
    if (sub) return H.floorAt(dir.x, dir.y, dir.z, 0.008) + (Fields && Fields.list.length ? Fields.moved(dir.x, dir.y, dir.z) : 0);
    return surface ? surface(dir) : heightAt(dir.x, dir.y, dir.z, 0.008) + (B.Gas && B.Gas.busy ? B.Gas.heightAt(dir.x, dir.y, dir.z) : 0);
  }
  /** height of point p (world) above the terrain */
  function altitude(p) {
    const r = p.length(),
      wall = r < R + 60 ? Deform.inTunnel(p) : -1;
    room = 1e9;
    if (wall >= 0) return wall;
    _g.copy(p).divideScalar(r);
    const h = r - R,
      n = h < 60 && !sub && !surface ? sheets(_g) : 0;
    if (!n) return h - groundAt(_g);
    if (n < 3 || h > (sheet[1] + sheet[2]) / 2) return h - sheet[n < 3 ? 0 : 2];
    room = sheet[1] - h; // a roof over it
    return h - sheet[0];
  }
  /** how far the last point altitude() was asked about is below a roof of rock, km. 1e9: open sky */
  let room = 1e9;
  const sheet = [0, 0, 0],
    _sg = { h: 0, cut: 0, burn: 0 },
    MANY = 28;
  /** the ground over and under a place, where walls hang over (deform.js: undercut): how high its floor is, the roof of
      the hollow, and the ground on top. Gives how many there are: 1 or 3, or 0 where nothing has been moved */
  function sheets(d) {
    let c = null;
    for (const q of Deform.grid[Deform.cellOf(d.x, d.y, d.z)])
      if (q.lean && q.r > 12 && !q.sea && (!c || q.depth > c.depth) && Math.hypot(d.x - q.x, d.y - q.y, d.z - q.z) < q.a * 1.9) c = q;
    if (!c) return 0;
    const ax = d.x - c.x,
      ay = d.y - c.y,
      az = d.z - c.z,
      l = Math.sqrt(ax * ax + ay * ay + az * az),
      most = Math.min(l, c.lean * c.a);
    if (l < 1e-9) return 0;
    let n = 0,
      was = 0,
      hw = 0,
      any = false;
    // along the line from the middle of the hole: where does ground that was born further in stand now?
    for (let i = 0; i <= MANY; i++) {
      const s = -most * (1 - i / MANY), // measured from d, radii of the world
        x = d.x + (ax / l) * s,
        y = d.y + (ay / l) * s,
        z = d.z + (az / l) * s,
        il = 1 / Math.sqrt(x * x + y * y + z * z),
        g = H.sampleGround(x * il, y * il, z * il, 0.008, _sg),
        at = s + (g.lx * ax + g.ly * ay + g.lz * az) / (l * R),
        h = Math.max(g.h, g.wet ? 0 : -1e9);
      if (g.lx || g.ly || g.lz) any = true;
      if (i && was < 0 !== at < 0 && n < 3) sheet[n++] = hw + ((h - hw) * was) / (was - at || 1);
      was = at;
      hw = h;
    }
    if (!any) return 0;
    if (n === 2) n = 1;
    if (!n) {
      sheet[0] = hw;
      n = 1;
    }
    return n;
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
    ...fieldUniforms(B),
    tNight: { value: null },
    tRing: { value: null },
    uKind: { value: new THREE.Vector4(cfg.airless ? 1 : 0, cfg.dusty ? 1 : 0, cfg.hazy ? 1 : 0, 0) },
    uFill: { value: cfg.small ? new V3(0.13, 0.17, 0.23) : new V3(0.01, 0.012, 0.016) },
    uRing: { value: cfg.rings ? new V3(cfg.rings.r0, cfg.rings.r1, 1) : new V3(1, 2, 0) },
    tWater: { value: null },
    tCloudMap: { value: null },
    uCell: { value: 1e3 }, // how far apart this patch's corners are, km
    ...W,
    ...numbers(setOf(cfg)),
    ...lookOf(B.name, cfg.s),
    tGround: Atlas,
    tRock,
    tScar: { value: new THREE.CanvasTexture(scar) },
    tCity: { value: null },
    uSeam: { value: 0 },
    uLand: { value: 0 }, // 1: the terrain generator is at work (landform.js)
    uSub: { value: 0 }, // 1: the camera is under the sea
    uSeaNear: { value: 0 }, // 0..1: how much of the sea is drawn by surf.js. The ground under it is then lowered to its true floor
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
      value: !Switch.PHOTO
        ? new V3()
        : new V3(Math.cos(-1.29084483) / Math.cosh(0.77926224), Math.sin(-1.29084483) / Math.cosh(0.77926224), Math.tanh(0.77926224)),
    }, // the same middle, as a direction
    uSun: { value: B.sun },
    ...B.light,
    uMoon: { value: MOONWARD },
    uTurn: { value: TURN },
    uTe: { value: new THREE.Vector4(-1e4, 0, 0, 0) },
    uOff: { value: new V3() },
    uEyeUp: { value: new V3() },
    ...shadeUniforms(),
    ...keptUniforms(),
    uSk: { value: V4() },
    uSu: { value: new V3() },
    uSv: { value: new V3() },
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
  if (!cfg.gas) Fields = makeFields(B, U, (x, y, z) => H.heightAt(x, y, z, 0.008), landAt);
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
        const q = twin(m);
        q.vertexShader = '#define CLEAN\n' + m.vertexShader;
        q.fragmentShader = '#define CLEAN\n' + m.fragmentShader;
        return q;
      });
  const untouched = () =>
    !Deform.list.length &&
    !(Fields && Fields.list.length) &&
    !Deform.tunnels.length &&
    !(B.cut || U.uScar.value || U.uFireOn.value || U.uCrack.value || U.uHeave.value || U.uFlat.value) &&
    !(U.uIceN.value || U.uLvN.value || U.uWvN.value || U.uBoN.value || U.uSeaOn.value || U.uPeel.value || U.uN1.value) &&
    !(U.uFrost.value.w || U.uBurnt.value.w || U.uBulge.value.w || U.uVac.value.x || U.uVac.value.y || (U.uGsN && U.uGsN.value)) &&
    U.uTe.value.x < -9000 &&
    U.uTe.value.y <= 0.001 &&
    U.uTe.value.z <= 0.001;
  /** nothing is going on that only the painted sea can show (surf.js) */
  const calmSea = () =>
    !(
      B.cut ||
      Deform.tunnels.length ||
      Deform.melted ||
      U.uCrack.value ||
      U.uHeave.value ||
      U.uFlat.value ||
      U.uIceN.value ||
      U.uWvN.value
    ) &&
    !(U.uFrost.value.w || U.uBurnt.value.w || U.uBulge.value.w || U.uVac.value.x || U.uVac.value.y) &&
    U.uTe.value.x < -9000 &&
    U.uTe.value.y <= 0.001 &&
    state.phase === 'alive';
  let pristine = false,
    took = 0; // patches that have come in, ever

  /* ---------- patches ---------- */
  const group = new THREE.Group();
  group.scale.setScalar(B.s);
  const _a = new V3(),
    _lw = new V3(),
    // every patch has the same triangles, so they share the lists: with all its points, every 2nd, 4th and 8th
    lists = [1, 2, 4, 8].map(s => new THREE.BufferAttribute(patchIndex(s), 1)),
    index = lists[0];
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
      this.tile = this.tile2 = -1; // the pictures of its normals and heights (landcache.js)
      this.off = null;
      this.morph = 0;
      this.step = 0;
      this.hills = 0; // made fine only to show a small hole: its hills are no finer than those round it, or it would stand out as a square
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
        hills: this.hills,
        C: this.center.toArray(),
        dir: this.dir.toArray(),
      };
    }
    /** make it here and now */
    build() {
      this.job = 0;
      this.dirty = false;
      this.rev = Fire.meltRev;
      this.take(H.patch(this.order));
    }
    /** have the worker make it. Until it comes the old ground, or the coarser patch above it, stays in view */
    ask() {
      const job = (this.job = ++asked);
      this.rev = Fire.meltRev;
      if (this.mesh) stats.again++;
      else stats.fresh++;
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
      g.setIndex(index);
      Tiles.give(this.tile);
      Tiles.give(this.tile2);
      this.tile = this.tile2 = -1;
      if (pool.length < POOL) {
        g.free = tick;
        pool.push(g);
        return;
      }
      g.setIndex(null);
      g.dispose();
    } // the shared list must outlive it
    take(p) {
      const C = this.center,
        // its lists on the graphics card are used again, once no picture under way needs them
        old = pool.length && pool[0].free < tick - 3 ? pool.shift() : null,
        geo = old || new THREE.BufferGeometry(),
        put = (k, a, n) => {
          if (!old) return geo.setAttribute(k, new THREE.BufferAttribute(a, n));
          const q = geo.attributes[k];
          q.array = a;
          q.needsUpdate = true;
        };
      if (old) {
        stats.reused++;
        geo.clearGroups();
      }
      put('position', p.pos, 3);
      put('normal', p.nor, 3);
      put('uv', p.uv, 2);
      put('aH', p.aH, 1);
      put('aCut', p.aCut, 1);
      put('aBurn', p.aBurn, 1);
      if (B.Surf) put('aS', p.aS, 1);
      if (!cfg.gas) put('aMo', p.aMo, 1);
      if (!old) geo.setIndex(index);
      this.base = [0, SEG, (SEG + 1) * SEG, (SEG + 1) * (SEG + 1) - 1].map(
        k => Math.hypot(p.pos[k * 3] + C.x, p.pos[k * 3 + 1] + C.y, p.pos[k * 3 + 2] + C.z) - R,
      ); // how high its corners stand
      // how deep the ground is cut there
      this.open = Math.min(p.aCut[0], p.aCut[SEG], p.aCut[(SEG + 1) * SEG], p.aCut[(SEG + 1) * (SEG + 1) - 1]);
      this.sk = null;
      if (this.rev !== Fire.meltRev) this.sk = this.low();
      geo.boundingSphere = new THREE.Sphere(new V3(), p.far + (cfg.gas ? 2400 : 0)); // a giant's clouds heave (gasfx.js)
      this.hi = p.hi;
      took++;
      this.fresh = true;
      this.far = p.far;
      lowest = Math.min(lowest, p.lo);
      if (this.mesh) this.drop();
      this.step = this.morph = 0;
      this.off = null;
      if (p.tile && !cfg.gas && !Switch.MESH_FULL && !Switch.LANDCACHE_OFF && (this.tile = Tiles.take()) >= 0) {
        Tiles.put(this.tile, p.tile);
        this.off = p.off;
        if (p.deep && (this.tile2 = Tiles.take()) >= 0) Tiles.put(this.tile2, p.deep);
        else if (p.deep) this.off = p.off.map((v, k) => (p.wet[k] ? 1e9 : v));
      }
      if (this.mesh) {
        this.mesh.geometry = geo;
        this.water(p.sea, geo);
        return;
      } // rebuilt after the ground changed
      const m = (this.mesh = new THREE.Mesh(geo, material));
      m.matrixAutoUpdate = false;
      m.visible = false;
      const off = new V3(((C.x % P) + P) % P, ((C.y % P) + P) % P, ((C.z % P) + P) % P),
        up = C.clone(),
        at = this.dir,
        ga = U.uGa.value,
        gb = U.uGb.value;
      m.onBeforeRender = () => {
        U.uOff.value.copy(off);
        U.uGo.value.set(C.dot(ga) % 320, C.dot(gb) % 320); // every tile's size goes into 320 km, however turned (landlook.js)
        U.uEyeUp.value.copy(up);
        if (this.sk) {
          U.uSk.value.fromArray(this.sk);
          U.uSu.value.copy(this.su);
          U.uSv.value.copy(this.sv);
        } else U.uSk.value.set(0, 0, 0, 0);
        U.uCell.value = cfg.airless ? 1e3 : (this.width / SEG) * (1 << this.step);
        if (U.uTile) {
          Tiles.at(this.step || this.morph ? this.tile : -1, U.uTile.value);
          Tiles.at(this.step ? this.tile2 : -1, U.uTile2.value);
          U.uMo.value = this.morph;
        }
        U.uVoN.value = 0;
        if (U.uVo.value[0].w > 0)
          for (const o of U.uVo.value)
            if (o.w > 0 && Math.hypot(at.x - o.x, at.y - o.y, at.z - o.z) * R < o.w * 1.35 + this.width) U.uVoN.value = 1;
        if (U.uWnN.value) U.uWp.value.set(m.position.x, m.position.y, m.position.z, this.width / SEG);
        m.material.uniformsNeedUpdate = true;
      };
      group.add(m);
      this.water(p.sea, geo);
    }
    /** the sea near by lies on the same patch, as a surface of its own (surf.js) */
    water(kind, geo) {
      this.kind = B.Surf ? kind : 0;
      let s = this.mesh.children[0];
      if (!this.kind) {
        if (s) this.mesh.remove(s);
        return;
      }
      if (s) {
        s.geometry = geo;
        geo.addGroup(0, Infinity, 0);
        geo.addGroup(0, Infinity, 1);
        return;
      }
      s = new THREE.Mesh(geo, B.Surf.material);
      s.matrixAutoUpdate = false;
      s.renderOrder = -5; // before everything else that can be seen through
      s.visible = false;
      const C = this.center,
        off = new V3(((C.x % P) + P) % P, ((C.y % P) + P) % P, ((C.z % P) + P) % P),
        up = C.clone();
      geo.addGroup(0, Infinity, 0);
      geo.addGroup(0, Infinity, 1); // both sides of the surface, while the eye goes through it
      s.onBeforeRender = (r, sc, cam, g, mat) => {
        U.uOff.value.copy(off);
        U.uEyeUp.value.copy(up);
        B.Surf.patch(C, this.width / SEG);
        mat.uniformsNeedUpdate = true;
      };
      this.mesh.add(s);
    }
    /** how far its corners have come down since it was made: four numbers, or nothing */
    low() {
      if (cfg.gas || this.width > 160) return null;
      const s = this.size,
        cell = this.width / SEG;
      let any = false;
      const out = [0, 1, 2, 3].map(q => {
        this.point(this.a + (q & 1) * s, this.b + (q >> 1) * s, _lw);
        const d = H.topAt(_lw.x, _lw.y, _lw.z, cell, this.hills) - this.base[q];
        if (Math.abs(d) < 0.01) return 0;
        any = true;
        return d;
      });
      if (!any) return null;
      if (!this.su) this.sides();
      if (this.mesh) this.mesh.geometry.boundingSphere.radius = this.far + Math.max(...out.map(Math.abs));
      return out;
    }
    /** its two sides, so that a point's place on it can be read off them (they need not stand square to each other) */
    sides() {
      const s = this.size,
        p = [0, 1, 2, 3].map(q => this.point(this.a + (q & 1) * s, this.b + (q >> 1) * s, new V3()).multiplyScalar(this.center.length())),
        e = p[1].clone().sub(p[0]).add(p[3]).sub(p[2]).multiplyScalar(0.5),
        f = p[2].clone().sub(p[0]).add(p[3]).sub(p[1]).multiplyScalar(0.5),
        n = this.dir;
      this.su = new V3().crossVectors(f, n);
      this.su.divideScalar(this.su.dot(e));
      this.sv = new V3().crossVectors(e, n);
      this.sv.divideScalar(this.sv.dot(f));
    }
    dispose() {
      this.gone = true;
      stats.thrown++;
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
  /* Patches come and go all the time while you fly. The lists of one that went (seven on the graphics card, 57 KB) are
     kept and filled again for the next (v116) */
  const pool = [],
    POOL = MOBILE ? 96 : 200;
  let tick = 0;
  let roots = [],
    queue = [],
    asked = 0,
    sync = false;
  const done = [],
    AHEAD = 30; // done: patches back from the worker. AHEAD: how many it is given at a time
  // how the ground is doing: patches in view, waiting; and since the start: made, made again, thrown away, times asked
  // to
  const stats = { patches: 0, building: 0, fresh: 0, again: 0, reused: 0, sunk: 0, ahead: 0, late: 0, thrown: 0, calls: 0 };

  const lodEye = new V3(),
    tall = cfg.relief && cfg.relief.tall ? 20581 : 0; // the comet: a slab, not a ball. How far its tips stand out, in its own km
  let whole = true,
    lowest = 0; // the lowest ground made so far: a round world of that size hides whatever its horizon hides
  /** v95: is all of it below the horizon? By its own highest point, so nothing that could be seen is left out. (The
      rough test in visit decides what is worth splitting; about half of what passed it was never on the screen) */
  function sunk(n, ang, eyeLen) {
    const r = lowline;
    return ang - Math.asin(clamp(n.far / R, 0, 1)) > Math.acos(clamp(r / eyeLen, 0, 1)) + Math.acos(clamp(r / (R + n.hi), 0, 1));
  }
  /** a small hole in this patch that its mesh is too coarse to show, near enough to be seen? d: how far the patch is */
  function smallHole(n, d) {
    for (const c of Deform.small)
      if (
        n.width > c.r * 6 &&
        c.r > d * 0.007 &&
        Math.hypot(n.dir.x - c.x, n.dir.y - c.y, n.dir.z - c.z) < (n.width * 0.75) / R + c.a * 1.5
      )
        return true;
    return false;
  }
  /** the same for a hole dug by small craft (fields.js). These are true columns of earth, so the mesh goes on being
      split until it shows them, past the finest there is elsewhere */
  function smallDig(n, d) {
    for (const c of Fields.spots)
      if (
        n.width > c.r * 2.6 &&
        c.r > d * 0.006 &&
        Math.hypot(n.dir.x - c.x, n.dir.y - c.y, n.dir.z - c.z) < (n.width * 0.75) / R + c.a * 1.8
      )
        return true;
    return false;
  }
  // the same for every patch, worked out once a frame (update)
  let skyline = 0,
    lowline = 0;
  /* where the eye will be in about a second, if it flies on like this. Ground that will be near enough by then is made
     now, and what lies ahead comes before what lies behind (v116) */
  const front = new V3(),
    _was = new V3(1e9, 0, 0),
    _go = new V3(),
    LEAD = 1.2;
  let leading = false;
  const zoomed_ = () => zoomed > 1.3;
  function look(dt) {
    leading = false;
    if (dt > 0 && dt < 0.5) {
      _go.subVectors(eye, _was).divideScalar(dt);
      const v = _go.length(),
        alt = Math.max(0.05, eye.length() - R);
      // a jump of the camera is no flight; standing still needs no lead
      if (v > alt * 0.02 && v < 60 / B.s && B.inFlight && !Switch.LEAD_OFF) {
        front.copy(eye).addScaledVector(_go, Math.min(LEAD, (alt * 6 + 2) / v));
        leading = true;
      }
    }
    if (dt > 0) _was.copy(eye);
  }

  /* Fire eats the crust from under your feet in steps of 12 km, one for each of its cells (156 km across). Every patch
     within 500 km used to be made again each time, over 500 of them every two seconds, and gaps showed between those
     that were back and those that were not. Now each is let down by its four corners, all at the same moment, and only
     wide ones, and those still whole, are made again as well (v116) */
  let sinking = [];
  function touched(n, mark) {
    if (n.width > 320) return true;
    const k = n.width > 40 ? 2 : 1,
      s = n.size / k;
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= k; i++) {
        n.point(n.a + i * s, n.b + j * s, _lw);
        const u = Math.floor((Math.atan2(_lw.y, _lw.x) / (2 * Math.PI) + 0.5) * 256 - 0.5),
          v = Math.min(126, Math.max(0, Math.floor((Math.asin(clamp(_lw.z, -1, 1)) / Math.PI + 0.5) * 128 - 0.5))),
          a = (u + 256) & 255,
          b = (a + 1) & 255;
        if (mark[v * 256 + a] || mark[v * 256 + b] || mark[(v + 1) * 256 + a] || mark[(v + 1) * 256 + b]) return true;
      }
    return false;
  }
  const toSink = n => {
    if (n.width > 160 || n.low_) return;
    n.low_ = true;
    sinking.push(n);
  };
  function sink(dir, ang, mark) {
    if (Switch.SINK_OLD || cfg.gas) return invalidate(dir, ang);
    const walk = n => {
      if (Math.acos(clamp(n.dir.dot(dir), -1, 1)) > ang + (n.level ? (n.width * 0.75) / R : 1.0)) return;
      if (n.mesh && touched(n, mark)) {
        toSink(n);
        if ((n.width > 12 || n.open < 1.5) && !n.dirty) {
          n.dirty = true;
          n.prio = 20 + _a.subVectors(n.center, eye).length() / n.width;
          if (!n.queued) {
            n.queued = true;
            queue.push(n);
          }
        }
      }
      if (n.children) n.children.forEach(walk);
    };
    roots.forEach(walk);
    for (const n of sinking) n.next = undefined; // the ones under way are worked out again
  }
  /** a few at a time; when all are known they go down together */
  function letDown() {
    if (!sinking.length || (!sync && !Budget.take('sink'))) return;
    const t0 = performance.now();
    for (const n of sinking) {
      if (n.next !== undefined || n.gone || !n.mesh) continue;
      n.next = n.low();
      if (!sync && performance.now() - t0 > 2.5) return;
    }
    for (const n of sinking) {
      n.low_ = false;
      if (!n.gone && n.mesh && n.next !== undefined) {
        n.sk = n.next;
        n.next = undefined;
        stats.sunk++;
      }
    }
    sinking = [];
  }
  /* How many triangles a patch needs (v121, after Unreal Engine's Landscape): up to v120 always all 2,048, far off
     less than a pixel each. Its light comes from the picture of its normals, which is as fine as ever, so the
     triangles only have to hold its outline. NEAR_2: so many pixels off at most, and every 2nd point will do; on the
     way there, from FROM_2 on, its points slide to where they will lie then, so nothing is seen to jump. The coarser
     ones come in once they are hardly a pixel off. d: how far its middle is */
  const NEAR_2 = 3.5,
    FROM_2 = 6.5,
    NEAR_4 = 1.1;
  function thin(n, d) {
    const px = Math.max(d - n.far * 0.8, n.far * 0.15) * pixel,
      [a, b, c] = n.off,
      // where the sea near by lies on the same points it needs them all for its waves
      sea = n.kind && U.uSeaNear.value > 0,
      k = sea
        ? 0
        : c < px * NEAR_4 * (n.step === 3 ? 1.2 : 1)
          ? 3
          : b < px * NEAR_4 * (n.step >= 2 ? 1.2 : 1)
            ? 2
            : a < px * NEAR_2
              ? 1
              : 0;
    n.morph = k ? 0 : sea ? 0 : THREE.MathUtils.smoothstep(FROM_2 - a / px, 0, FROM_2 - NEAR_2);
    if (k === n.step) return;
    n.step = k;
    n.mesh.geometry.setIndex(lists[k]);
  }
  let pixel = 0.0016; // how large a pixel of the world's picture is, a km away
  function visit(n, eyeLen, eyeDirV) {
    const d = _a.subVectors(n.center, lodEye).length();
    // behind the horizon? (angle between patch and camera vs how far the camera can see)
    const ang = Math.acos(clamp(n.dir.dot(eyeDirV), -1, 1)),
      horizon =
        skyline +
        (n.width * 0.8) / R +
        // a tip that stands far out is seen from beyond the round world's horizon
        (tall ? Math.acos(R / (R + (n.hi === undefined ? tall : n.hi))) : 0);
    const hidden = n.level > 1 && ang > horizon + 0.05;
    let near = d;
    if (zoomed > 1.3 && d > 1e-6) {
      const a = Math.acos(clamp(_a.subVectors(n.center, eye).dot(_fw) / d, -1, 1));
      if (a < 0.95 / zoomed + (n.width * 0.8) / d) near = d / zoomed;
    } /* in the telescope: finer, but only what it is pointed at */
    const reach = (tall ? (n.width * n.center.length()) / R : n.width) * SPLIT,
      close = n.level < MAX_LEVEL && near < (tall ? (n.width * n.center.length()) / R : n.width) * (n.split ? SPLIT * 1.15 : SPLIT),
      want =
        !hidden &&
        (close ||
          (Deform.small.length > 0 && n.level < MAX_LEVEL && smallHole(n, d)) ||
          (Fields && Fields.spots.length > 0 && n.level < 23 && smallDig(n, d)));
    if (want) {
      if (!n.children) {
        const h = n.size / 2;
        n.children = [
          new Node(n.face, n.level + 1, n.a, n.b, n),
          new Node(n.face, n.level + 1, n.a + h, n.b, n),
          new Node(n.face, n.level + 1, n.a, n.b + h, n),
          new Node(n.face, n.level + 1, n.a + h, n.b + h, n),
        ];
        if (!close) for (const c of n.children) c.hills = n.hills || n.width / SEG;
      }
      if (close && n.children[0].hills)
        for (const c of n.children) {
          // near enough for all its detail now
          c.hills = 0;
          c.dirty = !!c.mesh;
          if (c.mesh && !c.queued) {
            c.prio = d / c.width;
            c.queued = true;
            queue.push(c);
          }
        }
      let ready = true;
      for (const c of n.children)
        if (!c.mesh) {
          ready = false;
          if (!c.queued && (sync || !c.job)) {
            c.queued = true;
            queue.push(c);
          }
          c.prio = _a.subVectors(c.center, leading ? front : eye).length() / c.width;
        }
      if (ready) {
        if (n.mesh) n.mesh.visible = false;
        n.split = true;
        for (const c of n.children) visit(c, eyeLen, eyeDirV);
        return;
      }
      stats.late++; // its finer ground should be there by now
      for (const c of n.children) c.hide();
    } else if (leading && !hidden && n.level < MAX_LEVEL && !zoomed_() && n.mesh && _a.subVectors(n.center, front).length() < reach) {
      // not near enough yet, but it will be in a moment: made ready out of sight (v116)
      if (!n.children) {
        const h = n.size / 2;
        n.children = [0, 1, 2, 3].map(q => new Node(n.face, n.level + 1, n.a + (q & 1) * h, n.b + (q >> 1) * h, n));
      }
      for (const c of n.children) {
        if (c.children) {
          c.children.forEach(q => q.dispose());
          c.children = null;
        }
        if (c.mesh) c.mesh.visible = false;
        else {
          if (!c.queued && (sync || !c.job)) {
            c.queued = true;
            queue.push(c);
            stats.ahead++;
          }
          c.prio = 1e3 + _a.subVectors(c.center, front).length() / c.width; // after everything that is wanted now
        }
      }
    } else if (n.children) {
      n.children.forEach(c => c.dispose());
      n.children = null;
    }
    n.split = false;
    if (n.mesh) {
      n.mesh.visible = !hidden && !(pristine && sunk(n, ang, eyeLen));
      // while the sea near by comes in, its floor goes down, far out of the ball it is looked for in: holes with stars
      // in them
      n.mesh.frustumCulled = !(n.kind && U.uSeaNear.value > 0);
      n.mesh.material = pristine || lame ? slim[d > n.width * 1.3 ? 1 : 0] : whole && d > n.width * 1.3 ? quick : material;
      n.mesh.position.subVectors(n.center, eye);
      if (n.kind) {
        const s = n.mesh.children[0];
        s.visible = U.uSeaNear.value > 0;
        s.material = B.Surf.cross ? B.Surf.both : U.uSub.value ? B.Surf.below : B.Surf.material;
        // the floor of the deep is not to be seen
        n.mesh.layers.mask = n.kind === 2 && s.visible && U.uSeaNear.value >= 1 && !U.uSub.value ? 0 : 1;
      } else n.mesh.layers.mask = 1;
      if (n.off) thin(n, d);
      // it never turns or grows: only its place goes into the matrix
      const e = n.mesh.matrix.elements,
        q = n.mesh.position;
      e[12] = q.x;
      e[13] = q.y;
      e[14] = q.z;
      n.mesh.matrixWorldNeedsUpdate = true;
      if (!hidden) stats.patches++;
      if (n.fresh && n.mesh.visible) {
        n.fresh = false;
        if (Kept) Kept.changed(n);
      }
    }
  }
  if (cfg.gas) B.Gas = makeGas(U);
  /** did this device take the shader for damaged ground? If ever one does not, the ground goes on being drawn with the
      short one: no holes to be seen, but it is there. (On phones v105 and v106 asked for one picture too many, and the
      ground was gone at the first hit) */
  let lame = false;
  function check(renderer) {
    const gl = renderer.getContext();
    lame = [material, quick].some(m => {
      const p = m && renderer.properties.get(m).currentProgram;
      return p && !gl.isContextLost() && !gl.getProgramParameter(p.program, gl.LINK_STATUS);
    });
    if (lame)
      console.error(
        'the ground: this device does not take its full shader',
        gl.getProgramInfoLog(renderer.properties.get(material).currentProgram.program),
      );
    return !lame;
  }
  const _lay = new V3();
  let zoomed = 1,
    owed = 0; // time the columns have not been moved on for yet
  /** time goes on for what small craft have dug: it slides and settles */
  const settleDirt = dt => (owed = Math.min(0.1, owed + dt));
  const _fw = new V3(),
    _ed = new V3(),
    _mt = new THREE.Matrix4();
  /** is the ground in view as fine as it should be? */
  const ready = () => !queue.length && !Jobs.busy;
  const laid = new V3();
  /** the land's textures lie on a flat map; far from its middle that would stretch them, so it is laid anew */
  function lay(d) {
    laid.copy(d);
    U.uGa.value.set(-d.y, d.x, 1e-6).normalize();
    U.uGb.value.crossVectors(d, U.uGa.value).normalize();
  }
  function update(budgetMs = 5) {
    if (U.uLook.value && laid.dot(_lay.copy(B.eye).normalize()) < 0.94) lay(_lay);
    U.uBs.value.set(B.s, 1 / B.s);
    U.uTime.value = state.t;
    U.uCrack.value = state.crack;
    if (!B.first) TURN.setFromMatrix4(_mt.makeRotationFromQuaternion(B.Q));
    U.uFireOn.value = Fire.any ? 1 : 0;
    if (surface) return; // live tiles are drawing the ground
    group.visible = state.phase !== 'gone';
    eye.copy(worldEye);
    if (B.cut && B.cut.on) B.cut.seen(eye);
    tick++;
    look(owed);
    if (Fields) Fields.update(owed, eye);
    owed = 0;
    if (!group.visible) {
      U.uSk.value.set(0, 0, 0, 0); // its pieces wear the same shader
      return;
    }
    stats.patches = 0;
    whole = !Deform.tunnels.length && !B.cut;
    pristine = !!slim && untouched();
    let came = 0;
    {
      const t0 = performance.now();
      const most = done.length > 24 ? 12 : 4; // each brings seven lists for the graphics card with it (v115)
      while (done.length && (sync || came < 2 || (came < most && performance.now() - t0 < 2.5))) {
        const [n, p, job] = done[0];
        if (n.gone || n.job !== job) {
          done.shift();
          continue;
        }
        if (!sync && done.length <= 24 && !Budget.take('ground')) break;
        done.shift();
        n.job = 0;
        n.take(p);
        came++;
      }
    } // back from the worker: in before the walk, so the next level down is asked for straight away
    letDown();
    lodEye.copy(eye);
    if (B.Gas && B.Gas.busy) {
      _ed.copy(eye).normalize();
      lodEye.addScaledVector(_ed, -B.Gas.heightAt(_ed.x, _ed.y, _ed.z));
    } /* down in a pit, the clouds under you are as near as ever */
    const el = lodEye.length();
    _ed.copy(eye).divideScalar(el);
    zoomed = state.zoom;
    if (zoomed > 1.3) B.inw(state.look, _fw);
    skyline =
      Math.acos(clamp((R - Deform.maxCut) / (el + 2), 0, 1)) +
      (Deform.maxCut > 1 ? Math.acos(1 - Deform.maxCut / R) : 0) +
      (B.cut ? 0.6 : 0.035);
    lowline = R + lowest - 0.1 - Math.max(0, el - R) / 5000;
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

  /** the same, with the work done by the background worker and the page free meanwhile. While loading */
  async function settleSoon(ms = 6000) {
    const t0 = performance.now();
    for (let calm = 0; calm < 2 && performance.now() - t0 < ms;) {
      update(6);
      calm = ready() ? calm + 1 : 0;
      await nextFrame();
    }
    settle();
  }

  /** the ground changed within `ang` radians of `dir` (a new crater): rebuild the patches that cover it */
  /** soon: before everything else that waits, what is on the screen first (the blasters, blast.js) */
  function invalidate(dir, ang, soon = false) {
    stats.calls++;
    const walk = n => {
      if (Math.acos(clamp(n.dir.dot(dir), -1, 1)) > ang + (n.level ? (n.width * 0.75) / R : 1.0)) return;
      if (soon && n.mesh && n.dirty && !n.children) n.prio = Math.min(n.prio, -1);
      // let down at its corners until it is back from the worker: no gap between it and its neighbours
      if (n.mesh && !soon && !cfg.gas && !Switch.SINK_OLD) toSink(n);
      if (n.mesh && !n.dirty) {
        n.dirty = true;
        n.prio = soon ? (n.children ? 1e6 : -1) : _a.subVectors(n.center, eye).length() / n.width;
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
      tGround: Atlas,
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
    if (Fields) Fields.clear();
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
    setCard(renderer);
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
  /** a small copy of a picture from loadTex (those are upside down, as the graphics chip wants them) */
  const pixelsUp = (im, w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) {
      g.translate(0, h);
      g.scale(1, -1);
    }
    g.drawImage(im, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  };
  async function init(onProgress, renderer) {
    if (cfg.airless) return initMoon(onProgress, renderer);
    setCard(renderer);
    const tex = async url => {
        const t = await loadTex(url); // unpacked away from the page
        t.wrapS = THREE.RepeatWrapping;
        t.anisotropy = 8;
        onProgress();
        return t;
      },
      pack = (t, name) => squashSoon(renderer, t, name, nextFrame);
    // how far it is to the shore, for the terrain generator (landform.js); unpacked in a worker
    const shores = Switch.LAND_OLD
      ? null
      : Promise.all([heights('assets/earth_coast2.webp'), Switch.PHOTO ? loadImage('assets/nyc_coast.webp') : null]).catch(e => {
          console.warn('no map of the shores: the ground as it was', e);
          return null;
        });
    const OLD_RELIEF = Switch.LAND_OLD || Switch.RELIEF_OLD,
      runs = OLD_RELIEF
        ? null
        : fetch('assets/earth_rivers.bin')
            .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('rivers ' + r.status))))
            .then(readRivers)
            .catch(e => {
              console.warn('no rivers', e);
              return null;
            });
    const coverIm = loadImage('assets/cover.webp');
    const [day, night, water, cloud, elevIm, groundIm, kitIm] = await Promise.all([
      tex(Switch.LAND_OLD ? 'assets/earth_day.jpg' : 'assets/earth_true.webp'),
      tex('assets/earth_night.webp'),
      tex(Switch.LAND_OLD ? 'assets/earth_water.webp' : 'assets/earth_sea2.webp'),
      tex('assets/earth_clouds.webp'),
      loadImage(OLD_RELIEF ? 'assets/earth_elev.png' : 'assets/earth_height.webp').then(i => (onProgress(), i)),
      loadImage('assets/ground.webp').then(i => (onProgress(), i)),
      loadImage('assets/matkit2.webp').then(i => (onProgress(), i)),
    ]);
    // small copies the page itself reads, taken before the pictures go to the graphics chip and are let go
    const seaPx = pixelsUp(water.image, 1024, 512),
      landPx = pixelsUp(day.image, 512, 256);
    cloud.generateMipmaps = false;
    cloud.minFilter = THREE.LinearFilter;
    // one after the other, with the page free in between
    const sky = await pack(cloud, 'clouds');
    U.tDay.value = await pack(day, 'day');
    U.tNight.value = await pack(night, 'night');
    U.tWater.value = await pack(water, 'water');
    U.tCloudMap.value = sky;
    // the big photo of New York comes last: it is the only thing the start can do without
    B.city = (Switch.PHOTO ? tex('assets/nyc.jpg') : Promise.reject())
      .then(async t => {
        t.wrapS = THREE.ClampToEdgeWrapping;
        U.tCity.value = await pack(t, 'city');
      })
      .catch(() => {});
    await nextFrame();
    {
      const px = imagePixels(elevIm),
        e = new Uint8Array(elevIm.naturalWidth * elevIm.naturalHeight);
      for (let i = 0; i < e.length; i++) e[i] = px[i * 4];
      setMap(e, elevIm.naturalWidth, elevIm.naturalHeight, !OLD_RELIEF);
    }
    const shore = await shores;
    if (shore) {
      const [a, b] = shore,
        px = b && imagePixels(b),
        c = b && { d: Uint8Array.from({ length: px.length / 4 }, (_, i) => px[i * 4]), w: b.naturalWidth, h: b.naturalHeight },
        m = { E: a.E, w: a.w, h: a.h };
      const r = await runs;
      H.setLand(m, c, r); // c: the finer coast that goes with the photo of New York
      Jobs.land(m, c, r);
      U.uLand.value = 1;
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
    lands = landPx;
    seas = { w: 1024, h: 512, px: Uint8Array.from({ length: 1024 * 512 }, (_, i) => seaPx[i * 4]) };
    await nextFrame();
    const gp = imagePixels(groundIm);
    await nextFrame();
    const kp = imagePixels(kitIm), // the Material Manager's follow the game's own (materials.js)
      all = new Uint8Array(gp.length + kp.length);
    all.set(gp);
    all.set(kp, gp.length);
    await nextFrame();
    beginAtlas(all);
    also(new Uint8Array(imagePixels(await coverIm).buffer), COVER, renderer);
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
  /** its patches that are drawn just now, for their shadows (landshade.js) */
  const seen = f => {
    const walk = n => {
      if (n.mesh && n.mesh.visible) f(n.mesh, n.center, n.far || n.width);
      if (n.children) n.children.forEach(walk);
    };
    roots.forEach(walk);
  };
  const Shade = cfg.gas || Switch.SHADE_OFF ? null : makeLandShade(B, U, group, seen, () => took);
  const paint = cfg.gas || Switch.LANDCACHE_OFF || !(U.uLook.value > 0.5) ? null : painter(slim ? slim[1] : quick, U),
    Kept =
      paint &&
      makeLandCache(B, U, group, seen, paint, () => U.uTe.value.x < -9000 && U.uTe.value.y <= 0.001 && U.uTe.value.z <= 0.001, index);
  const api = {
    /** how large a pixel of the world's picture is, a km away (post.js) */
    set pixel(v) {
      pixel = v;
    },
    get room() {
      return room;
    },
    sheets,
    sheet,
    Shade,
    Kept,
    paint,
    eye,
    calmSea,
    set sub(v) {
      sub = v;
    },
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
    rivers: H.rivers,
    lava: H.lava,
    volc: H.volc,
    get land() {
      return H.land;
    },
    sampleGround,
    isSea,
    /** km to the shore, + on land (landform.js) */
    shoreAt: d => (H.land.on ? H.land.shore(d.x, d.y, d.z, 0.01, Math.atan2(d.y, d.x), Math.asin(clamp(d.z, -1, 1))) : 99),
    isWater,
    /** the ground itself, under the sea where there is sea, km */
    floorAt: d => H.floorAt(d.x, d.y, d.z, 0.008),
    landAt,
    settleDirt,
    Fields,
    /** under water it is the floor that things land on */
    heightAt: (x, y, z, cell) =>
      sub ? H.floorAt(x, y, z, cell) + (Fields && Fields.list.length ? Fields.moved(x, y, z) : 0) : heightAt(x, y, z, cell),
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
    settleSoon,
    check,
    sink,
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
