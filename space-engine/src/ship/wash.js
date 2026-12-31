/* What the engines blow off the ground when the ship is low: dust on land (in the world's own colour), spray over
   water. Puffs are thrown out and back from under the nozzles, stay where they were made, swell and thin out. One
   pool, one draw call. Positions in true km. */
import * as THREE from 'three';
import { SPLASH_OLD } from '../engine/settings.js';
import { MOBILE, V3, eye, sunDir, rand, clamp, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { noiseTex } from '../destroy/billow.js';
import { movers } from '../engine/world.js';

const N = MOBILE ? 110 : 200,
  w = new Float64Array(N * 3),
  v = new Float32Array(N * 3),
  age = new Float32Array(N).fill(9),
  life = new Float32Array(N).fill(1),
  size = new Float32Array(N),
  seed = new Float32Array(N),
  kind = new Float32Array(N),
  P = new Float32Array(N * 3),
  A = new Float32Array(N * 4),
  g = new THREE.InstancedBufferGeometry();

g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
g.setIndex([0, 1, 2, 0, 2, 3]);
g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage));
g.instanceCount = 0;

const mat = new THREE.ShaderMaterial({
  uniforms: {
    tN: { value: null },
    uCol: { value: new V3() },
    uSpray: { value: new V3(0.8, 0.86, 0.9) },
    uDay: { value: 1 },
    uGlow: { value: 0 },
  },
  transparent: true,
  depthWrite: false,
  vertexShader:
    LOG_PARS_V +
    `
attribute vec3 iP;
attribute vec4 iA;
varying vec2 vC;
varying vec4 vA;
varying float vNr;
void main(){
  vC=position.xy;
  vA=iA;
  vec4 mv=modelViewMatrix*vec4(iP,1.0);
  float an=iA.z*40.0+iA.y*(fract(iA.z*7.0)-0.5)*1.5, c=cos(an), s=sin(an);
  mv.xy+=vec2(c*position.x-s*position.y,s*position.x+c*position.y)*iA.x;
  vNr=smoothstep(0.05,0.17,-mv.z)*smoothstep(0.0,0.012,iA.x);
  gl_Position=projectionMatrix*mv;` +
    LOG_V +
    `}`,
  fragmentShader:
    LOG_PARS_F +
    `
uniform sampler2D tN;
uniform vec3 uCol, uSpray;
uniform float uDay, uGlow;
varying vec2 vC;
varying vec4 vA;
varying float vNr;
void main(){` +
    LOG_F +
    `
 float t=vA.y, spray=floor(vA.w), k=fract(vA.w);
 vec2 q=vC*0.22+vec2(vA.z*5.0,vA.z*3.0);
 float n=texture2D(tN,q-t*0.04).r*0.6+texture2D(tN,q*2.6+t*0.07).g*0.4;
    float d=length(vC), a=vNr*smoothstep(0.0,0.6,1.0-d+(n-0.5)*1.3-t*0.25)*(1.0-t)*(1.0-t)*smoothstep(0.0,0.06,t)*k;
    if(a<0.004) discard;
    vec3 c=mix(uCol,uSpray,spray)*(uDay*(0.55+0.7*n)+0.015);
    c+=vec3(0.62,0.34,1.0)*uGlow*exp(-t*9.0)*0.10;
    gl_FragColor=vec4(c*a,a);
    }`,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
});

export const mesh = new THREE.Mesh(g, mat);
mesh.frustumCulled = false;
mesh.renderOrder = 6;
mesh.visible = false;

const DUST = {
  earth: [0.4, 0.34, 0.26],
  moon: [0.34, 0.33, 0.32],
  mars: [0.56, 0.31, 0.18],
  comet: [0.62, 0.7, 0.76],
  ceres: [0.3, 0.29, 0.28],
  exo: [0.4, 0.33, 0.27],
};

let next = 0,
  due = 0;

const up = new V3(),
  r = new V3(),
  o = new V3(),
  l = new V3();

