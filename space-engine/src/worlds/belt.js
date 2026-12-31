/* The asteroid belt, round Ceres: thousands of tumbling rocks from boulders to small mountains fifty kilometres
   across. They are true solid shapes (rock-smasher's): you can bump into them, land on the big ones and turn with
   them, blast them to pieces, or give one a push and send it at a world.
   Like the ring ice (ringrocks.js) it is an endless field that repeats round the camera, here in all three directions,
   and hangs still among the stars.
   The true belt is so empty that you would never see two rocks at once. This one is packed perhaps a million times
   closer. */
import * as THREE from 'three';
import { MOBILE, V3, eye, state, rand, clamp, sstep, SUN_AT, AU, GLOW, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { CERES } from './worlds.js';
import { Clock } from './clock.js';
import * as Orb from './orbits.js';
import { ROCK_GLSL, tRock } from '../ground/pom.js';
import { noiseTex } from '../destroy/billow.js';
import { Light } from '../engine/light.js';
import { Lamp } from '../air/skyfall.js';
import * as Trails from '../air/trails.js';
import { generateRock } from '../vendor/rock-smasher/js/rock.js';

export const group = new THREE.Group();
group.visible = false;
export const events = { boom: null };
const SHAPES = 3,
  m = MOBILE;

const LAYERS = [
  // box: how far the field reaches (km), n: how many, lo..hi: radius (km), det: how fine the shape is, w: how fast it
  // tumbles
  { box: 1.0, n: m ? 110 : 220, lo: 0.0008, hi: 0.006, det: 3, w: 0.8 },
  { box: 5, n: m ? 190 : 360, lo: 0.01, hi: 0.08, det: 4, w: 0.35 },
  { box: 26, n: m ? 200 : 400, lo: 0.09, hi: 0.6, det: m ? 5 : 7, w: 0.12 },
  { box: 130, n: m ? 160 : 320, lo: 0.6, hi: 4.6, det: m ? 8 : 10, w: 0.03 },
  { box: 820, n: m ? 110 : 200, lo: 4.5, hi: 34, det: m ? 11 : 14, w: 0.008 },
];

const SPIN = `vec3 spin(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c); }\n`;

const FRAG =
  LOG_PARS_F +
  ROCK_GLSL +
  `uniform vec3 uLit; varying vec3 vN, vO, vV, vL; flat varying vec4 vK; void main(){ ` +
  LOG_F +
  ` vec3 n=normalize(vN), V=normalize(vV), L=normalize(vL); float d=length(vV), layer=vK.x;
  float l=log2(max(d*0.55,0.004))*0.5, k=floor(l), f=l-k;
  vec3 p=vO;
  Rk a=rkMat(p,n,V,L,layer,exp2(-k*2.0),0.075);
  float ts=exp2(-(k+1.0)*2.0);
  Rk b=rkMat(p+7.3,n,V,L,layer,ts,0.075);
  f=smoothstep(0.25,0.75,f);
  a.alb=mix(a.alb,b.alb,f);
  a.n=normalize(mix(a.n,b.n,f));
  a.sh=mix(a.sh,b.sh,f);
  a.h=mix(a.h,b.h,f);   /* the same rock at every distance: the pattern is laid at two sizes and handed over as you near */
  float grey=dot(a.alb,vec3(0.33));
  a.alb=(0.075+0.34*mix(vec3(grey),a.alb,0.45))*mix(vec3(1.04,1.0,0.94),vec3(1.16,0.96,0.80),step(0.72,vK.y))*(0.55+0.75*a.h)*(0.75+0.9*vK.y);
  a.hot=0.0;
  a.sh*=smoothstep(-0.02,0.12,dot(n,L));
  vec3 c=rockLit(a,V,L,layer,0.0,0.02)*uLit;
  float h=vK.z;
  if(h>0.003){
    float e=smoothstep(1.0-h*1.1,1.15-h*0.5,1.0-a.h+0.25);
    c+=mix(vec3(1.4,0.22,0.02),vec3(4.5,2.2,0.6),e*h)*e*h*1.6;
  }
  gl_FragColor=vec4(c,1.0);
  }`;

const VS =
  LOG_PARS_V +
  SPIN +
  `
attribute vec4 aS, aR;
uniform vec3 uE, uSunL;
uniform float uBox, uDen, uW;
uniform float uT;
varying vec3 vN, vO, vV, vL;
flat varying vec4 vK;
void main(){
  vec3 c=(fract(aS.xyz-uE+0.5)-0.5)*uBox;
  float d=length(c), k=(1.0-smoothstep(uBox*0.36,uBox*0.49,d-aS.w))*step(aR.w,uDen);
  float a=uT*uW*(0.3+fract(aR.w*91.7))+aR.w*50.0;
  vec3 ax=normalize(aR.xyz-0.5);
  vec3 p=c+spin(position*aS.w*k,ax,a);
  vN=normal;
  vO=position*aS.w;
  vV=spin(-p,ax,-a);
  vL=spin(uSunL,ax,-a);
  float q=fract(aR.w*57.3);
  vK=vec4(q<0.50 ? 5.0 : q<0.93 ? 7.0 : 2.0,fract(aR.w*13.7),0.0,0.0);
  gl_Position=k>0.002 && aS.w>0.0 ? projectionMatrix*modelViewMatrix*vec4(p,1.0) : vec4(2.0,2.0,2.0,1.0);` +
  LOG_V +
  `}`;

const parts = [],
  UT = { value: 0 },
  SUNL = { value: new V3(0, 0, 1) },
  loc = new V3(),
  Q = new THREE.Quaternion(),
  Qi = new THREE.Quaternion(),
  Z = new V3(0, 0, 1),
  _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  _d = new V3(),
  _q = new THREE.Quaternion(),
  dead = [];

const rockGeo = (s, det) =>
  generateRock({
    form: 'boulder',
    curve: 1,
    seed: [5, 23, 71][s],
    size: 2,
    detail: det,
    facets: [9, 13, 7][s],
    cut: 0.5,
    sharp: 0.5,
    lumps: [0.75, 0.6, 0.95][s],
    rough: 0.5,
    elong: [0.35, 0.05, 0.6][s],
    flat: [0.2, 0.1, 0.3][s],
  });

/* pieces of what has been blown apart: hot at first, tumbling off for good. And the dust it leaves */
const NC = m ? 90 : 170,
  chunks = Array.from({ length: NC }, () => ({ on: false, p: new V3(), v: new V3(), s: 0, t: 0, life: 1, hot: 0 }));
let cMesh, pMesh;
let nextC = 0;

const puffs = Array.from({ length: m ? 26 : 44 }, () => ({
  on: false,
  p: new V3(),
  v: new V3(),
  s: 0,
  t: 0,
  life: 1,
  hot: 0,
  seed: Math.random(),
}));

let nextP = 0;

function make() {
  LAYERS.forEach((L, li) => {
    for (let s = 0; s < SHAPES; s++) {
      const g0 = rockGeo(s, L.det),
        g = new THREE.InstancedBufferGeometry(),
        n = Math.ceil(L.n / SHAPES),
        S = new Float32Array(n * 4),
        R = new Float32Array(n * 4);
      let mr = 0;
      for (let i = 0; i < g0.position.length; i += 3) mr = Math.max(mr, Math.hypot(g0.position[i], g0.position[i + 1], g0.position[i + 2]));
      for (let i = 0; i < g0.position.length; i++) g0.position[i] /= mr;
      g.setAttribute('position', new THREE.BufferAttribute(g0.position, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(g0.normal, 3));
      g.setIndex(new THREE.BufferAttribute(g0.index, 1));
      for (let i = 0; i < n; i++) {
        S.set([Math.random(), Math.random(), Math.random(), L.lo + (L.hi - L.lo) * Math.pow(Math.random(), 2.4)], i * 4);
        R.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      }
      const aS = new THREE.InstancedBufferAttribute(S, 4);
      g.setAttribute('aS', aS);
      g.setAttribute('aR', new THREE.InstancedBufferAttribute(R, 4));
      g.instanceCount = n;
      const U = {
        uE: { value: new V3() },
        uBox: { value: L.box },
        uDen: { value: 0 },
        uW: { value: L.w },
        uT: UT,
        uSunL: SUNL,
        uLit: { value: Light.col },
        tRock,
      };
      const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FRAG }));
      mesh.frustumCulled = false;
      group.add(mesh);
      const e = Math.max(...Array.from({ length: 3 }, (_, i) => Math.abs(g0.position[i])));
      void e;
      parts.push({ L, li, U, S, R, aS, n, pos: g0.position, idx: g0.index });
    }
  });
  {
    const g0 = rockGeo(1, 3),
      g = new THREE.InstancedBufferGeometry();
    let mr = 0;
    for (let i = 0; i < g0.position.length; i += 3) mr = Math.max(mr, Math.hypot(g0.position[i], g0.position[i + 1], g0.position[i + 2]));
    for (let i = 0; i < g0.position.length; i++) g0.position[i] /= mr;
    g.setAttribute('position', new THREE.BufferAttribute(g0.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(g0.normal, 3));
    g.setIndex(new THREE.BufferAttribute(g0.index, 1));
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(NC * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(NC * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = 0;
    cMesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uSunL: SUNL, uLit: { value: Light.col }, tRock },
        vertexShader:
          LOG_PARS_V +
          SPIN +
          `
attribute vec4 iP, iA;
uniform vec3 uSunL;
varying vec3 vN, vO, vV, vL;
flat varying vec4 vK;
void main(){
  vec3 ax=normalize(vec3(fract(iA.x*17.1),fract(iA.x*31.7),fract(iA.x*53.3))-0.5+0.001), sc=vec3(1.0,0.6+0.5*fract(iA.x*7.7),0.5+0.5*fract(iA.x*3.1));
  float a=iA.y*(0.4+2.0*fract(iA.x*91.0))+iA.x*30.0;
  vec3 q=position*sc*iP.w, p=iP.xyz+spin(q,ax,a);
  vN=normalize(normal/sc);
  vO=q;
  vV=spin(-p,ax,-a);
  vL=spin(uSunL,ax,-a);
  vK=vec4(5.0,fract(iA.x*5.3),iA.z,0.0);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);` +
          LOG_V +
          `}`,
        fragmentShader: FRAG,
      }),
    );
    cMesh.frustumCulled = false;
    group.add(cMesh);
  }
  {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(puffs.length * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(puffs.length * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = 0;
    pMesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { tN: { value: noiseTex() }, uLit: { value: Light.col } },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
        vertexShader:
          LOG_PARS_V +
          `
attribute vec4 iP, iA;
varying vec2 vC;
varying vec4 vA;
void main(){
  vC=position.xy;
  vA=iA;
  vec4 mv=modelViewMatrix*vec4(iP.xyz,1.0);
  float a=iA.x*40.0, c=cos(a), s=sin(a);
  mv.xy+=vec2(c*position.x-s*position.y,s*position.x+c*position.y)*iP.w;
  gl_Position=projectionMatrix*mv;` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `uniform sampler2D tN; uniform vec3 uLit; varying vec2 vC; varying vec4 vA; void main(){ ` +
          LOG_F +
          `
 float r=length(vC), t=vA.y;
 vec2 q=vC*0.24+vA.x*vec2(5.0,3.0);
 float n=texture2D(tN,q-t*0.05).r*0.6+texture2D(tN,q*2.7+t*0.08).g*0.4, a=smoothstep(0.0,0.75,1.0-r+(n-0.5)*1.2-t*0.3)*(1.0-t)*(1.0-t)*vA.w;
 if(a<0.004) discard;
 vec3 c=vec3(0.42,0.39,0.35)*uLit*(0.35+1.1*n)+mix(vec3(1.6,0.35,0.05),vec3(5.0,2.6,0.8),vA.z)*vA.z*vA.z*(0.4+n);
 gl_FragColor=vec4(c*a,a);
 }`,
      }),
    );
    pMesh.frustumCulled = false;
    pMesh.renderOrder = 6;
    group.add(pMesh);
  }
}

