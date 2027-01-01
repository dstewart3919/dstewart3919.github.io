/* Down into the sun, or any other star. Under the bright skin there is no floor, only layers, and they are where they
   truly are:
     to 30% of the way in    the boiling part: columns of hot gas as wide as countries rise bright and sink dark,
                             brighter and thicker the deeper you go
     at 30%                  the shear: the inside turns as one piece, the outside does not, and where they rub the gas
                             is drawn into long ropes of magnetism
     30% to 75%              the still part: nothing boils. Light itself wanders about in here for tens of thousands of
                             years before it finds the way out
     below 75%               the core, where hydrogen burns to helium: blue-white, dense, full of small flashes
   One march through a volume, like the dive into a giant (depths.js), whose hooks it borrows: while the ship is in a
   star, Depths.now.as is this module and everything asks it instead.
   The scale of the picture grows with the room there is, as the ship's speed does, so the gas goes past at one pace
   all the way and nothing jumps. */
import * as Grain from '../picture/grain.js';
import * as THREE from 'three';
import { V3, eye, state, clamp, sstep, MOBILE } from '../engine/world.js';
import { W } from '../air/weather.js';
import * as Depths from '../ship/depths.js';

const STEPS = MOBILE ? 24 : 36,
  now = Depths.now;

export const U = {
  ...Grain.U,
  tNoise: W.tNoise,
  uX: { value: new V3() },
  uY: { value: new V3() },
  uZ: { value: new V3() },
  uO: { value: new V3() },
  uDeep: { value: 0 },
  uRad: { value: 7e5 },
  uSc: { value: 500 },
  uT: { value: 0 },
  uK: { value: 0 },
  uTint: { value: new V3(1, 1, 1) },
};