movers.push((from, by, q) => {
  if (!mesh.visible) return;
  for (let i = 0; i < N; i++) {
    if (age[i] >= 1) continue;
    const j = i * 3;
    o.fromArray(w, j).sub(from).applyQuaternion(q).add(from).add(by);
    w[j] = o.x;
    w[j + 1] = o.y;
    w[j + 2] = o.z;
    o.fromArray(v, j).applyQuaternion(q).toArray(v, j);
  }
});

/** S: the ship. k: how hard the engines push. alt: true km to the ground, gear: the height it stands at */
export function update(dt, S, k, alt, gear) {
  mat.uniforms.tN.value = noiseTex();
  up.copy(S.pos).sub(S.at.C).normalize();
  mat.uniforms.uDay.value = clamp(up.dot(sunDir) * 3 + 0.2, 0, 1);
  mat.uniforms.uGlow.value = k;
  mat.uniforms.uCol.value.fromArray(DUST[S.at.name] || DUST.earth);
  const reach = clamp(1 - (alt - gear) / 0.13, 0, 1) * clamp(k - 0.35, 0, 1.6) * clamp(1.3 - S.speed / 0.5, 0, 1);
  due += dt * reach * (MOBILE ? 46 : 80);
  due = Math.min(due, 6);
  if (reach > 0) {
    const sea = (S.at.ground.isWater || S.at.ground.isSea)(S.at.toLocal(S.pos, l).normalize()) ? 1 : 0;
    if (!sea && !SPLASH_OLD && S.at.River && S.at.River.level(l) !== null) due = 0;
    if (sea && !SPLASH_OLD && S.at.Surf && S.at.Surf.near > 0.6 && S.at.ground.calmSea()) due = 0; // the sea near by has its own (seafx.js)
    while (due >= 1) {
      due -= 1;
      const i = next;
      next = (i + 1) % N;
      const a = rand(0, 6.2832);
      r.copy(S.r)
        .multiplyScalar(Math.cos(a))
        .addScaledVector(S.f, Math.sin(a) * 0.8 - 0.75);
      r.addScaledVector(up, -r.dot(up));
      const q = r.length() || 1;
      r.divideScalar(q);
      o.copy(S.pos)
        .addScaledVector(S.f, -0.038)
        .addScaledVector(up, -alt + 0.006)
        .addScaledVector(S.r, rand(-0.012, 0.012))
        .addScaledVector(r, rand(0.01, 0.035));
      w.set([o.x, o.y, o.z], i * 3);
      const sp = rand(0.05, 0.13) * (0.5 + 0.5 * reach) * Math.min(1.4, q);
      v.set([r.x * sp + up.x * sp * 0.12, r.y * sp + up.y * sp * 0.12, r.z * sp + up.z * sp * 0.12], i * 3);
      age[i] = 0;
      life[i] = rand(1.6, 3.6);
      size[i] = rand(0.012, 0.026) * (0.6 + 0.6 * reach);
      seed[i] = Math.random();
      kind[i] = sea + Math.min(0.95, 0.35 + 0.5 * reach);
    }
  } else due = 0;
  let m = 0;
  const f = Math.exp(-dt * 1.5);
  for (let i = 0; i < N; i++) {
    if (age[i] >= 1) continue;
    age[i] += dt / life[i];
    if (age[i] >= 1) continue;
    const j = i * 3;
    for (let c = 0; c < 3; c++) {
      w[j + c] += v[j + c] * dt;
      v[j + c] *= f;
    }
    P[m * 3] = w[j] - eye.x;
    P[m * 3 + 1] = w[j + 1] - eye.y;
    P[m * 3 + 2] = w[j + 2] - eye.z;
    A.set([size[i] * (1 + 2.6 * Math.pow(age[i], 0.6)), age[i], seed[i], kind[i]], m * 4);
    m++;
  }
  g.instanceCount = m;
  mesh.visible = m > 0;
  if (m) {
    g.attributes.iP.needsUpdate = true;
    g.attributes.iA.needsUpdate = true;
  }
}