/* the rest of the belt, seen from inside the solar system: a faint grain of points along its true ring round the sun */
const NB = m ? 1100 : 2200,
  bg = new THREE.BufferGeometry();

{
  const P = new Float32Array(NB * 3),
    v = new V3(),
    pole = new V3(Orb.POLE.x, Orb.POLE.y, Orb.POLE.z),
    X = new V3(1, 0, 0),
    Y = new V3().crossVectors(pole, X);
  for (let i = 0; i < NB; i++) {
    const a = Math.random() * 6.2832,
      r = (2.15 + 1.15 * Math.pow(Math.random(), 0.8)) * AU,
      h = (Math.random() + Math.random() - 1) * 0.3;
    v.copy(X)
      .multiplyScalar(Math.cos(a) * r)
      .addScaledVector(Y, Math.sin(a) * r)
      .addScaledVector(pole, h * r);
    v.multiplyScalar(1 / AU).toArray(P, i * 3);
  }
  bg.setAttribute('position', new THREE.BufferAttribute(P, 3));
}

export const grain = new THREE.Points(
  bg,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...GLOW,
    uniforms: { uO: { value: new V3() }, uK: { value: 0 }, uPx: { value: 1 } },
    vertexShader:
      LOG_PARS_V +
      `
uniform vec3 uO;
uniform float uK, uPx;
varying float vA;
void main(){
  vec3 p=position-uO;
  float d=length(p);
  vA=uK*clamp(0.55/(d*d+0.12),0.05,1.0)*smoothstep(0.004,0.02,d);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p/d*3.0e6,1.0);
  gl_PointSize=uPx*(1.4+0.9*clamp(0.3/d,0.0,1.0));` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `varying float vA; void main(){ ` +
      LOG_F +
      ` vec2 q=gl_PointCoord*2.0-1.0; gl_FragColor=vec4(vec3(0.95,0.88,0.78)*vA*max(0.0,1.0-dot(q,q)),1.0); }`,
  }),
);

