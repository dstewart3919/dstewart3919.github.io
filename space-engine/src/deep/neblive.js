/* The nebula answers. The ship ploughs a hollow through the gas and leaves it glowing; a charge from the ship (Fire)
   tears a hole in it with a bright, piled-up rim. The glow fades in seconds, and the gas drifts back into the hollows
   in the better part of a minute.
   Trails are kept in a small block of space round the ship that goes along with it (64 cells a side, read by the
   nebula's shader as a 3D picture whose far side joins its near side, so nothing has to be moved). Holes are up to
   four balls. Lengths in the nebula's own: 1 = its half width. */
import * as THREE from 'three';
import { V3, clamp, sstep, state, V4 } from '../engine/world.js';

const N = 64,
  CELL = 0.005,
  SIZE = N * CELL,
  NB = 4;

const data = new Uint8Array(N * N * N * 2),
  a = new Float32Array(N * N * N),
  b = new Float32Array(N * N * N),
  tag = new Int32Array(N * N * N).fill(-1e9);

const tex = new THREE.Data3DTexture(data, N, N, N);
tex.format = THREE.RGFormat;
tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
tex.minFilter = tex.magFilter = THREE.LinearFilter;
tex.needsUpdate = true;

export const U = {
  tWk: { value: tex },
  uWc: { value: new THREE.Vector4(9, 9, 9, 0) },
  uBl: { value: Array.from({ length: NB }, () => new THREE.Vector4(0, 0, 0, 1)) },
  uBk: { value: Array.from({ length: NB }, () => V4()) },
  uBn: { value: 0 },
};

export const GLSL = `uniform sampler3D tWk; uniform vec4 uWc, uBl[${NB}], uBk[${NB}]; uniform int uBn;
/* what has been done to the gas at p. gone: how much of it is away, more: how much is piled up, and the light it gives off */
vec3 stirred(vec3 p, out float gone, out float more){
  gone=0.0;
  more=0.0;
  vec3 e=vec3(0.0);
  if(uWc.w>0.0){
    vec3 q=abs(p-uWc.xyz);
    float m=max(q.x,max(q.y,q.z));
    if(m<${(SIZE * 0.48).toFixed(4)}){
      vec2 w=texture(tWk,p/${SIZE.toFixed(4)}).rg*(1.0-smoothstep(${(SIZE * 0.36).toFixed(4)},${(SIZE * 0.48).toFixed(4)},m));
      gone=w.r;
      e=mix(vec3(0.20,0.42,1.25),vec3(1.1,0.55,1.25),w.g)*w.g*w.g*30.0;
    }
  }
  for(int i=0;i<${NB};i++){ if(i>=uBn) break; vec4 B=uBl[i], K=uBk[i]; float x=length(p-B.xyz)/B.w; if(x>1.9) continue; x+=(nz(p*7.0/max(B.w*9.0,0.4)+float(i)*0.3)-0.5)*0.55; gone=max(gone,K.x*(1.0-smoothstep(0.55,0.98,x))); float s=(x-1.05)/0.17, r=exp(-s*s); more+=r*K.y; e+=mix(vec3(1.25,0.62,0.30),vec3(0.35,0.80,1.45),smoothstep(0.8,1.15,x))*(r*K.z+exp(-x*x*3.5)*K.w); } return e; }\n`;

const idx = (i, j, k) => ((k & 63) * N + (j & 63)) * N + (i & 63),
  key = (i, j, k) => ((i >> 6) * 73856093) ^ ((j >> 6) * 19349663) ^ ((k >> 6) * 83492791);

/** put some in: a ball at p, r wide, g how much gas it takes away, h how bright */
function stamp(p, r, g, h) {
  const c = Math.ceil(r / CELL) + 1,
    x = Math.floor(p.x / CELL),
    y = Math.floor(p.y / CELL),
    z = Math.floor(p.z / CELL);
  for (let k = z - c; k <= z + c; k++)
    for (let j = y - c; j <= y + c; j++)
      for (let i = x - c; i <= x + c; i++) {
        const d = Math.hypot((i + 0.5) * CELL - p.x, (j + 0.5) * CELL - p.y, (k + 0.5) * CELL - p.z) / r;
        if (d >= 1.5) continue;
        const o = idx(i, j, k),
          t = key(i, j, k);
        if (tag[o] !== t) {
          tag[o] = t;
          a[o] = b[o] = 0;
        }
        const w = 1 - sstep(0.35, 1, d),
          v = Math.exp(-d * d * 2.2);
        a[o] = Math.max(a[o], g * w);
        b[o] = Math.max(b[o], h * v);
      }
}

