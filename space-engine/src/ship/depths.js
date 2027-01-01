/* Down into a giant. There is no ground, so the ship can go on through the cloud tops and keep going: white decks of
   ammonia ice, brown ones, towers of water cloud with lightning in them, then no more sun, only heat coming up from
   below; and at the bottom, a fifth of the way to the middle, hydrogen pressed so hard that it is a glowing liquid
   metal (in Uranus and Neptune: a hot, bright ocean, and a rain of diamonds on the way).
   The depths are true (SEA: how deep the metal lies). The picture is one march through a volume, drawn small and
   smoothed (post.js). Its scale grows with the depth, as the ship's speed does:
   uO is how far the ship has come, counted in units that grow, so the clouds go past at the same pace all the way down
   and nothing ever jumps. */
import * as Grain from '../picture/grain.js';
import { V3, eye, state, clamp, sstep, MOBILE, V4 } from '../engine/world.js';
import { W } from '../air/weather.js';

/** the sizes a giant is peeled down to (peel.js), and what is on top then */
export const SIZE = [1, 0.93, 0.815, 0.62, 0.27],
  NAMES = ['cloud tops', 'deep cloud decks', 'dark hydrogen', 'liquid metal', 'bare core'];
const SEA = 0.2,
  STEPS = MOBILE ? 26 : 38;

const PAL = {
  jupiter: [
    [0.95, 0.86, 0.72],
    [0.6, 0.38, 0.22],
    [0.62, 0.7, 0.78],
  ],
  saturn: [
    [0.98, 0.9, 0.68],
    [0.7, 0.52, 0.28],
    [0.66, 0.72, 0.74],
  ],
  uranus: [
    [0.72, 0.95, 0.98],
    [0.34, 0.66, 0.7],
    [0.55, 0.72, 0.85],
  ],
  neptune: [
    [0.55, 0.74, 1.0],
    [0.2, 0.34, 0.78],
    [0.45, 0.6, 0.9],
  ],
  exog: [
    [0.92, 0.86, 0.8],
    [0.55, 0.42, 0.36],
    [0.62, 0.68, 0.76],
  ],
};

export const now = { k: 0, deep: 0, day: 0, glow: 0, sea: 0, w: null, flash: 0, sc: 1, as: null /* a star: sundive.js answers instead */ },
  events = { creak() {}, thunder() {}, metal() {} };

export const U = {
  ...Grain.U,
  tNoise: W.tNoise,
  uX: { value: new V3() },
  uY: { value: new V3() },
  uZ: { value: new V3() },
  uO: { value: new V3() },
  uS: { value: new V3() },
  uDeep: { value: 0 },
  uSea: { value: 1e4 },
  uSc: { value: 1 },
  uT: { value: 0 },
  uK: { value: 0 },
  uP0: { value: new V3() },
  uP1: { value: new V3() },
  uP2: { value: new V3() },
  uHot: { value: new V3() },
  uIce: { value: 0 },
  uFl: { value: V4() },
  uSun: { value: 1 },
};