grain.frustumCulled = false;
grain.renderOrder = -5;

/** the part round Ceres, 0..1, at a point (true km) */
export const thick = p => {
  const d = p.distanceTo(CERES.C) / CERES.R;
  return CERES.awake && d > 40 ? 0 : sstep(1.16, 1.9, d) * (1 - sstep(24, 36, d));
};

const inField = (p, out) => out.copy(p).sub(CERES.C).applyQuaternion(Qi);
export const on = () => group.visible;
let ride = null; // the rock the ship stands on: { P, i, at, q }

export function update(dt, away = false) {
  Q.setFromAxisAngle(Z, Clock.skyAngle);
  Qi.copy(Q).invert();
  const s = _a.copy(eye).sub(SUN_AT),
    far = s.length() / AU;
  grain.visible = !away && far > 1.4 && far < 6.5;
  if (grain.visible) {
    const u = grain.material.uniforms;
    grain.quaternion.copy(Q);
    u.uO.value.copy(s).applyQuaternion(Qi).divideScalar(AU);
    u.uK.value = 0.5 * sstep(1.4, 1.9, far) * (1 - sstep(4.5, 6.5, far));
    u.uPx.value = (innerHeight / 844) * Math.min(devicePixelRatio || 1, 1.4);
  }
  const k = away ? 0 : thick(eye);
  group.visible = k > 0;
  if (!group.visible) return;
  if (!parts.length) make();
  group.quaternion.copy(Q);
  inField(eye, loc);
  UT.value = state.t;
  SUNL.value.copy(SUN_AT).sub(CERES.C).normalize().applyQuaternion(Qi);
  for (const { L, U } of parts) {
    const b = L.box;
    U.uE.value.set((((loc.x / b) % 1) + 1) % 1, (((loc.y / b) % 1) + 1) % 1, (((loc.z / b) % 1) + 1) % 1);
    U.uDen.value = k;
  }
  for (let i = dead.length - 1; i >= 0; i--) {
    const D = dead[i];
    D.t -= dt;
    if (D.t > 0) continue;
    const o = D.i * 4;
    where(D.P, D.i, _c);
    if (_c.length() < D.P.L.box * 0.4 && D.P.L.box > 1) {
      D.t = 5;
      continue;
    }
    D.P.S[o + 3] = D.s;
    D.P.aS.needsUpdate = true;
    dead.splice(i, 1);
  }
  let n = 0;
  const P = cMesh.geometry.attributes.iP,
    A = cMesh.geometry.attributes.iA;
  for (const c of chunks) {
    if (!c.on) continue;
    c.t += dt;
    if (c.t > c.life) {
      c.on = false;
      continue;
    }
    c.p.addScaledVector(c.v, dt);
    P.setXYZW(n, c.p.x - loc.x, c.p.y - loc.y, c.p.z - loc.z, c.s * Math.min(1, (c.life - c.t) / 3));
    A.setXYZW(n, c.seed, c.t * Math.min(1, 0.5 / Math.sqrt(c.s)), c.hot * Math.exp(-c.t / 3.5), 0);
    n++;
  }
  cMesh.geometry.instanceCount = n;
  cMesh.visible = n > 0;
  P.needsUpdate = A.needsUpdate = true;
  n = 0;
  const P2 = pMesh.geometry.attributes.iP,
    A2 = pMesh.geometry.attributes.iA;
  for (const c of puffs) {
    if (!c.on) continue;
    c.t += dt;
    if (c.t > c.life) {
      c.on = false;
      continue;
    }
    c.p.addScaledVector(c.v, dt);
    c.v.multiplyScalar(Math.exp(-dt * 0.8));
    const q = c.t / c.life;
    P2.setXYZW(n, c.p.x - loc.x, c.p.y - loc.y, c.p.z - loc.z, c.s * (0.35 + 1.5 * Math.pow(q, 0.45)));
    A2.setXYZW(n, c.seed, q, c.hot * Math.exp(-c.t * 1.8), 0.85);
    n++;
  }
  pMesh.geometry.instanceCount = n;
  pMesh.visible = n > 0;
  P2.needsUpdate = A2.needsUpdate = true;
  for (let i = shots.length - 1; i >= 0; i--) if (shots[i](dt) === false) shots.splice(i, 1);
}