export const FS = `
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform vec3 uX, uY, uZ, uO, uTint;
uniform float uDeep, uRad, uSc, uT, uK;
varying vec2 vUv;
float n3(vec3 p){ return clamp((texture(tNoise,p).r-0.5)*1.75+0.5,0.0,1.0); }
float ridge(float n, float k){ return pow(1.0-abs(n*2.0-1.0),k); }
float h1(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
${Grain.GLSL}
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY), C=vec3(0.0);
  float T=1.0, jit=grain(), D=uRad-uDeep, x0=uDeep/uRad, t=0.10;
  for(int i=0;i<${STEPS};i++){
    float dt=0.085+t*${MOBILE ? '0.155' : '0.105'}, s=t+dt*(0.2+0.6*jit);
    t+=dt;
    if(T>0.02 && s<17.0){
      vec3 p=rd*s, q=p+uO;
      float x=1.0-length(vec3(p.xy*uSc,D+p.z*uSc))/uRad;
      vec3 em;
      float od;
      if(x<-0.0008){ em=vec3(1.0,0.62,0.26)*0.8; od=0.02; }
      else {
        float still=smoothstep(0.275,0.325,x), core=smoothstep(0.68,0.80,x), shear=exp(-pow((x-0.300)/0.020,2.0));
        em=vec3(0.0);
        od=0.0;
        if(still<0.99){ /* it boils: tall columns, hot going up, dark coming down, with bright threads where they rub */
          float a=n3(q*vec3(0.075,0.075,0.030)-vec3(0.0,0.0,uT*0.0045)), b=n3(q*vec3(0.19,0.19,0.085)+a*0.45-vec3(0.0,0.0,uT*0.010)), c=n3(q*vec3(0.52,0.52,0.24)+b*0.35-vec3(0.0,0.0,uT*0.022));
          float e=s<6.0 ? n3(q*vec3(1.5,1.5,0.62)+c*0.5-vec3(0.0,0.0,uT*0.04)) : 0.5, f=a*0.46+b*0.32+c*0.16+e*0.06, hot=smoothstep(0.44,0.62,f), th=ridge(b,14.0)*(0.3+1.2*c)+0.9*ridge(c,16.0)*exp(-s*0.14)+0.9*ridge(e,14.0)*(1.0-smoothstep(3.0,6.0,s)), g=smoothstep(0.0,0.27,x);
          vec3 lo=mix(vec3(0.17,0.012,0.001),vec3(0.34,0.050,0.004),g), hi=mix(vec3(1.05,0.36,0.045),vec3(1.12,0.58,0.15),g);
          em=mix(lo,hi,hot*hot)*(0.45+0.9*c)+vec3(1.15,0.80,0.36)*(0.8*pow(hot,4.0)*c*c+1.5*th*(0.12+hot));
          od=0.07+0.75*hot+0.05*g;
          em*=1.0-still;
          od*=1.0-still;
          }
        if(shear>0.02){ /* ropes of magnetism, drawn out along the way it turns */
          float a=n3(q*vec3(0.020,0.16,0.42)+vec3(uT*0.006,0.0,0.0)), b=n3(q*vec3(0.055,0.48,1.15)+a*0.6+vec3(uT*0.013,0.0,0.0));
          float r=ridge(a,8.0)*1.0+ridge(b,8.0)*0.85*exp(-s*0.32);
          em+=shear*(mix(vec3(0.62,0.13,0.03),vec3(0.50,0.12,0.42),a)*0.22+mix(vec3(1.2,0.72,0.28),vec3(0.70,0.50,1.4),b)*r*2.3);
          od+=shear*(0.10+0.55*r);
          }
        if(still>0.01 && core<0.99){ /* still, and full of light that goes nowhere */
          float a=n3(q*0.040+uT*0.0012), b=n3(q*0.125+a*0.5-uT*0.002), y=smoothstep(0.32,0.74,x), w=still*(1.0-core), v=smoothstep(0.35,0.72,a*0.6+b*0.4);
          em+=w*mix(vec3(1.1,0.48,0.13),vec3(1.05,0.42,0.42),y)*(0.05+0.80*v*v*v+1.5*ridge(b,20.0)*v); od+=w*(0.045+0.16*v); }
        if(core>0.01){ /* the fire itself */
          float a=n3(q*0.070+vec3(uT*0.003,-uT*0.002,0.0)), b=n3(q*0.135+a*0.8+vec3(0.0,uT*0.006,-uT*0.004)), c=n3(q*0.36+b*0.6-uT*0.011), r=mix(ridge(b,12.0),ridge(b,5.0)*0.5,smoothstep(3.0,9.0,s))*0.95+ridge(c,11.0)*0.75*exp(-s*0.35);
          float hub=exp(-(1.0-x)*(1.0-x)*26.0), fd=1.0/(1.0+s*s*0.016);
          em+=core*(mix(vec3(0.10,0.006,0.03),vec3(0.70,0.10,0.05),a*a*a)*0.62+mix(vec3(1.35,0.62,0.30),vec3(0.95,1.0,1.40),smoothstep(0.35,0.7,a))*r*r*(0.4+6.0*a*a*a)*fd*1.9*smoothstep(0.3,2.2,s)+vec3(1.30,0.66,0.30)*hub*hub*b*b*b*1.5);
          od+=core*(0.10+0.42*r+0.22*a+0.25*hub);
          }
          }
      float k=1.0-exp(-od*dt); C+=T*k*em; T*=1.0-k; } }
  /* past the end of the march: the light of the middle, seen through whatever lies between */
  {
    float down=-rd.z, miss=down>0.0 ? D*sqrt(max(1.0-down*down,0.0))/uRad : D/uRad, see=smoothstep(0.24,0.62,x0), up=smoothstep(-0.2,0.9,rd.z);
    vec3 far_=mix(mix(vec3(0.62,0.17,0.022),vec3(0.95,0.52,0.18),smoothstep(0.0,0.25,x0)),mix(vec3(0.40,0.16,0.055),vec3(0.17,0.035,0.085),smoothstep(0.35,0.75,x0)),smoothstep(0.26,0.34,x0));
    far_*=1.0-0.45*up*smoothstep(0.02,0.3,x0);
    far_+=see*(vec3(1.05,0.50,0.32)*exp(-miss*7.5)*0.42+vec3(1.35,1.02,0.80)*exp(-miss*miss*260.0)*(2.6-1.7*smoothstep(0.78,0.93,x0)));
    C+=T*far_;
    }
  /* sparks: light bouncing from place to place in the still part, and in the core each a little burst of fusion */
  {
    float still=smoothstep(0.31,0.38,x0), core=smoothstep(0.66,0.80,x0);
    if(still>0.0) for(int k=0;k<4;k++){
      float r=0.8+1.0*float(k);
      vec3 q=(rd*r+uO)*1.7, id=floor(q), f=fract(q)-0.5;
      float h=h1(id+float(k)*17.0), ph=uT*(0.7+1.6*h)+h*40.0, n=floor(ph), e=fract(ph);
      if(h>0.60){
        vec3 o=(vec3(h1(id+n*1.3),h1(id+n*2.1+4.0),h1(id+n*3.7+9.0))-0.5)*0.8, o2=(vec3(h1(id+n*1.3+1.3),h1(id+n*2.1+6.1),h1(id+n*3.7+12.7))-0.5)*0.8;
        vec3 m=mix(o,o2,smoothstep(0.0,1.0,e)*(1.0-core));
        float g=dot(f-m,f-m), fl=mix(sin(3.14159*e),exp(-e*7.0)*2.2,core);
        C+=still*mix(vec3(1.0,0.80,0.52),vec3(0.80,0.92,1.4),smoothstep(0.45,0.75,x0))*fl*(exp(-g*mix(2600.0,900.0,core))*2.6+exp(-g*90.0)*0.12)/(0.6+0.35*float(k));
        }
        }
        }
  C=max(C,vec3(0.0));
  C=C*sqrt(C+0.02)*1.02*uTint;
  {
    float l=dot(C,vec3(0.3,0.55,0.15));
    C=max(mix(vec3(l),C,1.0+0.45*smoothstep(0.30,0.60,x0)),vec3(0.0));
  }
  /* deeper darks, or it reads as a bright sky with haze in it */ gl_FragColor=vec4(C*uK,1.0-uK);
  }`;

