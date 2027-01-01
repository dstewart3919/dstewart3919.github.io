/* Glowing gas you can fly through, drawn as a volume at a third of the picture's size and laid under everything else.
   Two of them: the nebula (NEBULA in worlds.js), a place to jump to: gas and dust round a hollow blown open by young
   stars, with pillars pointing at them. Where the gas is and how much starlight reaches each part was worked out ahead
   of time (tools/make_nebula.py), so the pillars throw real shadows; finer wisps are added here.
   And the wreck of the sun after it has blown up (star.js): a growing hollow shell of coloured threads, with nothing
   at all in the middle.
   Real nebulas are light years across. This one is shrunk to 32 million km, so that it can be crossed in a couple of
   minutes. */
import * as Grain from '../picture/grain.js';
import * as THREE from 'three';
import {
  MOBILE,
  V3,
  eye,
  state,
  sstep,
  clamp,
  SUN_AT,
  LATE,
  GLOW,
  LOG_PARS_V,
  LOG_V,
  LOG_PARS_F,
  LOG_F,
  loadImage,
  imagePixels,
} from '../engine/world.js';
import { NEBULA } from '../worlds/worlds.js';
import { W } from '../air/weather.js';
import * as Live from './neblive.js';

export { Live };
// gold: 1 if two stars collided: then it is a ring round this axis (pair.js). the sun's wreck: how far it has got
// (km), how bright, how hot
export const Remnant = { r: 0, k: 0, heat: 0, gold: 0, axis: new V3(0, 0, 1) };

const N = 128,
  STARS = [
    [0.02, 0.05, 0.02, 1],
    [0.09, -0.03, 0.06, 0.55],
    [-0.06, 0, -0.05, 0.5],
    [0.04, 0.11, -0.04, 0.4],
    [-0.1, 0.08, 0.05, 0.35],
    [0.33, -0.3, 0.18, 0.3],
    [-0.36, 0.22, -0.24, 0.28],
  ];

export const heart = new V3(0.02, 0.05, 0.02);

const U = {
  ...Grain.U,
  tV: { value: null },
  tNoise: { value: W.tNoise.value },
  uO: { value: new V3() },
  uX: { value: new V3() },
  uY: { value: new V3() },
  uZ: { value: new V3() },
  uT: { value: 0 },
  uK: { value: 1 },
  uHeat: { value: 0 },
  uGold: { value: 0 },
  uAx: { value: Remnant.axis },
  ...Live.U,
};

const HEAD = `
precision highp float;
precision highp sampler3D;
uniform sampler3D tV, tNoise;
uniform vec3 uO, uX, uY, uZ;
uniform float uT, uK, uHeat, uGold;
uniform vec3 uAx;
varying vec2 vUv;
float nz(vec3 p){ return texture(tNoise,p).r; } ${Grain.GLSL}float ign(){ return grain(); }\n`;

