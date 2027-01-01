/* Deep space: places made of gas, each a volume you can fly through, drawn like the nebula (at a third of the
   picture's size, under everything else) but worked out from formulas instead of a baked map, so they cost no
   download.
   pillars: columns of gas and dust whose tips boil away under hot stars. wreck: what a supernova left, round the
   pulsar.
   disc: a young star in a disc of dust, with gaps where worlds are forming. jets: a newborn star, hidden, firing twin
   jets.
   shells: the layers a dying star threw off, round its white-hot core.   cloud: a dark cloud that blots out the stars.
   dwarf: a brown dwarf, a failed star.   out: above the galaxy, with the whole Milky Way below.
   Lengths in here are in units of the place's own radius (deepR or R in worlds.js). All are shrunk, as the nebula is,
   so that they can be crossed in minutes; real ones are light years across. gasAt() is the same shape without the fine
   noise, for the ship (drag, glow: feelgas in ship.js). */
import * as Grain from '../picture/grain.js';
import * as THREE from 'three';
import { MOBILE, V3, eye, state, V4, swap } from '../engine/world.js';
import { W } from '../air/weather.js';
import * as BH from './blackhole.js';

const S4 = () => [0, 1, 2, 3].map(() => V4()),
  C4 = () => [0, 1, 2, 3].map(() => new V3());

export const U = {
  ...Grain.U,
  tNoise: { value: W.tNoise.value },
  uO: { value: new V3() },
  uX: { value: new V3() },
  uY: { value: new V3() },
  uZ: { value: new V3() },
  uT: { value: 0 },
  uK: { value: 1 },
  uS: { value: S4() },
  uSC: { value: C4() },
  uSN: { value: 0 },
  uIg: { value: new THREE.Vector4(0, 0, 0, -1) },
  uIgK: { value: 0 },
};

const HEAD = `
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform vec3 uO, uX, uY, uZ;
uniform float uT, uK, uIgK;
uniform vec4 uS[4], uIg;
uniform vec3 uSC[4];
uniform int uSN;
varying vec2 vUv;
float nz(vec3 p){
  return texture(tNoise,p).r;
}
${Grain.GLSL}float ign(){
  return grain();
}
float fb(vec3 p){ return nz(p)*0.5+nz(p*2.17+0.31)*0.3+nz(p*4.9+0.77)*0.2; } float rg(float n){ n=1.0-abs(n*2.0-1.0); return n*n; }
float bump(float x){ return exp(-x*x); }\n`;

const NONE = `float solid(vec3 o,vec3 rd){ return -1.0; } vec3 surf(vec3 p,vec3 rd){ return vec3(0.0); } vec3 extra(vec3 o,vec3 rd){ return vec3(0.0); }\n`;