/** the middle of rock i of a part, seen from a point in the field (km). from: that point, or the camera */
function where(P, i, out, from = loc) {
  const S = P.S,
    b = P.L.box,
    o = i * 4,
    f = (s, x) => {
      let q = s - x / b + 0.5;
      q -= Math.floor(q);
      return (q - 0.5) * b;
    };
  return out.set(f(S[o], from.x), f(S[o + 1], from.y), f(S[o + 2], from.z));
}

const axis = (P, i, out) => out.set(P.R[i * 4] - 0.5, P.R[i * 4 + 1] - 0.5, P.R[i * 4 + 2] - 0.5).normalize(),
  frac = x => x - Math.floor(x);

const turned = (P, i, out) => {
  const r = Math.fround(P.R[i * 4 + 3]);
  return out.setFromAxisAngle(axis(P, i, _d), state.t * P.L.w * (0.3 + frac(r * 91.7)) + r * 50);
};

/** how far out the rock's surface is along a direction in its own frame (share of its size), and which way it faces
    there */
function skin(P, d, nrm) {
  const p = P.pos,
    ix = P.idx;
  let best = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3,
      b = ix[t + 1] * 3,
      c = ix[t + 2] * 3,
      e1x = p[b] - p[a],
      e1y = p[b + 1] - p[a + 1],
      e1z = p[b + 2] - p[a + 2],
      e2x = p[c] - p[a],
      e2y = p[c + 1] - p[a + 1],
      e2z = p[c + 2] - p[a + 2],
      hx = d.y * e2z - d.z * e2y,
      hy = d.z * e2x - d.x * e2z,
      hz = d.x * e2y - d.y * e2x,
      det = e1x * hx + e1y * hy + e1z * hz;
    if (Math.abs(det) < 1e-12) continue;
    const f = 1 / det,
      sx = -p[a],
      sy = -p[a + 1],
      sz = -p[a + 2],
      u = f * (sx * hx + sy * hy + sz * hz);
    if (u < -1e-5 || u > 1.00001) continue;
    const qx = sy * e1z - sz * e1y,
      qy = sz * e1x - sx * e1z,
      qz = sx * e1y - sy * e1x,
      v = f * (d.x * qx + d.y * qy + d.z * qz);
    if (v < -1e-5 || u + v > 1.00001) continue;
    const l = f * (e2x * qx + e2y * qy + e2z * qz);
    if (l > best) {
      best = l;
      if (nrm) {
        nrm.set(e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x).normalize();
        if (nrm.dot(d) < 0) nrm.negate();
      }
    }
  }
  return best;
}

