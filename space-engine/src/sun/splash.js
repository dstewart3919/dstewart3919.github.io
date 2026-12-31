/* Blobs of the sun thrown into space: they fly up in arcs, stretch along their way, and fall back in, each with a
   little ring of waves where it lands. One pool, one draw call. Lengths in star radii, times in seconds. */
import * as THREE from 'three';
import { MOBILE, V3, LATE, GLOW, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, rand } from '../engine/world.js';
import * as Sun from './sun.js';

const N = MOBILE ? 110 : 200,
  PULL = 0.085,
  list = Array.from({ length: N }, () => ({ on: false, p: new V3(), v: new V3(), s: 0, t: 0, seed: 0 }));
let next = 0,
  mesh = null,
  live = 0;
const g = new THREE.InstancedBufferGeometry();
g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
g.setIndex([0, 1, 2, 0, 2, 3]);
const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage),
  aV = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
g.setAttribute('aP', aP);
g.setAttribute('aV', aV);
g.instanceCount = 0;

export function init(group) {
  mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      ...GLOW,
      uniforms: { ...LATE.U, tS: Sun.skin, uStar: Sun.colour },
      vertexShader:
        LOG_PARS_V +
        `
attribute vec4 aP, aV;
varying vec2 q;
varying vec2 k;
varying float nf;
void main(){
  q=position.xy;
  k=vec2(aV.w,fract(aP.w*77.0));
  vec4 c=modelViewMatrix*vec4(aP.xyz,1.0);
  vec3 v=(modelViewMatrix*vec4(aV.xyz,0.0)).xyz, e=normalize(c.xyz), a=v-e*dot(v,e);
  float l=length(a);
  a=l>1e-4*length(v) ? a/l : vec3(0.0,1.0,0.0);
  vec3 s=normalize(cross(a,e));
  float w=aP.w*length(modelViewMatrix[0].xyz), long_=1.0+2.6*min(l/max(length(v),1e-6),1.0);
  nf=smoothstep(2.5,9.0,-c.z/max(w,1e-9)); /* a blob thrown at the camera fades out before it gets there: one used to fill the whole screen with red cloud */
  c.xyz+=w*(a*q.y*long_+s*q.x);
  gl_Position=projectionMatrix*c;` +
        LOG_V +
        `}`,
      fragmentShader:
        LOG_PARS_F +
        `
uniform highp sampler2D tSceneD;
uniform sampler2D tS;
uniform vec3 uSceneP, uStar;
varying vec2 q;
varying vec2 k;
varying float nf;
void main(){` +
        LOG_F +
        `
 if(uSceneP.z<0.5 || gl_FragDepth*0.9998>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 vec3 n=texture2D(tS,vec2(q.x*0.16+k.y,q.y*0.24+k.y*3.7)).rgb;
 float y=q.y*0.5+0.5, wide=0.25+0.75*smoothstep(0.0,0.8,y);
 float r=length(vec2(q.x/wide,q.y<0.35 ? 0.0 : (q.y-0.35)/0.65))+(n.g-0.5)*0.9;
 float b=(1.0-smoothstep(0.25,0.95,r))*smoothstep(0.0,0.35,y);
 b*=(0.25+1.3*n.b*n.g+0.7*pow(n.g,2.0))*nf;
 if(b<0.004) discard;
 float h=b*0.95*k.x;
 vec3 c=mix(vec3(0.95,0.16,0.02),vec3(1.0,0.50,0.10),smoothstep(0.05,0.45,h));
 c=mix(c,vec3(1.0,0.86,0.58),smoothstep(0.45,1.1,h));
 b=b/(1.0+b*0.9);
 gl_FragColor=vec4(c*vec3(1.0,0.82,0.66)*b*0.95*k.x*uStar,1.0);
 }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.layers.set(LATE.LAYER);
  mesh.visible = false;
  group.add(mesh);
}

const _a = new V3(),
  _b = new V3();

/** throw some out. dir: from where, n: how many, power: 0..1, wide: how far round the pit they start (radii) */
export function burst(dir, n, power, wide = 0.05) {
  for (let i = 0; i < n; i++) {
    const b = list[next];
    next = (next + 1) % N;
    _a.randomDirection();
    _a.addScaledVector(dir, -_a.dot(dir)).normalize();
    b.on = true;
    b.t = 0;
    b.seed = Math.random();
    b.p
      .copy(dir)
      .addScaledVector(_a, wide * rand(0.4, 1))
      .normalize()
      .multiplyScalar(1.0);
    b.v
      .copy(b.p)
      .multiplyScalar((0.13 + 0.22 * power) * rand(0.45, 1.15))
      .addScaledVector(_a, rand(0.02, 0.1 + 0.05 * power));
    b.s = rand(0.01, 0.026) * (0.8 + 0.7 * power);
  }
}

/** eyeAt: the eye from the star's middle, s: the star's radius, both in the group's units. alive: there is still
    something to fall into */
export function update(dt, eyeAt, s, alive) {
  if (!mesh) return;
  live = 0;
  for (const b of list) {
    if (!b.on) continue;
    b.t += dt;
    const l = b.p.length();
    b.v.addScaledVector(b.p, (-PULL * dt) / (l * l * l));
    b.p.addScaledVector(b.v, dt);
    const fall = b.v.dot(b.p) < 0;
    if (!alive || b.t > 16 || (fall && b.p.length() < 1 + Sun.heightAt(b.p))) {
      b.on = false;
      if (alive && b.s > 0.023) Sun.ripple(b.p, 0.1 + b.s * 3);
      continue;
    }
    const o = live++ * 4;
    _b.copy(b.p).multiplyScalar(s).sub(eyeAt);
    aP.array[o] = _b.x;
    aP.array[o + 1] = _b.y;
    aP.array[o + 2] = _b.z;
    aP.array[o + 3] = b.s * s * Math.min(1, 0.3 + b.t * 2);
    aV.array[o] = b.v.x;
    aV.array[o + 1] = b.v.y;
    aV.array[o + 2] = b.v.z;
    aV.array[o + 3] = Math.max(0.35, 1.25 - b.t * 0.11);
  }
  g.instanceCount = live;
  mesh.visible = live > 0;
  if (live) aP.needsUpdate = aV.needsUpdate = true;
}

export function clear() {
  for (const b of list) b.on = false;
  if (mesh) mesh.visible = false;
}

export const debug = {
  get live() {
    return live;
  },
  get mesh() {
    return mesh;
  },
  list,
};
