/* A pulsar, the Vela pulsar's place in this game: a dead star 24 km across, heavier than the sun. Two beams of light
   leave its magnetic poles, and because those are not where it turns about, the beams sweep the sky like a lighthouse.
   The true one goes round eleven times a second, which nobody should have to look at: this one takes 3.2 seconds.
   Round it: the field lines of its magnet, glowing where particles run along them; its wind, a flat sheet of ripples
   running outwards; two jets along its axis; and far out the rags of the star that burst. */
import * as THREE from 'three';
import { MOBILE, V3, eye, state, clamp, sstep, GLOW, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, AT_FAR, SKY_ORDER } from '../engine/world.js';
import { PULSAR } from '../worlds/worlds.js';
import { noiseTex } from '../destroy/billow.js';

export const group = new THREE.Group();
group.visible = false;
export const events = { beat: null };

const TURN = 3.2,
  TILT = 1.08,
  R0 = PULSAR.R,
  Z = new V3(0, 0, 1),
  U = { uT: { value: 0 }, tN: { value: null }, uIn: { value: 0 }, uE: { value: new V3() }, uPx: { value: 1 } },
  add = { transparent: true, depthWrite: false, ...GLOW };

const axis = new V3(),
  q = new THREE.Quaternion(),
  qt = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), TILT),
  _a = new V3(),
  _b = new V3();

const NOI = `uniform sampler2D tN; float nz(vec2 p){ return texture2D(tN,p).r; }\n`;

/* the star itself: a crust of iron under enormous strain, cracked into plates, white-hot at the two poles */
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(R0, 64, 40),
  new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader:
      LOG_PARS_V +
      `
varying vec3 vP, vV;
void main(){
  vP=position;
  vec4 w=modelMatrix*vec4(position,1.0);
  vV=(-w.xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*w;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      NOI +
      `
uniform float uT;
varying vec3 vP, vV;
vec3 hs(vec3 p){
  return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);
}
float plates(vec3 x){
  vec3 i=floor(x), f=fract(x);
  float a=9.0, b=9.0;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int w=-1;w<=1;w++){
    vec3 g=vec3(float(w),float(y),float(z));
    vec3 r=g+hs(i+g)-f;
    float d=dot(r,r);
    if(d<a){
      b=a;
      a=d;
    } else if(d<b) b=d;
  }
  return sqrt(b)-sqrt(a);
}
void main(){ ` +
      LOG_F +
      `
 vec3 n=normalize(vP), v=normalize(vV);
 float mu=max(dot(n,v),0.0), c1=plates(n*5.0), c2=plates(n*17.0), crack=1.0-smoothstep(0.0,0.05,c1), fine=1.0-smoothstep(0.0,0.09,c2);
 float pole=max(exp(-(1.0-abs(n.z))*26.0),0.0);
 float flow=nz(vec2(atan(n.y,n.x)*0.6,n.z*1.4-uT*0.02));
  vec3 c=vec3(0.20,0.36,0.85)*(0.30+0.55*flow+0.25*c1)*(0.4+0.6*mu);
  c+=vec3(0.75,0.90,1.35)*(crack*1.6+fine*0.35);
  c+=vec3(2.2,2.5,3.2)*pole*(1.2+flow);
  c+=vec3(0.35,0.55,1.3)*pow(1.0-mu,3.0)*1.4;
  gl_FragColor=vec4(c*1.25,1.0);
  }`,
  }),
);

/* field lines: r = L sin2 of the angle from the magnetic axis. Each a ribbon that faces you, with light running along
   it */
const SEG = 48,
  shells = [
    [34, 10, 1.0],
    [90, 12, 0.8],
    [230, 14, 0.62],
    [620, 14, 0.42],
    [1700, 12, 0.24],
  ],
  lg = new THREE.InstancedBufferGeometry();

{
  const P = [],
    I = [];
  for (let i = 0; i <= SEG; i++) P.push(i / SEG, -1, 0, i / SEG, 1, 0);
  for (let i = 0; i < SEG; i++) {
    const a = i * 2;
    I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  lg.setIndex(I);
  const A = [];
  shells.forEach(([L, n, k], s) => {
    for (let i = 0; i < n; i++)
      A.push(L * (0.93 + 0.14 * Math.random()), ((i + 0.5 * (s % 2) + Math.random() * 0.25) / n) * Math.PI * 2, k, Math.random());
  });
  lg.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
  lg.instanceCount = A.length / 4;
}

const lines = new THREE.Mesh(
  lg,
  new THREE.ShaderMaterial({
    ...add,
    side: THREE.DoubleSide,
    uniforms: U,
    vertexShader:
      LOG_PARS_V +
      `