const _l = new V3(),
  _n = new V3(),
  _r = new V3(),
  _q2 = new THREE.Quaternion();

/** go through the rocks round a point: f(P, i, offset of its middle from the point, radius) */
function each(p, least, f) {
  const D = thick(p);
  if (!D || !parts.length) return;
  inField(p, _l);
  for (const P of parts) {
    if (P.L.hi < least) continue;
    for (let i = 0; i < P.n; i++) {
      const s = P.S[i * 4 + 3];
      if (s < least || P.R[i * 4 + 3] > D) continue;
      where(P, i, _r, _l);
      if (_r.length() - s > P.L.box * 0.42) continue;
      f(P, i, _r, s);
    }
  }
}

/** does the ship run into one? p: true km, moved out of it if so. Returns the size of what it hit, or 0 */
export function bump(p, r) {
  let hit = 0;
  each(p, 0.004, (P, i, c, s) => {
    const d = c.length();
    if (d > s + r) return;
    turned(P, i, _q).invert();
    _b.copy(c)
      .negate()
      .divideScalar(d || 1)
      .applyQuaternion(_q);
    const lim = skin(P, _b) * s + r;
    if (d >= lim) return;
    _b.copy(c)
      .negate()
      .divideScalar(d || 1)
      .applyQuaternion(Q);
    p.addScaledVector(_b, lim - d);
    hit = s;
  });
  return hit;
}