const up = new V3(),
  e1 = new V3(),
  e2 = new V3(),
  d = new V3(),
  last = new V3(),
  v3 = new V3();

let had = false,
  rumble = 2,
  part = -1;
export const events = { layer() {} };
const put = (v, out) => out.set(v.dot(e1), v.dot(e2), v.dot(up));
const ax = new V3(),
  turn = new THREE.Quaternion();

/** flown by hand with the stick let go, nose down: a straight line would pass the middle by and come out on the far
    side, so the nose keeps to the way down and slowly steepens, and the ship ends at the core */
export function hold(S, dt, up) {
  const w = S.at;
  if (
    !S.under ||
    !w.star ||
    S.auto ||
    Math.abs(S.stick.x) > 0.08 ||
    Math.abs(S.stick.y) > 0.08 ||
    Depths.seaOf(w) - Depths.depthOf(w, S.pos) < 4000
  )
    return;
  const e = Math.asin(clamp(S.f.dot(up), -1, 1));
  if (e > -0.1) return;
  const by = clamp(-1.22 - e, -0.3 * dt, 0) - ((Math.max(0, S.speed) * Math.cos(e)) / Math.max(S.pos.distanceTo(w.C), 1)) * dt;
  ax.crossVectors(S.f, up);
  if (e + by < -1.45 || ax.lengthSq() < 1e-6) return;
  S.q.premultiply(turn.setFromAxisAngle(ax.normalize(), by)).normalize();
  S.axes();
  if (S.vd) S.vd.applyQuaternion(turn);
}

