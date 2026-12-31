/* Another look for the Obsidian Dagger's engines (localStorage space-engine-engines = new). The usual ones, which the
   user prefers, are in thrust_old.js. Three nozzles in violet, after the user's rig-motion-lab, each made of
     plume     a real volume: the eye's ray is followed through it. In thick air it is narrow, with shock diamonds that
               move apart as the throttle opens; with no air to hold it in, it swells into a wide pale bell
     sparks    the glowing particles of the first version, finer, torn off and carried away
     throat    the inside of the nozzle, looked into: ribs, vanes and a plug. It glows with heat and cools after the
               engine is cut
   No throttle, no fire: at power 0 only the throat is drawn. Nothing is simulated: all of it follows from the time and
   a few numbers, in the shaders. Three small draw calls a ship.
   Units are the model's: metres, nose towards +z. Add the group to anything that carries the model's scale and turn. */
import * as THREE from 'three';
import { state, MOBILE, clamp, V4, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { ENGINES_OLD } from '../engine/settings.js';
import { noiseTex } from '../destroy/billow.js';
import { makeThrust as makeOld } from './thrust_old.js';

export const NOZZLES = [
  [9.0, -0.2, 3.0],
  [-9.0, -0.2, 3.0],
  [0.0, 1.6, 2.5],
]; // x, y, radius of each

export const BACK = -39.7; // where the plumes begin: everything solid of the ship lies ahead of this
const PER = 64; // sparks of an engine

const fr = x => x - Math.floor(x),
  h1 = (i, k) => fr(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);

const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
const inst = (g, name, list, size) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size));

let geos = null;

function shapes() {
  if (geos) return geos;
  const pods = NOZZLES.flatMap(([x, y, r], e) => [x, y, r, e]);
  // the plume's box: a round cone, nozzle at 0, far end at 1; closed at both ends
  const c = new THREE.CylinderGeometry(1, 1, 1, 18, 1, false);
  c.translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const plume = new THREE.InstancedBufferGeometry();
  plume.index = c.index;
  plume.setAttribute('position', c.attributes.position);
  inst(plume, 'aE', pods, 4);
  plume.instanceCount = NOZZLES.length;

  const throat = new THREE.InstancedBufferGeometry();
  throat.setAttribute('position', new THREE.BufferAttribute(new Float32Array(QUAD), 3));
  throat.setIndex([0, 1, 2, 0, 2, 3]);
  inst(throat, 'aE', pods, 4);
  throat.instanceCount = NOZZLES.length;

  const sparks = new THREE.InstancedBufferGeometry(),
    H = [],
    E = [];
  NOZZLES.forEach(([x, y, r], e) => {
    for (let i = 0; i < PER; i++) {
      H.push(h1(i, 1), h1(i, 2), h1(i, 3), h1(i, 4));
      E.push(x, y, r, e + i / PER / 1.01);
    }
  });
  sparks.setAttribute('position', throat.attributes.position);
  sparks.setIndex([0, 1, 2, 0, 2, 3]);
  inst(sparks, 'aH', H, 4);
  inst(sparks, 'aE', E, 4);
  sparks.instanceCount = NOZZLES.length * PER;
  return (geos = { plume, throat, sparks });
}

/* light adds to the picture and hides a little of what is behind, or violet would turn white against a bright sky;
   alpha is left alone (GLOW in world.js) */
const BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/* what the three share. uP: power of each engine (0 off, 1.67 full, about 2.9 on boost), then the kick of lighting up.
   uV: how thin the air is. uB: which way the exhaust is turned */
const COMMON = `
uniform vec4 uP;
uniform vec2 uB;
uniform float uT, uV, uS;
float powerOf(float e){ return e<1.0 ? uP.x : e<2.0 ? uP.y : uP.z; }
// how long it is and how fast it widens, in radii of the nozzle
float longOf(float p){ return mix(2.2+5.6*p,3.0+6.0*p,uV)*(1.0+0.35*uP.w)*smoothstep(0.0,0.3,p); }
float wideOf(float p){ return mix(0.02,0.15,uV); }
`;