const GAS = {
  pillars:
    NONE +
    `
float colm(vec3 p,vec2 wob,vec2 a,float top,float r0){
  vec2 q=p.xy-a+wob;
  float r=r0*(1.0+0.75*max(0.0,top-p.z));
  return smoothstep(r,r*0.5,length(vec3(q,max(0.0,p.z-top))));
}
bool near1(vec3 p,vec2 a,float top,float r0){
  vec3 q=vec3(p.xy-a,max(0.0,p.z-top));
  float r=r0*(1.0+0.75*max(0.0,top-p.z))+0.05*(p.z+1.2);
  return dot(q,q)<r*r;
}
float dens(vec3 p){
  // clear of all three columns however far they bend, and above the bank they stand in: empty, without a single lookup
  if(p.z>-0.37 && !near1(p,vec2(-0.22,0.05),0.42,0.085) && !near1(p,vec2(0.08,-0.10),0.18,0.07) && !near1(p,vec2(0.30,0.16),-0.08,0.06)) return 0.0;
  vec2 w=0.07*(vec2(nz(p*1.3),nz(p*1.3+0.5))-0.5)*(p.z+1.2); // the same bend for all three: looked up once
  float d=max(max(colm(p,w,vec2(-0.22,0.05),0.42,0.085),colm(p,w,vec2(0.08,-0.10),0.18,0.07)),colm(p,w,vec2(0.30,0.16),-0.08,0.06));
  d=max(d,smoothstep(-0.50,-0.78,p.z+(p.z<-0.35 ? 0.25*(nz(p*1.1)-0.5) : 0.0)));
  if(d<=0.0) return 0.0; // v99: outside the columns the fine noise has nothing to carve
  return d*smoothstep(0.30,0.62,fb(p*3.1)*0.72+nz(p*11.0)*0.28+0.42*d)*(1.0-smoothstep(0.90,1.0,length(p)));
}
void gas(vec3 p,out float d,out vec3 em){
  float a=dens(p);
  vec3 L=normalize(vec3(0.05,0.0,0.92)-p);
  float lit=a>0.0 ? clamp((a-dens(p+L*0.05))*2.2+0.06,0.0,1.0) : 0.0, n=a>0.0 ? rg(nz(p*6.0+0.2)) : 0.0, hz=fb(p*1.4+vec3(0.0,0.0,uT*0.002));
  d=a*34.0+hz*0.15; em=a*lit*(vec3(1.0,0.50,0.22)*5.0+vec3(0.25,0.9,0.8)*2.5*n)+vec3(0.55,0.08,0.10)*0.13*hz*hz*(1.0-a);
  float ev=smoothstep(0.0,0.25,dens(p-vec3(0.0,0.0,0.09)))*(1.0-a); if(ev>0.0) em+=vec3(0.2,0.7,0.9)*0.9*ev*rg(nz(p*9.0+vec3(0.0,0.0,-uT*0.02))); }\n`,
  wreck:
    NONE +
    `
void gas(vec3 p,out float d,out vec3 em){
  float r=length(p);
  vec3 n=p/max(r,1e-4);
  float w1=nz(n*0.9+0.2), w2=nz(n*2.3+0.6), x=(r-0.62-0.22*w1)/(0.05+0.08*w2), sh=bump(x);
  if(sh<1e-7 && abs(r-0.9-0.04*(w1-0.5))>0.05){ /* v99: nowhere near the shell or the shock: nothing glows */
    d=0.0;
    em=vec3(0.0);
    return;
  }
  vec3 q=p*5.0+vec3(w2,w1,w2)*0.6;
  float n1=nz(q), f1=rg(n1), f2=rg(nz(q*2.7+0.4)), th=smoothstep(0.07,0.0,abs(n1*2.0-1.0))*(0.25+f2)+smoothstep(0.05,0.0,abs(nz(q*2.3+0.7)*2.0-1.0))*0.5*f1, hue=nz(n*1.3+0.45);
  vec3 col=mix(vec3(0.15,0.55,1.1),vec3(1.1,0.2,0.22),smoothstep(0.42,0.58,hue));
  col=mix(col,vec3(0.25,1.0,0.6),0.5*smoothstep(0.55,0.7,w2));
  em=col*sh*th*4.0+vec3(0.35,0.55,1.2)*bump((r-0.9-0.04*(w1-0.5))/0.012)*(0.5+1.5*f2)*0.5; d=sh*th*0.3; }\n`,
  disc:
    NONE +
    `
void gas(vec3 p,out float d,out vec3 em){
  float r=length(p.xy), hh=0.012+0.03*r+0.085*r*r, z=p.z/hh, a=atan(p.y,p.x), sp=0.5+0.5*sin(a*2.0-log(r+0.02)*9.0+uT*0.01);
  float prof=smoothstep(0.05,0.09,r)*(1.0-smoothstep(0.80,0.97,r)), gaps=max(0.0,1.0-0.93*bump((r-0.27)/0.022)-0.9*bump((r-0.47)/0.03)-0.85*bump((r-0.68)/0.035));
  float dd=bump(z)*prof*gaps*(0.7+0.5*sp*smoothstep(0.3,0.9,r))*(0.75+0.5*nz(vec3(p.xy*5.0,a)));
  d=dd*16.0;
  float lit=bump((abs(z)-1.0)*0.9);
  em=mix(vec3(1.0,0.82,0.55),vec3(0.75,0.22,0.08),smoothstep(0.08,0.7,r))*dd*(0.25+2.2*lit)*0.10/(r*r+0.02); }\n`,
  jets:
    NONE +
    `void gas(vec3 p,out float d,out vec3 em){ float r=length(p), cl=smoothstep(0.34,0.10,r+0.22*(fb(p*2.6)-0.5)), az=abs(p.z), rho=length(p.xy);
  float j=bump(rho/(0.012+0.05*az))*smoothstep(0.05,0.12,az)*(1.0-smoothstep(0.80,0.86,az)), kn=0.35+0.65*pow(0.5+0.5*sin(az*46.0-uT*0.6+nz(p*3.0)*4.0),3.0);
  float bs=bump((az-(0.86-7.0*rho*rho))/0.035)*smoothstep(0.30,0.0,rho)*step(0.55,az), n=rg(nz(p*7.0)), hz=fb(p*1.3);
  d=cl*40.0+j*0.5+hz*0.1; em=vec3(0.55,0.75,1.3)*j*kn*9.0+vec3(1.1,0.25,0.3)*bs*(0.6+2.5*n)*5.0+vec3(0.25,1.0,0.55)*bs*n*2.0+vec3(0.4,0.07,0.09)*0.12*hz*hz+vec3(1.0,0.45,0.15)*cl*(1.0-cl)*0.9*exp(-az*6.0); }\n`,
  shells:
    NONE +
    `
void gas(vec3 p,out float d,out vec3 em){
  vec3 q=p*vec3(1.0,1.0,0.78);
  float r=length(q);
  vec3 n=q/max(r,1e-4);
  float w=nz(n*1.6+0.3), f=rg(nz(q*6.0+w));
  float s1=bump((r-0.22-0.03*w)/0.035), s2=bump((r-0.43-0.06*w)/0.05), s3=bump((r-0.70-0.10*w)/0.07), kn=pow(rg(nz(n*9.0)),3.0)*smoothstep(0.28,0.40,r)*(1.0-smoothstep(0.55,0.66,r));
  em=(vec3(0.25,0.75,1.15)*s1*(0.2+f*f)*3.0+vec3(0.15,0.95,0.65)*s2*(0.1+1.6*f*f)*2.2+vec3(1.15,0.22,0.20)*s3*(0.08+1.8*f*f*f)*1.6+vec3(1.0,0.5,0.3)*kn*2.5+vec3(0.3,0.5,1.0)*0.25*exp(-r*r*40.0))*0.22; d=s2*0.3+s3*0.5+kn*3.0; }\n`,
  cloud:
    NONE +
    `
void gas(vec3 p,out float d,out vec3 em){
  float r=length(p), n=fb(p*2.0+0.1), a=smoothstep(0.80,0.25,r+0.5*(n-0.5))*smoothstep(0.25,0.55,n+0.25)*(0.6+0.8*nz(p*6.5));
  d=a*30.0;
  em=vec3(0.10,0.16,0.34)*a*(1.0-a)*0.5*smoothstep(0.3,0.8,r); vec3 v=p-vec3(0.08,-0.05,0.02), v2=p-vec3(-0.16,0.10,-0.08); em+=vec3(1.0,0.16,0.05)*a*(0.0035/(dot(v,v)+0.002)+0.002/(dot(v2,v2)+0.002))*(0.4+1.2*nz(p*9.0)); }\n`,
  dwarf: `
const float BR=0.12;
float solid(vec3 o,vec3 rd){
  float b=dot(o,rd), c=dot(o,o)-BR*BR, h=b*b-c;
  if(h<0.0) return -1.0;
  float t=-b-sqrt(h);
  return t>0.0 ? t : -1.0;
}
vec3 surf(vec3 p,vec3 rd){
  vec3 n=p/BR;
  float la=n.z, tw=nz(vec3(n.xy*1.2,la*3.0)+vec3(uT*0.0015,0.0,0.0)), bands=0.5+0.5*sin(la*17.0+tw*5.0+2.0*nz(n*3.0)), st=smoothstep(0.62,0.8,nz(n*4.5+vec3(uT*0.001)));
  vec3 c=mix(vec3(0.20,0.035,0.10),vec3(0.62,0.13,0.30),bands);
  c=mix(c,vec3(0.95,0.42,0.30),st*0.6);
  c*=0.35+0.65*pow(max(dot(n,-rd),0.0),0.6);
  return c*0.9+vec3(0.2,1.0,0.75)*bump((abs(la)-0.86)/0.05)*(0.4+0.8*nz(n*8.0+vec3(0.0,0.0,uT*0.02)))*0.8;
  }
vec3 extra(vec3 o,vec3 rd){ return vec3(0.0); }
void gas(vec3 p,out float d,out vec3 em){ float r=length(p); vec3 n=p/max(r,1e-4); d=0.0; em=vec3(0.2,1.0,0.7)*bump((abs(n.z)-0.86)/0.06)*exp(-max(r-BR,0.0)/0.012)*4.0*(0.3+nz(n*7.0+vec3(0.0,0.0,uT*0.02)))+vec3(0.5,0.08,0.22)*0.6*exp(-max(r-BR,0.0)/0.02); }\n`,
  out: `float solid(vec3 o,vec3 rd){ return -1.0; } vec3 surf(vec3 p,vec3 rd){ return vec3(0.0); }
vec3 extra(vec3 o,vec3 rd){
  vec3 c=vec3(0.0);
  float z0=-0.45;
  if(abs(rd.z)>1e-4){
    float t=(z0-o.z)/rd.z;
    if(t>0.0){
      vec2 g=(o+rd*t).xy;
      float r=length(g), a=atan(g.y,g.x), arm=0.5+0.5*sin(a*2.0-log(r+0.04)*5.2), arm2=0.5+0.5*sin(a*2.0-log(r+0.04)*5.2+1.1);
      float n=nz(vec3(g*3.0,0.3)), n2=nz(vec3(g*11.0,0.7)), disc=exp(-r*3.4)*smoothstep(0.98,0.80,r), thick=min(1.0/abs(rd.z),7.0);
      vec3 young=vec3(0.55,0.70,1.0)*pow(arm,3.0)*(0.35+1.3*n2)*smoothstep(0.10,0.25,r), old=vec3(1.0,0.82,0.58)*(0.30+0.25*arm), pink=vec3(1.0,0.25,0.4)*pow(arm,6.0)*smoothstep(0.72,0.85,n2)*2.0;
      float dust=1.0-0.75*pow(arm2,4.0)*smoothstep(0.35,0.75,n)*smoothstep(0.08,0.2,r);
      c+=(old*0.6+young*1.3+pink)*disc*dust*thick*0.20+vec3(1.0,0.86,0.62)*exp(-r*r*140.0)*0.6*min(thick,3.0); } }
  vec3 ad=normalize(vec3(0.62,0.48,0.62)), ax=normalize(cross(ad,vec3(0.0,0.0,1.0))), ay=cross(ad,ax);
  vec2 q=vec2(dot(rd,ax),dot(rd,ay)*2.8);
  if(dot(rd,ad)>0.0){
    float e=dot(q,q);
    c+=vec3(0.80,0.78,0.95)*(exp(-e*900.0)*0.9+exp(-e*90.0)*0.10);
  }
  float s=nz(rd*17.0)*nz(rd*41.0+0.5); c+=vec3(0.75,0.7,0.9)*smoothstep(0.52,0.62,s)*0.5*step(0.0,rd.z+0.25); return c; }
void gas(vec3 p,out float d,out vec3 em){ d=0.0; em=vec3(0.0); }\n`,
};

