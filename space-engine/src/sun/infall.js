/* What you see round a dying star as it falls in on itself (star.js has the timing): streams of plasma that rain back
   down on it from all sides, faster and faster, winding round as they come;
   and thin glowing shells: the outermost gas, left hanging where the surface used to be, and the shock that runs out
   when the middle stops dead and bounces.
   Lengths in radii of the star before it fell. */
import { INFALL_OLD } from '../engine/settings.js';
import * as THREE from 'three';
import { MOBILE, V3, sstep, LATE, GLOW, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import * as Sun from './sun.js';

/* v82: it looked made of cut-out pieces: a few dozen fat striped streamers, a shell like a soap bubble with a bright
   outline, and a second of nothing before the burst.
   Now: about a thousand hair-thin streams that wind in, a veil of fine gas being drawn in round the whole star (one
   picture that always faces you: threads running inwards along a spiral), shells that are torn wisps with no outline,
   and at the very end the light gathers into one small fierce point with a ring closing on it. OLD is as it was
   (localStorage space-engine-infall = old) */
export const OLD = INFALL_OLD;

const N = OLD ? (MOBILE ? 130 : 240) : MOBILE ? 900 : 1700,
  UT = { value: 0 };
let streams = null,
  shells = null,
  veil = null;
const LATE_F = LOG_PARS_F + `uniform highp sampler2D tSceneD; uniform sampler2D tS; uniform vec3 uSceneP; uniform float uT;`,
  SEEN = LOG_F + ` if(uSceneP.z<0.5 || gl_FragDepth*0.9999>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;`;

function build(group) {
  if (streams) return;
  const g = new THREE.InstancedBufferGeometry(),
    P = [],
    I = [],
    SEG = 10,
    S = new Float32Array(N * 4);
  for (let i = 0; i <= SEG; i++) P.push(i / SEG, -1, 0, i / SEG, 1, 0);
  for (let i = 0; i < SEG; i++) {
    const o = i * 2;
    I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  for (let i = 0; i < N * 4; i++) S[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4));
  g.instanceCount = N;
  g.boundingSphere = new THREE.Sphere(new V3(), 1e9);
  const late = (geo, uni, vs, fs, side) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side,
        ...GLOW,
        uniforms: { ...LATE.U, tS: Sun.skin, uT: UT, uStar: Sun.colour, ...uni },
        vertexShader: LOG_PARS_V + vs,
        fragmentShader: LATE_F + fs,
      }),
    );
    m.frustumCulled = false;
    m.visible = false;
    m.layers.set(LATE.LAYER);
    group.add(m);
    return m;
  };
  streams = late(
    g,
    { uR: { value: 1 }, uK: { value: 0 }, uHot: { value: 0 }, uFall: { value: 0 }, uE: { value: new V3() } },
    `
attribute vec4 aS;
uniform float uR, uFall;
uniform vec3 uE;
varying vec3 q;
varying float k;
vec3 at(vec3 d, vec3 s, float f){
  float r=mix(1.55+0.9*aS.w,0.0,f*f), a=${OLD ? '0.9' : '1.7'}*f*f*(0.4+aS.z);
  return normalize(d*cos(a)+s*sin(a))*(uR+r*max(uR,0.10));
}
void main(){
  float z=aS.x*2.0-1.0, ph=aS.y*6.2831853, w=sqrt(max(0.0,1.0-z*z));
  vec3 d=vec3(w*cos(ph),w*sin(ph),z), s=normalize(cross(vec3(0.21,0.13,0.97),d));
  float life=fract(uFall*(0.75+0.5*aS.z)+aS.w*7.3), f=clamp(life+position.x*${OLD ? '0.20' : '0.36'}*(0.4+life),0.0,1.0);
  vec3 p=at(d,s,f), t=at(d,s,min(f+0.02,1.001))-at(d,s,max(f-0.02,0.0));
  vec3 v=p-uE, side=normalize(cross(t,v));
  float wide=max(uR,0.10)*${OLD ? '(0.036+0.055*aS.z)' : '(0.0045+0.014*aS.z*aS.z)'}*(1.0-0.45*life);
  q=vec3(position.x,position.y,aS.w);
  k=smoothstep(0.0,0.25,life)*(1.0-smoothstep(0.93,1.0,life))*smoothstep(0.30,0.95,length(v));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v+side*position.y*wide,1.0);` +
      LOG_V +
      `}`,
    `uniform float uK, uHot; uniform vec3 uStar; varying vec3 q; varying float k; void main(){ ` +
      SEEN +
      `
 float n=texture2D(tS,vec2(q.x*0.30+q.z*5.0-uT*0.35,q.y*0.10+q.z*3.1)).g, m=texture2D(tS,vec2(q.x*0.9+q.z*9.0-uT*0.7,q.y*0.25)).b, y=abs(q.y+(n-0.5)*0.9);
 float b=${OLD ? '(1.0-smoothstep(0.10,0.95,y))*sin(3.14159*clamp(q.x,0.0,1.0))*(0.25+1.6*n*m+0.4*n)*k' : 'pow(max(1.0-q.y*q.y,0.0),2.0)*pow(sin(3.14159*clamp(q.x,0.0,1.0)),0.7)*(0.45+0.9*n)*k*0.62'};
 vec3 c=mix(mix(vec3(0.95,0.22,0.03),vec3(1.1,0.66,0.20),smoothstep(0.1,0.7,b)),mix(vec3(0.35,0.55,1.15),vec3(0.9,1.0,1.2),smoothstep(0.1,0.7,b)),uHot);
 b=b*0.75;
 gl_FragColor=vec4(c*uStar*b*uK,1.0);
 }`,
    THREE.DoubleSide,
  );
  streams.renderOrder = 7;
  shells = [0, 1].map(i => {
    const m = late(
      new THREE.SphereGeometry(1, 64, 40),
      { uK: { value: 0 }, uC: { value: new V3() }, uGo: { value: 0 } },
      `
varying vec3 vN, vV, vO;
void main(){
  vO=position;
  vN=normalMatrix*normal;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;` +
        LOG_V +
        `}`,
      `uniform float uK, uGo; uniform vec3 uC; varying vec3 vN, vV, vO; void main(){ ` +
        SEEN +
        `
 float f=1.0-abs(dot(normalize(vN),normalize(vV)));
 vec3 w=pow(abs(vO),vec3(4.0));
 w/=w.x+w.y+w.z;
 vec3 p=vO*0.55;
 float n=texture2D(tS,p.yz+uT*0.006).g*w.x+texture2D(tS,p.zx+uT*0.006).g*w.y+texture2D(tS,p.xy+uT*0.006).g*w.z;
 p=vO*1.9+n*0.12;
 float m=texture2D(tS,p.yz).b*w.x+texture2D(tS,p.zx).b*w.y+texture2D(tS,p.xy).b*w.z;
 float hole=smoothstep(uGo-0.12,uGo+0.22,n*0.6+m*0.5+0.10);
 float b=${OLD ? '(pow(f,3.2)*1.1+0.10*f)*(0.25+1.6*n*m+0.35*n)*hole*smoothstep(1.0,0.90,f)' : 'pow(f,1.8)*pow(clamp(n*m*2.6,0.0,1.4),1.6)*hole*smoothstep(1.0,0.62,f)*0.8'};
 gl_FragColor=vec4(uC*b*uK,1.0);
 }`,
      THREE.FrontSide,
    );
    m.renderOrder = 5 + i;
    return m;
  });
  veil = late(
    new THREE.PlaneGeometry(2, 2),
    {
      uS: { value: 1 },
      uR: { value: 1 },
      uK: { value: 0 },
      uHot: { value: 0 },
      uFall: { value: 0 },
      uCore: { value: 0 },
      uRing: { value: 0 },
      uWide: { value: 1 },
    },
    `
uniform float uS;
varying vec2 vQ;
void main(){
  vQ=position.xy;
  vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);
  mv.xy+=position.xy*length(modelViewMatrix[0].xyz);
  gl_Position=projectionMatrix*mv;` +
      LOG_V +
      `}`,
    `uniform float uK, uHot, uR, uFall, uCore, uRing, uWide; uniform vec3 uStar; varying vec2 vQ; void main(){ ` +
      SEEN +
      ` vec2 p=vQ*3.4; float r=length(p), a=atan(p.y,p.x)/6.2831853, x=max(r-uR,0.0), lr=log(max(r,0.02));
      float tw=a+0.16*lr, t1=texture2D(tS,vec2(tw*9.0,lr*0.16+uFall*0.30)).g, t2=texture2D(tS,vec2(tw*23.0+0.3,lr*0.30+uFall*0.55)).g, t3=texture2D(tS,vec2(tw*3.0+0.6,lr*0.2+uFall*0.12)).b;
      float thr=pow(clamp(t1*0.6+t2*0.5,0.0,1.0),4.0)*1.5*(0.15+1.3*t3*t3), fall=exp(-x*1.25)*smoothstep(3.4,2.2,r)*smoothstep(uR*0.96,uR*1.08,r);
      vec3 c=mix(mix(vec3(0.95,0.24,0.04),vec3(1.1,0.62,0.20),thr),mix(vec3(0.30,0.48,1.10),vec3(0.85,0.95,1.2),thr),uHot)*uStar*thr*fall*uK*(0.16+0.5*exp(-x*3.0));
      /* the last moment: all its light in one point, a ring closing on it */ float cr=r/(0.9*uWide);
      c+=vec3(0.96,1.0,1.12)*uCore*(exp(-cr*cr*90.0)*5.0+exp(-cr*14.0)*0.9+(exp(-abs(p.y)*70.0)+exp(-abs(p.x)*70.0))*exp(-r*7.5)*0.7);
      c+=vec3(0.65,0.80,1.25)*uRing*exp(-pow((r-uRing*1.9)/(0.02+0.045*uRing),2.0))*(0.25+0.6*t1)*smoothstep(0.0,0.15,uRing);
      gl_FragColor=vec4(c,1.0);
      }`,
    THREE.DoubleSide,
  );
  veil.renderOrder = 4;
}