attribute vec4 aA;
uniform vec3 uE;
uniform float uT, uPx, uIn;
varying vec4 vA;
varying float vS;
vec3 at(float s){
  float lim=asin(sqrt(${(R0 * 0.98).toFixed(2)}/aA.x)), th=lim+(3.14159265-2.0*lim)*s, r=aA.x*sin(th)*sin(th);
  r*=1.0+0.03*sin(uT*1.3+aA.w*30.0+s*9.0);
  float ph=aA.y+0.25*(r/1700.0);
  return r*vec3(sin(th)*cos(ph),sin(th)*sin(ph),cos(th));
}
void main(){
  float s=position.x;
  vec3 p=at(s), t=at(min(s+0.01,1.0))-at(max(s-0.01,0.0)), v=p-uE;
  float d=length(v);
  vec3 side=normalize(cross(t,v));
  float w=aA.x*0.0055+0.10, least=d*uPx*1.1, k=min(1.0,w/least);
  w=max(w,least);
  k*=smoothstep(0.02,0.12,d/aA.x)*(1.0-0.55*uIn);
  vA=vec4(s,position.y,aA.z*k,aA.w);
  vS=length(p)/aA.x;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+side*position.y*w,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      NOI +
      `uniform float uT; varying vec4 vA; varying float vS; void main(){ ` +
      LOG_F +
      `
 float x=1.0-vA.y*vA.y, s=vA.x, run=nz(vec2(s*1.3-uT*0.21*(vA.w>0.5 ? 1.0 : -1.0)+vA.w*7.0,vA.w*13.0)), low=1.0-smoothstep(0.05,0.9,vS);
 float a=x*x*(0.18+1.5*smoothstep(0.50,0.85,run)+low*0.55)*vA.z*0.8;
 gl_FragColor=vec4(mix(vec3(0.40,0.34,1.0),vec3(0.42,0.80,1.0),low)*a*1.25,1.0);
 }`,
  }),
);

/* the beams: soft cones of light, brightest near the star. Looked at from the side as a ribbon; when one points at you
   the whole cone is a glare, which is the sprite's job */
const bg = new THREE.PlaneGeometry(2, 1, 1, 60);
bg.translate(0, 0.5, 0);

const beam = s => {
  const m = new THREE.Mesh(
    bg,
    new THREE.ShaderMaterial({
      ...add,
      side: THREE.DoubleSide,
      uniforms: { ...U, uS: { value: s } },
      vertexShader:
        LOG_PARS_V +
        `
uniform vec3 uE;
uniform float uS;
varying vec2 vC;
varying float vL, vF;
void main(){
  float l=${(R0 * 0.9).toFixed(1)}*exp(position.y*${Math.log(6e4 / (R0 * 0.9)).toFixed(4)});
  vec3 ax=vec3(0.0,0.0,uS), p=ax*l;
  vec3 side=normalize(cross(ax,uE)+vec3(1e-6,0.0,0.0));
  float w=1.2+l*0.125;
  vC=vec2(position.x,position.y);
  vL=l;
  vec3 q=p+side*position.x*w;
  vF=abs(dot(normalize(uE-p),ax));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);` +
        LOG_V +
        `}`,
      fragmentShader:
        LOG_PARS_F +
        NOI +
        `uniform float uT, uS, uIn; varying vec2 vC; varying float vL, vF; void main(){ ` +
        LOG_F +
        `
 float x=vC.x, k=exp(-x*x*5.5)*(1.0-x*x);
 float n=nz(vec2(x*0.35+uS*0.3,log(vL)*0.33-uT*0.55)), f=nz(vec2(x*1.1,log(vL)*0.12-uT*0.25));
 float a=k*(0.35+0.9*n)*(0.65+0.7*f)*pow(60.0/(vL+60.0),0.36)*(1.0-smoothstep(0.72,1.0,vC.y))*(1.0-0.75*smoothstep(0.90,0.995,vF));
 vec3 c=mix(vec3(0.34,0.44,1.0),vec3(0.80,0.92,1.0),exp(-x*x*24.0));
 gl_FragColor=vec4(c*a*1.9+vec3(1.0)*exp(-x*x*160.0)*0.9*a,1.0);
 gl_FragColor.rgb*=(0.16+0.84*smoothstep(12.0,260.0,vL))*(1.0-0.88*uIn); /* from inside it the eye is spared */
 }`,
    }),
  );
  return m;
};

