/* Embers: sparks carried off anything that is still hot. They start yellow, wander on the hot gas, cool to red and go
   out. One pool of points, one draw call. */
import * as THREE from 'three';
import { MOBILE, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, GLOW } from '../engine/world.js';

export function makeEmbers(eye) {
  const N = MOBILE ? 520 : 1300,
    w = new Float32Array(N * 3),
    v = new Float32Array(N * 3),
    age = new Float32Array(N).fill(9),
    life = new Float32Array(N).fill(1),
    P = new Float32Array(N * 3),
    A = new Float32Array(N * 3),
    sizes = new Float32Array(N),
    seed = Float32Array.from({ length: N }, () => Math.random());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aA', new THREE.BufferAttribute(A, 3).setUsage(THREE.DynamicDrawUsage));
  g.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 900 } },
    transparent: true,
    depthWrite: false,
    ...GLOW,
    // aA: size in km, heat 1..0, flicker. Never smaller than a pixel or so: a far spark gets dimmer instead
    vertexShader:
      LOG_PARS_V +
      `
attribute vec3 aA;
uniform float uPx;
varying vec2 vA;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  float px=aA.x*uPx/max(-mv.z,1e-3);
  vA=vec2(aA.y,aA.z*min(1.0,px/1.3)*(1.0-smoothstep(14.0,40.0,px)));
  gl_PointSize=clamp(px,2.2,18.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `varying vec2 vA; void main(){ ` +
      LOG_F +
      ` float d=length(gl_PointCoord*2.0-1.0), k=smoothstep(1.0,0.1,d); if(k<0.01) discard;
    vec3 c=mix(vec3(1.3,0.10,0.01),vec3(4.2,1.25,0.16),smoothstep(0.15,0.65,vA.x));
    c=mix(c,vec3(6.5,4.0,1.5),smoothstep(0.75,1.0,vA.x)*k);
    gl_FragColor=vec4(c*k*vA.y*1.5,1.0);
    }`,
  });
  const mesh = new THREE.Points(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.visible = false;
  let next = 0;
  return {
    mesh,
    /** p, vel: km and km/s. size: km */
    add(p, vel, size, secs) {
      const i = next,
        o = i * 3;
      next = (i + 1) % N;
      w[o] = p.x;
      w[o + 1] = p.y;
      w[o + 2] = p.z;
      v[o] = vel.x;
      v[o + 1] = vel.y;
      v[o + 2] = vel.z;
      age[i] = 0;
      life[i] = secs;
      seed[i] = Math.random();
      A[o] = 0;
      sizes[i] = size;
    },
    update(dt, now, pxPerUnit) {
      mat.uniforms.uPx.value = pxPerUnit;
      let m = 0;
      const f = Math.exp(-dt * 0.28);
      for (let i = 0; i < N; i++) {
        if (age[i] >= 1) continue;
        age[i] += dt / life[i];
        if (age[i] >= 1) continue;
        const o = i * 3,
          s = seed[i] * 40,
          a = 95 * dt; // the hot gas swirls, so they wander
        v[o] = v[o] * f + Math.sin(w[o + 1] * 0.0011 + now * 1.3 + s) * a;
        v[o + 1] = v[o + 1] * f + Math.sin(w[o + 2] * 0.0012 - now * 1.1 + s * 1.7) * a;
        v[o + 2] = v[o + 2] * f + Math.sin(w[o] * 0.001 + now * 0.9 + s * 0.6) * a;
        w[o] += v[o] * dt;
        w[o + 1] += v[o + 1] * dt;
        w[o + 2] += v[o + 2] * dt;
        const q = m * 3,
          t = age[i];
        P[q] = w[o] - eye.x;
        P[q + 1] = w[o + 1] - eye.y;
        P[q + 2] = w[o + 2] - eye.z;
        A[q] = sizes[i];
        A[q + 1] = 1 - t;
        A[q + 2] = Math.min(1, t * 14) * Math.min(1, (1 - t) * 3) * (0.65 + 0.35 * Math.sin(now * (9 + seed[i] * 14) + s));
        m++;
      }
      g.setDrawRange(0, m);
      mesh.visible = m > 0;
      if (m) {
        g.attributes.position.needsUpdate = true;
        g.attributes.aA.needsUpdate = true;
      }
    },
    clear() {
      age.fill(9);
      g.setDrawRange(0, 0);
      mesh.visible = false;
    },
    get live() {
      return g.drawRange.count;
    },
  };
}