export function kit(group) {
  build(group);
  return [streams, shells[0], veil];
}

/** s: { r: how big it is now, fall: how far the streams have run, k: how strong, hot: 0 orange .. 1 blue, shells:
    [[radius, strength, how torn, colour], ...] }. eyeAt: the eye from the middle, unit: a radius, both in the group's
    units; a, b: how much nearer and smaller far things are drawn */
export function draw(group, s, eyeAt, unit, a, b, t) {
  build(group);
  UT.value = t % 500;
  const u = streams.material.uniforms,
    U = unit * b;
  streams.visible = s.k > 0.01;
  if (streams.visible) {
    u.uR.value = s.r;
    u.uK.value = s.k;
    u.uHot.value = s.hot;
    u.uFall.value = s.fall;
    u.uE.value.copy(eyeAt).multiplyScalar(a / U);
    streams.scale.setScalar(U);
  }
  {
    const v = veil.material.uniforms;
    veil.visible = !OLD && (s.k > 0.01 || (s.core || 0) > 0.01 || (s.ring || 0) > 0.01);
    if (veil.visible) {
      veil.position.copy(eyeAt).multiplyScalar(-a);
      veil.scale.setScalar(U * 3.4);
      v.uR.value = s.r;
      v.uK.value = s.k * 0.85;
      v.uHot.value = s.hot;
      v.uFall.value = s.fall;
      v.uCore.value = s.core || 0;
      v.uWide.value = s.wide || 1;
      v.uRing.value = s.ring || 0;
    }
  }
  shells.forEach((m, i) => {
    const q = s.shells[i];
    m.visible = !!q && q[1] > 0.01;
    if (!m.visible) return;
    m.position.copy(eyeAt).multiplyScalar(-a);
    m.scale.setScalar(U * q[0]);
    m.material.uniforms.uK.value = q[1] * (1 - sstep(0.62, 0.9, (U * q[0]) / (eyeAt.length() * a))); // never round your own head
    m.material.uniforms.uGo.value = q[2];
    m.material.uniforms.uC.value.set(...q[3]);
  });
}

export function clear() {
  if (streams) for (const m of [streams, veil, ...shells]) m.visible = false;
}
