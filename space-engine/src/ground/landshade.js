/* Shadows on the land (v118): mountains, crater rims and the ship itself keep the sun off what lies behind them.
   After Unreal Engine's cached shadow maps: the ground round the ship is drawn from the sun into a depth picture, and
   that picture is kept. It is drawn again only when the ship has moved a good way across it, when the ground in it has
   changed, or when the sun has moved, and even then not more often than every few frames.

   One picture, three parts, so that the ground's shader (which has one place for a picture left on a phone) needs only
   one: NEAR, a square a few km across; FAR, some tens of km; both grow with height. And HULL, the ship alone, a few
   metres of ground round its shadow, drawn every frame while it is low.
   What the shader does with it is a factor on the sunlight, in the place of a cloud's shadow (gShade): the light of the
   sky stays, and nothing gets darker that the sun did not reach anyhow.
   localStorage space-engine-shade = off: none, as up to v117. */
import * as THREE from 'three';
import { SHADE_OFF, CONTACT_OFF } from '../engine/settings.js';
import { R, V3, swap } from '../engine/world.js';
import { WN_V } from './fields.js';

const N = 1024, // points across NEAR and FAR
  H = CONTACT_OFF ? 256 : 512, // and across HULL
  W = N * 2,
  T = N + H,
  HIGH = [90, 190], // km up: from here to there they fade out
  LOW = 1.6; // the ship's own shadow is gone this high up, km

/** the parts: x, y, width, height as shares of the picture; how often at most (frames); how much they may be moved
    across before they are drawn again */
const PARTS = [
  { box: [0, 0, N, N], wait: 8, slack: 0.14 },
  { box: [N, 0, N, N], wait: 30, slack: 0.08 },
  { box: [0, N, H, H], wait: 0, slack: 0 },
];

const tLs = { value: null }; // the same for every world

export const uniforms = () => ({
  tLs,
  uLs: { value: [0, 1, 2].map(() => new THREE.Matrix4()) }, // from the eye, km, to each part: across -1..1, depth 0..1
  uLsK: { value: new THREE.Vector4() }, // how much shows; a point of NEAR and of FAR, km; how much of the ship's
});

const area = p => `vec4(${p.box.map((v, i) => (v / (i % 2 ? T : W)).toFixed(6)).join(',')})`;

export const GLSL = `
uniform highp sampler2DShadow tLs;
uniform highp mat4 uLs[3];
uniform vec4 uLsK;
float lsAt(vec3 c, vec4 box, float r){
  vec2 p=box.xy+(c.xy*0.5+0.5)*box.zw, d=vec2(r)/vec2(${W}.0,${T}.0), e=vec2(d.x,-d.y);
  float z=min(c.z,0.9999);
  return 0.25*(texture(tLs,vec3(p+d*vec2(0.4,1.0),z))+texture(tLs,vec3(p-d*vec2(0.4,1.0),z))+texture(tLs,vec3(p+e.yx*vec2(1.0,0.4),z))+texture(tLs,vec3(p-e.yx*vec2(1.0,0.4),z)));
}
// q: from the eye, km. n: the ground's own slope
float landShade(vec3 q, vec3 n){
  if(uLsK.x<=0.0) return 1.0;
  float lie=1.0-max(dot(n,uSun),0.0), s=1.0, t=1.0;
  vec3 c=(uLs[0]*vec4(q+n*uLsK.y*(1.0+2.0*lie),1.0)).xyz;
  float far=smoothstep(0.72,0.92,max(abs(c.x),abs(c.y)));
  if(far<1.0) s=lsAt(c,${area(PARTS[0])},1.0);
  if(far>0.0){
    c=(uLs[1]*vec4(q+n*uLsK.z*(1.0+2.0*lie),1.0)).xyz;
    float out_=smoothstep(0.78,0.94,max(abs(c.x),abs(c.y)));
    if(out_<1.0) t=mix(lsAt(c,${area(PARTS[1])},1.0),1.0,out_);
    s=mix(s,t,far);
  }
  if(uLsK.w>0.0){
    c=(uLs[2]*vec4(q,1.0)).xyz;
    if(max(abs(c.x),abs(c.y))<0.96) s*=mix(1.0,lsAt(c,${area(PARTS[2])},1.0+uLsK.w*0.0),uLsK.w); /* the higher it flies the softer */
  }
  return mix(1.0,s,uLsK.x);
}
`;

