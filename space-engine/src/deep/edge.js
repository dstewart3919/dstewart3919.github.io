/* The edge of the sun's reach. The solar wind blows a bubble in the gas between the stars; here, 120 times as far out
   as the Earth, it is stopped. In life the wall is invisible: only the two
   Voyagers have crossed it, and only their instruments noticed. Here you can see it: a rippling curtain across the
   whole sky, thin gold wind on the sun's side, cold blue and red mist on the other.
   Fly through it and the rings run out from where you went. One picture (EDGE_FS), drawn small and smoothed by
   post.js. Places are counted in EDGE.R, with z outwards. */
import * as Grain from '../picture/grain.js';
import { V3, eye, state, clamp, sstep, MOBILE } from '../engine/world.js';
import { EDGE } from '../worlds/worlds.js';
import { W } from '../air/weather.js';
import { noiseTex } from '../destroy/billow.js';
import * as THREE from 'three';

export const U = {
    ...Grain.U,
    tNoise: W.tNoise,
    tN: { value: null },
    uX: { value: new V3() },
    uY: { value: new V3() },
    uZ: { value: new V3() },
    uO: { value: new V3() },
    uT: { value: 0 },
    uRip: { value: new THREE.Vector4(0, 0, 99, 0) },
  },
  now = { side: 0, near: 0 },
  events = { cross() {} };

const WAVE = `
float wav(vec2 p, float t){
  return 0.050*sin(p.x*2.1+t*0.21+1.3*sin(p.y*1.3-t*0.13))+0.034*sin(p.y*3.7-t*0.29+0.9*sin(p.x*2.9+t*0.17))+0.014*sin(p.x*7.9+p.y*5.3+t*0.51);
}`;

export const FS = `
precision highp float;
precision highp sampler3D;
uniform sampler3D tNoise;
uniform sampler2D tN;
uniform vec3 uX, uY, uZ, uO;
uniform float uT;
uniform vec4 uRip;
varying vec2 vUv;
${WAVE}
float hgt(vec2 p){
  float h=wav(p,uT), r=length(p-uRip.xy), a=uRip.z;
  h+=0.05*uRip.w*sin((r-a*0.16)*34.0)*exp(-pow((r-a*0.16)*5.0,2.0))*exp(-a*0.22);
  return h;
}
vec4 sheet(vec2 p, float graz, float dist){
  float a=texture2D(tN,p*0.11+vec2(uT*0.0011,0.0)).r, b=texture2D(tN,p*vec2(0.62,0.17)+a*0.30-vec2(0.0,uT*0.0030)).g, c=texture2D(tN,p*vec2(2.3,0.55)+b*0.22+vec2(uT*0.005,0.0)).r, near=1.0-smoothstep(0.05,0.9,dist), f=near>0.0 ? texture2D(tN,p*vec2(9.0,2.4)+c*0.2-vec2(uT*0.012,0.0)).g : 0.5;
  float fil=pow(1.0-abs(b*2.0-1.0),4.0)*0.75+pow(1.0-abs(c*2.0-1.0),5.0)*0.55+near*pow(1.0-abs(f*2.0-1.0),5.0)*0.45, body=smoothstep(0.46,0.80,a*0.65+b*0.35), veil=smoothstep(0.38,0.70,texture2D(tN,p*0.043+0.4).r);
  vec3 col=mix(vec3(0.10,0.16,0.72),vec3(0.55,0.22,0.95),smoothstep(0.35,0.70,a));
  col=mix(col,vec3(0.25,0.85,1.0),fil*0.45);
  col+=vec3(1.0,0.22,0.30)*pow(body,3.0)*0.35;
  float r=length(p-uRip.xy), w=exp(-pow((r-uRip.z*0.16)*17.0,2.0))*uRip.w*exp(-uRip.z*0.20);
  float k=((0.04+0.96*veil*veil)*(0.36*body*body*(0.10+2.4*fil)+0.62*fil*fil)+w*(0.05+0.75*fil))*graz;
  k=k/(1.0+0.55*k);
  return vec4(col*col*1.9*k+col*0.10*k,clamp(k*0.35,0.0,0.6));
  }
${Grain.GLSL}
void main(){
  vec3 rd=normalize(uZ+(vUv.x*2.0-1.0)*uX+(vUv.y*2.0-1.0)*uY);
  float jit=grain();
  vec3 C=vec3(0.0);
  float T=1.0;
  float hh=hgt(uO.xy), t=-1.0;
  if(abs(rd.z)>0.002){
    t=(hh-uO.z)/rd.z;
    for(int i=0;i<7;i++){
      if(t<0.0 && i>1) break;
      float tt=max(t,0.0);
      vec2 p=uO.xy+rd.xy*min(tt,30.0);
      t=mix(t,(hgt(p)-uO.z)/rd.z,0.75);
    }
  }
  float in0=uO.z-hh; // which side we are on
  // the mist beyond: marched, only where the ray is outside
  float a0=in0>0.0 ? 0.0 : (t>0.0 ? t : 1e9), a1=in0>0.0 ? (t>0.0 ? t : 14.0) : 14.0;
  if(a0<14.0){
    float s=a0;
    for(int i=0;i<${Grain.steps(MOBILE ? 9 : 14, 0.7)};i++){
      float dt=0.10+(s-a0)*0.34;
      float q=s+dt*jit;
      s+=dt;
      if(q>a1) break;
      vec3 p=uO+rd*q;
      float z=p.z-hgt(p.xy);
      float n=texture(tNoise,p*vec3(0.16,0.10,0.16)+vec3(uT*0.0022,uT*0.0009,0.0)).r, m=texture(tNoise,p*vec3(0.47,0.21,0.47)+n*0.4+vec3(uT*0.006,0.0,0.0)).r, d=smoothstep(0.52,0.76,n*0.6+m*0.4)*(0.40+1.0*exp(-max(z,0.0)*1.2));
      float a=1.0-exp(-d*dt*0.42);
      C+=T*a*mix(vec3(0.05,0.10,0.34),vec3(0.42,0.10,0.20),smoothstep(0.35,0.75,m))*0.85;
      T*=1.0-a*0.7;
    }
  }
  if(t>0.0 && t<30.0){
    vec2 p=uO.xy+rd.xy*t;
    float graz=min(0.75/(abs(rd.z)+0.13),4.2)*exp(-t*0.13)*smoothstep(0.0,0.035,t);
    float res=abs((hgt(p)-uO.z)/rd.z-t);
    graz*=exp(-res*res*30.0);
    vec4 s=sheet(p,graz,t);
    C=(in0>0.0 ? C+s.rgb*T : s.rgb+C*(1.0-s.a));
    T*=1.0-s.a;
  }
  // the wind from the sun, on this side: faint gold threads that stream out past you
  {
    vec3 S=vec3(0.0,0.0,-1.0);
    float side=smoothstep(0.02,-0.10,in0);
    if(side>0.0){
      float c=dot(rd,S), r=acos(clamp(c,-1.0,1.0)), an=atan(rd.y,rd.x);
      float f=texture2D(tN,vec2(an*0.95,log(tan(r*0.5)+1e-3)*0.10-uT*0.020)).r*texture2D(tN,vec2(an*2.86,log(tan(r*0.5)+1e-3)*0.16-uT*0.034)).g;
      C+=vec3(1.0,0.72,0.38)*side*T*(pow(max(f-0.16,0.0)*1.7,2.0)*0.14*smoothstep(0.05,0.6,r)*smoothstep(3.1,2.5,r)+0.05*exp(-r*2.5));
    }
  }
  C+=vec3(0.22,0.20,0.70)*0.045*exp(-pow(in0/0.016,2.0));   // in the wall itself
  gl_FragColor=vec4(C,T); }`;