const PLUME_VS =
  LOG_PARS_V +
  `attribute vec4 aE;
${COMMON}
varying vec3 vP;
flat varying vec3 vEye;
flat varying vec4 vS;
void main(){
  float p=powerOf(aE.w), L=longOf(p), W=wideOf(p);
  float s=position.z*L, a=(1.45+W*s*1.45)*(1.0+0.25*(uS-1.0));
  vP=vec3(position.xy*a,s);
  vec3 q=vec3(aE.xy+(vP.xy+uB*s)*aE.z,${BACK.toFixed(1)}-s*aE.z);
  // the eye in the nozzle's own frame: radii, s backwards, with the lean of the exhaust taken out (a straight line stays straight)
  vec3 e=(inverse(modelViewMatrix)*vec4(0.0,0.0,0.0,1.0)).xyz;
  e=vec3((e.xy-aE.xy)/aE.z,(${BACK.toFixed(1)}-e.z)/aE.z);
  e.xy-=uB*e.z;
  vEye=e;
  vS=vec4(p,L,W,aE.w);
  gl_Position=p>0.004 ? projectionMatrix*modelViewMatrix*vec4(q,1.0) : vec4(2.0,2.0,2.0,1.0);` +
  LOG_V +
  `}`;

const PLUME_FS =
  LOG_PARS_F +
  `
${COMMON}
uniform sampler2D tN;
uniform float uGain;
varying vec3 vP;
flat varying vec3 vEye;
flat varying vec4 vS;
const int N=${MOBILE ? 14 : 20};
void main(){ ` +
  LOG_F +
  `
  float p=vS.x, L=vS.y, W=vS.z, fat=1.0+0.25*(uS-1.0);
  vec3 ro=vEye, rd=normalize(vP-vEye);
  // the part of the ray inside: between the two ends, and near the middle line
  float ts=abs(rd.z)>1e-5 ? 1.0/rd.z : 1e5, a0=-ro.z*ts, a1=(L-ro.z)*ts;
  float t0=max(0.0,min(a0,a1)), t1=min(length(vP-vEye),max(a0,a1)), k=dot(rd.xy,rd.xy);
  float tc=-dot(ro.xy,rd.xy)/max(k,1e-6), sc=clamp(ro.z+rd.z*clamp(tc,t0,t1),0.0,L);
  float half_=(1.45+W*(sc+2.0)*1.45)*fat/sqrt(max(k,1e-6));
  t0=max(t0,tc-half_);
  t1=min(t1,tc+half_);
  if(t1<=t0) discard;
  int n_=uV>0.6 ? N/2 : N;                                   // with no air it is smooth: half the steps do
  float dt=(t1-t0)/float(n_), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  float gap=1.9+1.05*min(p,2.6), air=1.0-uV, sput=1.0-0.35*smoothstep(0.45,0.05,p)*(0.5+0.5*sin(uT*71.0+vS.w*9.0)*sin(uT*43.0)); /* on a whiff of throttle it sputters */
  float push=smoothstep(1.7,2.7,p);
  vec3 sum=vec3(0.0);
  float od=0.0;
  for(int i=0;i<n_;i++){
    vec3 q=ro+rd*(t0+(float(i)+j)*dt);
    float s=q.z, u=s/L, ph=s/gap+0.12, ring=air*exp(-s*0.11/(0.4+0.4*p));
    float w=(1.0+W*s-0.42*air*u+0.13*ring*cos(6.2831853*ph))*fat, r=length(q.xy)/w;
    vec2 n=texture(tN,vec2(q.x*0.21+q.y*0.13+vS.w*0.37,s*0.065-uT*2.7)).rg;
    float tear=0.55*n.x+0.45*n.y, end=1.0-smoothstep(0.35+0.5*tear,0.62+0.5*tear,u);
    float thin=1.0/((1.0+W*s)*(1.0+W*s));
    float skin=exp(-r*r*2.1)*(0.35+1.3*tear)*end*thin;                       // the violet body, streaked and torn at its end
    float core=exp(-r*r*w*(9.0+5.0*u))*exp(-u*(2.6-0.9*push))*thin;            // white-hot down the middle
    float d=abs(fract(ph)-0.5)*2.0;                                          // shock diamonds: a lozenge between each pinch and the next
    float gem=smoothstep(0.30,-0.10,r-0.62*(1.0-d))*ring*smoothstep(0.35,0.9,p)*(1.0-smoothstep(0.55,0.9,u))*smoothstep(0.2,0.6,ph);
    float in_=smoothstep(-0.02,0.12,s);
    vec3 body=mix(vec3(0.27,0.055,1.0),vec3(0.34,0.03,0.52),smoothstep(0.25,0.95,u+0.25*(tear-0.5)));
    body=mix(body,vec3(0.13,0.14,1.0),push*(1.0-u)*0.75);
    vec3 hot=mix(vec3(0.70,0.46,1.0),vec3(0.55,0.70,1.0),push);
    sum+=(body*skin*0.85+hot*(core*(1.9+0.6*push)+gem*(3.6+1.5*push)))*in_*dt;
    od+=(skin*0.55+core*0.8+gem*0.6)*in_*dt;
  }
  float go=smoothstep(0.0,0.35,p)*(0.72+0.15*p)*sput*(1.0+0.9*uP.w)*(0.94+0.06*sin(uT*47.0+vS.w*13.0)*sin(uT*31.0+vS.w*7.0));
  // a glowing gas hides its own far side, so however deep you look into it (from right behind, all of it) it only gets so bright
  float seen=(1.0-exp(-od*go*1.1))/max(od*go*1.1,1e-4);
  gl_FragColor=vec4(sum*go*seen*uGain*(1.0+0.45*push),min(0.8,1.0-exp(-od*go*0.6)));
}`;