/** the nearest surface of a sizeable rock, km: how fast it is safe to go */
export function room(p) {
  let best = 1e9;
  each(p, 0.05, (P, i, c, s) => {
    best = Math.min(best, c.length() - s);
  });
  return Math.max(0, best);
}

/** the rock you are pointing at, helped a little */
export function aim(p, dir, reach = 160) {
  _c.copy(dir).applyQuaternion(Qi);
  const d = _c.clone();
  let best = null,
    bs = 1;
  each(p, 0.012, (P, i, c, s) => {
    const l = c.length(),
      near = l - s;
    if (near > reach || near < 0) return;
    const a = Math.acos(clamp(c.dot(d) / l, -1, 1)),
      w = Math.asin(Math.min(1, s / l)),
      miss = Math.max(0, a - w);
    if (miss > 0.1) return;
    const score = miss * 9 + (near / reach) * 0.6 - Math.min(0.3, w);
    if (score < bs) {
      bs = score;
      best = { P, i, s, l };
    }
  });
  return best;
}

/** the best rock to land on or to throw: big, near and ahead */
export function pick(p, dir, lo = 1.2, hi = 30) {
  _c.copy(dir).applyQuaternion(Qi);
  const d = _c.clone();
  let best = null,
    bs = 1e9;
  each(p, lo, (P, i, c, s) => {
    if (s > hi) return;
    const l = c.length(),
      score = ((l - s) / Math.pow(s, 1.3)) * (1.6 - c.dot(d) / l);
    if (score < bs) {
      bs = score;
      best = { P, i, s };
    }
  });
  return best;
}

/** a rock's middle now (true km) */
export const placeOf = (r, out) => {
  where(r.P, r.i, out);
  return out.applyQuaternion(Q).add(eye);
};

const shots = [];

/** blow one apart. at: where it is in the field (km) */
function burst(P, i, from) {
  const o = i * 4,
    s = P.S[o + 3];
  if (!s) return;
  where(P, i, _a).add(loc);
  P.S[o + 3] = 0;
  P.aS.needsUpdate = true;
  dead.push({ P, i, s, t: 45 });
  const n = Math.round(clamp(12 + s * 16, 14, m ? 34 : 60)),
    v0 = 0.1 * Math.sqrt(s) + s * 0.05;
  for (let k = 0; k < n; k++) {
    const c = chunks[(nextC = (nextC + 1) % NC)];
    c.on = true;
    c.t = 0;
    c.life = rand(16, 34);
    c.seed = Math.random();
    _b.randomDirection();
    c.p.copy(_a).addScaledVector(_b, s * rand(0.15, 0.8));
    c.v
      .copy(_b)
      .multiplyScalar(v0 * rand(0.3, 1.7))
      .addScaledVector(from, v0 * 0.6);
    c.s = s * (k < 5 ? rand(0.28, 0.46) : 0.05 + 0.22 * Math.pow(Math.random(), 2));
    c.hot = rand(0.35, 1);
  }
  for (let k = 0; k < 9; k++) {
    const c = puffs[(nextP = (nextP + 1) % puffs.length)];
    c.on = true;
    c.t = 0;
    c.life = rand(3.5, 8);
    _b.randomDirection();
    c.p.copy(_a).addScaledVector(_b, s * 0.5);
    c.v.copy(_b).multiplyScalar(v0 * rand(0.5, 1.6));
    c.s = s * rand(1.0, 2.0);
    c.hot = k < 5 ? rand(0.6, 1) : 0.1;
  }
  const d = _b.copy(_a).sub(loc).length();
  state.shake = Math.max(state.shake, clamp((s * 6) / (d + s), 0, 1));
  let t = 0;
  const at = _a.clone();
  shots.push(dt => {
    t += dt;
    if (t > 1.2) return false;
    Lamp.sky(_c.copy(at).sub(loc).applyQuaternion(Q).add(eye), 200 * s * s * Math.exp(-t * 4), s * 2, [1, 0.6, 0.3]);
  });
  if (events.boom) events.boom(clamp((s * 5) / (d * 0.3 + s), 0.12, 0.95), 0.9 + s * 0.5);
  return at;
}

