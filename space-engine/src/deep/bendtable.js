/* How light runs round a black hole, worked out once (v85). A ray used to be followed step by step, up to 100 steps on
   a phone and 160 elsewhere, for every pixel of every frame. But the paths never change: each is a flat curve that
   depends only on how wide of the middle it was aimed (b, in radii of the hole). So the curves are drawn once into a
   picture, exactly (u'' = 1.5 u^2 - u, u = 1/r, against the angle gone round), and a pixel looks up where its own ray
   crosses the disc, and which way it leaves.
     across   the aim: left half, rays that fall in (b under 2.598); right half, rays that get away. Both finest at the
              edge between the two, where light goes round and round
     up       how far along the curve, as a share of the way to its end (falls in) or its closest point (gets away: the
              way out is the way in, mirrored)
     r: how close there (share of the closest), g: the angle to the end or the closest point, less a quarter turn, b:
     the angle at which a given closeness is reached, a: 1 / the closest distance
   localStorage space-engine-hole = steps: followed step by step as up to v84. */
import { HOLE_STEPS } from '../engine/settings.js';
import * as THREE from 'three';

export const OLD = HOLE_STEPS;

const N = 192,
  M = 256,
  BC = 1.5 * Math.sqrt(3),
  Q = Math.PI / 2;

export const T = { value: null };

/** make it if it is not made yet (about 20 ms) */
export function need() {
  if (OLD || T.value) return;
  const D = new Uint16Array(2 * N * M * 4),
    half = THREE.DataUtils.toHalfFloat;
  for (let side = 0; side < 2; side++)
    for (let i = 0; i < N; i++) {
      const s = Math.max(i / (N - 1), 0.008),
        w = s * s * s,
        b = side ? BC / Math.max(1 - w, 2e-4) : BC * Math.max(1 - w, 1e-3),
        h = Math.min(0.006, b / 220),
        U = [0];
      let u = 0,
        v = 1 / b,
        end = 0,
        top = 1;
      const a = x => 1.5 * x * x - x;
      for (let k = 1; k < 9000; k++) {
        const k1 = a(u),
          u2 = u + (v * h) / 2,
          v2 = v + (k1 * h) / 2,
          k2 = a(u2),
          u3 = u + (v2 * h) / 2,
          v3 = v + (k2 * h) / 2,
          k3 = a(u3),
          u4 = u + v3 * h,
          v4 = v + k3 * h,
          k4 = a(u4),
          un = u + (h * (v + 2 * v2 + 2 * v3 + v4)) / 6,
          vn = v + (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
        if (side && vn <= 0) {
          const q = v / (v - vn);
          end = (k - 1 + q) * h;
          top = u + (v * h * q) / 2;
          U.push(un);
          break;
        }
        if (!side && un >= 1) {
          end = (k - 1 + (1 - u) / (un - u)) * h;
          U.push(un);
          break;
        }
        u = un;
        v = vn;
        U.push(u);
      }
      if (!end) ((end = (U.length - 1) * h), (top = side ? u : 1));
      const at = p => {
        const x = p / h,
          k = Math.min(Math.floor(x), U.length - 2);
        return Math.min(top, U[k] + (U[k + 1] - U[k]) * (x - k));
      };
      let k = 0;
      for (let j = 0; j < M; j++) {
        const y = j / (M - 1),
          o = (j * 2 * N + side * N + i) * 4,
          f = 1 - (1 - y) * (1 - y),
          want = f * top;
        while (k < U.length - 2 && U[k + 1] < want) k++;
        let p = Math.min(end, (k + Math.min(1, (want - U[k]) / Math.max(U[k + 1] - U[k], 1e-12))) * h);
        if (y === 1) p = end;
        D[o] = half(y === 1 ? 1 : at(y * end) / top);
        D[o + 1] = half(end - Q);
        D[o + 2] = half(side ? p - Math.asin(f) : p);
        D[o + 3] = half(top);
      }
    }
  const t = new THREE.DataTexture(D, 2 * N, M, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  T.value = t;
}

/** the same call as the step by step one (blackhole.js), with its gas and its colours */
export const GLSL = `uniform sampler2D tBends;
vec4 bhBend(float x, float y){ return texture2D(tBends,vec2(x,(0.5+clamp(y,0.0,1.0)*${(M - 1).toFixed(1)})/${M}.0)); }
void holeTrace(vec3 o, vec3 rd, out vec3 col, out float T, out vec3 d, out float dead){ col=vec3(0.0); T=1.0; dead=0.0; d=rd;
  float r0=length(o), c, s2;
  vec3 n=o/r0;
  c=dot(rd,n);
  vec3 e=rd-n*c;
  s2=max(length(e),1e-5);
  e/=s2;
  float b=r0*s2/sqrt(max(1.0-s2*s2/r0,1e-5)), u0=1.0/r0;
  bool away=c>0.0, free=b>${BC.toFixed(6)};
  if((free && r0<1.5) || (r0<1.015 && !away)){ dead=1.0; return; }
  float w=free ? 1.0-${BC.toFixed(6)}/b : 1.0-b/${BC.toFixed(6)}, x=(0.5+pow(max(w,1e-7),0.3333333)*${(N - 1).toFixed(1)})/${2 * N}.0+(free ? 0.5 : 0.0);
  vec4 k=bhBend(x,0.5);
  float whole=k.g+${Q.toFixed(6)}, top=free ? k.a : 1.0, f=clamp(u0/top,0.0,1.0), p0=bhBend(x,1.0-sqrt(1.0-f)).b;
  if(free) p0+=asin(f);
  p0=min(p0,whole);
  float end=away ? p0 : free ? 2.0*whole-p0 : whole-p0; if(!free && !away) dead=1.0;
  float A=dot(uAz,n), B=dot(uAz,e), a0=atan(-A,B); if(a0<0.0) a0+=3.14159265;
  for(int i=0;i<4;i++){
    float a=a0+float(i)*3.14159265;
    if(a>=end || T<0.01) break;
    float p=away ? p0-a : p0+a;
    bool in_=!away;
    if(p>whole){
      p=2.0*whole-p;
      in_=false;
    }
    float u=bhBend(x,p/whole).r*top, R=1.0/max(u,1e-5);
    if(R<1.6 || R>11.0) continue;
    vec3 er=n*cos(a)+e*sin(a), ea=e*cos(a)-n*sin(a), q=er*R, v=normalize(er*(in_ ? -1.0 : 1.0)*sqrt(max(1.0/(b*b)-u*u*(1.0-u),0.0))*R*R+ea*R);
    float hg=0.045*R+0.03;
    vec3 hz=vec3(1.0,0.52,0.20)*min(hg/max(abs(dot(v,uAz)),0.02),2.2)*smoothstep(2.3,3.2,R)*(1.0-smoothstep(6.0,11.0,R))*0.030*pow(3.0/R,1.5); /* the haze over and under the disc: half before it, half behind */
    col+=T*hz; bhDisc(q,R,v,col,T); col+=T*hz; }
  d=n*cos(end)+e*sin(end); }`;
