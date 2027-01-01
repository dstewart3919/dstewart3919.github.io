/* What a world's high air does by itself, seen from orbit or from under it. One per world that has any (destroy.js):
     auroras    curtains round both magnetic poles, on the night side; a storm from the sun (Storm) makes them blaze
                and spread. They are real sheets: fly through them
     edge       the thin coloured layers of the air against space: the green glow of the night air, bands at sunrise
                and sunset, silver clouds near the poles at dusk
     lightning  storms flickering in the clouds of the Earth's night side
   And the storm itself: a cloud thrown off by the sun, on its way for half a minute. Heights are true for the Earth,
   or nearly; brightness is stronger than life. */
import * as THREE from 'three';
import {
  R,
  MOBILE,
  V3,
  eye,
  state,
  clamp,
  sstep,
  rand,
  llToDir,
  SUN_AT,
  LATE,
  GLOW,
  LOG_PARS_V,
  LOG_V,
  LOG_PARS_F,
  LOG_F,
} from '../engine/world.js';
import { GLOW_OLD } from '../engine/settings.js';
import { noiseTex } from '../destroy/billow.js';

const LIGHT = {
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

const HIDE = `uniform highp sampler2D tSceneD; uniform vec3 uSceneP;`,
  HIDDEN = ` if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; `;
export const Storm = { k: 0, t: -1, next: 70, way: new V3(1, 0, 0), D: 1, tip: null, erupt: null };

/* lean of the magnet, how far from its pole the ring lies (radians), how high (km of a world of 6371), how strong;
   low, middle and high colour */
const RINGS = {
  earth: [0.19, 0.36, 300, 1.0, [0.45, 0.3, 1.0], [0.1, 1.0, 0.42], [1.0, 0.12, 0.34]],
  jupiter: [0.17, 0.27, 190, 1.0, [0.45, 0.35, 1.0], [0.4, 0.45, 1.0], [0.95, 0.3, 0.75]],
  saturn: [0.02, 0.26, 190, 0.8, [0.9, 0.3, 0.5], [0.85, 0.25, 0.65], [0.45, 0.35, 1.0]],
  uranus: [1.02, 0.42, 190, 0.6, [0.3, 0.8, 1.0], [0.25, 0.95, 0.85], [0.35, 0.45, 1.0]],
  neptune: [0.82, 0.42, 190, 0.6, [0.3, 0.5, 1.0], [0.25, 0.7, 1.0], [0.6, 0.35, 1.0]],
};

const CELLS = [
  [1, 24],
  [-3, 16],
  [6, 9],
  [-8, 29],
  [4, -73],
  [-5, -62],
  [-12, -55],
  [9, -74],
  [-28, -57],
  [30, -95],
  [36, -88],
  [26, -81],
  [15, -91],
  [22, 88],
  [27, 78],
  [12, 103],
  [2, 102],
  [-3, 113],
  [-6, 143],
  [-15, 131],
  [31, 112],
  [46, 12],
  [44, 40],
  [-26, 28],
  [-33, 148],
  [18, -76],
  [8, -45],
  [5, 80],
  [-10, 70],
  [34, 74],
].map(([a, b]) => llToDir(a, b));

export function makeSkyglow(B, group) {
  const ring = RINGS[B.name],
    edge = { earth: 1, mars: 2, venus: 3 }[B.name] || 0,
    bolts = B.first;
  if (!ring && !edge) return { parts: [], update() {}, clear() {} };
  const U = {
      uE: { value: B.eye },
      uS: { value: B.sun },
      uT: { value: 0 },
      uK: { value: 0 },
      uStorm: { value: 0 },
      tN: { value: noiseTex() },
      ...LATE.U,
    },
    parts = [];
  let curtain = null,
    limb = null,
    flash = null;
  if (ring) {
    const seg = MOBILE ? 560 : 900,
      g = new THREE.PlaneGeometry(1, 1, seg, 6),
      gg = new THREE.InstancedBufferGeometry();
    gg.index = g.index;
    gg.setAttribute('position', g.attributes.position);
    gg.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 1, 1, 2, 1, 0, -1, 1, -1, 2, -1]), 2));
    gg.instanceCount = 6;
    curtain = new THREE.Mesh(
      gg,
      new THREE.ShaderMaterial({
        ...LIGHT,
        uniforms: {
          ...U,
          uK: { value: 0 },
          uC0: { value: ring[1] },
          uH: { value: ring[2] },
          uL: { value: new V3(...ring[4]) },
          uM: { value: new V3(...ring[5]) },
          uU: { value: new V3(...ring[6]) },
          uLean: {
            value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationAxis(new V3(Math.cos(1), Math.sin(1), 0), ring[0])),
          },
        },
        vertexShader:
          LOG_PARS_V +
          `
attribute vec2 aI;
uniform vec3 uE, uS;
uniform mat3 uLean;
uniform float uT, uC0, uH, uStorm;
varying vec2 vC;
varying vec3 vN, vV;
varying float vD, vI;
void main(){
  float u=(position.x+0.5), a=u*6.2831853, v=position.y+0.5, i=aI.x, t=uT+aI.y*31.0;
  float c=uC0+0.17*uStorm+i*(0.030+0.012*sin(a*2.0+i))+0.030*sin(a*4.0+t*0.045+i*2.1)+0.016*sin(a*11.0-t*0.09+i*4.0)+0.0050*sin(a*37.0+t*0.33+i)+0.0016*sin(a*71.0-t*0.61);
  float h=${R}.0+82.0+uH*v*(0.75+0.35*sin(a*7.0+i*3.0+t*0.1)+0.45*uStorm);
  float sc=sin(c), cc=cos(c)*aI.y;
  vec3 d=uLean*vec3(cos(a)*sc,sin(a)*sc,cc);
  vec3 P=d*h;
  vN=normalize(uLean*vec3(cos(a)*cos(c),sin(a)*cos(c),-sc*aI.y));
  vV=P-uE;
  vD=dot(d,uS);
  vI=i+aI.y*3.0;
  vC=vec2(u,v);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vV,1.0);` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          HIDE +
          `
uniform sampler2D tN;
uniform vec3 uL, uM, uU;
uniform float uT, uK, uStorm;
varying vec2 vC;
varying vec3 vN, vV;
varying float vD, vI;
void main(){` +
          LOG_F +
          HIDDEN +
          `
 float u=vC.x, v=vC.y;
 float big=texture2D(tN,vec2(u*3.0+vI*0.31,uT*0.0045+vI*0.17)).r, ray=texture2D(tN,vec2(u*34.0+uT*0.010,vI*0.23+uT*0.013)).g, fine=texture2D(tN,vec2(u*120.0-uT*0.03,vI*0.41+uT*0.05)).r;
 float body=smoothstep(0.40-0.22*uStorm,0.74,big), str=0.35+1.5*pow(ray,2.0)*(0.45+1.1*fine);
        float top=0.45+0.9*ray, y=v/top;
        float f=smoothstep(0.0,0.035,v)*exp(-y*2.6)*(1.0-smoothstep(0.75,1.0,v));
        vec3 c=mix(uL,uM,smoothstep(0.0,0.07,v));
        c=mix(c,uU,smoothstep(0.22,0.70,y)*(0.55+0.45*uStorm));
        float dist=length(vV), g=abs(dot(normalize(vN),vV/dist));
        float night=mix(0.10,1.0,smoothstep(0.16,-0.18,vD));
        gl_FragColor=vec4(c*c*f*body*str*night*uK*(0.55/(0.30+g))*(0.30+0.70*smoothstep(8.0,160.0,dist)),1.0);
        }`,
      }),
    );
    curtain.renderOrder = 7;
    parts.push(curtain);
  }
  if (edge) {
    limb = new THREE.Mesh(
      new THREE.SphereGeometry(R + 430, 72, 48),
      new THREE.ShaderMaterial({
        ...LIGHT,
        side: THREE.BackSide,
        depthTest: false,
        uniforms: { ...U, uK: { value: 0 }, uFar: { value: 1 } },
        // it stands uFar away: whatever is nearer hides it while you are under it (update)
        vertexShader: `
uniform vec3 uE;
uniform float uFar, logDepthBufFC;
varying vec3 vP;
varying float vFar;
void main(){
  vP=position-uE;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.0);
  vFar=log2(1.0+uFar)*logDepthBufFC*0.5;
}`,
        fragmentShader: `
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP;
uniform float uFar;
varying float vFar;
uniform sampler2D tN;
uniform vec3 uE, uS;
uniform float uT, uK, uStorm;
varying vec3 vP;
const float R=${R}.0;
float g1(float x, float m, float w){
  float q=(x-m)/w;
  return exp(-q*q);
}
      // how much of a thin shell a line of sight goes through: 1 straight up, many at the edge
      float shell(float a, float w, float b, float tca, float E, bool hit){
        if(b>=a+w) return 0.0;
        float s1=sqrt(max((a+w)*(a+w)-b*b,0.0)), s0=sqrt(max((a-w)*(a-w)-b*b,0.0)), m=sqrt(max(a*a-b*b,0.0));
        float n=0.0;
        if(E>a && tca>0.0) n+=1.0;
        if(!hit && tca+m>0.0) n+=1.0;
        return (s1-s0)/(2.0*w)*n;
      }
      void main(){
        vec3 rd=normalize(vP);
        float E=length(uE), tca=-dot(uE,rd);
        vec3 C=uE+rd*tca;
        float b=length(C), h=b-R;
        bool hit=b<R-1.5 && tca>0.0;
        float a0=R+92.0;
        vec3 q=E>a0 ? (hit ? uE+rd*(tca-sqrt(max(R*R-b*b,0.0))) : C) : uE+rd*(tca+sqrt(max(a0*a0-b*b,0.0)));
        vec3 n=normalize(q);
        float mu=dot(n,uS), night=smoothstep(0.02,-0.26,mu);
        vec3 c=vec3(0.0);
        float up_=smoothstep(R+60.0,R+320.0,E), below=${GLOW_OLD ? '1.0' : 'mix(0.34,1.0,up_)'};      // from the ground the glow is faint and hardly green
        vec3 airy=${GLOW_OLD ? 'vec3(0.16,1.0,0.36)' : 'mix(vec3(0.24,0.66,0.42),vec3(0.16,1.0,0.36),up_)'};
        ${
          edge === 1
            ? `float str=0.7+0.6*texture2D(tN,vec2(atan(n.y,n.x)*1.9,n.z*4.0)+uT*0.002).r; c+=airy*below*shell(a0,5.0,b,tca,E,hit)*0.0016*night*str*(1.0+0.8*uStorm)*(hit ? 0.15 : 1.0); c+=vec3(1.0,0.14,0.10)*shell(R+235.0,55.0,b,tca,E,hit)*0.00055*below*night*(1.0+1.6*uStorm)*(hit ? 0.0 : 1.0);
        { float a=R+83.0, tw=smoothstep(-0.34,-0.20,mu)*smoothstep(0.02,-0.08,mu)*${GLOW_OLD ? 'smoothstep(0.50,0.78,abs(n.z))' : 'smoothstep(0.74,0.88,abs(n.z))'}; if(tw>0.01){ vec2 w=vec2(atan(n.y,n.x)*7.0,n.z*15.0); float r=texture2D(tN,w*0.5+uT*0.0012).r, r2=texture2D(tN,vec2(w.x*0.6+w.y*3.6,w.y*0.8)+r*0.5).g; c+=vec3(0.50,0.80,1.0)*shell(a,1.6,b,tca,E,hit)*0.028*tw*smoothstep(0.42,0.75,r*0.45+r2*0.55); } }
        if(!hit && E>R+40.0 && tca>0.0){ vec3 c0=c; float tw=exp(-pow((mu+0.03)/0.115,2.0)), sd=0.25+0.75*smoothstep(-0.2,0.8,dot(rd,uS)), ln=0.82+0.18*sin(h*1.15+3.0*texture2D(tN,vec2(atan(n.y,n.x)*2.0,0.2)).r); vec3 k=vec3(1.0,0.20,0.03)*g1(h,7.0,5.0)*0.85+vec3(1.0,0.56,0.16)*g1(h,15.5,4.0)*0.62+vec3(1.0,0.92,0.74)*g1(h,24.0,4.5)*0.26+vec3(0.22,0.56,1.0)*g1(h,39.0,9.0)*0.34+vec3(0.16,0.22,0.95)*g1(h,66.0,15.0)*0.20; c+=k*tw*sd*ln*0.85; c+=vec3(0.16,0.42,1.0)*(g1(h,46.0,14.0)*0.09+g1(h,74.0,3.0)*0.05)*smoothstep(-0.05,0.35,mu); c=c0+(c-c0)*smoothstep(0.0,450.0,tca)*${GLOW_OLD ? '1.0' : 'smoothstep(R+140.0,R+420.0,E)'}; }`
            : edge === 2
              ? `c+=vec3(0.16,1.0,0.36)*shell(R+165.0,12.0,b,tca,E,hit)*0.0007*night*(hit ? 0.15 : 1.0); if(!hit && E>R+60.0 && tca>0.0){ vec3 c0=c; float tw=exp(-pow((mu+0.02)/0.16,2.0)); c+=(vec3(1.0,0.50,0.26)*g1(h,24.0,20.0)*0.24+vec3(0.35,0.60,1.0)*(g1(h,66.0,7.0)*0.20+g1(h,96.0,5.0)*0.10))*tw+vec3(1.0,0.66,0.42)*(g1(h,60.0,6.0)*0.05+g1(h,92.0,4.0)*0.03)*smoothstep(-0.05,0.35,mu); c=c0+(c-c0)*smoothstep(0.0,450.0,tca)*${GLOW_OLD ? '1.0' : 'smoothstep(R+140.0,R+420.0,E)'}; }`
              : `c+=vec3(0.30,1.0,0.34)*shell(R+105.0,9.0,b,tca,E,hit)*0.0012*night*(hit ? 0.15 : 1.0); if(!hit && E>R+120.0 && tca>0.0){ vec3 c0=c; float tw=exp(-pow((mu+0.04)/0.20,2.0)); c+=(vec3(1.0,0.78,0.40)*g1(h,86.0,12.0)*0.30+vec3(0.9,0.85,1.0)*g1(h,112.0,6.0)*0.10)*tw; c=c0+(c-c0)*smoothstep(0.0,450.0,tca)*${GLOW_OLD ? '1.0' : 'smoothstep(R+140.0,R+420.0,E)'}; }`
        }
        if(uFar>0.0 && uSceneP.z>0.5 && texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r<vFar) c=vec3(0.0);
        gl_FragColor=vec4(c*uK,1.0); }`,
      }),
    );
    limb.renderOrder = 6;
    parts.push(limb);
  }
  const NB = 40,
    F = [];
  if (bolts) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(NB * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(NB * 2), 2).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = NB;
    for (let i = 0; i < NB; i++) F.push({ d: new V3(1, 0, 0), t: 9, l: 1, s: 1, r: 0 });
    flash = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...LIGHT,
        uniforms: { ...U },
        vertexShader:
          LOG_PARS_V +
          `
attribute vec4 aD;
attribute vec2 aL;
uniform vec3 uE;
varying vec2 vC;
varying float vK, vS;
void main(){
  vC=position.xy;
  vK=aL.x;
  vS=aL.y;
  vec3 x=normalize(cross(vec3(0.0,0.0,1.0),aD.xyz)), y=cross(aD.xyz,x);
  vec3 P=aD.xyz*${R + 13}.0+(x*position.x+y*position.y)*aD.w;
  gl_Position=aL.x>0.01 ? projectionMatrix*modelViewMatrix*vec4(P-uE,1.0) : vec4(2.0,2.0,2.0,1.0);` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          HIDE +
          `uniform sampler2D tN; uniform float uK; varying vec2 vC; varying float vK, vS; void main(){ ` +
          LOG_F +
          HIDDEN +
          `
 float d=dot(vC,vC);
 if(d>1.0) discard;
 float n=texture2D(tN,vC*0.27+vS*7.1).r*0.6+texture2D(tN,vC*0.8+vS*3.7).g*0.4;
 float f=exp(-d*3.2)*(1.0-d)*smoothstep(0.34,0.78,n)*1.7+exp(-d*70.0)*1.5;
 gl_FragColor=vec4(vec3(0.62,0.74,1.0)*f*vK*uK,1.0);
 }`,
      }),
    );
    flash.renderOrder = 7;
    parts.push(flash);
  }
  for (const m of parts) {
    m.frustumCulled = false;
    m.visible = false;
    m.layers.set(LATE.LAYER);
    m.name = 'skyglow'; // warm.js looks for it
    group.add(m);
  }
  let due = 0;
  const _p = new V3();
  return {
    parts,
    update(dt) {
      const alive = state.t >= 0 && (B.state.phase === 'alive' || B.state.phase === 'cracking'),
        atmo = alive ? B.state.atmoK * (B.airK ?? 1) : 0,
        e = B.eye.length() / R,
        near = 1 - sstep(14, 40, e);
      U.uT.value = state.t % 4000;
      U.uStorm.value = Storm.k;
      if (curtain) {
        const k = atmo * near * ring[3] * (0.34 + 1.25 * Storm.k);
        curtain.visible = k > 0.01 && !(B.gas && B.state.phase === 'cracking');
        curtain.material.uniforms.uK.value = k;
      }
      if (limb) {
        limb.visible = atmo * near > 0.01;
        limb.material.uniforms.uK.value = atmo * near;
        // from under the glow the ground hides it. (Up to v121 it lay over the last of the ground, as a green strip)
        limb.material.uniforms.uFar.value = e < 1 + 92 / R ? 3000 * B.s : 0;
      }
      if (flash) {
        const k = atmo * near;
        U.uK.value = 1.0 * k;
        let any = false;
        const A = flash.geometry.attributes;
        due -= dt;
        while (k > 0.05 && due < 0) {
          due += rand(0.006, 0.07);
          const c = CELLS[(Math.random() * CELLS.length) | 0];
          _p.copy(c);
          if (_p.dot(B.sun) > -0.02 || _p.dot(B.eye) < R * 0.2) continue;
          _p.addScaledVector(new V3().randomDirection(), 0.055 * Math.random()).normalize();
          const f = F.find(q => q.t >= q.l);
          if (!f) break;
          f.d.copy(_p);
          f.t = 0;
          f.l = rand(0.12, 0.55);
          f.s = rand(60, 210);
          f.r = Math.random();
          f.k = rand(0.5, 1.5);
        }
        for (let i = 0; i < NB; i++) {
          const f = F[i];
          let v = 0;
          if (f.t < f.l) {
            f.t += dt;
            any = true;
            v =
              f.k *
              Math.pow(Math.max(0, 1 - f.t / f.l), 0.7) *
              (Math.sin(f.t * 47 + f.r * 30) * Math.sin(f.t * 83 + f.r * 9) > -0.15 ? 1 : 0.18);
          }
          A.aL.setXY(i, v, f.r);
          A.aD.setXYZW(i, f.d.x, f.d.y, f.d.z, f.s);
        }
        A.aL.needsUpdate = A.aD.needsUpdate = true;
        flash.visible = any && k > 0.05;
      }
    },
    clear() {
      for (const f of F) f.t = 9;
    },
  };
}