const beams = [beam(1), beam(-1)];

/* the wind, a sheet along its equator: rings run outwards. And the jets, along the axis it turns about */
const wind = new THREE.Mesh(
  new THREE.RingGeometry(1, 700, 96, 40),
  new THREE.ShaderMaterial({
    ...add,
    side: THREE.DoubleSide,
    uniforms: { ...U },
    vertexShader:
      LOG_PARS_V +
      `
varying vec3 vP;
varying float vD;
void main(){
  vec2 d=normalize(position.xy);
  float r=900.0*pow(200.0,(length(position.xy)-1.0)/699.0);
  vP=vec3(d,r);
  vec4 mv=modelViewMatrix*vec4(d*r,0.0,1.0);
  vD=abs(mv.y/length(mv.xyz));
  gl_Position=projectionMatrix*mv;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      NOI +
      `uniform float uT; uniform vec3 uE; varying vec3 vP; varying float vD; void main(){ ` +
      LOG_F +
      `
 float r=vP.z, l=log(r), a=atan(vP.y,vP.x)/6.2831853;
 float n=nz(vec2(a*3.0,l*0.35-uT*0.012)), n2=nz(vec2(a*9.0+n*0.15,l*1.0-uT*0.03));
 float w=sin(l*13.0-uT*1.1+n*5.0), ring=pow(0.5+0.5*w,5.0);
 float inn=smoothstep(900.0,2600.0,r), out_=1.0-smoothstep(45000.0,175000.0,r);
 vec3 q=vec3(vP.xy*r,0.0)-uE;
 float g=abs(q.z)/length(q), thin=clamp(0.10/max(g,0.05),0.12,1.0);
 float arc=exp(-pow((l-log(9000.0)-0.25*(n-0.5))/0.10,2.0))+0.7*exp(-pow((l-log(23000.0)-0.3*(n-0.5))/0.13,2.0));
 float k=(0.10+0.55*ring*(0.3+n2)+0.9*arc*(0.35+n2))*(0.35+0.9*n)*inn*out_*thin*1.4;
 k*=smoothstep(200.0,2500.0,length(q));
 gl_FragColor=vec4(mix(vec3(0.62,0.42,1.0),vec3(0.32,0.62,1.0),clamp(arc,0.0,1.0))*k*0.62,1.0);
 }`,
  }),
);

const jet = s =>
  new THREE.Mesh(
    bg,
    new THREE.ShaderMaterial({
      ...add,
      side: THREE.DoubleSide,
      uniforms: { ...U, uS: { value: s } },
      vertexShader:
        LOG_PARS_V +
        `
uniform vec3 uE;
uniform float uS, uT;
varying vec2 vC;
varying float vL;
void main(){
  float l=300.0*exp(position.y*6.2);
  vec3 ax=vec3(0.0,0.0,uS);
  float bend=pow(l/150000.0,2.0)*30000.0;
  vec3 p=ax*l+vec3(sin(l/30000.0-uT*0.05)*bend*0.5,bend*0.6,0.0), side=normalize(cross(ax,uE-p)+vec3(1e-5,0.0,0.0));
  float w=90.0+l*0.075;
  vC=position.xy;
  vL=l;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+side*position.x*w,1.0);` +
        LOG_V +
        `}`,
      fragmentShader:
        LOG_PARS_F +
        NOI +
        `uniform float uT; varying vec2 vC; varying float vL; void main(){ ` +
        LOG_F +
        `
 float x=vC.x, n=nz(vec2(x*0.3,log(vL)*0.5-uT*0.05)), n2=nz(vec2(x*0.8+n*0.2,log(vL)*1.4-uT*0.11)), k=exp(-x*x*4.0)*(1.0-x*x)*(0.25+1.3*n2*n2)*(0.4+n)*(1.0-smoothstep(0.55,1.0,vC.y))*smoothstep(0.0,0.2,vC.y);
 gl_FragColor=vec4(vec3(0.50,0.52,1.0)*k*0.40,1.0);
 }`,
    }),
  );

const jets = [jet(1), jet(-1)];

/* the glow round the star, and the glare when a beam goes over you */
const glow = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    ...add,
    depthTest: false,
    uniforms: { uK: { value: 0 }, uF: { value: 0 } },
    vertexShader:
      LOG_PARS_V +
      `varying vec2 vC; void main(){ vC=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform float uK, uF; varying vec2 vC; void main(){ ` +
      LOG_F +
      `
 float r=length(vC);
 if(r>1.0) discard;
 float e=(1.0-r)*(1.0-r), g=exp(-r*r*900.0)*2.0+0.010/(r*r+0.012)*e;
 vec2 a=abs(vC);
 float st=(exp(-a.y*70.0)*exp(-a.x*3.0)+exp(-a.x*70.0)*exp(-a.y*4.5))*e;
 gl_FragColor=vec4(vec3(0.55,0.72,1.0)*(g*(0.35+1.1*uK)+st*(0.10+0.8*uK))+vec3(0.55,0.70,1.0)*uF*e,1.0);
 }`,
  }),
);

glow.renderOrder = 8;

/* the rags of the star that burst here eleven thousand years ago, all over the sky */
const rags = new THREE.Mesh(
  new THREE.SphereGeometry(10, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms: { tN: U.tN },
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ${AT_FAR} }`,
    fragmentShader:
      NOI +
      `
varying vec3 vD;
float t3(vec3 d, float s){
  vec3 w=pow(abs(d),vec3(6.0));
  w/=w.x+w.y+w.z;
  return nz(d.yz*s)*w.x+nz(d.zx*s+0.37)*w.y+nz(d.xy*s+0.71)*w.z;
}
void main(){
  vec3 d=normalize(vD);
  float a=t3(d,0.21), b=t3(d+a*0.35,0.45), c=t3(d+b*0.22,0.95), e=t3(d+c*0.10,2.2);
  float f1=1.0-abs(b*2.0-1.0), f2=1.0-abs(c*2.0-1.0);
  float r=pow(smoothstep(0.80,1.0,f1*0.75+f2*0.25),2.0)*smoothstep(0.35,0.65,a)+0.6*pow(smoothstep(0.86,1.0,f2),2.0)*smoothstep(0.42,0.7,b), g=pow(smoothstep(0.82,1.0,1.0-abs(e*0.4+b*1.6-1.0)),2.0)*smoothstep(0.4,0.7,1.0-a);
  float fil=0.35+1.1*t3(d+c*0.08,5.1)*t3(d+e*0.05,9.7)*2.0;
  vec3 col=vec3(0.85,0.20,0.15)*r*r*fil*0.34+vec3(0.10,0.55,0.60)*g*fil*0.22+vec3(0.07,0.05,0.16)*smoothstep(0.35,0.75,a)*0.30;
  gl_FragColor=vec4(col,1.0);
}`,
  }),
);

