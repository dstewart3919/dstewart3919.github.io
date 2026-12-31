/* A jump seen from outside. Space folds in towards one point, tears open there in a ragged slit of light, the ship
   goes in, a ripple runs out, and the tear closes to a scar that takes a while to fade. The same tear hangs behind you
   where you came out: look back and you see it heal.
   Two tears at most: the one you go in by (in the ship's own frame, just ahead) and the one you came out of (fixed in
   space).
   The fold is a bend of the finished picture (FOLD_GLSL, used in the last pass of post.js). */
import * as THREE from 'three';
import { V3, eye, sstep, clamp, LATE, GLOW, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, movers } from '../engine/world.js';
import { noiseTex } from '../destroy/billow.js';

export const FOLD_GLSL = `uniform vec4 uFold; uniform float uFoldK;   // where on screen, how far it reaches, how strong it pulls in, how much it twists
vec2 fold(vec2 uv, float asp){
  vec2 v=(uv-uFold.xy)*vec2(asp,1.0);
  float l=length(v), x=l/uFold.z;
  if(x>3.0) return vec2(0.0);
  float a=atan(v.y,v.x), g=exp(-x*x*1.1), cr=1.0+0.22*sin(a*2.0+0.8)*smoothstep(0.0,0.5,x);   // creases: it is drawn in more from some sides than others
  vec2 n=v/max(l,1e-4), t=vec2(-n.y,n.x);
  vec2 o=n*l*g*uFold.w*cr+t*l*g*uFoldK;
  vec2 b=min(uv,1.0-uv);
  return o*vec2(1.0/asp,1.0)*smoothstep(0.0,0.22,b.x)*smoothstep(0.0,0.15,b.y);
  }`;

export const FOLD = { uFold: { value: new THREE.Vector4(0.5, 0.5, 0.3, 0) }, uFoldK: { value: 0 } };

const VS =
  LOG_PARS_V +
  `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
  LOG_V +
  `}`;

// x across the tear, y along it, both -1..1 at its full length; the sheet is wider than that for the glow and the
// cracks
const FS =
  LOG_PARS_F +
  `varying vec2 vP; uniform sampler2D tN, tSceneD; uniform vec3 uSceneP, uA, uB; uniform float uOpen, uLen, uT, uK, uHeal, uFar;