/* ---- a storm from the sun ---- */
const cap = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 26, 0, Math.PI * 2, 0, 0.62),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...GLOW,
    uniforms: { tN: { value: null }, uK: { value: 0 }, uT: { value: 0 } },
    vertexShader:
      LOG_PARS_V +
      `
varying vec3 vN, vV, vP;
void main(){
  vP=position;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vN=normalMatrix*normal;
  vV=mv.xyz;
  gl_Position=projectionMatrix*mv;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform sampler2D tN; uniform float uK, uT; varying vec3 vN, vV, vP; void main(){ ` +
      LOG_F +
      `
 float r=length(vP.xz)/0.58, g=1.0-abs(dot(normalize(vN),normalize(vV)));
 vec2 q=vP.xz;
 float n=texture2D(tN,q*1.7+uT*0.004).r, m=texture2D(tN,q*4.3+n*0.35-uT*0.006).g;
 float th=pow(1.0-abs(m*2.0-1.0),5.0);
 float f=(1.0-smoothstep(0.55,1.0,r+(n-0.5)*0.5))*(0.10+0.16*th*n+0.75*smoothstep(0.38,0.75,n*0.6+m*0.4)*n+0.8*pow(g,3.0)*n);
 gl_FragColor=vec4(mix(vec3(1.0,0.36,0.14),vec3(1.0,0.78,0.52),th*n)*f*uK*0.34,1.0);
 }`,
  }),
);