const last = new V3(9, 9, 9),
  _p = new V3();
let acc = 0,
  live = 0;
const shots = [],
  holes = [];
export const events = { bang() {} };
/** from the ship, along f */
export function shoot(p, f) {
  if (shots.length < 3) shots.push({ p: p.clone().addScaledVector(f, 0.012), f: f.clone(), t: 0 });
}

export function blast(p, r) {
  if (holes.length >= NB - 1) holes.shift();
  holes.push({ p: p.clone(), r, t: 0 });
  events.bang(p, r);
}

/** p: the ship, in the nebula's own lengths */
export function update(dt, p, f) {
  const d = last.distanceTo(p);
  if (d > 0.25) {
    last.copy(p);
    live = 0;
    tag.fill(-1e9);
    a.fill(0);
    b.fill(0);
  } else if (d > CELL * 0.35) {
    const n = Math.min(24, Math.ceil(d / (CELL * 0.7)));
    for (let i = 1; i <= n; i++) {
      _p.copy(last).lerp(p, i / n);
      stamp(_p, 0.011, 0.9, 0);
      stamp(_p.addScaledVector(f, -0.009), 0.0105, 0, 1);
    }
    last.copy(p);
    live = 70;
  }
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.t += dt;
    s.p.addScaledVector(s.f, dt * 0.115);
    stamp(s.p, 0.014, 0.7, 1);
    live = 70;
    if (s.t > 2.1) {
      shots.splice(i, 1);
      blast(s.p, 0.075);
    }
  }
  for (let i = holes.length - 1; i >= 0; i--) if ((holes[i].t += dt) > 60) holes.splice(i, 1);
  let n = 0;
  for (const h of holes) {
    const g = h.t,
      back = 1 - sstep(16, 60, g);
    U.uBl.value[n].set(h.p.x, h.p.y, h.p.z, h.r * (0.12 + 0.88 * (1 - Math.exp(-g * 0.9))) * (1 - 0.35 * sstep(16, 60, g)));
    U.uBk.value[n++].set(
      Math.min(1, g * 4) * back,
      1.3 * Math.min(1, g) * back,
      Math.min(1, g * 2) * (9 * Math.exp(-g / 7) + 0.9 * back),
      Math.min(1, g * 2.5) * 9 * Math.exp(-g / 1.5),
    );
  }
  for (const s of shots)
    if (n < NB) {
      U.uBl.value[n].set(s.p.x, s.p.y, s.p.z, 0.011);
      U.uBk.value[n++].set(0, 0, 4, 60);
    }
  U.uBn.value = n;
  U.uWc.value.set(p.x, p.y, p.z, live > 0 ? 1 : 0);
  if (live <= 0) return;
  live -= dt;
  acc += dt;
  if (acc < 0.08) return;
  const ka = Math.exp(-acc / 26),
    kb = Math.exp(-acc / 13),
    x = Math.floor(p.x / CELL) - 32,
    y = Math.floor(p.y / CELL) - 32,
    z = Math.floor(p.z / CELL) - 32;
  acc = 0;
  for (let k = z; k < z + N; k++)
    for (let j = y; j < y + N; j++) {
      let o0 = ((k & 63) * N + (j & 63)) * N;
      for (let i = x; i < x + N; i++) {
        const o = o0 + (i & 63);
        if (a[o] < 0.004 && b[o] < 0.004) {
          if (data[o * 2] || data[o * 2 + 1]) data[o * 2] = data[o * 2 + 1] = 0;
          continue;
        }
        if (tag[o] !== key(i, j, k)) {
          a[o] = b[o] = 0;
          data[o * 2] = data[o * 2 + 1] = 0;
          continue;
        }
        a[o] *= ka;
        b[o] *= kb;
        data[o * 2] = a[o] * 255;
        data[o * 2 + 1] = Math.min(1, b[o]) * 255;
      }
    }
  tex.needsUpdate = true;
  void clamp;
  void state;
}

export function clear() {
  shots.length = holes.length = 0;
  U.uBn.value = 0;
}