export const NEB_FS =
  HEAD +
  Live.GLSL +
  `
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY), iv=1.0/rd, a=(-1.0-uO)*iv, b=(1.0-uO)*iv, lo=min(a,b), hi=max(a,b);
  float t0=max(max(lo.x,max(lo.y,lo.z)),0.0), t1=min(hi.x,min(hi.y,hi.z));
  if(t1<=t0){
    gl_FragColor=vec4(0.0,0.0,0.0,1.0);
    return;
  }
  const int NS=${Grain.steps(MOBILE ? 76 : 120)}; float ln=t1-t0, T=1.0, t=t0+ln*ign()*0.8/float(NS), was=0.0; int fine=0; vec3 c=vec3(0.0);
  for(int i=0;i<NS;i++){
    float base=ln/float(NS), dt=min(base,0.010+(t-t0)*0.045);
    if(ln<0.6) dt=base;
    else dt=mix(dt,base,0.55);
    if(fine>0){
      dt*=0.30;
      fine--;
    }
    vec3 p=uO+rd*t;
    vec3 m=texture(tV,p*0.5+0.5).rgb;
    if(fine==0 && m.r-was>0.16 && t>dt){
      t-=dt*0.75;
      fine=9;
      was=m.r;
      continue;
    }
    was=m.r;
    float d=m.r*m.r*sqrt(m.r)*0.55+m.r*0.45;
    float gone=0.0, more=0.0; vec3 lit=vec3(0.0); if(uBn>0 || uWc.w>0.0) lit=stirred(p,gone,more);
    if(m.r>0.02 || m.b>0.02 || more>0.02){
      float near=1.0-smoothstep(0.05,0.55,t);
      vec3 q=p+vec3(uT*0.0004);
      float n1=nz(q*2.6+0.3), n2=nz(q*7.1+n1*0.35), n3=near>0.0 ? nz(q*21.0+n2*0.5) : 0.5, n4=near>0.3 ? nz(q*64.0+n3) : 0.5;
      float rg=1.0-abs(n2*2.0-1.0);
      d=max(0.0,d*(0.55+1.0*n1+0.75*rg*rg)-(0.16+0.34*(1.0-n1))*(1.0-0.75*m.r)-(n3-0.42)*0.30*near-(n4-0.45)*0.12*near)*2.3;
      d=d*(1.0-gone*0.96)+more*(0.10+0.75*rg*rg*n2)*(0.35+2.0*m.r);
      float L=m.g/max(1.02-m.g,0.02)*1.6, sig=d*d*26.0+d*6.0, a_=1.0-exp(-sig*dt), hot=smoothstep(0.3,5.0,L);
      vec3 red=mix(vec3(0.60,0.055,0.095),vec3(1.0,0.26,0.17),hot), gold=vec3(1.0,0.62,0.30), teal=vec3(0.10,0.62,0.66), blue=vec3(0.16,0.30,0.85);
      vec3 em=(red*min(L,3.0)*0.46*(0.30+0.95*rg)+gold*pow(min(L,4.0),1.2)*0.13*n1+blue*0.30*(1.0-hot)*(0.25+n2)*min(L*2.0,1.0));                              // red where hydrogen glows, gold where dust is lit, blue where it only scatters
      em*=mix(1.15,0.16,smoothstep(0.35,1.5,d));
      c+=T*a_*em;
      c+=T*dt*(teal*m.b*m.b*(0.04+1.3*n1*rg*rg)*min(L,1.6)*0.36+red*m.r*min(L,1.5)*0.06)+T*dt*lit*(0.12+5.0*pow(rg,5.0)*(0.3+n1))*(0.35+1.2*m.r);
      T*=1.0-a_;
      if(T<0.015) break;
      } else if(uBn>0) c+=T*dt*lit*0.12;
    t+=dt; if(t>t1) break; }
  float pk=max(c.r,max(c.g,c.b));
  c*=0.62;
  pk*=0.62;
  c*=(0.35+0.65*smoothstep(0.0,0.55,pk))/(1.0+pk*0.55);
  c=max(mix(vec3(dot(c,vec3(0.3,0.5,0.2))),c,1.35),0.0);
  gl_FragColor=vec4(c*uK*1.25,T);
  }`;

