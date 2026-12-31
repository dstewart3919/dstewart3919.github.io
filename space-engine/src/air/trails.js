/* What is left hanging in the sky behind something that burned its way through the air: a line that glows white and
   orange just behind it, cools to red, and drifts on as pale smoke in the sun until it thins out. For the ship's
   re-entry, falling rocks and shooting stars. One pool, one draw call. Points are kept in true km from the middle of
   the Earth, so a trail stays where it was made. Never thinner than a pixel or so, so a trail can also be seen from
   orbit. */
import * as THREE from 'three';
import { MOBILE, V3, eye, state, sunDir, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { movers } from '../engine/world.js';

const N = MOBILE ? 8 : 14,
  M = 56,
  verts = N * M * 2;
const P = new Float32Array(verts * 3),
  A = new Float32Array(verts * 4),
  g = new THREE.BufferGeometry(); // A: side, age (s), heat 0..1, how thick the smoke is
g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
g.setAttribute('aA', new THREE.BufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage));

{
  const ix = [];
  for (let t = 0; t < N; t++)
    for (let i = 0; i < M - 1; i++) {
      const o = (t * M + i) * 2;
      ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    }
  g.setIndex(ix);
}

const mat = new THREE.ShaderMaterial({
  uniforms: { uDay: { value: 1 } },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader:
    LOG_PARS_V +
    `attribute vec4 aA; varying vec4 vA; void main(){ vA=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); ` +
    LOG_V +
    `}`,
  fragmentShader:
    LOG_PARS_F +
    `uniform float uDay; varying vec4 vA; void main(){ ` +
    LOG_F +
    ` float x=abs(vA.x), t=vA.y, h=vA.z; if(h+vA.w<0.004) discard; float core=exp(-x*x*7.0), soft=(1.0-x*x)*(1.0-x*x);
    float T=h*exp(-t*0.75);
    vec3 fire=vec3(2.6,0.5,0.06)*smoothstep(0.02,0.35,T)+vec3(3.0,2.0,0.8)*smoothstep(0.35,0.9,T)+vec3(1.5,2.0,2.6)*smoothstep(0.85,1.3,T);
    float a=vA.w*soft*0.55;
    gl_FragColor=vec4(fire*core+(vec3(0.72,0.66,0.62)*uDay+0.012)*a,a); }`,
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

const list = Array.from({ length: N }, () => ({
  n: 0,
  open: false,
  life: 1,
  p: new Float64Array(M * 3),
  t: new Float64Array(M),
  h: new Float32Array(M),
  w: 1,
  grow: 1,
  smoke: 1,
}));

/** start a trail. w: half its width at first, grow: km it widens a second, life: s, smoke: 0..1. Returns { add(p,
    heat), end() } */
export function open({ w = 0.02, grow = 0.02, life = 25, smoke = 1, step = 0.05 } = {}) {
  let T = list.find(q => !q.n && !q.open) || list.filter(q => !q.open).sort((a, b) => a.t[a.n - 1] - b.t[b.n - 1])[0];
  if (!T) return { add() {}, end() {} };
  T.n = 0;
  T.open = true;
  Object.assign(T, { w, grow, life, smoke, step, last: -9 });
  const own = (T.id = {});
  return {
    add(p, heat = 1) {
      if (T.id !== own) return;
      const now = state.t;
      if (T.n < 2 || now - T.last >= T.step) {
        if (T.n === M) {
          T.p.copyWithin(0, 3);
          T.t.copyWithin(0, 1);
          T.h.copyWithin(0, 1);
          T.n--;
        }
        T.n++;
        T.last = now;
      }
      const i = T.n - 1;
      T.p[i * 3] = p.x;
      T.p[i * 3 + 1] = p.y;
      T.p[i * 3 + 2] = p.z;
      T.t[i] = now;
      T.h[i] = heat;
    },
    end() {
      if (T.id === own) T.open = false;
    },
  };
}

const a = new V3(),
  d = new V3(),
  s = new V3();

movers.push((from, by, q) => {
  for (const T of list)
    for (let i = 0; i < T.n; i++) {
      a.fromArray(T.p, i * 3)
        .sub(from)
        .applyQuaternion(q)
        .add(from)
        .add(by);
      T.p[i * 3] = a.x;
      T.p[i * 3 + 1] = a.y;
      T.p[i * 3 + 2] = a.z;
    }
});

export function update(px) {
  // px: pixels per unit at distance 1
  let any = false;
  const now = state.t;
  mat.uniforms.uDay.value = 0.35 + 0.65 * Math.max(0, Math.min(1, a.copy(eye).normalize().dot(sunDir) * 4 + 0.6));
  for (let q = 0; q < N; q++) {
    const T = list[q],
      o0 = q * M * 2;
    if (T.n && !T.open && now - T.t[T.n - 1] > T.life) T.n = 0;
    if (T.n) any = true;
    for (let i = 0; i < M; i++) {
      const o = o0 + i * 2,
        on = T.n > 1,
        k = Math.min(i, Math.max(0, T.n - 1)),
        age = on ? now - T.t[k] : 0,
        live = on && i < T.n ? Math.max(0, 1 - age / T.life) : 0;
      if (on) {
        const f = Math.max(0, k - 1),
          e = Math.min(T.n - 1, k + 1);
        a.set(T.p[k * 3] - eye.x, T.p[k * 3 + 1] - eye.y, T.p[k * 3 + 2] - eye.z);
        d.set(T.p[e * 3] - T.p[f * 3], T.p[e * 3 + 1] - T.p[f * 3 + 1], T.p[e * 3 + 2] - T.p[f * 3 + 2]);
        s.crossVectors(d, a);
        const l = s.length();
        if (l > 1e-12) s.divideScalar(l);
        const L = a.length(),
          w0 = T.w + T.grow * age,
          w = Math.max(w0, (L / px) * 0.9),
          thin = Math.min(1, w0 / w + 0.25),
          near = Math.min(1, Math.max(0, (L - 0.5) / 1.5)); /* not when you are inside it */
        for (const z of [0, 1]) {
          const j = o + z,
            sg = z ? 1 : -1;
          P[j * 3] = a.x + s.x * w * sg;
          P[j * 3 + 1] = a.y + s.y * w * sg;
          P[j * 3 + 2] = a.z + s.z * w * sg;
          A[j * 4] = sg;
          A[j * 4 + 1] = age;
          A[j * 4 + 2] = i < T.n ? T.h[k] * near : 0;
          A[j * 4 + 3] = live * live * T.smoke * Math.min(1, T.h[k] * 1.5) * Math.min(1, (T.w * 6) / w0 + 0.12) * thin * near;
        }
      } else
        for (const z of [0, 1]) {
          const j = o + z;
          P[j * 3] = P[j * 3 + 1] = P[j * 3 + 2] = 0;
          A[j * 4 + 2] = A[j * 4 + 3] = 0;
        }
    }
  }
  mesh.visible = any;
  if (any) {
    g.attributes.position.needsUpdate = true;
    g.attributes.aA.needsUpdate = true;
  }
}