const THROAT_VS =
  LOG_PARS_V +
  `attribute vec4 aE;
${COMMON}
uniform vec3 uLs;
varying vec2 vC;
varying vec3 vR;
flat varying vec3 vL;
flat varying vec2 vW;
void main(){
  vC=position.xy;
  vec3 p=vec3(aE.xy+position.xy*aE.z,${(BACK + 0.02).toFixed(2)});
  mat4 inv=inverse(modelViewMatrix);
  vR=p-(inv*vec4(0.0,0.0,0.0,1.0)).xyz;
  vL=normalize((inv*viewMatrix*vec4(uLs,0.0)).xyz);
  vW=vec2(powerOf(aE.w),aE.w);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);` +
  LOG_V +
  `}`;

const THROAT_FS =
  LOG_PARS_F +
  `
${COMMON}
uniform sampler2D tN;
uniform float uHot;
varying vec2 vC;
varying vec3 vR;
flat varying vec3 vL;
flat varying vec2 vW;
vec3 heat(float T){
  return vec3(1.7,0.16,0.015)*smoothstep(0.05,0.45,T)+vec3(1.9,0.75,0.06)*smoothstep(0.40,0.85,T)+vec3(1.5,1.6,0.75)*smoothstep(0.80,1.25,T);
}
void main(){ ` +
  LOG_F +
  `
  float r=length(vC);
  if(r>1.0) discard;
  vec3 d=normalize(vR);
  if(d.z<0.02) discard;                                       // seen from the front: only the pod shows
  // the ray goes on into a pipe that is not there: its wall, or the plate at the bottom
  const float DEEP=2.4;
  float k=dot(d.xy,d.xy), b=dot(vC,d.xy), t=(-b+sqrt(max(b*b+k*(1.0-r*r),0.0)))/max(k,1e-5), z=t*d.z, floor_=step(DEEP,z);
  vec2 p=vC+d.xy*min(t,DEEP/d.z);
  z=min(z,DEEP);
  float a=atan(p.y,p.x), pr=length(p);
  float ribs=smoothstep(0.30,0.0,abs(fract(z*2.6)-0.5)), slat=0.6+0.4*smoothstep(0.1,0.45,abs(fract(a*3.8197186)-0.5));
  float vane=smoothstep(0.12,0.42,abs(fract(a*2.8647890+pr*0.55)-0.5))*smoothstep(0.30,0.36,pr), plug=smoothstep(0.31,0.27,pr);
  float metal=mix(slat*(1.0-0.55*ribs),0.35+0.65*vane,floor_), grime=texture(tN,p*0.6+z*0.3).r;
  float T=uHot*mix(0.35+0.55*z/DEEP,mix(0.75+0.35*vane,1.15,plug),floor_)*(0.8+0.4*grime);
  float rim=smoothstep(0.90,0.99,r);
  vec3 sunny=vec3(max(dot(normalize(vec3(-p,0.0)),vL),0.0)*(1.0-floor_)*step(0.0,-vL.z)*smoothstep(1.3,0.2,z)); // sunlight reaches a little way in
  vec3 c=vec3(0.030,0.032,0.040)*metal*(0.5+grime)*(1.0+14.0*sunny)*mix(1.0,0.45,z/DEEP)+vec3(0.05,0.052,0.06)*rim;
  c+=heat(T)*metal*(0.10+0.34*T)*(1.0-0.7*rim);
  c+=vec3(0.45,0.22,1.0)*smoothstep(0.0,0.5,vW.x)*(0.5+0.6*vW.x)*(0.35+z/DEEP)*metal*1.5;
  gl_FragColor=vec4(c,1.0);
}`;