/* the wreck: lengths in shell radii. Threads of gas on a ragged hollow ball, folded by two sizes of noise */
export const REM_FS =
  HEAD +
  `
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY);
  float b=dot(uO,rd), cc=dot(uO,uO), h=b*b-cc+1.32;
  if(h<0.0 || (b>0.0 && cc>1.32)){
    gl_FragColor=vec4(0.0,0.0,0.0,1.0);
    return;
  }
  h=sqrt(h);
  float t0=max(-b-h,0.0), t1=-b+h;
  const int NS=${Grain.steps(MOBILE ? 52 : 80)};
  float dt=(t1-t0)/float(NS), t=t0+dt*ign(), T=1.0;
  vec3 c=vec3(0.0);
  for(int i=0;i<NS;i++){
    vec3 p=uO+rd*t;
    float r=length(p);
    if(r>0.42 && (uGold<0.5 || abs(dot(p,uAx))<0.34)){
      vec3 n=p/r;
      float la=dot(p,uAx);
      float w1=nz(n*0.75+0.2), w2=nz(n*1.9+0.6), R0=0.74+0.42*w1+0.16*(w2-0.5), x=(r-R0)/(0.035+0.07*w2);
      if(uGold>0.5){
        R0=0.88+0.20*(w1-0.5)+0.26*(w2-0.5);
        x=(r-R0)/(r<R0 ? 0.17 : 0.035+0.05*w2);
      }
      float sh=exp(-x*x);
      if(uGold>0.5){
        float y=la/(0.055+0.075*w2*r+0.03*nz(p*3.1));
        sh*=exp(-y*y)*1.5;
      }
      if(sh>0.02 || uHeat>0.05){
        vec3 q=p*1.30+vec3(w2,w1,w2)*0.55;
        if(uGold>0.5){
          float sw=r*2.6, cs=cos(sw), sn=sin(sw);
          q=q*cs+cross(uAx,q)*sn+uAx*dot(uAx,q)*(1.0-cs);
          q*=mix(vec3(1.0),vec3(0.75),1.0);
        }
        float f1=1.0-abs(nz(q*1.7+uT*0.0006)*2.0-1.0), f2=1.0-abs(nz(q*4.3+f1*0.25)*2.0-1.0), f3=1.0-abs(nz(q*10.0)*2.0-1.0);
        float web=smoothstep(0.44,0.66,nz(p*2.1+0.8)), th=(pow(f1,9.0)*0.9+pow(f2,14.0)*1.5*(0.3+f1)+pow(f3,18.0)*0.9*f2)*(0.25+1.1*web);
        float hue=nz(n*0.9+0.45)*0.7+0.3*w2;
        vec3 col=mix(vec3(0.12,0.50,1.15),vec3(1.15,0.16,0.20),smoothstep(0.42,0.56,hue));
        col=mix(col,vec3(0.20,1.0,0.62),0.55*smoothstep(0.56,0.66,w2));
        col=mix(col,vec3(1.0,0.62,0.20),0.28*smoothstep(0.55,0.72,f2));
        if(uGold>0.5){
          col=mix(vec3(1.15,0.40,0.05),vec3(1.40,0.88,0.24),smoothstep(0.30,0.80,f2*0.6+hue*0.4));
          col=mix(col,vec3(1.35,1.18,0.86),smoothstep(0.72,0.95,f1*f2));
          float knot=smoothstep(0.35,0.75,nz(q*3.0+0.4));
          th=(pow(f1,14.0)*0.9+pow(f2,20.0)*2.2*(0.25+f1)+pow(f3,16.0)*1.6*f2*f2)*(0.35+1.7*knot)*1.35+0.003+0.018*f1*f1*f1;
          th*=1.0+1.2*smoothstep(0.10,0.0,abs(x)-0.0);
        }
        col=mix(col,vec3(1.35,1.15,0.95),uHeat*(uGold>0.5 ? 0.35 : 0.85));
        c+=T*dt*sh*(col*col*(th*7.0+0.006)+vec3(1.4,0.55,0.16)*uHeat*(0.06+0.8*th));
        c+=T*dt*uHeat*uHeat*(1.0-uGold)*vec3(1.4,0.80,0.42)*smoothstep(1.05,0.5,r)*f1*f1*0.35;
        T*=exp(-dt*sh*th*(0.8+uHeat)*(1.0-0.55*uGold));
        }
        }
    t+=dt; }
  c*=uK; float pk=max(c.r,max(c.g,c.b)); c*=1.0/(1.0+pk*0.55); gl_FragColor=vec4(c,mix(1.0,T,min(uK*2.0,1.0))); }`;

/** laid over the scene: only where nothing solid stands in front. uNear: things nearer than this (km) hide it */
export const PUT_FS = `
uniform sampler2D t, tDepth;
uniform vec2 px;
uniform float uLogFar, uNear;
varying vec2 vUv;
void main(){
  float dz=texture2D(tDepth,vUv).r;
  if(dz<0.99999 && pow(uLogFar+1.0,dz)-1.0<uNear) discard;
  vec4 c=texture2D(t,vUv)*0.36;
  c+=0.16*(texture2D(t,vUv+px*vec2(0.7,0.35))+texture2D(t,vUv+px*vec2(-0.35,0.7))+texture2D(t,vUv+px*vec2(-0.7,-0.35))+texture2D(t,vUv+px*vec2(0.35,-0.7)));
  gl_FragColor=c;
}`;

