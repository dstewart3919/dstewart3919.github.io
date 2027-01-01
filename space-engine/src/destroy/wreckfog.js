/* What hangs between the pieces of a broken world: hot dust, lit from inside by the core. The big pieces throw their
   shadows through it, so shafts of light turn as they turn, and the static sparks (doom.js) light it from close by. A
   ray marches through it at a small size (post.js lays it over the picture); it stops at whatever solid thing the ray
   meets first.
   Lengths in the world's radii, in its own directions. */
import * as Grain from '../picture/grain.js';
import { R, MOBILE, V3, sstep, clamp, state, V4 } from '../engine/world.js';
import { W } from '../air/weather.js';

const NB = 9;

export const U = {
  ...Grain.U,
  tNoise: { value: W.tNoise.value },
  tDepth: { value: null },
  uLogFar: { value: 1 },
  uScale: { value: 1 },
  uO: { value: new V3() },
  uX: { value: new V3() },
  uY: { value: new V3() },
  uZ: { value: new V3() },
  uSun: { value: new V3() },
  uLit: { value: new V3(1, 1, 1) },
  uFl: { value: V4() },
  uBl: { value: Array.from({ length: NB }, () => V4()) },
  uN: { value: 0 },
  uAge: { value: 0 },
  uK: { value: 0 },
  uCold: { value: 0 },
};

export const FOG_FS = `
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform sampler2D tDepth;
uniform vec3 uO, uX, uY, uZ, uSun, uLit;
uniform vec4 uFl, uBl[${NB}];
uniform int uN;
uniform float uLogFar, uScale, uAge, uK, uCold;
varying vec2 vUv;
float nz(vec3 p){
  return texture(tNoise,p).r;
}
${Grain.GLSL}
void main(){
  gl_FragColor=vec4(0.0,0.0,0.0,1.0);
  vec3 rz=uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY;
  float zl=1.0/length(rz);
  vec3 rd=rz*zl;
  float RM=min(1.30+0.24*pow(uAge,0.60),2.7), b=dot(uO,rd), h=b*b-dot(uO,uO)+RM*RM;
  if(h<0.0) return;
  h=sqrt(h);
  float t0=max(-b-h,0.0), t1=-b+h;
  float dz=texture2D(tDepth,vUv).r;
  if(dz<0.99999) t1=min(t1,(pow(uLogFar+1.0,dz)-1.0)/zl/uScale);
  if(t1<=t0) return;
  const int NS=${Grain.steps(MOBILE ? 26 : 42)};
  float dt=(t1-t0)/float(NS), t=t0+dt*grain(), T=1.0, heat=exp(-uAge/20.0)*(1.0-min(0.8*uCold,1.0));
  vec3 c=vec3(0.0), hot=mix(vec3(0.95,0.20,0.04),vec3(1.0,0.55,0.20),heat);
  for(int i=0;i<NS;i++){
    vec3 p=uO+rd*t;
    float r=length(p);
    if(r>0.40 && r<RM){
      vec3 q=p/(1.0+uAge*0.018);
      float n1=nz(q*0.23+0.11), n2=nz(q*0.71+n1*0.25), n3=n1*0.55+n2*0.32>0.31 ? nz(q*1.9+n2*0.3+uAge*0.002) : 0.0; // under that, no n3 makes it dust
      float d=max(0.0,n1*0.55+n2*0.32+n3*0.22-0.53)*(1.0-smoothstep(RM*0.50,RM,r))*smoothstep(0.40,0.62,r);
      if(d>0.002){
        d*=5.2;
        float sh=1.0, rr=r*r;
        for(int k=0;k<${NB};k++){
          if(k<uN){
            vec4 B=uBl[k];
            float u=dot(B.xyz,p)/rr;
            if(u>0.05 && u<0.97) sh*=smoothstep(0.55,1.05,length(B.xyz-p*u)/B.w);
          }
        }
        vec3 L=hot*(0.16+1.9*heat)*(uCold>1.5 ? 0.0 : 1.0)*sh*0.62/(rr+0.12);
        float mu=dot(rd,p/r);
        L*=0.65+0.75*mu*mu;
        L+=uLit*vec3(0.62,0.56,0.50)*0.26*(0.5+0.8*pow(max(dot(rd,uSun),0.0),4.0))*smoothstep(-0.9,0.5,dot(p,uSun));
        vec3 fd=p-uFl.xyz;
        L+=vec3(0.55,0.70,1.0)*uFl.w*0.10/(dot(fd,fd)+0.035);
        float a=1.0-exp(-d*dt*uK*(1.3+0.9*heat)*smoothstep(0.02,0.90,t)); c+=T*a*L; T*=1.0-a; } } t+=dt; }
  gl_FragColor=vec4(c,T); }`;

/** at: the world in view. Returns whether there is anything to draw */
export function aim(camera, at) {
  const F = at.wreck;
  if (!F || at.iced || at.state.phase !== 'gone' || at.star || at.far) return false;
  const g = F.g,
    k = sstep(0.3, 3.5, g) * (1 - sstep(60, 110, g));
  if (k < 0.01) return false;
  const s = at.eye.length() / R;
  if (s > 40) return false;
  const e = camera.matrixWorld.elements,
    t = Math.tan((camera.fov * Math.PI) / 360);
  U.uX.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect);
  U.uY.value.set(e[4], e[5], e[6]).multiplyScalar(t);
  U.uZ.value.set(-e[8], -e[9], -e[10]);
  if (!at.first) for (const v of [U.uX, U.uY, U.uZ]) v.value.applyQuaternion(at.Qi);
  U.uO.value.copy(at.eye).divideScalar(R);
  U.uSun.value.copy(at.sun);
  U.uScale.value = R * at.s;
  U.uLogFar.value = camera.far;
  U.uAge.value = g;
  U.uK.value = k;
  U.uCold.value = F.solid ? 2 : F.cold ? 1 : 0;
  U.uFl.value.copy(F.flash);
  const C = F.chunks || [],
    big = [...C].sort((a, b) => b.rad - a.rad).slice(0, NB);
  big.forEach((c, i) => U.uBl.value[i].set(c.off.x / R, c.off.y / R, c.off.z / R, Math.max(0.02, (c.rad * 0.62) / R)));
  U.uN.value = big.length;
  void clamp;
  void state;
  return true;
}