export const FS = `
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform vec3 uX, uY, uZ, uO, uS, uP0, uP1, uP2, uHot;
uniform float uDeep, uSea, uSc, uT, uK, uIce, uSun;
uniform vec4 uFl;
varying vec2 vUv;
float n3(vec3 p){ return clamp((texture(tNoise,p).r-0.5)*1.75+0.5,0.0,1.0); }
float bump(float x, float a, float b, float s){ return smoothstep(a-s,a+s,x)*(1.0-smoothstep(b-s,b+s,x)); }
// how cloudy it is at a depth: three decks with clear air between them, then endless murk
float deck(float d){
  return max(max(bump(d,-6.0,34.0,8.0),0.95*bump(d,66.0,118.0,14.0)),max(1.05*bump(d,185.0,330.0,34.0),0.62*smoothstep(420.0,900.0,d)*(1.0-0.85*smoothstep(0.72,0.94,d/uSea))));
}
float dens(vec3 p, float d, bool fine){
  float w=deck(d);
  if(w<0.02) return 0.0;
  vec3 q=(p+uO)*vec3(1.0,1.0,1.35);
  float a=n3(q*0.041+vec3(uT*0.0011,0.0,0.0)), b=n3(q*0.107+a*0.22), f=a*0.60+b*0.40;
  if(f<0.33-0.05*w) return 0.0;
  float c=n3(q*0.29+b*0.16-vec3(0.0,0.0,uT*0.006));
  f+=(c-0.5)*0.30;
  if(fine){
    float e=n3(q*0.83+c*0.2);
    f+=(0.5-abs(e-0.5)*2.0)*0.13+(n3(q*2.35+e*0.25)-0.5)*0.075;
  }
  return smoothstep(0.505-0.06*w,0.690-0.05*w,f)*w;
}
float sunAtD(float d){ return (0.80*exp(-max(d,0.0)/70.0)+0.20*exp(-max(d,0.0)/170.0))*uSun; }
vec3 palette(float d){
  vec3 c=mix(uP0,uP1,smoothstep(24.0,62.0,d));
  c=mix(c,uP2,smoothstep(120.0,190.0,d));
  return mix(c,vec3(0.34,0.25,0.21),smoothstep(420.0,1500.0,d)*(1.0-uIce*0.6));
}
// the heat of the deep, 0 to 1
float heat(float d){ float x=clamp(log2(max(d,1.0)/500.0)/log2(uSea/500.0),0.0,1.0); return x*x; }
${Grain.GLSL}
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY);
  float jit=grain();
  vec3 C=vec3(0.0);
  float T=1.0;
  float in_=0.0, hs=(uSea-uDeep)/uSc, tSea=rd.z<-0.002 ? hs/-rd.z : 1e9, tEnd=min(15.0,tSea), t=0.12, h0=heat(uDeep), mu=dot(rd,uS);
  for(int i=0;i<${STEPS};i++){
    float dt=(0.075+t*${MOBILE ? '0.150' : '0.100'})*mix(1.35,0.62,in_);
    float s=t+dt*(0.2+0.6*jit);
    if(s>tEnd || T<0.02) break;
    vec3 p=rd*s;
    float d=uDeep-p.z*uSc;
    if(d<-14.0 && rd.z>0.0) break;
    t+=dt;
    float c=dens(p,d,s<7.0); in_=max(step(0.01,c),in_*0.6); float Ls=sunAtD(d), hh=heat(d), under=0.0, over=0.0; vec3 pc=palette(d);
    if(c>0.01){
      vec3 sd=normalize(uS+vec3(0.0,0.0,0.45));
      over=dens(p+sd*0.45,d-sd.z*0.45*uSc,false)*0.55+dens(p+sd*1.5,d-sd.z*1.5*uSc,false);
      if(hh>0.01) under=dens(p-vec3(0.0,0.0,0.6),d+0.6*uSc,false)+0.6*dens(p-vec3(0.0,0.0,1.7),d+1.7*uSc,false);
    }
    vec3 lit=pc*(vec3(1.0,0.94,0.86)*Ls*(0.10+1.75*exp(-over*2.3)*(0.75+0.5*pow(max(mu,0.0),4.0)))+vec3(0.16,0.20,0.27)*Ls*0.7+vec3(0.006,0.008,0.012)*(1.0-hh));
    lit+=uHot*hh*(0.035+1.15*exp(-under*2.6))*mix(pc,vec3(1.0),0.5);
    if(uFl.w>0.003){ vec3 q=p-uFl.xyz; float l2=dot(q,q); lit+=vec3(0.72,0.80,1.0)*uFl.w*(2.6/(0.30+l2)+0.07); }
    float murk=0.022+0.050*smoothstep(300.0,900.0,d)*(1.0-0.55*smoothstep(0.80,1.0,d/uSea)), od=(c*2.9+murk)*dt, a=1.0-exp(-od);
    vec3 fogc=pc*Ls*(0.50+0.34*rd.z+0.55*pow(max(mu,0.0),6.0))+uHot*hh*vec3(1.0,0.72,0.6)*(0.105-0.10*rd.z)+vec3(0.72,0.80,1.0)*uFl.w*0.10;
    C+=T*a*mix(fogc,lit,clamp(c*3.4/(c*3.4+murk),0.0,1.0));
    T*=1.0-a;
    }
  if(tSea<15.0){ // the metal: slow bright rivers on a dark mirror
    vec2 q=(rd*tSea+uO).xy;
    float ex=1.0/(1.0+tSea*0.35), w1=n3(vec3(q*0.055,uT*0.0028)), w2=n3(vec3(q*0.150+w1*0.5,uT*0.0052+0.3)), w3=n3(vec3(q*0.47+w2*0.4,uT*0.010+0.6)), r1=1.0-abs(w1*2.0-1.0), r2=1.0-abs(w2*2.0-1.0), r3=1.0-abs(w3*2.0-1.0);
    float v=pow(r1,11.0)*1.0+pow(r2,12.0)*0.75*ex+pow(r3,10.0)*0.40*ex*ex;
    vec3 nn=normalize(vec3((w2-0.5)*0.55+(w3-0.5)*0.35*ex,(n3(vec3(q*0.150+7.0,uT*0.0052))-0.5)*0.55+(n3(vec3(q*0.47+3.0,uT*0.010))-0.5)*0.35*ex,1.0));
    vec3 rf=reflect(rd,nn);
    float fr=0.45+0.55*pow(1.0-max(-dot(rd,nn),0.0),4.0);
    vec3 cool=mix(vec3(0.34,0.28,0.25),vec3(0.20,0.32,0.38),uIce), m=cool*fr*(uHot*(0.10+0.55*pow(1.0-abs(rf.z),2.0))+vec3(0.035)+0.5*pow(max(rf.z,0.0),8.0)*uHot);
    m+=uHot*(0.020+2.9*v*v)+mix(vec3(1.0,0.75,0.42),vec3(0.75,0.95,1.0),uIce)*pow(max(v-0.55,0.0),2.0)*4.0;
    C+=T*m;
    T=0.0;
    }
  {
    float dd=uDeep-rd.z*uSc*15.0;
    vec3 far_=palette(max(dd,0.0))*sunAtD(dd)*(0.55+0.4*pow(max(mu,0.0),8.0))+uHot*vec3(1.0,0.72,0.6)*heat(clamp(dd,0.0,uSea))*(0.105-0.10*rd.z);
    if(rd.z>0.0) far_=mix(far_,uP0*uSun*0.9,smoothstep(20.0,-10.0,dd));
    C+=T*far_;
  }
  if(uIce>0.5){
    float on=smoothstep(900.0,2400.0,uDeep)*(1.0-smoothstep(uSea*0.92,uSea*0.985,uDeep));
    if(on>0.0) for(int k=0;k<3;k++){
      float r=0.7+0.8*float(k);
      vec3 q=(rd*r+uO+vec3(0.0,0.0,uT*0.55))*2.4, id=floor(q), f=fract(q)-0.5;
      float h=fract(sin(dot(id,vec3(12.9,78.2,37.7)))*43758.5);
      vec3 o=(fract(vec3(h*17.0,h*57.0,h*91.0))-0.5)*0.7;
      float g=length(f-o), tw=pow(max(sin(uT*(3.0+9.0*h)+h*40.0),0.0),10.0);
      C+=vec3(0.85,0.95,1.0)*step(0.80,h)*exp(-g*g*2600.0)*(0.15+3.5*tw)*on;
    }
  }
  // diamonds, falling
  C=max(C,vec3(0.0)); gl_FragColor=vec4(C*uK,1.0-uK); }`;