/** fire at a rock. S: the ship */
export function shoot(S, r) {
  const p = inField(_a.copy(S.pos).addScaledVector(S.f, 0.05), new V3()),
    T = clamp(r.l / 45, 0.25, 1.6),
    from = p.clone(),
    tr = Trails.open({ w: 0.0035, grow: 0.002, life: 2.2, smoke: 0.12, step: T / 30 });
  let t = 0;
  shots.push(dt => {
    t += dt;
    const q = Math.min(1, t / T);
    if (!r.P.S[r.i * 4 + 3]) {
      tr.end();
      return false;
    }
    where(r.P, r.i, _b, from).add(from);
    p.copy(from).lerp(_b, q);
    tr.add(_c.copy(p).sub(loc).applyQuaternion(Q).add(eye), 1.3);
    Lamp.sky(_c, 0.35, 0.05, [1, 0.8, 0.5]);
    if (q < 1) return;
    tr.end();
    burst(r.P, r.i, _b.sub(from).normalize().clone());
    return false;
  });
}

/** a bolt from the blasters lands on a rock (blaster.js): small ones burst, big ones take a few more. from: which way
    it came, true directions. Returns true if that broke it */
export function chip(r, from) {
  const s = r.P.S[r.i * 4 + 3];
  if (!s) return true;
  const need = clamp(Math.ceil(s * 9), 1, 16);
  if (!r.P.worn) r.P.worn = new Map();
  const n = (r.P.worn.get(r.i) || 0) + 1;
  if (n < need) {
    r.P.worn.set(r.i, n);
    return false;
  }
  r.P.worn.delete(r.i);
  burst(r.P, r.i, _n.copy(from).applyQuaternion(Qi).clone());
  return true;
}

/** is it still there? */
export const whole = r => r.P.S[r.i * 4 + 3] > 0;

/** put the ship down on a rock, or keep it there. Returns true while the rock has it */
export function stand(S, dt, thr) {
  if (!ride) return false;
  const { P, i } = ride,
    s = P.S[i * 4 + 3];
  if (!group.visible || !s || thr > 0.05) {
    if (s) {
      turned(P, i, _q).premultiply(Q);
      S.pos.addScaledVector(_n.copy(ride.up).applyQuaternion(_q), 0.02);
      S.speed = 0.02;
    }
    ride = null;
    S.rock = null;
    S.landed = false;
    return false;
  }
  turned(P, i, _q).premultiply(Q);
  inField(S.pos, _l);
  where(P, i, _r, _l).add(_l);
  S.pos.copy(ride.at).applyQuaternion(_q).add(_b.copy(_r).applyQuaternion(Q)).add(CERES.C);
  S.q.copy(_q).multiply(ride.q).normalize();
  S.axes();
  S.speed = 0;
  S.landed = true;
  return true;
}