const MAIN = `
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY), c=extra(uO,rd);
  float b=dot(uO,rd), cc=dot(uO,uO)-1.0, h=b*b-cc, T=1.0, t1=0.0;
  float Ts[4], tq[4];
  for(int k=0;k<4;k++){
    Ts[k]=-1.0;
    tq[k]=dot(uS[k].xyz-uO,rd);
  }
  if(h>0.0 && !(b>0.0 && cc>0.0)){
    h=sqrt(h);
    float t0=max(-b-h,0.0), ts=solid(uO,rd);
    t1=-b+h;
    if(ts>0.0) t1=min(t1,ts);
    const int NS=${Grain.steps(MOBILE ? 60 : 96)};
    float dt=(t1-t0)/float(NS), t=t0+dt*ign();
    for(int i=0;i<NS;i++){
      if(T<0.003) break; // nothing behind this shows
      vec3 p=uO+rd*t;
      float d;
      vec3 em;
      gas(p,d,em);
      if(uIg.w>=0.0){
        float fr=length(p-uIg.xyz)-uIg.w, lit=bump(fr/0.03)*2.5+smoothstep(0.0,-0.25,fr)*0.5;
        em=mix(em,(em.gbr*1.4+vec3(1.0,0.75,0.35)*d*0.06)*(0.6+lit),uIgK*smoothstep(0.02,-0.02,fr))+vec3(1.0,0.8,0.5)*d*0.05*bump(fr/0.02)*uIgK;
      }
      c+=T*em*dt; T*=exp(-d*dt); for(int k=0;k<4;k++) if(Ts[k]<0.0 && t>=tq[k]) Ts[k]=T; t+=dt; }
    if(ts>0.0){ c+=T*surf(uO+rd*ts,rd); for(int k=0;k<4;k++) if(Ts[k]<0.0) Ts[k]=0.0; T=0.0; } }
  for(int k=0;k<4;k++){
    if(k>=uSN || tq[k]<=0.0) continue;
    vec3 v=uS[k].xyz-uO;
    float a2=max(dot(v,v)-tq[k]*tq[k],0.0)/(tq[k]*tq[k]), tr=Ts[k]<0.0 ? T : Ts[k];
    c+=uSC[k]*uS[k].w*tr*(exp(-a2*3.0e5)*5.0+0.0005/(a2+0.0005));
  }
  float pk=max(c.r,max(c.g,c.b)); c*=1.0/(1.0+pk*0.5); gl_FragColor=vec4(max(c,0.0)*uK,T); }`;

