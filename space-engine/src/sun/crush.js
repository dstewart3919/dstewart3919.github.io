/* The last of a star's collapse, drawn on the finished picture and not by making the star smaller: what is round one
   point on the screen is sucked in towards it and smeared along the way in, like the stars stretching as the jump
   drive charges. Not evenly: that only looks like zooming (v88). The circle is cut into bands of random width, and
   each is sucked in at its own moment, in no order, until all of them have gone. star.js sets it; the last pass of
   post.js applies it.
   localStorage space-engine-collapse = round: even all round, as in v83 to v87; = scale: the star itself shrinks to
   nothing and the picture is left alone, as up to v82. */
import { COLLAPSE } from '../engine/settings.js';
import * as THREE from 'three';

const MODE = COLLAPSE;

export const OFF = MODE === 'scale',
  ROUND = MODE === 'round';
const N = 11;

/** uCrush: where on the screen (0..1, 0..1), how wide the pull reaches (in screen heights; never past the nearest edge
    of the screen, so nothing is asked for that was not drawn), how hard it pulls all round (0 none .. 1 full: the
    middle is drawn at about a quarter of its size). uBand: the bands: which way (radians), half how wide, how hard
    now. uBandK: the hardest of them */
export const CRUSH = {
  uCrush: { value: new THREE.Vector4(0.5, 0.5, 0.2, 0) },
  uBand: { value: Array.from({ length: N }, () => new THREE.Vector3(0, 1, 0)) },
  uBandK: { value: 0 },
};

export const CRUSH_GLSL = `uniform vec4 uCrush; uniform vec3 uBand[${N}]; uniform float uBandK;
vec3 crush(vec2 uv, float asp, vec3 c, inout vec2 q){
  vec2 un=vec2(1.0/asp,1.0), v=(uv-uCrush.xy)*vec2(asp,1.0);
  float l=max(length(v),1e-4), u=l/uCrush.z, h=uCrush.w;
  vec2 d=v/l*un;
  if(uBandK>0.0){
    float a=atan(v.y,v.x)+(0.10*sin(l*34.0)+0.05*sin(l*71.0+1.7))*(1.0-smoothstep(0.12,0.42,l)), keep=1.0-h;
    for(int i=0;i<${N};i++){
      float x=abs(mod(a-uBand[i].x+3.14159265,6.2831853)-3.14159265)/uBand[i].y;
      keep*=1.0-uBand[i].z*(1.0-smoothstep(0.35,1.15,x));
    }
    h=mix(h,1.0-keep,smoothstep(0.0,0.05,l)); /* not right in the middle, where they all meet */
  }
  if(h<=0.003) return c; float r=u<1.0 ? l*(1.0+2.8*h*(1.0-u)*(1.0-u)) : l;   /* drawn in, easing to nothing at the rim of the circle */
  vec2 e=(step(vec2(0.0),d)-uCrush.xy)/(sign(d)*max(abs(d),vec2(1e-4)));
  float far=max(min(e.x,e.y)-0.004,r), len=min(h*(0.012+0.24*r)*smoothstep(0.0,0.35,u)*mix(0.06,1.0,smoothstep(0.0,0.30,far-r)),far*0.5), from=min(r,far-len);   /* how far out along the way in it is smeared; at the edge of the picture, inwards instead, never past it */
  len*=1.0-0.65*smoothstep(0.9,2.0,u);
  float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  vec3 a=vec3(0.0), m=vec3(0.0);
  float ws=0.0;
  for(int i=0;i<26;i++){
    float k=(float(i)+j)/26.0, w=1.0-0.75*k;
    vec3 s=min(texture2D(tColor,uCrush.xy+d*(from+len*k)).rgb,vec3(3.0));
    a+=s*w;
    ws+=w;
    m=max(m,s*w);
  }
  q=uCrush.xy+d*r; return mix(c,mix(a/ws,m,0.12),smoothstep(0.0,0.12,h)); }
`;

const C = CRUSH.uCrush.value,
  B = CRUSH.uBand.value,
  own = B.map(() => ({ at: 0, t: 9, k: 0 }));

/** new bands. They cover the whole round between them, uneven in width, and go in no order */
export function scatter() {
  const w = B.map(() => 0.45 + Math.random()),
    sum = w.reduce((a, b) => a + b, 0),
    order = B.map((_, i) => i).sort(() => Math.random() - 0.5);
  let a = Math.random() * 6.2832;
  B.forEach((b, i) => {
    const s = (w[i] / sum) * 6.2832;
    b.set((a + s / 2) % 6.2832, s * 0.62, 0);
    a += s;
    own[i].at = order[i] / (N - 1);
    own[i].t = 9;
    own[i].k = 0;
  });
}

/** every frame, before anything sets it: let go quickly, so the picture springs back as the star bursts */
export function ease(dt) {
  const f = Math.exp(-dt * 7);
  C.w *= f;
  if (C.w < 0.004) C.w = 0;
  let m = 0;
  B.forEach((b, i) => {
    const o = own[i];
    o.t += dt;
    b.z *= f;
    if (o.t < 1.1) b.z = Math.max(b.z, o.k * Math.sin(Math.PI * Math.pow(Math.max(0, o.t) / 1.1, 0.6)));
    if (b.z < 0.004) b.z = 0;
    m = Math.max(m, b.z);
  });
  CRUSH.uBandK.value = m;
}

/** where on the screen, and how wide */
export function aim(x, y, wide) {
  C.x = x;
  C.y = y;
  C.z = wide;
}

/** an even pull from all round, without bands: the light closing in on you as you fall into the black hole (plunge.js) */
export function set(x, y, wide, k) {
  if (OFF) return;
  aim(x, y, wide);
  C.w = Math.min(1, k);
}

/** a few bands are tugged in and let go again */
export function tug(k) {
  if (OFF || ROUND) return;
  for (let n = 0; n < 4; n++) {
    const o = own[Math.floor(Math.random() * N)];
    if (o.t > 0.8) {
      o.t = -Math.random() * 0.35;
      o.k = k * (0.6 + 0.4 * Math.random());
    }
  }
}

/** the last fall. x: how far along, 0 to 1 */
export function pull(x) {
  if (OFF) return;
  const S = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  if (ROUND) {
    C.w = Math.pow(S(0, 1, x), 1.3);
    return;
  }
  let m = 0;
  B.forEach((b, i) => {
    b.z = Math.max(b.z, S(own[i].at * 0.66, own[i].at * 0.66 + 0.26, x));
    m = Math.max(m, b.z);
  });
  CRUSH.uBandK.value = m;
  C.w = 0.85 * S(0.82, 1, x);
}

/** how hard, on the whole */
export const hard = () => 1 - (1 - C.w) * (1 - B.reduce((a, b) => a + b.z, 0) / N);