const up = new V3(),
  e1 = new V3(),
  e2 = new V3(),
  d = new V3(),
  last = new V3();

let had = false,
  creak = 3,
  bolt = 2,
  metal = false;

const put = (v, out) => out.set(v.dot(e1), v.dot(e2), v.dot(up));
/** how deep the metal lies there, km under the cloud tops it was born with */
export const seaOf = w => (w.star ? w.R * w.G * 0.93 : (w.R0 || w.R) * SEA);
/** how far under the surface a point is, km */
export const depthOf = (w, p) => (w.star ? w.R * w.G : w.R0) - p.distanceTo(w.C);

/** how much room there is to move, for the ship's speed: small near the cloud tops and near the metal */
export const room = (w, deep) =>
  w.star
    ? Math.min(Math.max(deep, 0) + 1500, Math.max(0, seaOf(w) - deep) + 6000)
    : Math.min(Math.max(deep, 0), Math.max(0, seaOf(w) - deep) * 1.0) + 4;

/** once a frame, after the camera. ship: { pos, at, under } */
export function update(dt, ship, camera, flight) {
  const w = ship.at,
    on = flight && w.gas && !w.star && !w.far && w.state.phase !== 'gone' && w.awake,
    top = on ? w.R - eye.distanceTo(w.C) : -1e9;
  now.w = w;
  now.as = null;
  now.k = on ? sstep(-1.2, 3, top) * (ship.under ? 1 : 0) : 0;
  if (now.k <= 0) {
    had = false;
    now.deep = now.glow = now.sea = 0;
    now.day = 1;
    metal = false;
    return;
  }
  const deep = (now.deep = (w.R0 || w.R) - eye.distanceTo(w.C)),
    sea = seaOf(w),
    sc = (now.sc = 2 + 0.35 * room(w, deep));
  up.copy(eye).sub(w.C).normalize();
  e1.crossVectors(w.pole, up);
  if (e1.lengthSq() < 1e-4) e1.set(1, 0, 0);
  e1.normalize();
  e2.crossVectors(up, e1);
  d.copy(eye).sub(w.C);
  if (had) {
    const m = d.clone().sub(last);
    if (m.length() < sc * 4) {
      put(m, e3).divideScalar(sc);
      const O = U.uO.value.add(e3);
      for (const c of ['x', 'y', 'z']) if (Math.abs(O[c]) > 4000) O[c] %= 2000;
    }
  }
  last.copy(d);
  had = true;
  const e = camera.matrixWorld.elements,
    t = Math.tan((camera.fov * Math.PI) / 360);
  put(e3.set(e[0], e[1], e[2]).clone(), U.uX.value).multiplyScalar(t * camera.aspect);
  put(e3.set(e[4], e[5], e[6]).clone(), U.uY.value).multiplyScalar(t);
  put(e3.set(-e[8], -e[9], -e[10]).clone(), U.uZ.value);
  const s = w.outw(w.sun, e3).clone();
  put(s, U.uS.value);
  const mu = U.uS.value.z,
    P = PAL[w.name] || PAL.jupiter,
    ice = w.name === 'uranus' || w.name === 'neptune';
  U.uP0.value.set(...P[0]);
  U.uP1.value.set(...P[1]);
  U.uP2.value.set(...P[2]);
  U.uHot.value.set(...(ice ? [0.3, 0.62, 0.85] : [1.25, 0.36, 0.06]));
  U.uIce.value = ice ? 1 : 0;
  now.day = (0.8 * Math.exp(-Math.max(0, deep) / 70) + 0.2 * Math.exp(-Math.max(0, deep) / 170)) * sstep(-0.15, 0.25, mu);
  {
    const x = clamp(Math.log2(Math.max(deep, 1) / 500) / Math.log2(sea / 500), 0, 1);
    now.glow = x * x;
  }
  now.sea = sstep(0.9, 1, deep / sea);
  U.uSun.value = 1.15 * sstep(-0.15, 0.25, mu);
  U.uDeep.value = deep;
  U.uSea.value = sea;
  U.uSc.value = sc;
  U.uT.value = state.t % 6000;
  U.uK.value = now.k;
  // lightning among the water clouds, and the hull
  now.flash *= Math.exp(-dt * 7);
  bolt -= dt;
  if (bolt < 0) {
    const wet = Math.max(0, 1 - Math.abs(deep - 240) / 260);
    bolt = 0.35 + (Math.random() * 2.2) / (0.15 + wet);
    if (wet > 0.05 || (deep > 400 && Math.random() < 0.35)) {
      const a = Math.random() * 6.28,
        r = 2.5 + Math.random() * 4;
      U.uFl.value.set(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 3, 0);
      now.flash = 0.7 + 0.9 * Math.random();
      events.thunder(r);
    }
  }
  U.uFl.value.w = now.flash * (0.6 + 0.4 * Math.sin(state.t * 90));
  if (deep > 260) {
    creak -= dt;
    if (creak < 0) {
      const k = clamp(Math.log2(deep / 260) / Math.log2(sea / 260), 0, 1);
      creak = 1.0 + Math.random() * (7 - 5 * k);
      state.shake = Math.max(state.shake, 0.12 + 0.35 * k * Math.random());
      events.creak(k);
    }
  }
  if (now.sea > 0.5 && !metal) {
    metal = true;
    events.metal(w);
  }
  if (now.sea < 0.1) metal = false;
}