const VERT = `
uniform mat4 uCast;
uniform vec3 uEyeUp;
uniform float uSeaNear;
attribute float aH, aCut;
uniform vec4 uSk;
uniform vec3 uSu, uSv;
${WN_V}
void main(){
  vec3 p=position;
  if(uSk.x!=0.0 || uSk.y!=0.0 || uSk.z!=0.0 || uSk.w!=0.0){
    vec2 st=clamp(vec2(dot(p,uSu),dot(p,uSv))+0.5,0.0,1.0);
    p+=normalize(p+uEyeUp)*mix(mix(uSk.x,uSk.y,st.x),mix(uSk.z,uSk.w,st.x),st.y);
  }
  if(uWnN>0) p+=normalize(p+uEyeUp)*wnLift(p+uWp.xyz);
  if(uSeaNear>0.0 && aH<0.0 && aCut<0.02) p+=normalize(p+uEyeUp)*aH*uSeaNear;
  gl_Position=uCast*modelMatrix*vec4(p,1.0);
}`;

const NONE = 'void main(){ gl_FragColor=vec4(1.0); }';

let rt = null;

/** once, before anything is drawn: a shader that asks for a depth picture must be given one from the start */
export function start(renderer) {
  if (SHADE_OFF) return;
  rt = new THREE.WebGLRenderTarget(W, T, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  rt.texture.format = THREE.RedFormat; // nothing is ever put into it: only the depth is wanted
  const d = (rt.depthTexture = new THREE.DepthTexture(W, T, THREE.UnsignedIntType));
  d.compareFunction = THREE.LessEqualCompare;
  d.minFilter = d.magFilter = THREE.LinearFilter;
  rt.scissorTest = true;
  renderer.initRenderTarget(rt);
  tLs.value = d;
  // its two shaders built now, not on the first way down
  const S = new THREE.Scene(),
    F = { uWnN: 0, uSeaNear: 0, uEyeUp: new V3(), uSk: new THREE.Vector4(), uSu: new V3(), uSv: new V3(), uWp: new THREE.Vector4() },
    c = casterOf({ ...Object.fromEntries(Object.entries(F).map(([k, value]) => [k, { value }])) });
  for (const m of [c, hullMat()]) {
    const q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), m);
    q.frustumCulled = false;
    S.add(q);
  }
  renderer.compile(S, new THREE.Camera());
}

const casterOf = U =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    colorWrite: false,
    uniforms: { uCast: { value: new THREE.Matrix4() }, ...U },
    vertexShader: VERT,
    fragmentShader: NONE,
  });

const hullMat = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    colorWrite: false,
    uniforms: { uCast: { value: new THREE.Matrix4() } },
    vertexShader: 'uniform mat4 uCast; void main(){ gl_Position=uCast*modelMatrix*vec4(position,1.0); }',
    fragmentShader: NONE,
  });

/** the ship, once it is there (ship.js) */
export const Hull = { model: null, on: () => false, size: 0, scene: null, mats: [] };

export function hull(model, on, light) {
  if (SHADE_OFF) return;
  Hull.light = light;
  const S = (Hull.scene = new THREE.Scene());
  S.matrixWorldAutoUpdate = false;
  Hull.on = on;
  model.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(model);
  Hull.size = box.getSize(new V3()).length() / 2;
  const mat = (Hull.mat = hullMat());
  model.traverse(o => {
    if (!o.isMesh) return;
    const m = new THREE.Mesh(o.geometry, mat);
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = m.frustumCulled = false;
    m.userData.of = o;
    S.add(m);
  });
  Hull.sun = new V3();
  Hull.cast = new THREE.Matrix4();
  Hull.age = 0;
  Hull.deep = 1;
  Hull.model = model;
}