rags.renderOrder = SKY_ORDER + 2;
rags.frustumCulled = false;
const spun = new THREE.Group(),
  still = new THREE.Group();
spun.add(ball, lines, ...beams);
still.add(wind, ...jets);
group.add(rags, spun, still, glow);
group.traverse(o => {
  o.frustumCulled = false;
});
export const now = { k: 0, near: 0 };
let was = 0;

/** px: size of a pixel at distance 1 (inverse of pixels per unit) */
export function update(at, dt, camera, px) {
  group.visible = at === PULSAR;
  if (!group.visible) {
    now.k = 0;
    return;
  }
  const t = state.t;
  U.uT.value = t % 3000;
  U.tN.value = noiseTex();
  U.uPx.value = px;
  const a = (t / TURN) * Math.PI * 2;
  q.setFromAxisAngle(Z, a).multiply(qt);
  axis.set(0, 0, 1).applyQuaternion(q);
  _a.copy(PULSAR.C).sub(eye);
  spun.position.copy(_a);
  spun.quaternion.copy(q);
  still.position.copy(_a);
  _b.copy(_a).negate();
  const d = _b.length();
  U.uE.value.copy(_b).applyQuaternion(q.clone().invert());
  wind.material.uniforms.uE = { value: _b.clone() };
  for (const j of jets) j.material.uniforms.uE = { value: _b.clone() };
  const c = Math.abs(_b.dot(axis)) / d,
    off = Math.acos(clamp(c, 0, 1));
  now.k = Math.exp(-Math.pow(off / 0.16, 2));
  now.near = off;
  U.uIn.value = Math.exp(-Math.pow(off / 0.3, 2));
  glow.position.copy(_a);
  glow.quaternion.copy(camera.quaternion);
  glow.scale.setScalar(d * 0.55);
  glow.material.uniforms.uK.value = now.k;
  glow.material.uniforms.uF.value = 0.05 * now.k;
  for (const b of beams) b.visible = true;
  const s = Math.sin(a * 2);
  void s;
  const p = now.k > 0.5;
  if (p && !was && events.beat) events.beat(clamp(1 - Math.log10(d / 300) * 0.22, 0.15, 0.7));
  was = p;
  void sstep;
  void MOBILE;
}
