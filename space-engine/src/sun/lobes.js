/* A dying star does not grow and shrink like a zoomed picture: it gives way in places (v88, the user's wish). The ball
   is parted into sectors, scattered at random and different each time.
     while it swells     each heave throws a few sectors out and drags others in; the rest catches up behind them
     as it falls in      every sector goes in its own time: some cave in early, some stand for a moment as ragged
                         towers, then they follow, until all of it meets at the middle
     the last fall       again one after the other, deeper
   The shape is a factor on the star's radius for each direction. sun.js adds it to its other dents (the same sum in
   the shader and in code), so light, waves and flying plasma all follow it.
   localStorage space-engine-collapse = round: even all round, as in v83 to v87. */
import { COLLAPSE } from '../engine/settings.js';
import * as THREE from 'three';

const { sin, exp } = Math,
  MODE = COLLAPSE;

export const ROUND = MODE === 'round' || MODE === 'scale',
  N = 16;

export const U = {
  uLb: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 1, 0)) },
  uLw: { value: new Float32Array(N).fill(4) },
  uLk: { value: 0 },
}; // uLb: which way a sector looks, and how far out (above 0) or in it is, as a share of the radius. uLw: how narrow. uLk: is there anything at all

export const HEAD = `uniform vec4 uLb[${N}]; uniform float uLw[${N}], uLk;`;

export const GLSL = `
if(uLk>0.0){
  float g=1.0, w=1.0+0.26*sin(u.x*9.0+sin(u.y*7.0)*1.6)*sin(u.z*8.0+u.y*5.0)+0.10*sin(u.y*23.0+sin(u.z*19.0)*1.3);
  for(int i=0;i<${N};i++){
    if(uLb[i].w!=0.0){
      float x=(1.0-dot(u,uLb[i].xyz))*uLw[i]*w;
      g*=1.0+uLb[i].w*exp(-x*x);
    }
  }
  h+=RM*(clamp(g,0.36,1.36)-1.0);
}`;

/** the same sum, for one direction (a unit vector): how far out, as a share of the radius */
export function at(x, y, z) {
  if (!(U.uLk.value > 0)) return 0;
  let g = 1;
  const w = 1 + 0.26 * sin(x * 9 + sin(y * 7) * 1.6) * sin(z * 8 + y * 5) + 0.1 * sin(y * 23 + sin(z * 19) * 1.3);
  for (let i = 0; i < N; i++) {
    const b = U.uLb.value[i];
    if (b.w) {
      const k = (1 - (x * b.x + y * b.y + z * b.z)) * U.uLw.value[i] * w;
      g *= 1 + b.w * exp(-k * k);
    }
  }
  return Math.min(1.36, Math.max(0.36, g)) - 1;
}

const own = Array.from({ length: N }, () => ({ lag: 0, late: 0, puff: 0, to: 0, t: 9 })),
  rnd = (a, b) => a + (b - a) * Math.random(),
  v = new THREE.Vector3();

/** how far anything reaches [out, in], as shares of the radius */
export function reach() {
  let hi = 0,
    lo = 0;
  if (U.uLk.value > 0)
    for (const b of U.uLb.value) {
      const g = at(b.x, b.y, b.z);
      hi = Math.max(hi, g);
      lo = Math.min(lo, g);
    }
  return [Math.min(0.36, hi * 1.25), Math.max(-0.64, lo * 1.25)];
}

/** new sectors, for a new death */
export function scatter() {
  v.randomDirection();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v),
    order = own.map((_, i) => i).sort(() => Math.random() - 0.5);
  own.forEach((o, i) => {
    const z = 1 - ((i + 0.5) * 2) / N,
      r = Math.sqrt(1 - z * z),
      a = i * 2.39996 + rnd(-0.35, 0.35),
      b = U.uLb.value[i];
    v.set(r * Math.cos(a), r * sin(a), z + rnd(-0.12, 0.12))
      .normalize()
      .applyQuaternion(turn);
    b.set(v.x, v.y, v.z, 0);
    U.uLw.value[i] = 2 / rnd(0.3, 0.62) ** 2;
    o.lag = (order[i] / (N - 1) - 0.5) * 2;
    o.late = own.length ? ((order[i] * 7 + 3) % N) / (N - 1) : 0;
    o.puff = o.to = 0;
    o.t = 9;
  });
  U.uLk.value = 1;
}

/** one heave: some sectors out, some in. eye: more of them on the side you see. k: how strong */
export function heave(k, eye) {
  const near = own
    .map((o, i) => [i, U.uLb.value[i].x * eye.x + U.uLb.value[i].y * eye.y + U.uLb.value[i].z * eye.z + rnd(-0.9, 0.9)])
    .sort((a, b) => b[1] - a[1]);
  near.slice(0, 7).forEach(([i], n) => {
    const o = own[i];
    o.to = (n % 2 ? -rnd(0.07, 0.14) : rnd(0.08, 0.17)) * k;
    o.t = -rnd(0, 0.45);
  });
}

/** each frame while it swells and trembles */
export function swell(dt) {
  own.forEach((o, i) => {
    o.t += dt;
    const e = o.t < 0 ? 0 : o.t < 0.35 ? Math.sin(((o.t / 0.35) * Math.PI) / 2) : exp(-(o.t - 0.35) / 1.1);
    U.uLb.value[i].w = Math.abs(o.to * e) < 0.002 ? 0 : o.to * e;
  });
}

/** each frame as it falls. f: the size of the whole at a given moment, q: now. A sector is where the whole will be a
    little later, or was a little before */
export function fall(f, q) {
  const on = Math.min(1, Math.max(0, (q - 0.06) / 0.12)),
    last = Math.max(0, q - 0.7) / 0.25;
  own.forEach((o, i) => {
    let a = 0;
    if (q < 0.7) {
      a = (f(Math.max(0, Math.min(0.62, q - o.lag * 0.115 * on))) / f(q) - 1) * (1 - Math.max(0, Math.min(1, (q - 0.6) / 0.1)));
      a += 0.05 * on * sin(q * 60 + i * 2.1) * (q < 0.6 ? 1 : 0);
    } else {
      const s = Math.min(1, Math.max(0, (last - o.late * 0.62) / 0.3));
      a = -0.56 * s * s * (3 - 2 * s);
    }
    U.uLb.value[i].w = Math.min(0.36, Math.max(-0.6, a));
  });
}

export function clear() {
  U.uLk.value = 0;
  for (const b of U.uLb.value) b.w = 0;
}