export const FS = {};
for (const k in GAS) FS[k] = HEAD + GAS[k] + MAIN;

// hard edges: in flight the moving grain shows on them as specks. The still one, and all the steps
FS.pillars = swap(
  swap(FS.pillars, 'return grain();', 'return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));'),
  /const int NS=\d+;/,
  `const int NS=${MOBILE ? 60 : 96};`,
);

/* the stars of each place: where (own units), how bright, what colour. The ship is lit from the first */
const STARS = {
  pillars: [
    [0.05, 0, 0.92, 1.0, 0.72, 0.84, 1],
    [-0.32, 0.3, 0.8, 0.5, 0.8, 0.88, 1],
    [0.4, -0.25, 0.86, 0.4, 1, 0.9, 0.8],
  ],
  wreck: [],
  disc: [
    [0, 0, 0, 1.2, 1, 0.9, 0.7],
    [0.27, 0, 0, 0.05, 1, 0.5, 0.2],
    [0.47, 0, 0, 0.04, 1, 0.55, 0.25],
    [0.68, 0, 0, 0.03, 1, 0.6, 0.3],
  ],
  jets: [[0, 0, 0, 1.4, 1, 0.6, 0.3]],
  shells: [[0, 0, 0, 0.8, 0.7, 0.85, 1]],
  cloud: [
    [0.08, -0.05, 0.02, 0.6, 1, 0.25, 0.1],
    [-0.16, 0.1, -0.08, 0.4, 1, 0.3, 0.12],
  ],
  dwarf: [],
  out: [],
  hole: [],
};

