// Rendering pipeline: scene -> atmosphere + clouds -> ship -> god rays + bloom -> lens flare + tone mapping.
import * as CloudMap from '../air/cloudmap.js';
import * as Grain from './grain.js';
import { PASSES_OLD } from '../engine/settings.js';
import { makeLocal } from './local.js';
import * as THREE from 'three';
import { W } from '../air/weather.js';
import { EARTH } from '../worlds/worlds.js';
import { MOONWARD } from '../ground/terrain.js';
import { start as startShade, hullAlone } from '../ground/landshade.js';
import { start as startKept } from '../ground/landcache.js';
import * as Tsr from './tsr.js';
import * as Shadow from '../engine/shadow.js';
import { FOLD } from '../jump/rift.js';
import { CRUSH } from '../sun/crush.js';
import { noiseTex } from '../destroy/billow.js';
import * as Neb from '../deep/nebula.js';
import { makeReader } from '../engine/gpuread.js';
import { Jump, HYPER_FS } from '../jump/jump.js';
import { CLOUD_FS } from '../air/clouds.js';
import { U as STORM, now as storm } from '../air/storms.js';
import * as Heat from '../destroy/heatwave.js';
import * as Air from '../air/airtable.js';
import * as Sky from '../air/skytable.js';
import * as Sea from './undersea.js';
import * as Sun from '../sun/sun.js';
import * as Mach from '../ship/mach.js';
import * as Fog from '../destroy/wreckfog.js';
import * as Depths from '../ship/depths.js';
import { Lens, LENS_FS, U as LU } from './lens.js';
import * as SunDive from '../sun/sundive.js';
import { FS as THROAT_FS, Fall } from '../deep/plunge.js';
import * as Edge from '../deep/edge.js';
import * as Deep from '../deep/deepsky.js';
import * as BH from '../deep/blackhole.js';
import { need as needBends } from '../deep/bendtable.js';
import { R, ATMO_TOP, MOBILE, V3, eye, sunPos, state, clamp, LATE, V4 } from '../engine/world.js';
import {
  ATMO_FS,
  SKY_FS,
  DOWN_FS,
  UP_FS,
  GLOW_FS,
  RAYS_FS,
  EMIT_FS,
  SHAFT_FS,
  FINAL_FS,
  BEND_FS,
  FXAA_FS,
  AIR_TABLE,
  NL,
} from './post_shaders.js';

const arr3 = (u, a) => u.value.set(a[0], a[1], a[2]);

const _tx = new V3(),
  _ty = new V3(),
  _tz = new V3();
const _hs = new THREE.Vector3(),
  _hq = new THREE.Quaternion(),
  _hp = new THREE.Vector2();

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const quad = new THREE.Mesh(tri, null);
quad.frustumCulled = false;
const qScene = new THREE.Scene();
qScene.add(quad);
const qCam = new THREE.Camera();
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }';
const mat = (fs, uniforms, extra = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });
let renderer;

function pass(m, target) {
  quad.material = m;
  renderer.setRenderTarget(target);
  renderer.render(qScene, qCam);
}

const rt = (w, h, depth) => {
  const t = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: !!depth,
  });
  if (depth === 'tex') {
    t.depthTexture = new THREE.DepthTexture(w, h);
    t.depthTexture.type = THREE.UnsignedIntType;
  }
  return t;
};

// the builds of the last pass and of the air (post_shaders.js says what each word brings)
const FINALS = {
    still: {},
    calm: { RAYS: 1 },
    sunny: { RAYS: 1, FLARE: 1 },
    bent: { RAYS: 1, BENT: 1, FLARE: 1 },
    hot: { RAYS: 1, HOT: 1, FLARE: 1 },
    all: { RAYS: 1, BENT: 1, FLARE: 1, HOT: 1, DIRTY: 1 },
  },
  AIRS = { bare: {}, lid: { LID: 1 }, half: { CLOUDS: 1 }, march: { CLOUDS: 1, MARCH: 1 } };