float nz(vec2 p){ return texture2D(tN,p).r; }
void main(){ ` +
  LOG_F +
  `
 if(uSceneP.z>0.5){
   float dz=texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r;
   if(dz<0.99999 && pow(uFar+1.0,dz)-1.0<1.0/gl_FragCoord.w*0.98) discard;
 }
  vec2 p=vP;
  float y=p.y/max(uLen,1e-3), ay=abs(y);
  float bow=(nz(vec2(p.y*0.10+0.13,0.21))-0.5)*0.55+(nz(vec2(p.y*0.42,0.77))-0.5)*0.16+(nz(vec2(p.y*1.7,0.37))-0.5)*0.045;
  float x=p.x-bow*0.7;       // it runs like a crack, not like a line
  float body=pow(max(1.0-ay,0.0),0.85)*(1.0-0.35*exp(-y*y*30.0)), side_=x>0.0 ? 0.0 : 0.5, w=uOpen*body*(0.06+0.62*pow(nz(vec2(y*0.40+0.4+side_,uT*0.05+side_)),1.6)+0.30*(nz(vec2(y*1.7+side_,uT*0.16))-0.42)+0.10*(nz(vec2(y*6.0,uT*0.3+side_))-0.5)), d=abs(x)-w, in_=smoothstep(0.012,-0.012,d)*step(ay,1.0);
  float ends=smoothstep(1.02,0.80,ay); vec3 c=vec3(0.0);
  // inside: the same light as the tunnel, falling away from you
  vec2 q=vec2(x/max(w,0.02),y);
  float dd=length(vec2(x*2.2,p.y));
  float s1=nz(vec2(atan(p.y,x)/6.2832*2.0,0.22/(dd+0.12)+uT*0.7)), s2=nz(vec2(atan(p.y,x)/6.2832*5.0+0.3,0.12/(dd+0.1)+uT*1.1));
  vec3 A2=uA*uA, B2=uB*uB;
  c+=in_*(mix(A2,B2,s1)*(0.05+1.1*s1*s1*s1)+mix(A2,vec3(1.0),0.4)*pow(s2,6.0)*2.4+B2*0.5*exp(-dd*6.0));
  // the edge burns, and light leaks out round it
  float fl=0.75+0.5*nz(vec2(y*3.1,uT*0.9));
  c+=(mix(uA,vec3(1.0),0.72)*(0.0060/(abs(d)+0.0040))*0.70*fl*fl+uA*uA*exp(-abs(d)*15.0)*0.45+uB*uB*exp(-abs(d)*7.0)*0.05)*ends;
  // hairline cracks run out from it sideways
  for(int i=0;i<4;i++){
    float k=float(i), y0=(fract(k*0.618+0.21)*1.5-0.75)*uLen, sd=mod(k,2.0)*2.0-1.0;
    vec2 r=vec2(x*sd-w,p.y-y0-(nz(vec2(x*0.9+k*0.31,k*0.17))-0.5)*0.42*abs(x)*2.0-x*sd*(fract(k*0.37)-0.5)*0.9);
    float ln=(0.35+0.5*fract(k*0.71))*uLen*smoothstep(0.1,0.7,uK);
    if(r.x>0.0) c+=mix(uA,vec3(1.0),0.5)*(0.0032/(abs(r.y)+0.0028))*0.6*smoothstep(ln,ln*0.2,r.x);
  }
  {
    vec2 g=vec2(vP.x,vP.y/1.35);
    float m=max(1.0-dot(g,g),0.0);
    c*=uK*m*sqrt(m);
  }
  c=mix(c,c*vec3(1.0,0.45,0.30)*0.7,uHeal);
  if(max(c.r,max(c.g,c.b))<0.004) discard;
  gl_FragColor=vec4(c,1.0);
  }`;

const geo = new THREE.PlaneGeometry(2, 2.7);

const tear = () => {
  const m = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: {
        ...LATE.U,
        tN: { value: null },
        uA: { value: new V3() },
        uB: { value: new V3() },
        uOpen: { value: 0 },
        uLen: { value: 0 },
        uT: { value: 0 },
        uK: { value: 0 },
        uHeal: { value: 0 },
        uFar: { value: 6e8 },
      },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      ...GLOW,
    }),
  );
  m.frustumCulled = false;
  m.visible = false;
  m.layers.set(LATE.LAYER);
  m.renderOrder = 8;
  return m;
};

const go = tear(),
  out = tear();
export const group = new THREE.Group();
group.add(go, out);
export const kit = () => [go];

const HEAL = 16,
  at = new V3(),
  up = new V3(),
  n = new V3(),
  x = new V3(),
  v = new V3(),
  M = new THREE.Matrix4();

let tOut = 99,
  size = 1;

movers.push((from, by, q) => {
  if (tOut < HEAL) {
    at.sub(from).applyQuaternion(q).add(from).add(by);
    up.applyQuaternion(q);
  }
});

/** a tear stands upright and turns its face to you */
const face = (m, p, u, s) => {
  n.copy(p).negate().normalize();
  x.crossVectors(u, n).normalize();
  v.crossVectors(n, x);
  m.quaternion.setFromRotationMatrix(M.makeBasis(x, v, n));
  m.position.copy(p);
  m.scale.setScalar(s);
};

/** the ship has come out here. s: how tall the tear is, km */
export function leave(p, u, s, A, B) {
  at.copy(p);
  up.copy(u);
  size = s;
  tOut = 0;
  const U = out.material.uniforms;
  U.uA.value.copy(A);
  U.uB.value.copy(B);
}

export const clear = () => {
  tOut = 99;
};

/** J: the jump (jump.js). ship, camera: where they are. Called once a frame, after the camera has been set */
export function update(dt, J, ship, camera, seen) {
  const T = noiseTex(),
    F = FOLD.uFold.value;
  let k = 0;
  go.visible = false;
  if (J.phase === 'charge' && seen) {
    const t = J.t,
      U = go.material.uniforms,
      open = sstep(1.75, 2.75, t),
      shut = sstep(3.0, 3.45, t),
      rush = Math.pow(clamp((t - 3.2) / 0.7, 0, 1), 2);
    if (open > 0) {
      const far = 1.7 * (1 - 0.93 * rush),
        p = v.copy(ship.f).multiplyScalar(far).add(ship.camPos).addScaledVector(ship.u, -0.02).sub(eye);
      U.tN.value = T;
      U.uT.value = t;
      U.uK.value = Math.min(1, open * 1.6) * (1 - 0.35 * shut * (1 - rush));
      U.uOpen.value = 0.12 * open + 0.88 * Math.pow(open, 3) * (1 - 0.72 * shut) + 1.2 * rush;
      U.uLen.value = Math.pow(open, 0.55);
      U.uHeal.value = 0;
      U.uA.value.copy(J.U.uFrom.value);
      U.uB.value.copy(J.U.uTint.value);
      face(go, p.clone(), ship.u, 0.62);
      go.visible = true;
    }
    k = sstep(0.9, 2.5, t) * (1 - 0.75 * sstep(2.75, 3.1, t)) * (1 - sstep(3.3, 3.8, t));
    F.set(J.U.uMid.value.x, J.U.uMid.value.y, 0.2 + 0.1 * open, 0.62 * k);
    FOLD.uFoldK.value = 0.3 * k * Math.sin(t * 1.7);
  }
  F.w = 0.62 * k;
  if (k < 0.004) F.w = FOLD.uFoldK.value = 0;
  out.visible = tOut < HEAL;
  if (out.visible) {
    tOut += dt;
    const q = tOut / HEAL,
      U = out.material.uniforms;
    U.tN.value = T;
    U.uT.value = tOut;
    U.uOpen.value = 0.9 * Math.exp(-tOut * 0.55);
    U.uLen.value = 1 - 0.55 * q * q;
    U.uK.value = 1.0 * Math.pow(1 - q, 1.3);
    U.uHeal.value = sstep(0.35, 1, q);
    face(out, n.copy(at).sub(eye).clone(), up, size);
  }
}
