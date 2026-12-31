/* Two things that stream past the ship, both worked out in the vertex shader from a particle's number and the time:
     ice      it gathers on the hull low in the air and shakes off in glittering flakes on the way up, as the air lets
              go of the ship
     plasma   close to the sun its wind of hot gas parts round the hull in bright threads, always blowing straight away
              from the sun
   In the ship's frame, km, nose towards -z; the ship is about 0.08 long. */
import * as THREE from 'three';
import { V3, MOBILE, clamp, state, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';

export const Shed = { rime: 1, ice: 0, sun: 0, thin: 0, blast: 0, away: new V3(0, 0, 1) };

const G = n => {
  const g = new THREE.InstancedBufferGeometry(),
    H = new Float32Array(n * 4);
  for (let i = 0; i < H.length; i++) H[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aH', new THREE.InstancedBufferAttribute(H, 4));
  g.instanceCount = n;
  return g;
};

/* each is a ribbon from a (tail) to b (head), as wide as w, turned to face the eye */
const VS = body =>
  LOG_PARS_V +
  `
attribute vec4 aH;
uniform float uT, uK;
uniform vec3 uDir;
varying vec2 vC;
varying vec4 vCol;
void main(){
  vec3 a, b;
  float w;
  ${body} vec4 A=modelViewMatrix*vec4(a,1.0), B=modelViewMatrix*vec4(b,1.0), mv=mix(A,B,position.y);
  vec2 d=B.xy/max(-B.z,1e-4)-A.xy/max(-A.z,1e-4);
  float l=length(d);
  d=l>1e-6 ? d/l : vec2(0.0,1.0);
  mv.xy+=vec2(-d.y,d.x)*position.x*max(w,-mv.z*0.0011)+d*(position.y-0.5)*w;
  vC=vec2(position.x,position.y);
  gl_Position=(vCol.a>0.003 && A.z<-0.0009 && B.z<-0.0009) ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);` +
  LOG_V +
  `}`;

const FS =
  LOG_PARS_F +
  `varying vec2 vC; varying vec4 vCol; void main(){ ` +
  LOG_F +
  ` float f=(1.0-vC.x*vC.x); f*=f*smoothstep(0.0,0.35,vC.y)*smoothstep(1.0,0.75,vC.y); gl_FragColor=vec4(vCol.rgb*vCol.a*f,f*vCol.a*0.35); }`;

const make = (n, body) => {
  const m = new THREE.Mesh(
    G(n),
    new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uK: { value: 0 }, uDir: { value: new V3(0, 0, 1) } },
      vertexShader: VS(body),
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  m.visible = false;
  return m;
};

const ice = make(
  MOBILE ? 260 : 420,
  `
float g=fract(uT*(0.30+0.45*aH.x)+aH.y), s=aH.z*2.0-1.0, z0=-0.030+0.062*fract(aH.x*7.31+aH.w), sp=0.018+0.026*smoothstep(-0.03,0.03,z0);
vec3 q=vec3(s*sp*1.35,(aH.w-0.45)*0.010*(1.2-abs(s)),z0);
vec3 out_=normalize(vec3(s*0.7,(aH.w-0.3)*1.6,0.0)+0.001);
float z=0.30*g*g+0.03*g, ww=uT*(3.0+5.0*aH.x)+aH.y*40.0;
b=q+out_*0.030*g*(0.4+aH.x)+vec3(cos(ww),sin(ww),0.0)*0.0016*g+vec3(0.0,0.0,z);
a=b-vec3(0.0,0.0,0.0007+0.010*g*g);
w=0.00022+0.00055*aH.w*aH.w;
float gl=pow(abs(sin(ww*2.3+aH.z*9.0)),10.0);
vCol=vec4(mix(vec3(0.62,0.76,0.95),vec3(1.0),gl)*(0.55+4.5*gl),smoothstep(0.0,0.04,g)*(1.0-g)*step(aH.y*0.999,uK)*min(1.0,uK*2.0)*0.95);`,
);

const sun = make(
  MOBILE ? 340 : 560,
  `
float g=fract(uT*(0.55+0.60*aH.x)+aH.y), s=mix(-0.30,0.42,g), rad=0.003+0.12*pow(aH.z,2.4), an=aH.w*6.2831853;
vec3 e=normalize(abs(uDir.y)<0.9 ? cross(uDir,vec3(0.0,1.0,0.0)) : cross(uDir,vec3(1.0,0.0,0.0))), e2=cross(uDir,e), r=e*cos(an)+e2*sin(an);
float s2=s-0.018-0.040*aH.x; /* it parts round the hull and closes behind */
  #define AT(S) (uDir*(S)+r*(sqrt(rad*rad+0.0016*exp(-(S)*(S)*170.0))+0.004*sin((S)*46.0+an*5.0+uT*7.0)))
  b=AT(s);
  a=AT(s2);
  w=0.00012+0.00055*aH.x*aH.x;
  float nr=smoothstep(0.05,0.13,-(modelViewMatrix*vec4(b,1.0)).z);
  float h=exp(-rad*22.0);
  vCol=vec4(mix(vec3(1.0,0.34,0.07),vec3(1.0,0.80,0.48),h)*(0.5+2.6*h),smoothstep(0.0,0.15,g)*smoothstep(1.0,0.7,g)*uK*0.80*nr);`,
);

/* the front of a blast going by: sparks and cinders, much faster */
const blast = make(
  MOBILE ? 380 : 620,
  `
float g=fract(uT*(1.1+1.5*aH.x)+aH.y), s=mix(-0.45,0.55,g), rad=0.004+0.17*pow(aH.z,1.5), an=aH.w*6.2831853;
vec3 e=normalize(abs(uDir.y)<0.9 ? cross(uDir,vec3(0.0,1.0,0.0)) : cross(uDir,vec3(1.0,0.0,0.0))), e2=cross(uDir,e), r=e*cos(an)+e2*sin(an);
float R_=sqrt(rad*rad+0.0014*exp(-s*s*150.0));
b=uDir*s+r*R_;
a=b-uDir*(0.012+0.085*aH.x*aH.x);
float cin=step(0.72,fract(aH.w*13.7)), nr=smoothstep(0.03,0.09,-(modelViewMatrix*vec4(b,1.0)).z);
w=cin>0.5 ? 0.0009+0.0014*aH.x : 0.00022+0.0007*aH.x*aH.x;
vCol=vec4(cin>0.5 ? vec3(0.10,0.05,0.03) : mix(vec3(1.0,0.30,0.05),vec3(1.0,0.86,0.60),aH.x*aH.x)*(0.8+2.6*aH.x),smoothstep(0.0,0.1,g)*smoothstep(1.0,0.8,g)*step(aH.y*0.98,uK*1.3)*min(1.0,uK*1.6)*0.9*nr);`,
);

export const group = new THREE.Group();
group.add(ice, sun, blast);

/** a blast has reached the ship: k 0..1 how hard, away: the way it is going */
export function caught(k, away) {
  Shed.blast = Math.max(Shed.blast, k);
  Shed.away.copy(away);
}

const d = new V3(),
  q = new THREE.Quaternion();

/** S: the ship. up: how high above the ground, km. sunAt: towards the sun, in the world's own directions */
export function update(dt, S, sunAt) {
  const w = S.at,
    air = !!w.air && w.state.phase !== 'gone' && w.state.atmoK > 0.2,
    h = S.alt;
  if (air && h < 7) Shed.rime = Math.min(1, Shed.rime + dt / 12);
  if (S.heat > 0.15) Shed.rime *= Math.exp(-dt * 3);
  const go = air && h > 9 && Shed.rime > 0.02 && !S.landed;
  if (go) Shed.rime = Math.max(0, Shed.rime - dt / 16);
  if (!air) Shed.rime = 0;
  Shed.ice += ((go ? Math.min(1, Shed.rime * 1.6) : 0) - Shed.ice) * (1 - Math.exp(-dt * 1.6));
  const hk = w === undefined || !air ? 0 : clamp((h - 18) / 40, 0, 1) * (1 - clamp((h - 130) / 260, 0, 1));
  Shed.thin += (Math.max(hk, !w.air || h > 60 ? 0.16 : 0) - Shed.thin) * (1 - Math.exp(-dt * 1.5));
  const near = w.star && w.state.phase === 'alive' && !S.under ? Math.pow(1 - clamp((h / (w.G || 1) - 4e3) / 1.3e6, 0, 1), 1.5) : 0;
  Shed.sun += (near - Shed.sun) * (1 - Math.exp(-dt * 1.5));
  Shed.blast *= Math.exp(-dt / 1.7);
  if (Shed.blast < 0.02) Shed.blast = 0;
  blast.visible = Shed.blast > 0;
  if (blast.visible) {
    const B = blast.material.uniforms;
    B.uT.value = state.t % 500;
    B.uK.value = Math.min(1, Shed.blast * 1.5);
    B.uDir.value.copy(Shed.away).applyQuaternion(q.copy(S.q).invert());
  }
  ice.visible = Shed.ice > 0.01;
  sun.visible = Shed.sun > 0.01;
  ice.material.uniforms.uT.value = sun.material.uniforms.uT.value = state.t % 500;
  ice.material.uniforms.uK.value = Shed.ice;
  const U = sun.material.uniforms;
  // v80: right down over the surface the threads round the hull are faint, or they read as white scratches across it
  U.uK.value = Shed.sun * (0.2 + 0.8 * clamp((h / (w.G || 1) - 2500) / 60000, 0, 1));
  if (sun.visible) U.uDir.value.copy(d.copy(S.pos).sub(w.C).normalize()).applyQuaternion(q.copy(S.q).invert());
  void sunAt;
}