/* The ship is drawn into HULL in every frame, wherever it is: its own plates, wings and turrets throw their shadow on
   it (v119, after Unreal Engine's Contact Shadows), and low down it lies on the ground too. */
export const hullUniforms = {
  tLs,
  uHullM: { value: new THREE.Matrix4() }, // from the scene to HULL: across -1..1, depth 0..1
  uHullK: { value: new THREE.Vector4() }, // the way to the sun; how much shows
  uHullO: { value: 0 }, // one point of the picture, in the scene
};

/** patches a standard material's shader (entry.js) */
export function hullDress(s) {
  if (SHADE_OFF || CONTACT_OFF) return;
  Object.assign(s.uniforms, hullUniforms);
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nuniform highp mat4 uHullM; uniform vec4 uHullK; uniform float uHullO; varying highp vec3 vHull;',
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vHull=(uHullM*vec4((modelMatrix*vec4(position,1.0)).xyz+(uHullK.xyz*1.6+0.7*normalize(mat3(modelMatrix)*normal))*uHullO,1.0)).xyz;`,
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform highp sampler2DShadow tLs;
      uniform vec4 uHullK;
      varying highp vec3 vHull;
      float hullShade(){
        if(uHullK.w<=0.0 || max(abs(vHull.x),abs(vHull.y))>0.98) return 1.0;
        vec4 box=${area(PARTS[2])};
        vec2 p=box.xy+(vHull.xy*0.5+0.5)*box.zw, d=0.9/vec2(${W}.0,${T}.0);
        return mix(1.0,0.25*(texture(tLs,vec3(p+d*vec2(0.4,1.0),vHull.z))+texture(tLs,vec3(p-d*vec2(0.4,1.0),vHull.z))+texture(tLs,vec3(p+d*vec2(1.0,-0.4),vHull.z))+texture(tLs,vec3(p-d*vec2(1.0,-0.4),vHull.z))),uHullK.w);
      }`,
    )
    .replace(
      '#include <lights_fragment_begin>',
      swap(
        THREE.ShaderChunk.lights_fragment_begin,
        'getDirectionalLightInfo( directionalLight, directLight );',
        `getDirectionalLightInfo( directionalLight, directLight );
        #if UNROLLED_LOOP_INDEX == 0
        directLight.color*=hullShade(); // the first of them is the sun (ship.js)
        #endif`,
      ),
    );
}

let drawn = false;

/** deep: how far below the ship its shadow has to reach, in the scene */
function castHull(r, deep) {
  const L = Hull.light,
    z = _hz.subVectors(L.position, L.target.position).normalize(),
    o = Hull.model,
    h = Hull.size * 1.25,
    K = hullUniforms.uHullK.value,
    M = hullUniforms.uHullM.value;
  o.updateWorldMatrix(true, true);
  const at = _ho.setFromMatrixPosition(o.matrixWorld);
  _hi.copy(o.matrixWorld).invert();
  const own = _hw.copy(z).transformDirection(_hi); // the sun as the ship sees it
  drawn = true;
  K.set(z.x, z.y, z.z, 1);
  hullUniforms.uHullO.value = (2 * h) / H;
  // it is the ship's own picture: as long as the sun stands still to it, the last one is as good
  if (own.dot(Hull.sun) > 0.99999 && Math.abs(deep / Hull.deep - 1) < 0.1 && ++Hull.age < 12) {
    M.multiplyMatrices(Hull.cast, _hi);
    return;
  }
  Hull.sun.copy(own);
  Hull.deep = deep;
  Hull.age = 0;
  const x = _hx.set(-z.y, z.x, 0);
  if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
  x.normalize();
  const y = _hy.crossVectors(z, x);
  M.set(
    x.x / h,
    x.y / h,
    x.z / h,
    -at.dot(x) / h,
    y.x / h,
    y.y / h,
    y.z / h,
    -at.dot(y) / h,
    -z.x / (2 * deep),
    -z.y / (2 * deep),
    -z.z / (2 * deep),
    0.5 + at.dot(z) / (2 * deep),
    0,
    0,
    0,
    1,
  );
  Hull.cast.multiplyMatrices(M, o.matrixWorld);
  const c = Hull.mat.uniforms.uCast.value.copy(M).elements;
  for (let i = 2; i < 16; i += 4) c[i] = c[i] * 2 - (i === 14 ? 1 : 0);
  for (const m of Hull.scene.children) m.matrixWorld.copy(m.userData.of.matrixWorld);
  const b = PARTS[2].box,
    was = r.autoClear;
  r.autoClear = false;
  rt.viewport.set(...b);
  rt.scissor.set(...b);
  r.setRenderTarget(rt);
  r.clear(false, true, false);
  hullCam.layers.set(0);
  r.render(Hull.scene, hullCam);
  r.autoClear = was;
  stats.drawn[2]++;
}

