/* What becomes of a sea when its air has been taken away (burned off, stripped, or thrown off by spinning). With
   nothing pressing on it the water boils, cold as it is: it turns white, and vapour stands off it for hundreds of
   kilometres. Boiling cools it, so plates of ice close over what is left, and the vapour falls back as snow in clean
   arcs, on sea and land alike.
   In the end the world is white and still. Give it its air back and it thaws. uVac: how hard it boils, how far the
   snow and ice have got (terrain.js draws both). One per world (destroy.js). */
import * as THREE from 'three';
import { R, MOBILE, V3, clamp, sstep, state as game, LATE, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { noiseTex } from './billow.js';

export const events = { boil() {}, still() {} };

const TIME = 46,
  ADD = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  };

export function makeVacuum(H) {
  const { B, group, state } = H,
    U = H.ground,
    V = {
      uE: { value: B.eye },
      uS: { value: B.sun },
      uT: { value: 0 },
      uB: { value: 0 },
      uY: { value: 0 },
      uPx: { value: 1 },
      tN: { value: noiseTex() },
      uW: { value: new V3() },
      uUp: { value: new V3(0, 0, 1) },
      uF: { value: 0 },
      uL: { value: 0.17 / B.s },
      ...LATE.U,
    };
  let vap = null,
    veil = null,
    flakes = null,
    p = 0,
    told = 0,
    fall = 0;
  const wet = () => B.first || !!B.wet;
  function build() {
    const n = MOBILE ? 9000 : 16000,
      g = new THREE.BufferGeometry(),
      P = new Float32Array(n * 3),
      S = new Float32Array(n * 4),
      v = new V3();
    for (let i = 0; i < n; i++) {
      v.randomDirection();
      P.set([v.x, v.y, v.z], i * 3);
      for (let k = 0; k < 4; k++) S[i * 4 + k] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(S, 4));
    vap = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        ...ADD,
        uniforms: V,
        vertexShader:
          LOG_PARS_V +
          `
attribute vec4 aS;
uniform vec3 uE, uS;
uniform float uT, uB, uY, uPx;
varying vec4 vC;
void main(){
  vec3 n=position, t=normalize(cross(n,vec3(aS.z-0.5,aS.w-0.5,0.37)));
  float mist=step(0.55,aS.z), h=aS.x*aS.x, T=7.0+16.0*h, u=fract(uT/T+aS.y), H=${R}.0*(0.012+0.105*h);
  vec3 P=n*(${R}.0+2.0+4.0*H*u*(1.0-u))+t*H*2.2*u;
        float up_=1.0-smoothstep(0.42,0.58,u), k=mix(uB,max(uB,sin(min(uY,1.0)*3.14159)),smoothstep(0.4,0.6,u));
        float al=k*step(aS.w,0.25+0.75*k)*smoothstep(0.0,0.08,u)*smoothstep(1.0,0.86,u)*(mist>0.5 ? 0.055*up_ : 0.55);
        float d=dot(P,uS), dark=d<0.0 ? smoothstep(${(R * 0.97).toFixed(1)},${(R * 1.03).toFixed(1)},length(P-uS*d)) : 1.0;
        vec4 mv=modelViewMatrix*vec4(P-uE,1.0);
        float px=uPx*length(modelViewMatrix[0].xyz)/max(-mv.z,1e-3);
        vC=vec4(vec3(0.86,0.93,1.0)*(0.02+1.15*dark),al);
        gl_Position=al>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
        gl_PointSize=mist>0.5 ? clamp(px*${R}.0*(0.022+0.045*u),2.0,34.0) : clamp(px*${(R * 0.002).toFixed(1)}*(0.4+aS.w),1.0,2.6);
        if(mist>0.5) vC.a*=smoothstep(60.0,900.0,length(P-uE));
        vC.a*=mist>0.5 ? -1.0 : 1.0;` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `varying vec4 vC; void main(){ ` +
          LOG_F +
          `
 vec2 q=gl_PointCoord*2.0-1.0;
 float r=dot(q,q);
 if(r>1.0) discard;
 float a=abs(vC.a)*(vC.a<0.0 ? (1.0-r)*(1.0-r) : 1.0-r);
 gl_FragColor=vec4(vC.rgb*a,a);
 }`,
      }),
    );
    vap.renderOrder = 6;
    veil = new THREE.Mesh(
      new THREE.SphereGeometry(R + 95, 96, 64),
      new THREE.ShaderMaterial({
        ...ADD,
        uniforms: V,
        vertexShader:
          LOG_PARS_V +
          `uniform vec3 uE; varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position-uE,1.0); ` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `uniform highp sampler2D tSceneD; uniform vec3 uSceneP, uE, uS; uniform sampler2D tN; uniform float uT, uB; varying vec3 vP; void main(){ ` +
          LOG_F +
          `
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 vec3 n=normalize(vP), V=normalize(uE-vP);
 float mu=max(dot(n,V),0.0), g=pow(1.0-mu,3.0)*smoothstep(0.0,0.16,mu);
 vec2 q=vec2(n.x+n.z*0.6,n.y-n.z*0.5);
 float s=texture2D(tN,q*0.7+uT*0.004).r*0.6+texture2D(tN,q*2.3-uT*0.007).g*0.4;
 float a=uB*(g*0.75+0.10*smoothstep(0.45,0.8,s)*smoothstep(0.0,0.3,mu))*(0.35+1.2*s);
 float lit=smoothstep(-0.12,0.35,dot(n,uS));
 gl_FragColor=vec4(vec3(0.80,0.90,1.0)*lit*a,a*0.7);
 }`,
      }),
    );
    veil.renderOrder = 6;
    veil.layers.set(LATE.LAYER);
    {
      const m = MOBILE ? 1500 : 2600,
        q = new THREE.BufferGeometry(),
        A = new Float32Array(m * 3);
      for (let i = 0; i < A.length; i++) A[i] = Math.random();
      q.setAttribute('position', new THREE.BufferAttribute(A, 3));
      flakes = new THREE.Points(
        q,
        new THREE.ShaderMaterial({
          ...ADD,
          uniforms: V,
          vertexShader:
            LOG_PARS_V +
            `
uniform vec3 uW, uUp, uS;
uniform float uF, uPx, uL;
varying float vA;
void main(){
  vec3 p=(fract(position-uW)-0.5)*uL;
  float l=length(p)/uL;
  vA=uF*smoothstep(0.5,0.30,l)*smoothstep(0.004,0.03,l)*(0.10+0.90*smoothstep(-0.05,0.15,dot(uUp,uS)))*(0.5+0.5*fract(position.x*91.0));
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_Position=vA>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
  gl_PointSize=clamp(uPx*0.00011/max(-mv.z,1e-6),1.0,7.0);` +
            LOG_V +
            `}`,
          fragmentShader:
            LOG_PARS_F +
            `varying float vA; void main(){ ` +
            LOG_F +
            ` vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; float a=vA*(1.0-r); gl_FragColor=vec4(vec3(0.92,0.96,1.0)*a,a); }`,
        }),
      );
      flakes.renderOrder = 7;
    }
    for (const m of [vap, veil, flakes]) {
      m.frustumCulled = false;
      m.visible = false;
      group.add(m);
    }
  }
  /** the vapour rises from the sea: found once it is needed, for the world's maps may not be here yet when this is
      made */
  let laid = false;
  const lay = () => {
    laid = true;
    const A = vap.geometry.attributes.position,
      v = new V3();
    for (let i = 0; i < A.count; i++) {
      for (let k = 0; k < 9; k++) {
        v.randomDirection();
        if (H.isSea(v)) break;
      }
      A.setXYZ(i, v.x, v.y, v.z);
    }
    A.needsUpdate = true;
  };
  const show = v => {
    for (const m of [vap, veil, flakes]) if (m) m.visible = v;
  };
  return {
    get parts() {
      if (!vap) build();
      return [vap, veil, flakes];
    },
    get p() {
      return p;
    },
    set p(v) {
      p = v;
    },
    /** near: is the ship flying low here? */
    update(dt, px, near) {
      const airless = state.atmoK * (B.airK ?? 1) < 0.14 && wet() && state.phase === 'alive' && !(B.Freeze && B.Freeze.on),
        was = p;
      if (airless) p = Math.min(1, p + dt / TIME);
      else if (p > 0 && (state.atmoK * (B.airK ?? 1) > 0.45 || !wet())) p = Math.max(0, p - dt / 12);
      if (!p && !was) return;
      if (airless && told < 1) {
        told = 1;
        events.boil(B);
      }
      if (p >= 1 && told < 2) {
        told = 2;
        events.still(B);
      }
      if (!p) told = 0;
      const boil = airless ? sstep(0, 0.07, p) * (1 - sstep(0.55, 0.85, p)) : 0,
        white = sstep(0.28, 1, p);
      U.uVac.value.set(boil, white);
      if (state.phase === 'gone') {
        show(false);
        return;
      }
      if (!vap) build();
      if (!laid) lay();
      V.uT.value = game.t % 5000;
      V.uB.value = boil;
      V.uY.value = white;
      V.uPx.value = px;
      vap.visible = airless && p < 1;
      veil.visible = boil > 0.01;
      const alt = B.eye.length() - R,
        k = near && airless ? sstep(0.12, 0.35, p) * (1 - sstep(0.94, 1, p)) * (1 - sstep(8, 26, alt)) : 0;
      V.uF.value = k * 0.8;
      flakes.visible = k > 0.01;
      if (flakes.visible) {
        const L = 0.17 / B.s,
          u = V.uUp.value.copy(B.eye).normalize();
        fall += (dt * 0.0055) / B.s;
        const w = V.uW.value.copy(B.eye).addScaledVector(u, fall).divideScalar(L);
        w.set(w.x - Math.floor(w.x), w.y - Math.floor(w.y), w.z - Math.floor(w.z));
      }
    },
    clear() {
      p = 0;
      told = 0;
      U.uVac.value.set(0, 0);
      show(false);
    },
  };
  void clamp;
}