const X = new V3(),
  Y = new V3(),
  Z = new V3(),
  v = new V3(),
  v2 = new V3();

let was = null,
  age = 99;

const wav = (x, y, t) =>
  0.05 * Math.sin(x * 2.1 + t * 0.21 + 1.3 * Math.sin(y * 1.3 - t * 0.13)) +
  0.034 * Math.sin(y * 3.7 - t * 0.29 + 0.9 * Math.sin(x * 2.9 + t * 0.17)) +
  0.014 * Math.sin(x * 7.9 + y * 5.3 + t * 0.51);

const put = (p, out) => out.set(p.dot(X), p.dot(Y), p.dot(Z));

export function update(dt, at, ship, camera, flight) {
  if (at !== EDGE) {
    was = null;
    now.near = 0;
    return;
  }
  Z.copy(EDGE.C).normalize();
  X.set(0, 0, 1).cross(Z).normalize();
  Y.crossVectors(Z, X);
  const t = (U.uT.value = state.t % 6000);
  age += dt;
  U.uRip.value.z = age;
  U.tN.value = noiseTex();
  put(v2.copy(eye).sub(EDGE.C).divideScalar(EDGE.R), U.uO.value);
  const e = camera.matrixWorld.elements,
    k = Math.tan((camera.fov * Math.PI) / 360);
  put(v.set(e[0], e[1], e[2]), U.uX.value).multiplyScalar(k * camera.aspect);
  put(v.set(e[4], e[5], e[6]), U.uY.value).multiplyScalar(k);
  put(v.set(-e[8], -e[9], -e[10]), U.uZ.value);
  put(v2.copy(ship.pos).sub(EDGE.C).divideScalar(EDGE.R), v);
  const d = v.z - wav(v.x, v.y, t),
    side = d > 0 ? 1 : -1;
  now.side = side;
  now.near = Math.exp(-((d / 0.05) ** 2));
  if (flight && was && was !== side) {
    U.uRip.value.set(v.x, v.y, 0, 1);
    age = 0;
    events.cross(side);
  }
  was = side;
  if (now.near > 0.05) state.shake = Math.max(state.shake, 0.22 * now.near);
}

/** the light on the hull */
export function light(sun, fill) {
  sun.intensity *= 0.35;
  const n = now.near,
    o = now.side > 0;
  fill.intensity = 0.6 + 0.9 * n;
  fill.color.setRGB(0.34 + 0.3 * n, 0.38, 0.95);
  fill.groundColor.setRGB(o ? 0.4 : 0.55, o ? 0.14 : 0.36, o ? 0.28 : 0.22);
}

void clamp;
void sstep;