cap.frustumCulled = false;
cap.visible = false;
cap.renderOrder = 4;
export const cloud = cap;
const LAG = 26,
  _v = new V3(),
  Y = new V3(0, 1, 0);

Storm.start = function () {
  if (this.t >= 0) return;
  this.t = 0;
  this.way.copy(eye).sub(SUN_AT);
  this.D = this.way.length();
  this.way.divideScalar(this.D);
  if (this.erupt) this.erupt(this.way);
};

/** ok: there is a sun, and we are in its own system */
Storm.update = function (dt, ok) {
  if (!ok) {
    this.t = -1;
    this.k *= Math.exp(-dt);
    cap.visible = false;
    return;
  }
  this.next -= dt;
  if (this.next < 0) {
    this.next = rand(150, 260);
    this.start();
    if (!this.told && this.tip) {
      this.told = true;
      this.tip();
    }
  }
  let want = 0;
  if (this.t >= 0) {
    this.t += dt;
    const u = this.t / LAG,
      r = this.D * Math.pow(u, 0.85);
    cap.visible = u > 0.02 && u < 1.7;
    if (cap.visible) {
      const U = cap.material.uniforms;
      U.tN.value = noiseTex();
      U.uT.value = this.t;
      U.uK.value = sstep(0.02, 0.2, u) * (1 - sstep(1.05, 1.7, u)) * (0.4 + 0.6 * sstep(0.3, 0.95, u));
      cap.position.copy(SUN_AT).sub(eye);
      cap.quaternion.setFromUnitVectors(Y, this.way);
      cap.scale.setScalar(r);
    }
    if (u > 1) want = 1;
    if (this.t > LAG + 48) {
      this.t = -1;
      cap.visible = false;
    }
  }
  this.k += (want - this.k) * (1 - Math.exp(-dt * (want ? 0.45 : 0.05)));
  void _v;
  void clamp;
};