/** the autopilot: fly to a rock and settle on it. Returns true once down */
export function settle(S, dt, r) {
  const { P, i } = r,
    s = P.S[i * 4 + 3];
  if (!s || !group.visible) {
    S.auto = null;
    return false;
  }
  turned(P, i, _q).premultiply(Q);
  inField(S.pos, _l);
  where(P, i, _r, _l).add(_l);
  const mid = _b.copy(_r).applyQuaternion(Q).add(CERES.C).clone(),
    out = _c.copy(S.pos).sub(mid),
    l = out.length();
  out.divideScalar(l);
  const own = out.clone().applyQuaternion(_q2.copy(_q).invert()),
    h = skin(P, own, _n) * s,
    nrm = _n.clone().applyQuaternion(_q),
    gap = l - h;
  if (nrm.dot(out) < 0.3) nrm.copy(out);
  const near = sstep(s * 1.2 + 0.4, 0.05, gap),
    up = _a.copy(out).lerp(nrm, near).normalize().clone(),
    to = _d.copy(out).negate(); // nose at the rock far off, along the ground close to
  const fw = S.f.clone().addScaledVector(up, -S.f.dot(up));
  if (fw.lengthSq() < 0.02) fw.copy(S.u).addScaledVector(up, -S.u.dot(up));
  fw.normalize();
  const f = to
    .clone()
    .lerp(fw, sstep(s * 2.2 + 1.5, s * 0.5 + 0.12, gap))
    .normalize();
  if (Math.abs(f.dot(up)) > 0.97) up.copy(S.u);
  const mx = new THREE.Matrix4().lookAt(new V3(), f, up);
  _q2.setFromRotationMatrix(mx);
  S.q.slerp(_q2, 1 - Math.exp(-dt * 1.8)).normalize();
  S.axes();
  const v = clamp((gap - 0.006) * 0.55, 0.003, 60);
  S.speed += (v - S.speed) * Math.min(1, dt * 3);
  S.pos.addScaledVector(out, -Math.min(gap - 0.006, S.speed * dt));
  S.push = 0.4;
  if (gap > 0.0068) return false;
  ride = {
    P,
    i,
    at: S.pos.clone().sub(mid).applyQuaternion(_q2.copy(_q).invert()),
    q: _q2.clone().multiply(S.q),
    up: _n.copy(up).applyQuaternion(_q2).clone(),
  };
  S.rock = r;
  S.auto = null;
  S.landed = true;
  S.speed = 0;
  return true;
}

export const riding = () => ride;
export const leave = () => {
  ride = null;
};
/** push one away towards a world: it glows at the back and is gone in a few seconds. Returns how big it is, km across */
let sent = null;
export const sentAt = out => (sent && sent.on ? out.copy(sent.p).applyQuaternion(Q).add(CERES.C) : null);

export function throwOne(r, dir) {
  const o = r.i * 4,
    s = r.P.S[o + 3];
  if (!s) return 0;
  const c = chunks[(nextC = (nextC + 1) % NC)];
  c.on = true;
  c.t = 0;
  c.life = 14;
  c.seed = r.P.R[o + 3];
  where(r.P, r.i, c.p).add(loc);
  c.v.set(0, 0, 0);
  c.s = s;
  c.hot = 0.5;
  sent = c;
  r.P.S[o + 3] = 0;
  r.P.aS.needsUpdate = true;
  dead.push({ P: r.P, i: r.i, s, t: 60 });
  if (ride && ride.P === r.P && ride.i === r.i) ride = null;
  const d = dir.clone().applyQuaternion(Qi);
  let t = 0;
  const tr = Trails.open({ w: s * 0.1, grow: s * 0.025, life: 7, smoke: 0.35, step: 0.12 });
  for (let k = 0; k < 8; k++) {
    const p = puffs[(nextP = (nextP + 1) % puffs.length)];
    p.on = true;
    p.t = 0;
    p.life = rand(3, 6);
    p.p
      .copy(c.p)
      .addScaledVector(d, -s * 0.9)
      .addScaledVector(_b.randomDirection(), s * 0.4);
    p.v
      .copy(d)
      .multiplyScalar(-s * 0.25)
      .addScaledVector(_b, s * 0.12);
    p.s = s * rand(0.3, 0.6);
    p.hot = 0.38;
  }
  shots.push(dt => {
    t += dt;
    c.v.addScaledVector(d, dt * s * 1.1 * (1 + t * t));
    tr.add(
      _c
        .copy(c.p)
        .addScaledVector(d, -c.s * 0.7)
        .sub(loc)
        .applyQuaternion(Q)
        .add(eye),
      0.42,
    );
    if (t > 9) {
      tr.end();
      return false;
    }
  });
  if (events.boom) events.boom(0.8, 3);
  return s * 2;
}

export const warm = () => {
  if (!parts.length) make();
  return group;
};

export const debug = { parts, chunks };
