/* What a hit does to a giant. There is no ground there to dig, only cloud and thick gas, so nothing stays open: a hit
   punches a pit down to the hot, dark decks below, the pit's rim piles up, the gas closes over it, stands up in the
   middle and settles, and rings of waves run out round the planet. The place goes on turning as a storm: the bands are
   wound up into a spiral with a dark stain in it, which is drawn out, fades and closes over a minute or so.
   One record per hit. The shape is worked out in the ground's vertices (terrain.js), not built into its patches, so it
   moves every frame; heightAt is the same sum for the ship. Lengths in the world's own km, angles in radians. */
import * as THREE from 'three';
import { R, V3, clamp, sstep, state as game, V4 } from '../engine/world.js';

const N = 8,
  SPEED = 0.115,
  WL = 11.5,
  OPEN = 0.7; // SPEED: of the waves, radians a second. WL: 2 pi / their length

export const GAS_GLSL = `
uniform vec4 uGs[${N}], uGe[${N}];
uniform int uGsN;   // where, and how wide; age, how deep now (less than nothing: it stands up), how strong its waves are, how much of the storm is left
float gasH(vec3 up){
  float h=0.0;
  for(int i=0;i<${N};i++){
    if(i>=uGsN) break;
    vec4 G=uGs[i], E=uGe[i];
    vec3 q=up-G.xyz;
    float d=length(q), k=d/G.w;
    if(E.y!=0.0 && k<3.0){
      vec3 w=q*(5.0/G.w)+float(i)*2.0;
      k*=1.0+0.10*sin(w.x+sin(w.y*1.3)*1.4)+0.07*sin(w.z*2.3+w.y);
      h+=E.y>0.0 ? E.y*(0.26*exp(-(k-1.25)*(k-1.25)*8.0)-exp(-k*k*k)) : -E.y*exp(-k*k*1.8);
    }
    if(E.z>0.0){
      float x=d-E.x*${SPEED.toFixed(3)}-G.w*0.6;
      if(abs(x)<0.75) h+=E.z*sin(x*${WL.toFixed(1)})*exp(-x*x*6.5)*exp(-E.x*0.085)*min(E.x*1.4,1.0);
    }
    }
    return h;
    }
`;

/** for the colours: up turned round each storm (so the bands wind up), how dark the stain is, and how much of it all
    there is */
export const GAS_SWIRL = `
vec3 gasTurn(vec3 up, float t, out float stain, out float keep){
  stain=0.0;
  keep=0.0;
  vec3 v=up;
  for(int i=0;i<${N};i++){
    if(i>=uGsN) break;
    vec4 G=uGs[i], E=uGe[i];
    if(E.w<=0.002) continue;
    vec3 q=v-G.xyz;
    float k=length(q)/(G.w*1.9);
    if(k>2.4) continue;
    float in_=exp(-k*k*1.5), a=in_*2.9*(1.0-exp(-E.x/7.0))*(G.z>0.0 ? 1.0 : -1.0), c=cos(a), s=sin(a);
    v=normalize(v*c+cross(G.xyz,v)*s+G.xyz*dot(G.xyz,v)*(1.0-c));
    keep=max(keep,smoothstep(0.02,0.35,in_)*E.w);
    vec3 p=(v-G.xyz)/G.w;
    float n=vno(p*2.1+float(i)*5.0)*0.6+vno(p*6.3+3.0)*0.4, core=smoothstep(1.35,0.25,k*1.55+(n-0.5)*1.3), arm=smoothstep(0.42,0.75,n)*smoothstep(2.1,0.7,k*1.6);
    stain=max(stain,E.w*clamp(core*0.85+arm*0.55,0.0,1.0));
    }
    return v;
    }
`;

export const gasUniforms = () => ({
  uGs: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 1, 0.1)) },
  uGe: { value: Array.from({ length: N }, () => V4()) },
  uGsN: { value: 0 },
});