const e3 = new V3();

/** where the ship is, in words, and what it is like out there (rough fits to models of Jupiter) */
export const place = () => {
  if (now.as) return now.as.place();
  const q = now.deep,
    ice = U.uIce.value > 0.5,
    s = q / U.uSea.value;
  return q < 40
    ? 'In the cloud tops'
    : q < 66
      ? 'Clear air between the decks'
      : q < 125
        ? ice
          ? 'Among deep blue clouds'
          : 'Among brown clouds'
        : q < 185
          ? 'Falling into the dark'
          : q < 360
            ? 'Among storms of water cloud'
            : q < 900
              ? 'No more sunlight'
              : s < 0.4
                ? ice
                  ? 'In a rain of diamonds'
                  : 'In crushing dark'
                : s < 0.93
                  ? 'A glow from below'
                  : ice
                    ? 'Over the hot ocean'
                    : 'Over an ocean of liquid metal';
};

export const line = () => {
  if (now.as) return now.as.line();
  const q = (Math.max(0, now.deep) * 14000) / U.uSea.value,
    bar = 1 + Math.pow(q / 38, 2.4),
    C = 165 * Math.pow(bar, 0.27) - 273;
  return (
    (bar < 1000 ? Math.round(bar) + ' ×' : bar < 1e6 ? Math.round(bar / 1000) + ' thousand ×' : (bar / 1e6).toFixed(1) + ' million ×') +
    ' our air, ' +
    (C > 1000 ? Math.round(C / 100) * 100 : Math.round(C)).toLocaleString('en-US') +
    ' °C'
  );
};

/** the light on the hull: set on the ship's lamps */
export function light(sun, fill) {
  if (now.k <= 0) return;
  if (now.as) {
    now.as.light(sun, fill);
    return;
  }
  const k = now.k,
    P = U.uP0.value,
    H = U.uHot.value;
  sun.intensity *= 1 - k * (1 - 0.8 * now.day);
  const i = 0.1 + 1.5 * now.day + 2.6 * now.glow + 3 * now.flash;
  fill.intensity += (i - fill.intensity) * k;
  const g = now.glow,
    f = now.flash;
  fill.color.setRGB(P.x * now.day + f + 0.04, P.y * now.day + f + 0.045, P.z * now.day + f * 1.2 + 0.06);
  fill.groundColor.setRGB(
    0.3 * P.x * now.day + H.x * g + 0.02,
    0.3 * P.y * now.day + H.y * g * 1.1 + 0.02,
    0.3 * P.z * now.day + H.z * g * 1.2 + 0.025,
  );
}