export const LAMP = {
  pillars: new V3(0.8, 0.9, 1.1),
  wreck: new V3(0.5, 0.6, 1.0),
  disc: new V3(1.1, 0.9, 0.6),
  jets: new V3(0.7, 0.4, 0.4),
  shells: new V3(0.6, 0.9, 1.0),
  cloud: new V3(0.12, 0.1, 0.14),
  dwarf: new V3(0.5, 0.12, 0.3),
  out: new V3(0.5, 0.45, 0.4),
  hole: new V3(1.25, 0.8, 0.42),
};

export const NOTE = {
  pillars: 'Among the pillars',
  wreck: 'Inside the wreck of a star',
  disc: 'Over a disc where worlds are forming',
  jets: 'By a newborn star',
  shells: "In a dying star's shells",
  cloud: 'In a dark cloud',
  dwarf: 'By a brown dwarf',
  out: 'Above the galaxy',
  hole: 'At the black hole in the middle of the galaxy',
};

const size = w => w.deepR || w.R,
  _p = new V3();

/** set up the drawing of the place the camera is in */
export function aim(camera, at) {
  const e = camera.matrixWorld.elements,
    t = Math.tan((camera.fov * Math.PI) / 360),
    st = STARS[at.deep];
  U.uX.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect);
  U.uY.value.set(e[4], e[5], e[6]).multiplyScalar(t);
  U.uZ.value.set(-e[8], -e[9], -e[10]);
  U.uT.value = state.t % 4000;
  U.uO.value.copy(eye).sub(at.C).divideScalar(size(at));
  U.uK.value = 1.1;
  U.uSN.value = st.length;
  for (let i = 0; i < st.length; i++) {
    const s = st[i];
    let x = s[0],
      y = s[1];
    if (at.deep === 'disc' && i) {
      const a = (state.t * 0.02) / Math.pow(s[0], 1.5) + i * 2.1;
      x = s[0] * Math.cos(a);
      y = s[0] * Math.sin(a);
    }
    U.uS.value[i].set(x, y, s[2], s[3]);
    U.uSC.value[i].set(s[4], s[5], s[6]);
  }
  const ig = Ignite;
  U.uIg.value.set(ig.p.x, ig.p.y, ig.p.z, ig.w === at ? ig.r : -1);
  U.uIgK.value = ig.w === at ? ig.k : 0;
}