/** U: the ground's uniforms */
export function makeGas(U) {
  const list = [];
  const deep = w => {
      const s = Math.max(0, w.t - OPEN),
        T = w.T;
      return w.dep * sstep(0, OPEN, w.t) * Math.exp(-s / (T * 1.15)) * Math.cos((s * Math.PI) / 2 / T);
    },
    left = w => (1 - sstep(48, 85, w.t)) * w.dark;
  const put = () => {
    U.uGsN.value = list.length;
    list.forEach((w, i) => {
      const D = w.t > 45 ? 0 : deep(w);
      w.now = Math.abs(D) < 0.4 ? 0 : D;
      U.uGs.value[i].set(w.d.x, w.d.y, w.d.z, w.a);
      U.uGe.value[i].set(w.t, w.now, w.t < 26 ? w.wave : 0, sstep(0, 1.5, w.t) * left(w));
    });
  };
  return {
    list,
    /** dir, r and depth: km. held: something that goes on digging in one place, a little at a time (then depth is how
        much more) */
    hit(dir, r, depth, held = false) {
      const near = list.find(w => w.t < (held ? 3 : 0.4) && w.d.distanceTo(dir) < w.a * 0.5);
      if (near) {
        if (held) {
          near.t = Math.min(near.t, OPEN);
          near.a = Math.min(near.a + (r / R) * 0.006, (r * 2.4) / R);
        } else near.a = Math.max(near.a, r / R);
        near.dep = Math.min(2300, near.dep + depth);
        near.wave = Math.max(near.wave, Math.min(95, near.dep * 0.1));
        near.T = 2.4 + near.dep / 520;
        if (held && (near.pulse = (near.pulse || 0) + depth) > 260) {
          near.pulse = 0;
          this.ripple(dir, 34);
        }
        return;
      }
      const w = {
        d: new V3().copy(dir).normalize(),
        a: Math.max(0.03, r / R),
        dep: clamp(depth, held ? 20 : 90, 2300),
        t: 0,
        wave: held ? 14 : clamp(20 + r * 0.075, 30, 150),
        dark: clamp(0.35 + r / 900, 0.35, 1),
        T: 0,
        now: 0,
      };
      w.T = 2.4 + w.dep / 520;
      if (list.length >= N) {
        let m = 0;
        const v = q => (q.t > 45 ? left(q) * 0.5 : 1 + q.dep / 900 - q.t * 0.03);
        list.forEach((q, i) => {
          if (v(q) < v(list[m])) m = i;
        });
        list.splice(m, 1);
      }
      list.push(w);
      put();
    },
    /** only waves */
    ripple(dir, k) {
      if (list.length >= N) return;
      list.push({ d: new V3().copy(dir).normalize(), a: 0.03, dep: 0, t: 0, wave: k, dark: 0, T: 3, now: 0 });
    },
    update(dt) {
      if (!list.length) return;
      for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) > (list[i].dark ? 85 : 26)) list.splice(i, 1);
      put();
    },
    get busy() {
      return list.length > 0;
    },
    /** km above (or under) the plain cloud tops */
    heightAt(x, y, z) {
      let h = 0;
      const { sin, exp } = Math;
      for (let i = 0; i < list.length; i++) {
        const w = list[i],
          qx = x - w.d.x,
          qy = y - w.d.y,
          qz = z - w.d.z,
          d = Math.sqrt(qx * qx + qy * qy + qz * qz);
        let k = d / w.a;
        if (w.now && k < 3) {
          const s = 5 / w.a,
            a = qx * s + i * 2,
            b = qy * s + i * 2,
            c = qz * s + i * 2;
          k *= 1 + 0.1 * sin(a + sin(b * 1.3) * 1.4) + 0.07 * sin(c * 2.3 + b);
          h += w.now > 0 ? w.now * (0.26 * exp(-((k - 1.25) ** 2) * 8) - exp(-k * k * k)) : -w.now * exp(-k * k * 1.8);
        }
        if (w.wave && w.t < 26) {
          const e = d - w.t * SPEED - w.a * 0.6;
          if (Math.abs(e) < 0.75) h += w.wave * sin(e * WL) * exp(-e * e * 6.5) * exp(-w.t * 0.085) * Math.min(w.t * 1.4, 1);
        }
      }
      return h;
    },
    clear() {
      list.length = 0;
      U.uGsN.value = 0;
    },
  };
}

/** a giant's damage goes here instead of into the record of the ground, and nothing on it burns or chars until its end
    has begun */
export function soften(B) {
  const D = B.Deform,
    F = B.Fire,
    G = () => B.Gas,
    none = d => ({ x: d.x, y: d.y, z: d.z, r: 1, a: 0.001, depth: 0, t0: game.t, through: false }),
    alive = () => B.state.phase === 'alive' || B.state.phase === 'cut';
  D.add = (d, r, depth) => {
    G().hit(d, r * 1.35, Math.max(depth, r * 0.75));
    return none(d);
  };
  D.mold = (d, r, depth) => {
    G().hit(d, r * 0.75, depth * 0.9, true);
    return none(d);
  };
  D.bore = (d, r, depth) => {
    G().hit(d, r * 1.2, depth * 0.55, true);
    return none(d);
  };
  D.heal = () => 0;
  D.dig = () => {};
  const ig = F.ignite,
    bl = F.bleed;
  F.ignite = (...a) => (alive() ? 0 : ig.apply(F, a));
  F.bleed = (...a) => (alive() ? 0 : bl.apply(F, a));
  F.onMelt = null;
  D.extra = null;
  B.Lava.hit = () => {};
}