export const Post = {
  init(r, cloudTex) {
    renderer = r;
    startShade(r);
    startKept(r);
    this.uA = {
      ...CloudMap.U,
      tAirSun: { value: null },
      tColor: { value: null },
      tDepth: { value: null },
      tCloudMap: { value: cloudTex },
      tFire: { value: EARTH.Fire.tex },
      ...W,
      uEye: { value: new V3() },
      uSun: { value: EARTH.sun },
      uCamX: { value: new V3() },
      uCamY: { value: new V3() },
      uCamZ: { value: new V3() },
      uLogFar: { value: 1 },
      uTime: { value: 0 },
      uAtmoK: { value: 1 },
      uClouds: { value: 1 },
      ...STORM,
      ...Sky.U,
      uMs: { value: new V3() },
      uShell: { value: new V3() },
      uOz: { value: 0 },
      tShell: { value: null },
      uWs: { value: 1 },
      uBase: { value: -1.5 },
      uBR: { value: new V3() },
      uBM: { value: new V3() },
      uMc: { value: new V3() },
      uHs: { value: new THREE.Vector2() },
      uGone: { value: 0 },
      uFired: { value: 0 },
      uUp: { value: 0 },
      uLit: { value: null },
      uOcc: { value: null },
      uRed: { value: null },
      uMoon: { value: MOONWARD },
    };
    Object.assign(this.uA, {
      uLit: { value: EARTH.light.uLit.value },
      uOcc: { value: EARTH.light.uOcc.value },
      uRed: { value: EARTH.light.uRed.value },
    });
    this.uA.tCl0 = { value: null };
    this.uA.tCl1 = { value: null };
    this.uA.uHalf = { value: 0 };
    // one shader in several sizes: see post_shaders.js. Same numbers for all of them
    this.atmo = {};
    for (const [k, defines] of Object.entries(AIRS)) this.atmo[k] = mat(ATMO_FS, this.uA, { defines });
    this.plain = mat(Air.COPY, this.uA);
    this.sea = mat(Sea.SEA_FS, { ...this.uA, ...Sea.U, ...LU });
    this.lens = mat(LENS_FS, { t: { value: null }, uWet: { value: 0 }, ...LU });
    this.cloud = mat(CLOUD_FS, this.uA, { glslVersion: THREE.GLSL3 });
    this.tsr = Tsr.ON ? Tsr.makeTsr(mat) : null;
    this.tsrM = this.tsr && this.tsr.m;
    this.crisp = mat(Tsr.CRISP, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.sky = mat(SKY_FS, this.uA, { glslVersion: THREE.GLSL3 });
    this.down = mat(DOWN_FS, { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 }, one: { value: 0 } });
    this.up = mat(UP_FS, { t: { value: null }, tAdd: { value: null }, px: { value: new THREE.Vector2() } });
    this.glow = mat(GLOW_FS, {
      tDepth: { value: null },
      uSunUv: { value: null },
      uAspect: { value: 1 },
      uLogFar: { value: 1 },
      uNear: { value: 1 },
    });
    this.rays = mat(RAYS_FS, {
      tGlow: { value: null },
      uV: { value: 0 },
      uDirt: { value: 0 },
      t: { value: null },
      uSunUv: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
      uK: { value: 0 },
    });
    this.emit = mat(EMIT_FS, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.shaft = mat(SHAFT_FS, {
      t: { value: null },
      uLight: { value: new THREE.Vector2() },
      uDensity: { value: 1 },
      uDecay: { value: 1 },
      uK: { value: 1 },
      uN: { value: 16 },
      uBal: { value: 0 },
      uAspect: { value: 1 },
    });
    this.shaftK = 0;
    this.uF = {
      ...Heat.U,
      ...FOLD,
      ...CRUSH,
      tBend: { value: null },
      uBend: { value: 0 },
      tShafts: { value: null },
      tColor: { value: null },
      tBloom: { value: null },
      tRays: { value: null },
      tBright: { value: null },
      tGlint: { value: null },
      uPx: { value: new THREE.Vector2() },
      uSunUv: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
      uSunVis: { value: 0 },
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uHot: { value: 0 },
      uHotP: { value: new THREE.Vector2(0.5, 0.5) },
      uHotBack: { value: 0 },
      uExposure: { value: 1 },
      uDirt: { value: 0 },
      uEye: { value: null },
      uCamX: { value: new V3() },
      uCamY: { value: new V3() },
      uCamZ: { value: new V3() },
      uWv: { value: null },
      uWvP: { value: null },
      uWvN: { value: 0 },
      uPu: { value: [0, 1, 2, 3].map(() => V4()) },
      uPuK: { value: [0, 0, 0, 0] },
      uPuN: { value: 0 },
      tHot: { value: null },
      tNoise: { value: noiseTex() },
      uHaze: { value: 0 },
    };
    for (const k of ['uWv', 'uWvP', 'uWvN', 'uEye']) this.uF[k].value = k === 'uEye' ? EARTH.eye : EARTH.Waves.U[k].value;
    this.throat = mat(THROAT_FS, Jump.U, {
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    this.hyper = mat(HYPER_FS, Jump.U, {
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    this.local = makeLocal({ mat, pass, rt }, this.uF);
    this.final = {};
    for (const [k, defines] of Object.entries(FINALS)) this.final[k] = mat(FINAL_FS, this.uF, { defines });
    this.bend = mat(BEND_FS, this.uF);
    this.fxaa = mat(FXAA_FS, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.vis = 0;
    this.sunRead = makeReader(4, 4, true);
    this.sunSeen = 0;
    this.probeRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, depthBuffer: false });
    this.probeMat = mat(
      'uniform sampler2D t; uniform vec2 c; uniform vec2 s; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(t,c+(vUv-0.5)*s).rgb,1.0); }',
      { t: { value: null }, c: { value: new THREE.Vector2() }, s: { value: new THREE.Vector2() } },
    );
  },
  /** build the jump's shader before it is needed */
  resize(W, H) {
    for (const k of ['scene', 'lit', 'low', 'raysRT', 'glowRT']) this[k]?.dispose();
    // W, H: the picture. w, h: the world in it, which tsr.js brings to full size
    const k = Tsr.share(W / Math.max(1, innerWidth)),
      w = Math.max(2, Math.round(W * k)),
      h = Math.max(2, Math.round(H * k));
    this.W = W;
    this.H = H;
    (this.chain || []).forEach(t => t.dispose());
    this.w = w;
    this.h = h;
    if (this.cl) this.cl.dispose();
    this.cl = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), {
      count: 2,
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    });
    this.cl.textures[1].type = THREE.FloatType;
    if (this.volRT) this.volRT.dispose();
    this.volRT = rt(Math.max(2, Math.round(W / 2.6)), Math.max(2, Math.round(H / 2.6)));
    this.scene = rt(w, h, 'tex');
    this.lit = rt(W, H, true);
    this.low = this.tsr ? rt(w, h, true) : null;
    if (this.tsr) this.tsr.size(w, h, W, H, rt);
    if (this.lit2) this.lit2.dispose();
    this.lit2 = null;
    this.chain = [];
    let cw = W >> 1,
      ch = H >> 1;
    for (let i = 0; i < 6 && cw > 8 && ch > 8; i++, cw >>= 1, ch >>= 1) this.chain.push(rt(cw, ch), rt(cw, ch));
    if (this.bendRT) this.bendRT.dispose();
    this.bendRT = rt(Math.max(2, W >> 2), Math.max(2, H >> 2));
    if (this.ldr) this.ldr.dispose();
    this.ldr = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
    this.local?.size(W, H);
    this.raysRT = rt(W >> 2, H >> 2);
    this.glowRT = rt(W >> 2, H >> 2);
    (this.sh || []).forEach(t => t.dispose());
    this.sh = [0, 1, 2].map(() => rt(Math.max(8, W >> 2), Math.max(8, H >> 2)));
  },
  /** where the light comes from: from orbit (and once the planet is gone) its middle, so shafts stream outwards; from
      low down, the hottest hole in view */
  source(camera, at) {
    const { eye, state, Deform } = at; // the world in view, in its own units
    const put = p => {
      _w.copy(p).sub(eye).multiplyScalar(at.s).applyQuaternion(at.Q).applyMatrix4(camera.matrixWorldInverse);
      if (_w.z > -1) return null;
      _w.applyMatrix4(camera.projectionMatrix);
      const x = _w.x * 0.5 + 0.5,
        y = _w.y * 0.5 + 0.5,
        off = Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5));
      return { x, y, k: 1 - clamp((off - 0.55) / 0.75, 0, 1) };
    };
    if (state.phase === 'gone' || eye.length() > R * 1.6) return put(_p.set(0, 0, 0));
    let best = null,
      score = 0.0004;
    for (const c of Deform.list) {
      if (c.r < 1.5) continue;
      _p.set(c.x, c.y, c.z).multiplyScalar(R - Math.min(c.depth, 400) * 0.6);
      const s = (Deform.heat(c, state.t) * c.r) / (_p.distanceTo(eye) + 1);
      if (s <= score) continue;
      const q = put(_p);
      if (q && q.k > 0) {
        best = q;
        score = s;
      }
    }
    return best;
  },
  /** blast ripples: where each hit is on screen now, and how far its ripple has got */
  ripples(camera, at) {
    const F = this.uF;
    let n = 0;
    for (const p of at.Waves.pulses) {
      if (p.t < 0 || n > 3) continue;
      _w.copy(p.p).sub(at.eye).multiplyScalar(at.s).applyQuaternion(at.Q).applyMatrix4(camera.matrixWorldInverse);
      const behind = _w.z > -1e-3;
      if (behind) _w.z = -Math.max(1e-3, Math.abs(_w.z));
      _w.applyMatrix4(camera.projectionMatrix); // behind you: it comes in from that side
      const x = clamp(_w.x * 0.5 + 0.5, -0.6, 1.6),
        y = clamp(_w.y * 0.5 + 0.5, -0.6, 1.6),
        g = p.t / p.life,
        far = Math.hypot(Math.max(x, 1 - x) * camera.aspect, Math.max(y, 1 - y)) + p.w * 2.5; // out past the furthest corner
      F.uPu.value[n].set(x, y, far * (1 - Math.pow(1 - g, 1.7)), p.w * (0.55 + 0.75 * g));
      F.uPuK.value[n] = Math.min(1.25, p.k) * Math.min(1, p.t * 12) * Math.pow(1 - g, 0.8) * (behind ? 0.5 : 1);
      n++;
    }
    if (this.ring && this.ring.k > 0.01 && n < 4) {
      const q = this.ring,
        d = q.at.distanceTo(eye); // the blast of a star, still on its way: a ring in the sky that bends what is behind it (front.js)
      if (q.r < d * 0.985) {
        _w.copy(q.at).sub(eye).normalize().multiplyScalar(1e3).applyMatrix3(_n3.setFromMatrix4(camera.matrixWorldInverse));
        if (_w.z < -120) {
          _w.applyMatrix4(camera.projectionMatrix);
          const a = Math.min(1.35, Math.asin(q.r / d)),
            s = Math.tan(a) / (2 * Math.tan((camera.fov * Math.PI) / 360));
          if (s > 0.012 && s < 3) {
            F.uPu.value[n].set(_w.x * 0.5 + 0.5, _w.y * 0.5 + 0.5, s, Math.min(0.13, 0.02 + s * 0.16));
            F.uPuK.value[n++] = 0.95 * q.k * (1 - clamp((s - 1.4) / 1.4, 0, 1));
          }
        }
      }
    }
    F.uPuN.value = n;
  },
  shafts(camera, fx, at) {
    const { state, Deform, Fire } = at;
    const hot = state.phase !== 'alive' || Deform.list.length || Fire.burning > 0,
      L = hot ? this.source(camera, at) : null,
      was = this.shaftOn;
    this.shaftOn = !!(L && L.k > 0);
    if (!this.shaftOn) {
      if (was !== false) {
        this.shaft.uniforms.uK.value = 0;
        this.shaft.uniforms.t.value = this.sh[0].texture;
        pass(this.shaft, this.sh[2]);
      }
      return;
    }
    const [A, B, C] = this.sh,
      E = this.emit.uniforms,
      S = this.shaft.uniforms;
    E.t.value = this.lit.texture;
    E.px.value.set(1 / this.lit.width, 1 / this.lit.height);
    pass(this.emit, A);
    S.uLight.value.set(L.x, L.y);
    S.uAspect.value = camera.aspect;
    const n = MOBILE ? 14 : 22;
    S.t.value = A.texture;
    S.uDensity.value = 0.92;
    S.uDecay.value = Math.pow(0.2, 1 / n);
    S.uN.value = n;
    S.uK.value = 1;
    S.uBal.value = 0;
    pass(this.shaft, C); // long, coarse strides
    S.t.value = C.texture;
    S.uDensity.value = (0.92 / n) * 2.2;
    S.uDecay.value = 1;
    S.uN.value = 14;
    S.uK.value = L.k * SHAFTS * (state.mode === 'flight' ? 0.55 : 1);
    S.uBal.value = 5;
    pass(this.shaft, B); // then the gaps between them filled in
  },
  /** deep inside a giant: the cloud and the glow are all there is (depths.js) */
  under() {
    const r = renderer;
    if (!this.vol) this.volumes();
    pass(this.vol[Depths.now.as ? 'sundeep' : 'deep'], this.volRT);
    const P = this.vol.soft.uniforms;
    P.t.value = this.volRT.texture;
    P.px.value.set(1 / this.volRT.width, 1 / this.volRT.height);
    r.autoClear = false;
    pass(this.vol.soft, this.lit);
    r.autoClear = true;
  },
  /** draw only a round window's worth of the world: half: how far it reaches from the end of the tunnel, in picture
      heights. 0: all of it */
  porthole(half, camera) {
    for (const t of [this.scene, this.lit]) {
      if (!half) {
        t.scissorTest = false;
        continue;
      }
      const m = Jump.U.uMid.value,
        x0 = clamp(m.x - half / camera.aspect, 0, 1),
        x1 = clamp(m.x + half / camera.aspect, 0, 1),
        y0 = clamp(m.y - half, 0, 1),
        y1 = clamp(m.y + half, 0, 1);
      t.scissorTest = true;
      t.scissor.set(
        Math.floor(x0 * this.w),
        Math.floor(y0 * this.h),
        Math.max(1, Math.ceil((x1 - x0) * this.w)),
        Math.max(1, Math.ceil((y1 - y0) * this.h)),
      );
    }
  },
  /** build what is only needed when something blows up, ahead of time */
  /** build the black hole's shader before it is on screen (called while a jump there is plotted) */
  /** build what a fall through the hole needs: the dark between, and the place it ends in */
  throatWarm(w, target) {
    if (!this.vol) this.volumes();
    Jump.U.tN.value = Jump.U.tN.value || noiseTex();
    pass(this.throat, target);
    const k = 'sky:' + w.deep;
    if (Deep.FS[w.deep]) {
      if (!this.vol[k]) this.vol[k] = mat(Deep.FS[w.deep], Deep.U);
      pass(this.vol[k], target);
    }
  },
  holeWarm(target) {
    if (!this.vol) this.volumes();
    if (this.vol.hole) return;
    needBends();
    this.vol.hole = mat(BH.FS, BH.U);
    this.vol.copy = mat('uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=texture2D(t,vUv); }', { t: { value: null } });
    if (target) {
      pass(this.vol.hole, target);
      pass(this.vol.copy, target);
    }
  },
  /** what part of the picture the ship takes up: {x0, y0, x1, y1}, null where it is not seen, ALL if it may be
      anywhere (main.js) */
  shipBox: () => ALL,
  ALL,
  /** the smallest build of the last pass that can do what this frame asks for */
  last() {
    const F = this.uF,
      on = k => F[k].value,
      rare = on('uDirt') > 0.003;
    if (rare || on('uCrush').w > 0 || on('uBandK') > 0 || (on('uHot') > 0.002 && (on('uBend') > 0 || on('uPuN') > 0 || on('uWvN') > 0)))
      return this.final.all;
    if (on('uHot') > 0.002) return this.final.hot;
    if (on('uWvN') > 0 || on('uPuN') > 0 || on('uBend') > 0 || on('uFold').w > 0) return this.final.bent;
    if (on('uSunVis') > 0.001) return this.final.sunny;
    return this.raysOn || this.shaftOn || on('uHeat') > 0 ? this.final.calm : this.final.still;
  },
  /** and of the air */
  air() {
    const A = this.uA;
    return this.atmo[A.uShell.value.z > 0.5 ? 'lid' : !(A.uClouds.value > 0.5) ? 'bare' : A.uHalf.value > 0.5 ? 'half' : 'march'];
  },
  /** the passes any picture may need, for warm.js to have built before the first one is drawn */
  first() {
    return [...Object.values(this.final), ...Object.values(this.atmo)].concat(
      this.local?.mats || [],
      Object.values(this).filter(m => m && m.isMaterial && m !== this.hyper && m !== this.throat),
    );
  },
  warm(target) {
    if (!this.vol) this.volumes();
    this.uF.tBend.value = null;
    for (const m of [
      ...Object.values(this.final),
      ...Object.values(this.atmo),
      ...(this.local?.mats || []),
      this.hyper,
      this.bend,
      this.vol.rem,
      this.vol.deep,
      this.vol.edge,
      this.vol.soft,
      this.vol.put,
      this.shaft,
      this.emit,
    ]) {
      const u = m.uniforms.tBend;
      if (u) u.value = null;
      pass(m, target);
    }
    /* the sun's glow, its rays and the 'is the sun in sight' probe were first built the first time the sun came into
       view in flight: often just after take-off, or as a jump began */
    if (!this.glow.uniforms.uSunUv.value) this.glow.uniforms.uSunUv.value = new THREE.Vector2();
    if (this.glowRT) {
      pass(this.glow, this.glowRT);
      pass(this.rays, this.raysRT);
      renderer.setRenderTarget(this.raysRT);
      renderer.clear();
    }
    pass(this.probeMat, this.probeRT);
  },
  volumes() {
    this.vol = {
      neb: mat(Neb.NEB_FS, Neb.U),
      rem: mat(Neb.REM_FS, Neb.U),
      fog: mat(Fog.FOG_FS, Fog.U),
      deep: mat(Depths.FS, Depths.U),
      sundeep: mat(SunDive.FS, SunDive.U),
      edge: mat(Edge.FS, Edge.U),
      soft: mat(
        `
uniform sampler2D t;
uniform vec2 px;
varying vec2 vUv;
void main(){
  vec4 c=vec4(0.0);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) c+=texture2D(t,vUv+px*vec2(float(i),float(j)));
  gl_FragColor=c/9.0;
}`,
        { t: { value: null }, px: { value: new THREE.Vector2() } },
        Neb.PUT,
      ), // evens out the grain of a march exactly: it repeats every three pixels
      put: mat(
        Neb.PUT_FS,
        { t: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2() }, uLogFar: { value: 1 }, uNear: { value: 1 } },
        Neb.PUT,
      ),
    };
  },
  /** draw one frame. world: scene with the sky, sun and Earth; front: scene with the ship (drawn over the atmosphere) */
  render(world, front, camera, fx, at) {
    const r = renderer,
      A = this.uA,
      sunk = !Jump.full && Depths.now.k >= 0.999 && Depths.now.w === at,
      deep = Jump.full || sunk;
    if (!deep && at.ground && at.ground.Shade) at.ground.Shade.draw(r, at.ground.eye);
    hullAlone(r);
    if (at.ground && at.ground.Kept) at.ground.pixel = (2 * Math.tan((camera.fov * Math.PI) / 360)) / this.h;
    if (!deep && at.ground && at.ground.Kept) at.ground.Kept.draw(r, at.ground.eye, camera, this.H, this.h / this.H);
    if (!deep) Shadow.draw(r, world, at); // inside the tunnel there is no world to draw
    if (at.ground && at.ground.U && at.ground.U.uMip) at.ground.U.uMip.value = Math.log2(this.h / this.H);
    const T = !deep && this.tsr,
      full = this.lit;
    LU.uLr.value.set(1 / this.w, 1 / this.h);
    if (T) {
      this.lit = this.low;
      Grain.next();
      T.off = T.shift(camera);
    }
    if (!deep) {
      const win = Jump.phase === 'tunnel' && Jump.near !== null ? Math.min(2, Jump.window * 1.35 + 0.02) : 0;
      Sun.bake(r);
      r.setRenderTarget(this.scene);
      r.clear();
      if (win) {
        r.setRenderTarget(this.lit);
        r.clear();
      }
      this.porthole(win, camera);
      const wet = !!(at.Surf && at.Surf.deep > 0);
      r.setRenderTarget(this.scene); // at the end of the tunnel only the window has to be drawn
      const C2 = at.cut && at.cut.on ? at.cut : null,
        g2 = C2 && at.ground.group;
      if (C2) C2.dress(0, g2);
      r.render(world, camera);
      if (C2) {
        C2.dress(1, g2);
        r.autoClear = false;
        r.render(g2, camera);
        r.autoClear = true;
        C2.undress(g2);
      } // a world cut in two: the ground once more, for its other half (slice.js)
      // atmosphere and clouds
      const t = Math.tan((camera.fov * Math.PI) / 360),
        e = camera.matrixWorld.elements;
      A.uCamX.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect);
      A.uCamY.value.set(e[4], e[5], e[6]).multiplyScalar(t);
      A.uCamZ.value.set(-e[8], -e[9], -e[10]);
      if (T) {
        _tx.copy(A.uCamX.value);
        _ty.copy(A.uCamY.value);
        _tz.copy(A.uCamZ.value);
        A.uCamZ.value.addScaledVector(_tx, -T.off[0]).addScaledVector(_ty, -T.off[1]);
      }
      A.tColor.value = this.scene.texture;
      A.tDepth.value = this.scene.depthTexture;
      A.uLogFar.value = camera.far;
      A.uTime.value = state.t;
      {
        const w = at.air ? at : EARTH,
          q = w.air;
        A.uEye.value.copy(w.eye);
        A.uSun.value = w.sun;
        A.uOcc.value = w.light.uOcc.value;
        A.uRed.value = w.light.uRed.value;
        if (!w.first) for (const k of CAMS) A[k].value.applyQuaternion(w.Qi);
        A.uWs.value = w.s;
        A.uAtmoK.value = w.state.atmoK * (w.airK ?? 1);
        A.uUp.value = q.lift || 0;
        arr3(A.uBR, q.R);
        arr3(A.uBM, q.M);
        if (storm.wind > 0.005 && w.name === 'mars') {
          A.uBM.value.multiplyScalar(1 + 75 * storm.wind * storm.wind);
        }
        arr3(A.uMc, q.Mc);
        A.uHs.value.set(q.H[0], q.H[1]);
        A.uClouds.value = q.clouds;
        A.uBase.value = q.base;
        if (AIR_TABLE) A.tAirSun.value = Air.table(q, NL);
        arr3(A.uMs, q.ms);
        A.uOz.value = q.ozone ? 1 : 0;
        const sh = q.shell;
        if (sh && sh.tex) {
          A.uShell.value.set(sh.h, sh.k, 1);
          A.tShell.value = sh.tex;
        } else A.uShell.value.z = 0;
        A.tFire.value = w.Fire.tex;
        A.uFired.value = w.Fire.any ? 1 : 0;
      } // the air of the world you are at
      {
        const w = at.air ? at : EARTH,
          half = w.air.clouds > 0 && w.state.atmoK * (w.airK ?? 1) > 0.001 && w.eye.length() < R + 900;
        const half_ = half && !wet;
        A.uHalf.value = half_ ? 1 : 0;
        if (half_) {
          this.cloudMaps = CloudMap.make(A, mat, pass);
          pass(this.cloud, this.cl);
        }
        A.tCl0.value = this.cl.textures[0];
        A.tCl1.value = this.cl.textures[1];
      }
      {
        const none =
          !Air.OLD &&
          !win &&
          (A.uAtmoK.value < 0.001
            ? null
            : Air.where(
                A.uEye.value,
                A.uCamX.value,
                A.uCamY.value,
                A.uCamZ.value,
                R + (A.uWmax.value > 1 ? 1100 : ATMO_TOP + 1),
                this.h / 2,
              ));
        this.airIn = wet ? null : none;
        if (none !== null) Sky.make(A, to => pass(this.sky, to));
        if (wet) {
          Sea.aim(at, at.Surf, fx.ship || null, state.t, eye);
          pass(this.sea, this.lit);
        } else if (none === null) pass(this.plain, this.lit);
        else if (none === true || none === false) pass(this.air(), this.lit);
        else {
          pass(this.plain, this.lit);
          const L = this.lit;
          L.scissorTest = true;
          L.scissor.set(
            Math.floor(none.x0 * this.w),
            Math.floor(none.y0 * this.h),
            Math.ceil((none.x1 - none.x0) * this.w) + 1,
            Math.ceil((none.y1 - none.y0) * this.h) + 1,
          );
          pass(this.air(), L);
          L.scissorTest = false;
        }
        if (at.Surf && at.Surf.cross) {
          // the part of the picture that is under water, over the one from the air (lens.js)
          Sea.aim(at, at.Surf, fx.ship || null, state.t, eye);
          r.autoClear = false;
          pass(this.sea, this.lit);
          r.autoClear = true;
        }
      } /* only where there is air to see (airtable.js) */
      if (at.deep === 'hole') {
        this.holeWarm();
        BH.aim(camera, at);
        const k =
            (MOBILE ? 0.6 : 0.75) * (Fall.on ? 0.8 : 1) /* close in every ray winds longest, and the picture is smeared there anyway */,
          hw = Math.max(2, Math.round(this.lit.width * k)),
          hh = Math.max(2, Math.round(this.lit.height * k));
        if (!this.holeRT || this.holeRT.width !== hw || this.holeRT.height !== hh) {
          if (this.holeRT) this.holeRT.dispose();
          this.holeRT = rt(hw, hh);
        }
        pass(this.vol.hole, this.holeRT);
        this.vol.copy.uniforms.t.value = this.holeRT.texture;
        r.autoClear = false;
        pass(this.vol.copy, this.lit);
        r.autoClear = true; /* a little under full size, then stretched: following every ray is costly, and its edges are soft anyway */ /* the black hole is the whole sky there, at full size: every ray bent (blackhole.js) */
      }
      {
        const k =
          at.deep === 'hole'
            ? null
            : at.edge
              ? 'edge'
              : Depths.now.k > 0 && Depths.now.w === at
                ? 'deep'
                : wet
                  ? null
                  : at.deep
                    ? 'sky:' + at.deep
                    : Neb.what(at) || (Fog.aim(camera, at) ? 'fog' : null);
        if (k) {
          if (!this.vol) this.volumes();
          if (k === 'fog') Fog.U.tDepth.value = this.scene.depthTexture;
          else if (at.deep && k[0] === 's') {
            if (!this.vol[k]) this.vol[k] = mat(Deep.FS[at.deep], Deep.U);
            Deep.aim(camera, at);
          } else if (k !== 'edge' && k !== 'deep') Neb.aim(k, camera, at);
          pass(this.vol[k === 'deep' && Depths.now.as ? 'sundeep' : k], this.volRT);
          const P = this.vol.put.uniforms;
          P.t.value = this.volRT.texture;
          P.tDepth.value = this.scene.depthTexture;
          P.px.value.set(1 / this.volRT.width, 1 / this.volRT.height);
          P.uLogFar.value = camera.far;
          P.uNear.value = k === 'fog' || k === 'edge' || k === 'deep' ? 0 : k === 'neb' ? 1e9 : 5e8;
          r.autoClear = false;
          if (k === 'deep' || k === 'edge') {
            const q = this.vol.soft.uniforms;
            q.t.value = this.volRT.texture;
            q.px.value.copy(P.px.value);
            pass(this.vol.soft, this.lit);
          } else pass(this.vol.put, this.lit);
          r.autoClear = true;
        }
      }
      this.porthole(0);
      if (T) {
        T.back(camera);
        if (win || at.deep === 'hole') T.cut();
        const done = T.join(this.low.texture, this.scene.depthTexture, camera, at, _tx, _ty, _tz, pass, PASSES_OLD ? null : full);
        this.lit = full;
        if (PASSES_OLD) {
          this.crisp.uniforms.t.value = done.texture;
          this.crisp.uniforms.px.value.set(1 / this.W, 1 / this.H);
          pass(this.crisp, full);
        }
      }
    } else {
      r.setRenderTarget(this.lit);
      r.clear();
      if (sunk) this.under();
    }
    if (deep && this.tsr) this.tsr.cut();
    LU.uLr.value.set(1 / this.W, 1 / this.H);
    // the ship and its effects, on top
    r.autoClear = false;
    r.setRenderTarget(this.lit);
    r.clearDepth();
    if (!deep) {
      const L = LATE.U,
        mask = camera.layers.mask;
      L.tSceneD.value = this.scene.depthTexture;
      L.uSceneP.value.set(1 / this.W, 1 / this.H, 1);
      camera.layers.set(LATE.LAYER);
      r.render(world, camera);
      camera.layers.mask = mask;
      L.uSceneP.value.z = 0;
      L.tSceneD.value = null;
      r.clearDepth();
    } // beams
    if (Jump.on) {
      Jump.U.uAsp.value = camera.aspect;
      pass(Jump.U.uHole.value > 0.5 ? this.throat : this.hyper, this.lit);
      r.setRenderTarget(this.lit);
      r.clearDepth();
    }
    const foam = at.Surf && !Jump.on ? at.Surf.fx.Spume.U : null; // white water stands before the ship or behind the land
    if (foam) {
      foam.tSceneD.value = this.scene.depthTexture;
      foam.uScene.value.set(1 / this.W, 1 / this.H, Math.log2(camera.far + 1), 1);
    }
    r.render(front, camera);
    if (foam) {
      foam.tSceneD.value = null;
      foam.uScene.value.w = 0;
    }
    r.autoClear = true;
    if (at.Surf && !deep && !Jump.on && (Lens.wet > 0.004 || at.Surf.cross)) {
      // the waterline, and water on the glass
      this.lit2 ||= rt(this.W, this.H, true);
      this.lens.uniforms.t.value = this.lit.texture;
      this.lens.uniforms.uWet.value = Lens.wet;
      pass(this.lens, this.lit2);
      [this.lit, this.lit2] = [this.lit2, this.lit];
    }
    // bright pass + bloom chain
    const C = this.chain,
      n = C.length / 2;
    for (let i = 0; i < n; i++) {
      const src = i ? C[(i - 1) * 2] : this.lit;
      this.down.uniforms.t.value = src.texture;
      this.down.uniforms.px.value.set(0.5 / src.width, 0.5 / src.height);
      this.down.uniforms.thr.value = i ? 0 : 1.15;
      this.down.uniforms.one.value = src.width === C[i * 2].width * 2 && src.height === C[i * 2].height * 2 ? 1 : 0;
      pass(this.down, C[i * 2]);
    }
    for (let i = n - 2; i >= 0; i--) {
      // upsample, adding each level back in
      const src = i === n - 2 ? C[(n - 1) * 2] : C[(i + 1) * 2 + 1];
      this.up.uniforms.t.value = src.texture;
      this.up.uniforms.tAdd.value = C[i * 2].texture;
      this.up.uniforms.px.value.set(0.5 / src.width, 0.5 / src.height);
      pass(this.up, C[i * 2 + 1]);
    }
    // where is the sun on screen, and how much of it can be seen?
    const sp = _v.copy(sunPos).sub(eye).applyMatrix4(camera.matrixWorldInverse),
      behind = sp.z > 0;
    sp.applyMatrix4(camera.projectionMatrix);
    const su = this.uF.uSunUv.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5),
      on = !behind && Math.abs(sp.x) < 1.6 && Math.abs(sp.y) < 1.6;
    let target = 0;
    if (Jump.on) this.vis *= 0.8;
    if (on && !Jump.on && Math.abs(sp.x) < 1 && Math.abs(sp.y) < 1) {
      const ang = (Math.atan(fx.sunAngR) / ((camera.fov * Math.PI) / 360)) * 0.5; // sun radius as a share of screen height
      this.probeMat.uniforms.t.value = C[0].texture;
      this.probeMat.uniforms.c.value.copy(su);
      this.probeMat.uniforms.s.value.set((ang * 1.2) / camera.aspect, ang * 1.2);
      const got = this.sunRead.take(r);
      if (got) {
        let lit = 0;
        for (let i = 0; i < 16; i++) if (got[i * 4] > 0.5) lit++;
        this.sunSeen = lit / 16;
      } // the answer to an earlier frame's question: nothing waits for it
      if (!this.sunRead.busy) {
        pass(this.probeMat, this.probeRT);
        this.sunRead.ask(r, this.probeRT);
      }
      target = this.sunSeen;
    }
    {
      _w.copy(at.sun);
      const o = at.eye,
        b = o.dot(_w);
      if (!at.star && !at.far && at.state.phase !== 'gone' && b < 0 && b * b - (o.lengthSq() - (R - 3) * (R - 3)) > 0) target = 0;
    } // behind the world: whatever shines there is not the sun
    this.vis += (target - this.vis) * 0.25;
    const edge = on ? Math.max(0, 1 - Math.max(0, Math.max(Math.abs(sp.x), Math.abs(sp.y)) - 0.9) / 0.7) : 0;
    this.rays.uniforms.uDirt.value = this.uF.uDirt.value = fx.dirt || 0;
    this.rays.uniforms.t.value = C[0].texture;
    this.rays.uniforms.uSunUv.value.copy(su);
    this.rays.uniforms.uAspect.value = camera.aspect;
    this.rays.uniforms.uK.value = edge * fx.rays * clamp(this.vis * 4, 0, 1); // no sun in sight, no rays
    {
      const V = this.rays.uniforms,
        near = _v.copy(sunPos).sub(eye).length(),
        k =
          deep || !on || Jump.phase === 'tunnel'
            ? 0
            : (Jump.phase === 'out' ? Jump.U.uOut.value : 1) *
              edge *
              fx.rays *
              (fx.air ? 1 + (clamp(this.vis * 4, 0, 1) - 1) * Math.min(1, fx.air * 1.5) : 1) *
              (fx.dim ?? 1);
      V.uV.value = k;
      V.tGlow.value = this.glowRT.texture; // in the air clouds can hide the sun: there it goes by what is seen
      if (k > 0.004) {
        const G = this.glow.uniforms;
        G.tDepth.value = this.scene.depthTexture;
        G.uSunUv.value = su;
        G.uAspect.value = camera.aspect;
        G.uLogFar.value = camera.far;
        G.uNear.value = near * 0.4;
        pass(this.glow, this.glowRT);
        if (this.shadeShip && this.shadeShip(camera)) {
          r.autoClear = false;
          r.setRenderTarget(this.glowRT);
          r.render(Mach.shade, camera);
          r.autoClear = true;
        }
      } else V.uV.value = 0;
      this.raysOn = V.uV.value > 0 || V.uDirt.value > 0.003;
      if (this.raysOn) pass(this.rays, this.raysRT);
      else if (this.raysWere !== false) {
        r.setRenderTarget(this.raysRT);
        r.clear();
      }
      this.raysWere = this.raysOn;
    }
    this.shafts(camera, fx, at);
    const F = this.uF;
    F.tShafts.value = this.sh[this.shaftOn ? 1 : 2].texture;
    F.tColor.value = this.lit.texture;
    F.tBloom.value = C[1].texture;
    F.tBright.value = C[0].texture;
    F.tGlint.value = C[Math.min(n - 1, 3) * 2].texture;
    F.uPx.value.set(1 / C[0].width, 1 / C[0].height);
    F.tRays.value = this.raysRT.texture;
    F.uAspect.value = camera.aspect;
    F.uSunVis.value = this.vis * fx.flare;
    F.uTime.value = state.t;
    F.uHot.value = fx.hot || 0;
    if (F.uHot.value > 0.002 && at.star && !state.glareRound) {
      const s = _hs.copy(at.C).sub(eye).normalize().applyQuaternion(_hq.copy(camera.quaternion).invert()),
        z = -s.z,
        ty = Math.tan((camera.fov * Math.PI) / 360),
        tx = ty * camera.aspect; // where the star's middle is, seen from the eye
      if (z > 0.15) {
        _hp.set(s.x / z / tx, s.y / z / ty).multiplyScalar(0.5);
        if (_hp.length() > 3) _hp.setLength(3);
      } else _hp.set(s.x, s.y).normalize().multiplyScalar(3);
      F.uHotP.value.set(0.5 + _hp.x, 0.5 + _hp.y);
      F.uHotBack.value = THREE.MathUtils.smoothstep(-z, -0.2, 0.5);
    } else {
      F.uHotP.value.set(0.5, 0.5);
      F.uHotBack.value = 0;
    }
    F.uHeat.value = fx.heat;
    F.uExposure.value = fx.exposure;
    this.local?.draw(this.lit, deep ? 0 : fx.settle, deep ? 0 : fx.settle * (1 - Math.min(1, F.uHot.value * 2)));
    const lit = at.state.phase !== 'alive' || at.Fire.burning > 0 || at.Deform.list.length ? 1 : 0;
    const now = state.t,
      gone_ = Math.max(0, now - (this.hazeT ?? -100));
    this.hazeT = now;
    this.hazeK = (this.hazeK || 0) + (lit - (this.hazeK || 0)) * (1 - Math.exp(-gone_ * 1.5));
    const ray = state.t - (state.ray ?? -9);
    this.still = ray >= 0 && ray < 0.12 ? 0.06 : Math.min(1, (this.still ?? 1) + 0.03); // no haze round a beam: it is straight
    F.uHaze.value = this.hazeK > 0.01 ? this.hazeK * this.still : 0;
    F.tHot.value = C[Math.min(n - 2, 2) * 2 + 1].texture;
    if (fx.noHeat) Heat.U.uHwN.value = 0;
    else Heat.update(camera, at);
    this.ripples(camera, at);
    F.uEye.value = at.eye;
    for (const k of ['uWv', 'uWvP', 'uWvN']) F[k].value = at.Waves.U[k].value;
    {
      const e = camera.matrixWorld.elements,
        t = Math.tan((camera.fov * Math.PI) / 360);
      F.uCamX.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect);
      F.uCamY.value.set(e[4], e[5], e[6]).multiplyScalar(t);
      F.uCamZ.value.set(-e[8], -e[9], -e[10]);
      if (!at.first) for (const k of CAMS) F[k].value.applyQuaternion(at.Qi);
    }
    {
      const mach = Mach.Mach.on && !deep && this.bendShip,
        on = F.uHaze.value > 0 || F.uHwN.value > 0 || mach;
      F.uBend.value = mach ? 2 : on ? 1 : 0;
      if (on) {
        F.tBend.value = null;
        pass(this.bend, this.bendRT);
        if (mach) {
          this.bendShip(camera);
          r.autoClear = false;
          r.setRenderTarget(this.bendRT);
          r.render(Mach.bends, camera);
          r.autoClear = true;
        }
        F.tBend.value = this.bendRT.texture;
      }
    }
    const end = this.last(),
      F2 = this.fxaa.uniforms;
    F2.px.value.set(1 / this.W, 1 / this.H);
    // tsr.js leaves no steps along edges: only the ship, drawn on top of it, still has them
    const box = T && !PASSES_OLD ? this.shipBox(camera) : ALL;
    if (box !== ALL) {
      pass(end, null);
      if (!box) return;
      const L = this.ldr,
        x = Math.floor(box.x0 * this.W),
        y = Math.floor(box.y0 * this.H),
        w = Math.ceil(box.x1 * this.W) - x,
        h = Math.ceil(box.y1 * this.H) - y,
        pr = r.getPixelRatio();
      L.scissorTest = true;
      L.scissor.set(x - 2, y - 2, w + 4, h + 4);
      pass(end, L);
      L.scissorTest = false;
      F2.t.value = L.texture;
      r.setScissorTest(true);
      r.setScissor(x / pr, y / pr, w / pr, h / pr);
      pass(this.fxaa, null);
      r.setScissorTest(false);
      return;
    }
    pass(end, this.ldr);
    F2.t.value = this.ldr.texture;
    pass(this.fxaa, null);
  },
};

const ALL = {}; // the whole picture
const CAMS = ['uCamX', 'uCamY', 'uCamZ'];

const _n3 = new THREE.Matrix3(),
  _v = new V3(),
  _w = new V3(),
  _p = new V3(),
  SHAFTS = 1.05; // SHAFTS: how strong the shafts are
