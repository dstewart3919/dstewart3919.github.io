/* The picture from under the sea: takes the air's place when the camera is under water (post.js). Water takes the light
   away, red first; the sun comes down in shafts and draws a moving net of light on the floor; and what is lit on the
   way glows blue or green. The surface seen from below is surf.js's; the bubbles are spume.js's. Lengths km. */
import * as THREE from 'three';
import { V3, MOBILE, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { LENS_GLSL } from './lens.js';
import { noiseTex } from '../destroy/billow.js';

/** how fast light is lost along the way, and downwards, per km: a clear sea, though seen some ten times further than a
    real one, as the ship is large and flown from two hundred metres behind */
export const LOSS = `const vec3 WEXT=vec3(5.6,2.0,1.5), WDN=vec3(9.0,2.5,1.5);
`;

export const U = {
  uWd: { value: 0 }, // how deep the camera is
  uWu: { value: new V3() }, // up
  uWs3: { value: new V3() }, // to the sun, as its light goes on under water
  uWc: { value: new V3() }, // the sun's light just under the surface
  uWa: { value: new V3() }, // the sky's
  uWk: { value: new V3() }, // what the water sends back
  uWa2: { value: new V3() }, // the map the waves are laid on (surf.js)
  uWb2: { value: new V3() },
  uWe: { value: new THREE.Vector2() }, // where the eye is on it, wrapped
  uWt: { value: 0 },
  uHp: { value: new V3() }, // the ship's headlight: from, along, how bright
  uHd: { value: new V3() },
  uHk: { value: 0 },
  tLace: { value: null },
  tN: { value: null },
};

export const SEA_FS = `precision highp float; varying vec2 vUv;
uniform sampler2D tColor, tLace, tN; uniform highp sampler2D tDepth;
uniform vec3 uCamX, uCamY, uCamZ; uniform float uLogFar, uWs;
uniform float uWd, uWt, uHk; uniform vec3 uWu, uWs3, uWc, uWa, uWk, uWa2, uWb2, uHp, uHd; uniform vec2 uWe;
${LOSS}
#define STEPS ${MOBILE ? 10 : 16}
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// where the sunlight that reaches p came in, on the map. p: from the eye; h: how deep
vec2 entry(vec3 p, float h){ vec3 q=p+uWs3*(h/max(dot(uWs3,uWu),0.3)); return uWe+vec2(dot(q,uWa2),dot(q,uWb2)); }
float lampAt(vec3 p){
  vec3 l=p-uHp;
  float d=length(l), c=dot(l/max(d,1e-5),uHd);
  return uHk*smoothstep(0.86,0.985,c)/(1.0+d*d/0.012)*smoothstep(0.0,0.03,d);
}
${LENS_GLSL}
void main(){
  if(uLx>0.5 && lensAt(vUv)>0.0) discard;
  float dz=texture2D(tDepth,vUv).r;
  vec3 col=texture2D(tColor,vUv).rgb, rd=normalize(uCamZ+(vUv.x*2.0-1.0)*uCamX+(vUv.y*2.0-1.0)*uCamY);
  float t=dz>=0.99999?1e3:min((pow(uLogFar+1.0,dz)-1.0)/dot(rd,normalize(uCamZ))/uWs,1e3), mu=dot(rd,uWu);
  if(mu>1e-4) t=min(t,uWd/mu+0.002);
  float hP=max(uWd-t*mu,0.0);
  vec3 P=rd*t;
  if(hP>0.0012 && t<900.0 && (mu<0.0 || hP>0.02)){ // the floor and what stands on it: lit by what is left of the sun, in a net of light
    vec3 dn=exp(-WDN*hP);
    vec2 q=entry(P,hP);
    float a=texture2D(tLace,q*9.0+vec2(uWt*0.021,uWt*0.013)).r, b=texture2D(tLace,q*7.1-vec2(uWt*0.017,uWt*0.024)+0.37).r, c=pow(clamp(1.0-abs(a-b)*2.6,0.0,1.0),5.0);
    float k=exp(-hP*7.0)*(1.0-smoothstep(0.25,1.4,t));
    col*=dn*(1.0+k*(c*2.6-0.75));
    float L=lampAt(P);
    col+=(col/max(dn,vec3(0.02))*0.8+vec3(0.16,0.145,0.115))*L*exp(-WEXT*distance(P,uHp))*4.0;
  }
  vec3 tr=exp(-WEXT*t);
  col*=tr;
  // what the water itself sends back, all along the way
  vec3 e=WEXT-WDN*mu; e=mix(e,vec3(0.04),vec3(lessThan(abs(e),vec3(0.04))));
  vec3 amb=WEXT*exp(-WDN*uWd)*(1.0-exp(-e*min(t,40.0)))/e;
  float fw=max(dot(rd,uWs3),0.0), ph=0.62+0.9*pow(fw,3.0)+2.2*pow(fw,24.0);
  col+=uWk*amb*(uWc*ph+uWa);
  // shafts: the surface is a lens that is never still
  float T=min(t,1.1), ds=T/float(STEPS), s=ds*(0.25+0.5*hsh(gl_FragCoord.xy+fract(uWt)*61.0)), sh=0.0, lp=0.0;
  vec3 S=vec3(0.0);
  for(int i=0;i<STEPS;i++){
    vec3 p=rd*s;
    float h=max(uWd-s*mu,0.0);
    vec2 q=entry(p,h);
    float n=texture2D(tN,q*2.6+vec2(uWt*0.010,-uWt*0.007)).r*0.8+texture2D(tN,q*4.3-vec2(uWt*0.013,uWt*0.010)).r*0.2;
    n=smoothstep(0.44,0.66,n)*1.5-0.55;
    S+=WEXT*exp(-WEXT*s-WDN*h)*n*ds;
    lp+=lampAt(p)*exp(-1.8*(s+distance(p,uHp)))*ds;
    s+=ds;
  }
  col+=uWk*uWc*S*(0.8+3.2*pow(fw,2.0))*1.5+vec3(0.30,0.55,0.62)*lp*2.6;
  col=max(col,vec3(0.0));
  if(!(dot(col,vec3(1.0))<1.0e4)) col=vec3(0.0);
  gl_FragColor=vec4(col,1.0); }`;

const _e = new V3(),
  BOX = 0.26,
  M = MOBILE ? 320 : 700;

/** specks that drift in the water, so that one sees oneself move */
export function makeSnow() {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array(M * 3);
  for (let i = 0; i < p.length; i++) p[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const u = { uO: { value: new V3() }, uC: { value: new V3() }, uH: { value: 400 } },
    m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          LOG_PARS_V +
          `
uniform vec3 uO;
uniform float uH;
varying float vA;
void main(){
  vec3 q=(fract(position+uO)-0.5)*${BOX};
  vec4 mv=viewMatrix*vec4(q,1.0);
  float d=-mv.z;
  vA=smoothstep(${(BOX * 0.5).toFixed(3)},0.05,length(q))*smoothstep(0.006,0.02,d)*(0.35+0.65*fract(position.x*91.0));
  gl_PointSize=clamp(uH*(0.00030+0.00045*fract(position.y*57.0))/max(d,0.001),1.0,9.0);
  gl_Position=projectionMatrix*mv;` +
          LOG_V +
          ' }',
        fragmentShader:
          LOG_PARS_F +
          `uniform vec3 uC; varying float vA; void main(){ ` +
          LOG_F +
          ` float a=smoothstep(0.5,0.1,length(gl_PointCoord-0.5))*vA; gl_FragColor=vec4(uC*a,1.0); }`,
      }),
    );
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 5;
  return {
    mesh: m,
    update(on, eye, h) {
      m.visible = on;
      if (!on) return;
      u.uO.value.set((-eye.x / BOX) % 1, (-eye.y / BOX) % 1, (-eye.z / BOX) % 1);
      u.uH.value = h;
      const k = Math.exp(-2 * U.uWd.value);
      u.uC.value.set(
        0.1 * k * U.uWc.value.x + 0.05 * U.uHk.value,
        0.16 * k * U.uWc.value.y + 0.08 * U.uHk.value,
        0.18 * k * U.uWc.value.z + 0.09 * U.uHk.value,
      );
    },
  };
}