/** once a frame, after Depths.update */
export function update(dt, ship, camera, flight) {
  const w = ship.at,
    on = flight && w.star && w.state.phase === 'alive' && ship.under;
  if (!on) {
    had = false;
    part = -1;
    return;
  }
  const rad = w.R * w.G,
    deep = rad - eye.distanceTo(w.C),
    k = sstep(-520, 60, deep);
  if (k <= 0) {
    had = false;
    return;
  }
  now.as = me;
  now.w = w;
  now.k = k;
  now.deep = deep;
  now.day = now.sea = now.flash = 0;
  const x = clamp(deep / rad, 0, 1);
  now.glow = 1;
  const sc = (now.sc = 0.35 * Depths.room(w, deep));
  up.copy(eye).sub(w.C).normalize();
  e1.crossVectors(w.pole, up);
  if (e1.lengthSq() < 1e-4) e1.set(1, 0, 0);
  e1.normalize();
  e2.crossVectors(up, e1);
  d.copy(eye).sub(w.C);
  if (had) {
    const m = v3.copy(d).sub(last);
    if (m.length() < sc * 4) {
      const o = put(m.clone(), v3).divideScalar(sc),
        O = U.uO.value.add(o);
      for (const c of ['x', 'y', 'z']) if (Math.abs(O[c]) > 4000) O[c] %= 2000;
    }
  }
  last.copy(d);
  had = true;
  const e = camera.matrixWorld.elements,
    t = Math.tan((camera.fov * Math.PI) / 360);
  put(v3.set(e[0], e[1], e[2]).clone(), U.uX.value).multiplyScalar(t * camera.aspect);
  put(v3.set(e[4], e[5], e[6]).clone(), U.uY.value).multiplyScalar(t);
  put(v3.set(-e[8], -e[9], -e[10]).clone(), U.uZ.value);
  U.uDeep.value = deep;
  U.uRad.value = rad;
  U.uSc.value = sc;
  U.uT.value = state.t % 6000;
  U.uK.value = k;
  rumble -= dt;
  if (rumble < 0) {
    const b = 1 - sstep(0.26, 0.34, x);
    rumble = 1.2 + Math.random() * (2 + 3 * (1 - b));
    state.shake = Math.max(state.shake, 0.1 + 0.3 * b * Math.random());
    Depths.events.creak(0.2 + 0.6 * b * Math.random());
  }
  const p = x < 0.275 ? 0 : x < 0.33 ? 1 : x < 0.72 ? 2 : 3;
  if (p > part) {
    part = p;
    events.layer(p);
  }
}

/* what models of the sun give for each part of the way in: share of the depth, million degrees, how dense beside water */
const TAB = [
  [0, 0.0058, 2e-7],
  [0.02, 0.09, 0.0003],
  [0.1, 0.62, 0.012],
  [0.2, 1.4, 0.07],
  [0.3, 2.3, 0.2],
  [0.5, 3.9, 1.3],
  [0.65, 5.9, 6.5],
  [0.75, 8.0, 19],
  [0.85, 11.0, 54],
  [0.93, 14.2, 110],
  [1, 15.6, 150],
];

function look(x) {
  let i = 1;
  while (i < TAB.length - 1 && TAB[i][0] < x) i++;
  const a = TAB[i - 1],
    b = TAB[i],
    q = clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
  return [
    Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * q),
    Math.exp(Math.log(a[2]) + (Math.log(b[2]) - Math.log(a[2])) * q),
  ];
}

export const place = () => {
  const x = now.deep / U.uRad.value;
  return x < 0.004
    ? 'Going under'
    : x < 0.275
      ? 'In the boiling layer'
      : x < 0.33
        ? 'Where the layers rub'
        : x < 0.72
          ? 'In the still layer'
          : 'In the core';
};

export const line = () => {
  const [T, r] = look(clamp(now.deep / U.uRad.value, 0, 1));
  return (
    (T < 1 ? Math.round(T * 1000).toLocaleString('en-US') + ' thousand' : T.toFixed(1) + ' million') +
    ' °C, ' +
    (r < 0.01
      ? 'thinner than air'
      : r < 0.95
        ? Math.round(r * 100) + '% as dense as water'
        : r.toFixed(r < 10 ? 1 : 0) + ' × as dense as water')
  );
};

/** the light on the hull: it comes from everywhere, most of all from below */
export function light(sun, fill) {
  const k = now.k,
    x = now.deep / U.uRad.value,
    s = sstep(0.28, 0.7, x);
  sun.intensity *= 1 - k;
  fill.intensity += (1.5 + 0.5 * s - fill.intensity) * k;
  fill.color.setRGB(0.8 - 0.25 * s, 0.3 - 0.08 * s, 0.07 + 0.25 * s);
  fill.groundColor.setRGB(1.25, 0.55 + 0.35 * s, 0.14 + 0.62 * s);
}

const me = { place, line, light, FS, U };