const _hx = new V3(),
  _hy = new V3(),
  _hz = new V3(),
  _ho = new V3(),
  _hw = new V3(),
  _hi = new THREE.Matrix4(),
  hullCam = new THREE.Camera();

hullCam.matrixWorldAutoUpdate = false;

/** once a frame, after the ground's own shadows: the ship's on itself, where the ground did not need it */
export function hullAlone(r) {
  if (!drawn) {
    if (Hull.model && !CONTACT_OFF && Hull.on() && Hull.light.intensity > 0.02) castHull(r, Hull.size * 2);
    else hullUniforms.uHullK.value.w = 0;
  }
  drawn = false;
}

const cam = new THREE.Camera(),
  LAYER = 9;
cam.layers.set(LAYER);
cam.matrixWorldAutoUpdate = false;

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _c = new V3(),
  _u = new V3();

export const stats = { drawn: [0, 0, 0], patches: 0, ms: 0 };
let owner = null; // the world the picture is of

/** for one world's ground. U: its uniforms; each(f): its patches in view, f(mesh, middle, reach); version(): grows
    whenever a patch has been made again */
export function makeLandShade(B, U, group, each, version) {
  const P = PARTS.map(() => ({ at: new V3(), half: 0, deep: 1, age: 1e9, ver: -1, x: new V3(), y: new V3(), z: new V3() }));
  const caster = casterOf({});
  for (const k of ['uEyeUp', 'uSk', 'uSu', 'uSv', 'uSeaNear', 'uWnN', 'uWnO', 'uWnX', 'uWnZ', 'uWp', 'tWn']) caster.uniforms[k] = U[k];
  const off = () => (U.uLsK.value.x = 0);

  /** the way from the eye's own place (km) into part p */
  function aim(p, eye, out) {
    _c.subVectors(eye, p.at);
    const { x, y, z, half: h, deep: d } = p;
    out.set(x.x / h, x.y / h, x.z / h, _c.dot(x) / h, y.x / h, y.y / h, y.z / h, _c.dot(y) / h);
    const e = out.elements;
    e[2] = -z.x / (2 * d);
    e[6] = -z.y / (2 * d);
    e[10] = -z.z / (2 * d);
    e[14] = 0.5 - _c.dot(z) / (2 * d);
    e[3] = e[7] = e[11] = 0;
    e[15] = 1;
  }
  /** the same for what is drawn: from the scene's place, and with depth -1..1 */
  function cast(k, out) {
    out.makeRotationFromQuaternion(_q.copy(B.Q).invert()).scale(_u.setScalar(1 / B.s));
    out.premultiply(U.uLs.value[k]);
    const e = out.elements;
    for (let i = 2; i < 16; i += 4) e[i] = e[i] * 2 - (i === 14 ? 1 : 0);
  }
  function frame(p, sun) {
    p.z.copy(sun);
    p.x.set(-sun.y, sun.x, 0);
    if (p.x.lengthSq() < 1e-4) p.x.set(1, 0, 0);
    p.x.normalize();
    p.y.crossVectors(p.z, p.x);
  }
  const begin = (r, k) => {
    const b = PARTS[k].box;
    rt.viewport.set(...b);
    rt.scissor.set(...b);
    r.setRenderTarget(rt);
    r.clear(false, true, false);
    stats.drawn[k]++;
  };

  function patches(r, k) {
    const p = P[k],
      swapped = [];
    cast(k, caster.uniforms.uCast.value);
    each((m, C, far) => {
      _c.subVectors(C, p.at);
      if (Math.abs(_c.dot(p.x)) > p.half + far || Math.abs(_c.dot(p.y)) > p.half + far || Math.abs(_c.dot(p.z)) > p.deep + far) return;
      swapped.push(m, m.material, m.layers.mask, m.frustumCulled);
      m.material = caster;
      m.layers.set(LAYER);
      m.frustumCulled = false;
    });
    begin(r, k);
    r.render(group, cam);
    for (let i = 0; i < swapped.length; i += 4) {
      const m = swapped[i];
      m.material = swapped[i + 1];
      m.layers.mask = swapped[i + 2];
      m.frustumCulled = swapped[i + 3];
    }
    stats.patches = swapped.length / 4;
  }

  /** before the world is drawn */
  function draw(r, eye) {
    const st = B.state,
      sun = U.uSun.value,
      el = eye.length(),
      K = U.uLsK.value;
    _u.copy(eye).divideScalar(el);
    const h = el - R;
    if (h > HIGH[1] || st.phase !== 'alive' || (B.cut && B.cut.on) || U.uFlat.value > 0 || U.uHeave.value || _u.dot(sun) < -0.12)
      return off();
    if (owner !== B) {
      for (const p of P) p.age = 1e9;
      owner = B;
    }
    const alt = Math.max(0.02, h - B.groundAt(_u) / B.s),
      was = r.autoClear,
      up = Math.max(_u.dot(sun), 0.03);
    r.autoClear = false;
    let one = false; // of the two big parts one a frame at most, once both are there
    for (let k = 0; k < 2; k++) {
      const p = P[k];
      p.age++;
      const want = k ? 16 + alt * 9 : 1.6 + alt * 2.6,
        half = 1.5 ** Math.ceil(Math.log(want) / Math.log(1.5) - (p.half ? 0.15 : 0)),
        size = p.half && half < p.half && half > p.half * 0.5 ? p.half : half; // it does not go to and fro at a step
      const moved = _c.subVectors(eye, p.at).addScaledVector(p.z, -_c.dot(p.z)).length(),
        first = p.age > 1e8 || moved > p.half * 0.6 || size > p.half * 1.6 || size < p.half * 0.6;
      const due =
        first ||
        size !== p.half ||
        moved > p.half * PARTS[k].slack ||
        p.z.dot(sun) < 0.9999996 ||
        (p.ver !== version() && p.age > PARTS[k].wait);
      if (!due || (!first && (one || (p.age < PARTS[k].wait && moved < p.half * PARTS[k].slack * 2)))) continue;
      one = true;
      p.half = size;
      p.deep = Math.max(size * 1.6, 12 / up);
      frame(p, sun);
      // on whole points of the picture, so that edges stand still when it is drawn anew
      const g = (2 * size) / N;
      p.at.set(0, 0, 0);
      for (const a of [p.x, p.y]) p.at.addScaledVector(a, Math.round(eye.dot(a) / g) * g);
      p.at.addScaledVector(p.z, eye.dot(p.z));
      p.age = 0;
      p.ver = version();
      aim(p, eye, U.uLs.value[k]);
      patches(r, k);
    }
    for (let k = 0; k < 2; k++) aim(P[k], eye, U.uLs.value[k]);
    let own = 0;
    if (Hull.model && alt < LOW && Hull.on()) {
      own = 1 - THREE.MathUtils.smoothstep(alt, 0.25, LOW);
      castHull(r, (LOW * 1.5 * B.s) / up);
      U.uLs.value[2].makeRotationFromQuaternion(B.Q).scale(_u.setScalar(B.s)).premultiply(hullUniforms.uHullM.value);
    }
    K.set(1 - THREE.MathUtils.smoothstep(h, HIGH[0], HIGH[1]), (2 * P[0].half) / N, (2 * P[1].half) / N, own);
    r.autoClear = was;
  }
  return { draw, off, P, caster };
}
