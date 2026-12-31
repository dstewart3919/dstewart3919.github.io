/* Heat waves round anything that is blowing up: a planet, a moon, the sun or two stars colliding. The picture boils
   over the place and shimmers far out round it, in waves that run outwards, strongest just after it bursts and dying
   away as the wreck cools. It only bends what is behind it (post.js, last pass) and adds no light. Two such places at
   a time, the strongest. */
import * as THREE from 'three';
import { V3, eye, clamp, sstep, SUN_AT, SUN_KM, V4 } from '../engine/world.js';
import { SUN, up, hereabouts } from '../worlds/worlds.js';
import { since } from './glare.js';
import { Remnant } from '../deep/nebula.js';
import { Pair, LENGTH } from '../sun/pair.js';

const N = 2;
export const U = { uHw: { value: Array.from({ length: N }, () => V4()) }, uHwN: { value: 0 } };

export const GLSL = `uniform vec4 uHw[${N}]; uniform int uHwN;   // where on the screen, how big it is there (in picture heights), how strong
vec2 heatwave(vec2 uv, float aspect, float time){
  vec2 off=vec2(0.0);
  for(int i=0;i<${N};i++){
    if(i>=uHwN) break;
    vec4 H=uHw[i];
    vec2 v=(uv-H.xy)*vec2(aspect,1.0);
    float l=length(v), x=l/H.z;
    if(x>3.4) continue;
    vec2 d=v/max(l,1e-4);
    float m=H.w*(1.0-smoothstep(0.9,3.4,x));
    m*=0.45+0.55*m;
    float f0=fract(time*0.42), f1=fract(time*0.42+0.5), a=abs(f0*2.0-1.0);
    vec2 q=v/max(H.z,0.10);
    vec2 n0=texture2D(tNoise,q*0.34*exp(-f0*0.75)+0.13).rg-0.5, n1=texture2D(tNoise,q*0.34*exp(-f1*0.75)+0.61).rg-0.5, n=mix(n0,n1,a);          // carried outwards, two copies taking turns
    vec2 g0=texture2D(tNoise,q*1.05*exp(-f0*0.55)+0.37).gr-0.5, g1=texture2D(tNoise,q*1.05*exp(-f1*0.55)+0.83).gr-0.5; n+=mix(g0,g1,a)*0.55;
    float w=sin(x*13.0-time*5.2+n.x*9.0)*0.6+sin(x*27.0-time*8.5+n.y*11.0)*0.28;
    float s=min(H.z,0.42);
    off+=(n*0.150+d*w*0.026*smoothstep(0.0,0.35,x))*m*s*1.9;
    }
  vec2 e=min(uv,1.0-uv); return clamp(off,-0.07,0.07)*smoothstep(0.0,0.06,min(e.x,e.y)); }\n`;

const calm = w => (w.air || w.gas ? 1 : 0.22); // nothing there to boil: only what comes off the melt

const list = [],
  _c = new V3(),
  _d = new V3(),
  _m = new THREE.Matrix3();

/** at: the world in view */
export function update(camera, at) {
  list.length = 0;
  const put = (C, r, k, w) => {
    if (k < 0.015) return;
    _d.subVectors(C, eye);
    const d = _d.length();
    if (at && w !== at && !at.star && !at.far && at.state.phase !== 'gone') {
      const t = _c.subVectors(at.C, eye).dot(_d) / d;
      if (t > 0 && t < d && _c.lengthSq() - t * t < (at.R * 0.985) ** 2) return;
    } /* behind the ground */
    _d.divideScalar(d).applyMatrix3(_m.setFromMatrix4(camera.matrixWorldInverse));
    if (_d.z > -0.05) return;
    const tan = Math.tan((camera.fov * Math.PI) / 360),
      s = Math.tan(Math.min(1.25, Math.asin(clamp(r / d, 0, 0.95)))) / (2 * tan);
    if (s < 0.004) return;
    list.push([_d.x / -_d.z / (2 * tan * camera.aspect) + 0.5, _d.y / -_d.z / (2 * tan) + 0.5, Math.min(s, 0.75), k]);
  };
  for (const w of up()) {
    if (!hereabouts(w) || w.iced) continue;
    const S = w.state;
    if (S.phase === 'cracking') put(w.C, w.R, (0.18 + 0.62 * clamp(S.crack, 0, 1)) * calm(w), w);
    else if (S.phase === 'gone') {
      const g = since.get(w) || 0;
      put(
        w.C,
        w.R * (1 + 0.55 * (1 - Math.exp(-g / 2.5)) + 0.8 * (1 - Math.exp(-g / 14))),
        Math.min(1, 0.7 + g) * (0.85 * Math.exp(-g / 9) + 0.35 * Math.exp(-g / 32)) * (1 - sstep(70, 100, g)) * calm(w),
        w,
      );
    }
  }
  if (!at || !at.far) {
    const S = SUN.state,
      G = SUN.G0 || 1;
    if (S.phase === 'cracking')
      put(
        SUN_AT,
        SUN_KM * (Pair.on ? G * 1.6 : Math.max(SUN.G, 0.3)),
        Pair.on ? 0.75 * sstep(0.55, 1, Pair.t / LENGTH) : 0.25 + 0.5 * sstep(1, 60, SUN.G / G),
        SUN,
      );
    else if (S.phase === 'gone' && Remnant.k > 0) {
      const g = SUN.dead || 0;
      put(
        SUN_AT,
        Math.max(1e6 * G, Remnant.r * 0.8, 0.13 * eye.distanceTo(SUN_AT)),
        Math.min(1, 0.6 + g) * (0.9 * Math.exp(-g / 12) + 0.35 * Math.exp(-g / 38)) * (1 - sstep(80, 110, g)),
        SUN,
      );
    }
  }
  list.sort((a, b) => b[3] * (0.1 + b[2]) - a[3] * (0.1 + a[2]));
  const n = Math.min(N, list.length);
  for (let i = 0; i < n; i++) U.uHw.value[i].set(...list[i]);
  U.uHwN.value = n;
}