const SPARK_VS =
  LOG_PARS_V +
  `attribute vec4 aH, aE;
${COMMON}
varying vec2 vC;
varying vec4 vCol;
void main(){
  vC=position.xy;
  float r=aE.z, p=powerOf(aE.w), L=longOf(p)*(1.15+0.5*aH.x), W=wideOf(p);
  float g=fract(uT/(0.20+0.16*aH.x)+aH.y), s=L*g*(0.75+0.25*g), w=aH.z*6.283+uT*3.0;
  float off=sqrt(aH.w)*(0.55+W*s*0.9+0.25*g);
  vec3 q=vec3(aE.xy+(vec2(cos(w),sin(w))*off+uB*s)*r,${BACK.toFixed(1)}-s*r);
  float on=step(aH.w*0.98,0.25+0.6*p), size=r*(0.085+0.13*aH.z)*(1.0-0.55*g)*(1.0+uV*0.8*g)*uS;
  float a=on*smoothstep(0.02,0.35,p)*(1.0-g)*smoothstep(0.0,0.08,g)*0.9;
  vec3 col=mix(vec3(0.80,0.62,1.0),vec3(0.52,0.14,0.95),smoothstep(0.05,0.45,g));
  vCol=vec4(mix(col,vec3(0.75,0.12,0.45),smoothstep(0.5,1.0,g)),a);
  // drawn out along the way it flies
  vec4 mv=modelViewMatrix*vec4(q,1.0);
  vec3 ax=(modelViewMatrix*vec4(uB,-1.0,0.0)).xyz;
  float sc=length(ax);
  ax/=sc;
  float f=length(ax.xy);
  vec2 d=f>1e-4 ? ax.xy/f : vec2(0.0,1.0);
  mv.xy+=(vec2(-d.y,d.x)*position.x+d*position.y*(1.0+4.5*f))*size*sc;
  gl_Position=a>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);` +
  LOG_V +
  `}`;

const SPARK_FS =
  LOG_PARS_F +
  `uniform float uGain; varying vec2 vC; varying vec4 vCol;
void main(){ ` +
  LOG_F +
  `
 float d=dot(vC,vC);
 if(d>1.0) discard;
 float f=(exp(-d*3.5)+exp(-d*24.0)*0.9)*(1.0-d);
 gl_FragColor=vec4(vCol.rgb*f*vCol.a*uGain*0.8,min(f*vCol.a*0.6,1.0));
 }`;

/** the engines of one ship. power(k): 0 off, 1.67 full throttle, more on boost. s: how much larger on boost. thin: 0 in
    thick air to 1 in none. lean: { x, y } which way the exhaust is turned, tilt: -1..1 which side pushes harder.
    dt: how much time has passed, for the heat (left out: always hot). air: thin, to begin with */
export function makeThrust(k = 1.6, air = 0) {
  if (ENGINES_OLD) return makeOld(k);
  const G = shapes(),
    g = new THREE.Group(),
    U = {
      uT: { value: 0 },
      uP: { value: V4(k, k, k, 0) },
      uB: { value: new THREE.Vector2() },
      uV: { value: air },
      uS: { value: 1 },
      uGain: { value: 1.15 },
      uHot: { value: clamp(k * 0.55, 0, 0.9) },
      uLs: { value: new THREE.Vector3(0, 1, 0) },
      tN: { value: noiseTex() },
    };
  const add = (geo, o, order) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, ...o }));
    m.frustumCulled = false;
    m.renderOrder = order;
    g.add(m);
    return m;
  };
  const throat = add(G.throat, { vertexShader: THROAT_VS, fragmentShader: THROAT_FS, side: THREE.DoubleSide }, 0),
    // its far side: running backwards from the ship, it is turned inside out
    plume = add(G.plume, { ...BLEND, vertexShader: PLUME_VS, fragmentShader: PLUME_FS, side: THREE.FrontSide }, 6),
    sparks = add(G.sparks, { ...BLEND, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, side: THREE.DoubleSide }, 7);
  throat.onBeforeRender = () => {
    U.uT.value = state.t % 600;
  };
  let was = k,
    pop = 0,
    hot = clamp(k * 0.55, 0, 0.9);
  g.heat = () => hot;
  g.powers = U.uP.value;
  g.power = (v, s = 1, thin = 0, { x = 0, y = 0, tilt = 0, dt = 0, sun = null } = {}) => {
    if (v > 0.05 && was <= 0.05 && dt) pop = 1; // it lights: a longer, brighter flame for a moment
    was = v;
    pop *= Math.exp(-dt * 5.5);
    if (dt) hot += (clamp(0.45 + 0.17 * v, 0, 0.95) * clamp(v * 4, 0, 1) - hot) * (1 - Math.exp(-dt * (v > 0.05 ? 1.6 : 0.28)));
    const P = U.uP.value;
    NOZZLES.forEach(([nx], i) => P.setComponent(i, v * (1 + (0.26 * tilt * nx) / 9)));
    P.w = pop;
    U.uHot.value = hot;
    U.uS.value = s;
    U.uV.value = thin;
    U.uB.value.set(x, y);
    if (sun) U.uLs.value.copy(sun);
    plume.visible = sparks.visible = v > 0.004;
  };
  return g;
}