export const PUT = {
  transparent: true,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.SrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

export { U };

/* the young stars: a hard point, a glow and four spikes. Each works out how much gas stands between it and you */
const NP = MOBILE ? 420 : 700,
  pos = new Float32Array(NP * 3),
  aS = new Float32Array(NP),
  aT = new Float32Array(NP);

{
  let s = 9;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
    g = () => (r() + r() + r() - 1.5) * 0.9;
  for (let i = 0; i < NP; i++) {
    if (i < STARS.length) {
      pos.set(STARS[i].slice(0, 3), i * 3);
      aS[i] = 1 + STARS[i][3] * 1.6;
      aT[i] = 0;
    } else {
      const w = r() < 0.55 ? 0.17 : 0.8;
      pos.set([g() * w + 0.01, g() * w + 0.03, g() * w], i * 3);
      aS[i] = 0.1 + 0.42 * r() ** 4;
      aT[i] = r();
    }
  }
}

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
geo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
export const group = new THREE.Group();

const pts = new THREE.Points(
  geo,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    ...GLOW,
    uniforms: { tV: U.tV, uO: U.uO, uPx: { value: 800 } },
    vertexShader: `
precision highp sampler3D;
uniform sampler3D tV;
uniform vec3 uO;
uniform float uPx;
attribute float aS, aT;
varying vec3 vC;
varying float vS;
void main(){
  vec3 v=position-uO;
  float l=length(v), od=0.0;
  for(int i=0;i<14;i++){
    vec3 p=uO+v*(float(i)+0.5)/14.0;
    if(all(lessThan(abs(p),vec3(1.0)))) od+=textureLod(tV,p*0.5+0.5,0.0).r;
  }
  od*=l/14.0;
  float T=exp(-od*od*3.0-od*2.2);
  vC=mix(vec3(0.62,0.76,1.0),vec3(1.0,0.72,0.45),smoothstep(0.55,1.0,aT));
  if(aS>0.9) vC=vec3(0.72,0.84,1.0);
  float b=aS*pow(0.30/max(l,0.02),0.55)*T;
  vC*=b;
  vS=aS;
  gl_Position=projectionMatrix*viewMatrix*vec4(normalize(v)*1000.0,1.0);
  gl_PointSize=clamp(uPx*(aS>0.9 ? 0.16 : 0.022)*pow(0.30/max(l,0.03),0.45)*(0.6+0.5*aS),2.0,aS>0.9 ? uPx*0.45 : 40.0);
}`,
    fragmentShader: `
varying vec3 vC;
varying float vS;
void main(){
  vec2 q=gl_PointCoord*2.0-1.0;
  float r=length(q);
  if(r>1.0) discard;
  float edge=1.0-smoothstep(0.75,1.0,r), g=exp(-r*r*(vS>0.9 ? 900.0 : 40.0))*3.0+0.16*exp(-r*7.0);
  if(vS>0.9){
    vec2 a=abs(q);
    g+=(exp(-a.x*90.0)*exp(-a.y*4.5)+exp(-a.y*90.0)*exp(-a.x*4.5))*0.55;
  }
  gl_FragColor=vec4(vC*g*edge*1.5,1.0);
}`,
  }),
);

pts.frustumCulled = false;
group.add(pts);
group.traverse(o => o.layers.set(LATE.LAYER));
group.visible = false;
/** the maps, when you set off for it */
let coming = null;

export const load = () =>
  coming ||
  (coming = loadImage('assets/nebula.webp')
    .then(im => {
      const w = im.naturalWidth,
        h = im.naturalHeight,
        px = imagePixels(im),
        out = new Uint8Array(N * N * N * 4),
        rows = h / 3;
      for (let z = 0; z < N; z++) {
        const ox = (z % 12) * N,
          oy = Math.floor(z / 12) * N;
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const o = (z * N * N + y * N + x) * 4;
            for (let c = 0; c < 3; c++) out[o + c] = px[((oy + y + rows * c) * w + ox + x) * 4];
            out[o + 3] = 255;
          }
      }
      const t = new THREE.Data3DTexture(out, N, N, N);
      t.format = THREE.RGBAFormat;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      U.tV.value = t;
      return true;
    })
    .catch(e => {
      coming = null;
      throw e;
    }));

/** what there is to draw from here: 'neb', 'rem' or nothing */
export function what(at) {
  return at === NEBULA ? (U.tV.value ? 'neb' : null) : Remnant.k > 0.003 ? 'rem' : null;
}
const _a = new V3();

export function aim(kind, camera, at) {
  const e = camera.matrixWorld.elements,
    t = Math.tan((camera.fov * Math.PI) / 360);
  U.uX.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect);
  U.uY.value.set(e[4], e[5], e[6]).multiplyScalar(t);
  U.uZ.value.set(-e[8], -e[9], -e[10]);
  U.uT.value = state.t;
  if (kind === 'neb') {
    U.uO.value.copy(eye).sub(NEBULA.C).divideScalar(NEBULA.R);
    U.uK.value = 1.05;
  } else {
    U.uO.value.copy(eye).sub(SUN_AT).divideScalar(Math.max(1, Remnant.r));
    U.uK.value = Remnant.k;
    U.uHeat.value = Remnant.heat;
    U.uGold.value = Remnant.gold;
  }
  void at;
}

export function update(at, px) {
  group.visible = at === NEBULA && !!U.tV.value;
  if (group.visible) {
    U.uO.value.copy(eye).sub(NEBULA.C).divideScalar(NEBULA.R);
    pts.material.uniforms.uPx.value = px;
  }
  void _a;
  void sstep;
  void clamp;
  void LOG_PARS_V;
  void LOG_V;
  void LOG_PARS_F;
  void LOG_F;
}