/** w: the world. Surf: its sea. Ship: for the headlight */
export function aim(w, Surf, Ship, t, eye) {
  const e = w.eye,
    d = e.length(),
    s = w.sun;
  U.uWd.value = Math.max(0.0004, 6371 - d);
  U.uWu.value.copy(e).divideScalar(d);
  const h = s.dot(U.uWu.value);
  // bent towards the upright as it goes in
  _e.copy(s)
    .addScaledVector(U.uWu.value, -h)
    .multiplyScalar(1 / 1.333);
  U.uWs3.value.copy(_e).addScaledVector(U.uWu.value, Math.sqrt(Math.max(0.05, 1 - _e.lengthSq())));
  const day = THREE.MathUtils.smoothstep(h, -0.1, 0.25),
    low = THREE.MathUtils.clamp(h / 0.35, 0, 1);
  U.uWc.value.set(1, 0.45 + 0.51 * low, 0.2 + 0.7 * low).multiplyScalar(day * (0.25 + 0.95 * Math.max(0, h)) * 2.1);
  U.uWa.value.set(0.12, 0.17, 0.25).multiplyScalar(0.012 + day);
  U.uWk.value.copy(Surf.U.uUwC.value);
  U.uWa2.value.copy(Surf.U.uTa.value);
  U.uWb2.value.copy(Surf.U.uTb.value);
  U.uWe.value.set(Surf.mapX(e) % 1000, Surf.mapY(e) % 1000);
  U.uWt.value = t;
  U.tLace.value = Surf.U.tLace.value;
  U.tN.value = noiseTex();
  const dark = 1 - Math.min(1, day * Math.exp(-2.2 * U.uWd.value) * 1.3);
  U.uHk.value = Ship ? 0.12 + 0.88 * dark : 0;
  if (Ship) {
    U.uHp.value.subVectors(Ship.pos, eye).addScaledVector(Ship.f, 0.02);
    U.uHd.value.copy(Ship.f).addScaledVector(Ship.u, -0.1).normalize();
  }
}