/** where the light of the place comes from, in km: its first star, or its middle */
export function lightAt(at, out) {
  const s = STARS[at.deep][0];
  return out.copy(at.C).addScaledVector(_p.set(s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0), size(at));
}

/* how thick the gas is round a point, 0 to 1: the shapes above without their fine noise */
const sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  bump = x => Math.exp(-x * x);

export function gasAt(at, pos) {
  const p = _p.copy(pos).sub(at.C).divideScalar(size(at)),
    r = p.length(),
    k = at.deep;
  if (r > 1) return 0;
  if (k === 'pillars') {
    const c = (ax, ay, top, r0) => {
      const q = Math.hypot(p.x - ax, p.y - ay, Math.max(0, p.z - top)),
        rr = r0 * (1 + 0.75 * Math.max(0, top - p.z));
      return sm(rr, rr * 0.5, q);
    };
    return Math.max(c(-0.22, 0.05, 0.42, 0.085), c(0.08, -0.1, 0.18, 0.07), c(0.3, 0.16, -0.08, 0.06), sm(-0.5, -0.78, p.z)) * 0.9 + 0.06;
  }
  if (k === 'wreck') return bump((r - 0.72) / 0.09) * 0.35 + bump((r - 0.9) / 0.012) * 0.6;
  if (k === 'disc') {
    const rr = Math.hypot(p.x, p.y),
      hh = 0.012 + 0.03 * rr + 0.085 * rr * rr;
    return (
      bump(p.z / hh) *
      sm(0.05, 0.09, rr) *
      (1 - sm(0.8, 0.97, rr)) *
      Math.max(0, 1 - 0.93 * bump((rr - 0.27) / 0.022) - 0.9 * bump((rr - 0.47) / 0.03) - 0.85 * bump((rr - 0.68) / 0.035))
    );
  }
  if (k === 'jets') {
    const az = Math.abs(p.z),
      rho = Math.hypot(p.x, p.y);
    return Math.max(sm(0.34, 0.1, r), bump(rho / (0.012 + 0.05 * az)) * 0.5 * (az < 0.84 ? 1 : 0));
  }
  if (k === 'shells') return 0.3 * bump((r - 0.22) / 0.035) + 0.45 * bump((r - 0.43) / 0.05) + 0.6 * bump((r - 0.7) / 0.07);
  if (k === 'cloud') return sm(0.8, 0.25, r);
  if (k === 'hole') return BH.gasAt(p); /* skimming the disc: it drags and heats the hull */
  return 0;
}

/** set a place alight (item 7): a front of glowing gas spreads from where the shot went off and changes the gas's
    colour behind it */
export const Ignite = {
  w: null,
  p: new V3(),
  r: 0,
  k: 0,
  t: 0,
  start(at, pos) {
    if (!at.deep || at.deep === 'dwarf' || at.deep === 'out') return false;
    this.w = at;
    this.p.copy(pos).sub(at.C).divideScalar(size(at));
    this.r = 0.01;
    this.k = 1;
    this.t = 0;
    return true;
  },
  update(dt) {
    if (!this.w) return;
    this.t += dt;
    this.r += dt * 0.085 * (1 + this.r);
    if (this.r > 2.2) this.k = Math.max(0, this.k - dt / 40);
    if (this.k <= 0) this.w = null;
  },
};
