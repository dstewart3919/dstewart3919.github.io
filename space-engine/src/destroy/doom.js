/* The last seconds of a world, and what hangs about afterwards. One of these per world (destroy.js makes it and says
   how far things have got).
     blades   light stands up out of the open cracks, more of it as they widen. It starts exactly on the lines the
              world will break along
     tail     its air lets go and streams off, away from the sun, in a long glowing tail
     dust     a world without air dies in silence instead: dust leaps from the cracks in clean arcs that nothing slows
              down, and at the end stands out in thin sheets along the breaks
     arcs     static sparks that jump between the pieces inside the wreck
   Lengths in the world's own km (R = 6371), places relative to its middle. */
import * as THREE from 'three';
import { R, MOBILE, V3, clamp, sstep, rand, LATE, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, V4 } from '../engine/world.js';
import { noiseTex } from './billow.js';
import * as Jag from './jag.js';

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

export function makeDoom(B, group) {
  const cold = !B.air && !B.gas,
    nB = MOBILE ? 120 : 220,
    nD = MOBILE ? 15000 : 26000,
    U = { uE: { value: B.eye }, uT: { value: 0 }, uK: { value: 0 }, uS: { value: B.sun }, tN: { value: noiseTex() }, ...LATE.U };
  let blades = null,
    tail = null,
    dust = null,
    bolts = null,
    age = -1,
    kNow = 0,
    laid = null;
  const p = [0, 0, 0],
    a = new V3(),
    b = new V3(),
    n = new V3(),
    q = new V3();
  /** a place on one of the lines it will break along: walk from a piece towards its nearest neighbour until both are
      equally far */
  const onCrack = (sites, out) => {
    out.randomDirection();
    const far = s => {
      Jag.plan(out.x, out.y, out.z, 1, p);
      return Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]);
    };
    let i = 0,
      j = 0,
      d1 = 9,
      d2 = 9;
    sites.forEach((s, k) => {
      const d = far(s);
      if (d < d1) {
        d2 = d1;
        j = i;
        d1 = d;
        i = k;
      } else if (d < d2) {
        d2 = d;
        j = k;
      }
    });
    const A = sites[i],
      C = sites[j];
    q.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]).normalize();
    for (let k = 0; k < 14; k++) {
      const e = far(C) - far(A);
      if (Math.abs(e) < 0.002) break;
      out.addScaledVector(q, e * 0.5).normalize();
    }
    return out;
  };
  function lay(sites) {
    laid = sites;
    if (!cold) {
      const A = blades.geometry.attributes.aP;
      for (let i = 0; i < nB; i++) {
        onCrack(sites, n);
        A.setXYZW(i, n.x, n.y, n.z, Math.random());
      }
      A.needsUpdate = true;
    } else {
      const A = dust.geometry.attributes.position,
        C = Array.from({ length: 220 }, () => onCrack(sites, new V3()));
      for (let i = 0; i < nD; i++) {
        if (i % 5 === 0) n.randomDirection();
        else {
          n.copy(C[(Math.random() * C.length) | 0]);
          n.addScaledVector(q.randomDirection(), 0.1 * Math.random()).normalize();
          if (i % 5 < 4) {
            Jag.plan(n.x, n.y, n.z, 1, p);
            let x = 0,
              y = 0,
              d1 = 9,
              d2 = 9;
            sites.forEach((s, k) => {
              const d = Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]);
              if (d < d1) {
                d2 = d1;
                y = x;
                d1 = d;
                x = k;
              } else if (d < d2) {
                d2 = d;
                y = k;
              }
            });
            q.set(sites[y][0] - sites[x][0], sites[y][1] - sites[x][1], sites[y][2] - sites[x][2]).normalize();
            n.addScaledVector(q, (d2 - d1) * 0.5).normalize();
          }
        }
        if (B.solid) n.multiplyScalar(1 + B.ground.groundAt(n) / R); // the comet is no ball: off its real ground
        A.setXYZ(i, n.x, n.y, n.z);
      }
      A.needsUpdate = true;
    }
  }
  function build() {
    if (!cold) {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute(
        'position',
        new THREE.BufferAttribute(
          new Float32Array([-1, 0, 0, 1, 0, 0, -1, 0.33, 0, 1, 0.33, 0, -1, 0.66, 0, 1, 0.66, 0, -1, 1, 0, 1, 1, 0]),
          3,
        ),
      );
      g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4, 4, 5, 7, 4, 7, 6]);
      g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(nB * 4), 4));
      g.instanceCount = nB;
      blades = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          ...LIGHT,
          uniforms: { ...U, uLen: { value: 1 } },
          vertexShader:
            LOG_PARS_V +
            `
attribute vec4 aP;
uniform vec3 uE;
uniform float uT, uK, uLen;
varying vec2 vC;
varying float vH, vA;
void main(){
  float h=aP.w, y=position.y, on=smoothstep(h*0.85,h*0.85+0.22,uK);
  vec3 P=aP.xyz*(${R}.0*(0.992+y*(0.16+0.62*h*h)*uLen*on));
  vec3 v=P-uE;
  vec3 s=cross(aP.xyz,v);
  float sl=length(s);
  s/=max(sl,1e-3);
  vA=on*smoothstep(0.02,0.30,sl/max(length(v),1.0)); /* looked straight down upon it is only a glow in the crack */
  v+=s*position.x*${R}.0*(0.010+0.062*y)*(0.45+h);
  vC=vec2(position.x,y);
  vH=h;
  gl_Position=vA>0.003 ? projectionMatrix*modelViewMatrix*vec4(v,1.0) : vec4(2.0,2.0,2.0,1.0);` +
            LOG_V +
            `}`,
          fragmentShader:
            LOG_PARS_F +
            HIDE +
            `uniform sampler2D tN; uniform float uT, uK; varying vec2 vC; varying float vH, vA; void main(){ ` +
            LOG_F +
            HIDDEN +
            `
 float x=vC.x, y=vC.y;
 float n=texture2D(tN,vec2(x*0.10+vH*7.3,y*0.22-uT*0.16)).r, m=texture2D(tN,vec2(x*0.31+vH*3.1,y*0.08-uT*0.05)).g;
 float f=exp(-x*x*(3.0+9.0*m))*(1.0-x*x)*pow(1.0-y,1.7)*smoothstep(0.0,0.05,y)*(0.35+1.3*n);
 vec3 c=mix(vec3(1.0,0.34,0.06),vec3(1.0,0.78,0.42),pow(1.0-y,3.0)*f);
 gl_FragColor=vec4(c*f*vA*(0.75+0.25*sin(uT*(7.0+9.0*vH)+vH*40.0))*0.62*min(uK*1.4,1.3),1.0);
 }`,
        }),
      );
      blades.renderOrder = 7;
    }
    if (B.air) {
      const W = 48,
        H = 34,
        g = new THREE.PlaneGeometry(1, 1, W, H),
        m = B.air,
        col = new V3(...(m.R || [1, 1, 1]));
      {
        const k = Math.max(col.x, col.y, col.z);
        col.divideScalar(k);
        if (!B.first) col.lerp(new V3(...(m.Mc || [1, 1, 1])), 0.6);
      }
      tail = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          ...LIGHT,
          uniforms: { ...U, uC: { value: col }, uGrow: { value: 0 } },
          vertexShader:
            LOG_PARS_V +
            `
uniform vec3 uE, uS;
uniform float uT, uGrow;
varying vec2 vC;
varying vec3 vN, vV;
void main(){
  float an=(position.x+0.5)*6.2831853, s=position.y+0.5;
  vec3 e=normalize(abs(uS.z)<0.9 ? cross(uS,vec3(0.0,0.0,1.0)) : cross(uS,vec3(1.0,0.0,0.0))), e2=cross(uS,e), r=e*cos(an)+e2*sin(an);
  vec3 P, N;
  float k=${(R * 1.02).toFixed(1)}*(1.0+uGrow);
          if(s<0.34){
            float f=mix(0.35,1.57,s/0.34);
            N=uS*cos(f)+r*sin(f);
            P=N*k;
          } else {
            float u=(s-0.34)/0.66, w=u*u*(0.5+0.5*u);
            P=-uS*k*5.2*w*(1.0+uGrow)+r*k*(1.0+0.16*u-0.42*u*u+0.10*u*sin(an*3.0+uT*0.7-u*9.0)+0.07*u*sin(an*5.0-uT*0.9-u*15.0));
            N=r;
          }
          vN=N;
          vV=P-uE;
          vC=vec2(position.x+0.5,s);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(vV,1.0);` +
            LOG_V +
            `}`,
          fragmentShader:
            LOG_PARS_F +
            HIDE +
            `uniform sampler2D tN; uniform vec3 uC; uniform float uT, uK; varying vec2 vC; varying vec3 vN, vV; void main(){ ` +
            LOG_F +
            HIDDEN +
            `
 float s=vC.y, u=max(0.0,(s-0.34)/0.66), g=1.0-abs(dot(normalize(vN),normalize(vV)));
 float n=texture2D(tN,vec2(vC.x*2.0+0.04*sin(s*9.0),s*0.55-uT*0.055)).r, m=texture2D(tN,vec2(vC.x*5.0,s*0.8-uT*0.10+n*0.15)).g;
 float f=(0.10+0.90*pow(g,2.2))*smoothstep(0.30,0.78,n*0.62+m*0.38)*smoothstep(0.0,0.22,s)*pow(1.0-u,1.6);
 vec3 c=mix(uC,vec3(1.0,0.45,0.16),0.45*(1.0-smoothstep(0.1,0.5,s))*m);
 gl_FragColor=vec4(c*f*uK*${B.first ? '0.85' : '0.55'},1.0);
 }`,
        }),
      );
      tail.renderOrder = 6;
    }
    if (cold) {
      const g = new THREE.BufferGeometry(),
        S = new Float32Array(nD * 4);
      for (let i = 0; i < S.length; i++) S[i] = Math.random();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nD * 3), 3));
      g.setAttribute('aS', new THREE.BufferAttribute(S, 4));
      dust = new THREE.Points(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { ...U, uB: { value: -1 }, uPx: { value: 1 } },
          vertexShader:
            LOG_PARS_V +
            `
attribute vec4 aS;
uniform vec3 uE, uS;
uniform float uT, uK, uB, uPx;
varying vec4 vC;
void main(){
  vec3 n=position, t=normalize(cross(n,vec3(aS.z-0.5,aS.w-0.5,0.37))), P;
  float al, h=aS.x*aS.x;
          if(uB<0.0){
            float T=2.6+7.5*h, u=fract(uT/T+aS.y), H=${R}.0*(0.020+0.24*h)*(0.35+0.65*uK);
            P=n*(${R}.0*1.001+4.0*H*u*(1.0-u))+t*H*1.1*u;
            al=step(aS.w*0.98,uK*uK*0.98)*smoothstep(0.0,0.05,u)*smoothstep(1.0,0.85,u)*0.75;
          }
          else {
            float v=0.045+0.34*h;
            P=n*${R}.0*(1.0+v*uB)+t*${R}.0*0.016*uB*(aS.z-0.5);
            al=0.85*exp(-uB/16.0)*smoothstep(0.0,0.4,uB+0.2);
          }
          float d=dot(P,uS);
          float dark=d<0.0 && uB<3.0 ? smoothstep(${(R * 0.96).toFixed(1)},${(R * 1.04).toFixed(1)},length(P-uS*d)) : 1.0;
          vec4 mv=modelViewMatrix*vec4(P-uE,1.0);
          vC=vec4(vec3(0.95,0.91,0.86)*(0.03+1.25*dark)*(0.55+0.6*aS.z),al);
          gl_Position=al>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
          gl_PointSize=clamp(uPx*${(R * 0.0062).toFixed(1)}*(0.4+aS.w)*length(modelViewMatrix[0].xyz)/max(-mv.z,1e-3),1.35,8.0);` +
            LOG_V +
            `}`,
          fragmentShader:
            LOG_PARS_F +
            `varying vec4 vC; void main(){ ` +
            LOG_F +
            ` vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; gl_FragColor=vec4(vC.rgb,vC.a*(1.0-r)*0.85); }`,
        }),
      );
      dust.renderOrder = 6;
    }
    {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute(
        'uv',
        new THREE.BufferAttribute(
          Float32Array.from({ length: 56 }, (_, i) => (i % 2 ? Math.floor(i / 4) / 13 : (i % 4) / 2)),
          2,
        ),
      );
      const I = [];
      for (let i = 0; i < 13; i++) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
      g.setIndex(I);
      bolts = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          ...LIGHT,
          uniforms: { ...U, uF: { value: 0 } },
          vertexShader:
            LOG_PARS_V +
            `varying vec2 vC; void main(){ vC=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
            LOG_V +
            `}`,
          fragmentShader:
            LOG_PARS_F +
            HIDE +
            `uniform float uF; varying vec2 vC; void main(){ ` +
            LOG_F +
            HIDDEN +
            `
 float x=vC.x*2.0-1.0;
 float f=exp(-x*x*90.0)*3.2+exp(-x*x*7.0)*0.30*(1.0-x*x);
 gl_FragColor=vec4(vec3(0.66,0.78,1.0)*f*uF*smoothstep(0.0,0.06,vC.y)*smoothstep(1.0,0.94,vC.y),1.0);
 }`,
        }),
      );
      bolts.renderOrder = 8;
    }
    for (const m of [blades, tail, dust, bolts])
      if (m) {
        m.frustumCulled = false;
        m.visible = false;
        m.userData.kept = true;
        if (m !== dust) m.layers.set(LATE.LAYER);
        group.add(m);
      }
  }
  const D = {
    cold,
    flash: V4(),
    get parts() {
      if (!bolts) build();
      return [blades, tail, dust, bolts].filter(Boolean);
    },
    spark: 0,
    next: 1.5,
    path: null,
    /** quake 0..1: how far the shaking has got (a cold world's dust starts then), crack 0..1, held: 1 in the last
        breath before it bursts, px: pixels a unit at unit distance */
    before(t, quake, crack, held, sites, px) {
      if (!bolts) build();
      if (sites && laid !== sites) lay(sites);
      U.uT.value = t % 900;
      const w = laid ? 1 : 0;
      if (blades) {
        blades.visible = crack > 0.05 && !!w;
        blades.material.uniforms.uK.value = crack * (1 - 0.85 * held);
        blades.material.uniforms.uLen.value = 0.35 + 0.65 * crack + 0.35 * sstep(0.95, 1, crack);
      }
      if (tail) {
        const e = B.eye.length() / R;
        kNow = sstep(0.12, 1, crack) * sstep(1.04, 1.3, e);
        tail.visible = kNow > 0.01;
        tail.material.uniforms.uK.value = kNow;
        tail.material.uniforms.uGrow.value = 0;
      }
      if (dust) {
        dust.visible = !!w;
        dust.material.uniforms.uB.value = -1;
        dust.material.uniforms.uK.value =
          Math.max(quake * 0.45, 0.45 + 0.55 * crack * (crack > 0 ? 1 : 0)) * (quake > 0 ? 1 : 0) * Math.min(1, quake * 2.5);
        dust.material.uniforms.uPx.value = px;
      }
    },
    /** the wreck, g seconds after the burst. chunks: its pieces */
    after(t, dt, g, chunks, px) {
      if (!bolts) build();
      U.uT.value = t % 900;
      if (blades) blades.visible = false;
      if (tail) {
        const k = Math.exp(-g / 5.5) * sstep(1.04, 1.4, B.eye.length() / R);
        tail.visible = k > 0.02;
        tail.material.uniforms.uK.value = k;
        tail.material.uniforms.uGrow.value = 0.16 * g;
      }
      if (dust) {
        dust.visible = !!laid && g < 60;
        dust.material.uniforms.uB.value = g;
        dust.material.uniforms.uPx.value = px;
      }
      // static: a spark finds the way between two pieces that are near each other
      D.spark = Math.max(0, D.spark - dt * 4.2);
      D.next -= dt;
      if (D.next < 0 && g > 1.5 && g < 48 && chunks && chunks.length > 3) {
        D.next = rand(0.25, 1.1) * (1 + g / 22);
        let best = null,
          bd = 1e9;
        const A = chunks[(Math.random() * chunks.length) | 0];
        for (const C of chunks) {
          if (C === A || A.doom || C.doom) continue;
          const d = C.off.distanceTo(A.off) - (A.rad + C.rad) * 0.5;
          if (d < bd) {
            bd = d;
            best = C;
          }
        }
        if (best && bd < R * 0.9) {
          a.copy(A.off).lerp(best.off, (A.rad * 0.55) / A.off.distanceTo(best.off));
          b.copy(best.off).lerp(A.off, (best.rad * 0.55) / A.off.distanceTo(best.off));
          const L = a.distanceTo(b);
          D.path = Array.from({ length: 14 }, (_, i) => {
            const u = i / 13;
            return new V3()
              .lerpVectors(a, b, u)
              .addScaledVector(q.randomDirection(), L * 0.11 * Math.sin(Math.PI * u) * (0.4 + Math.random()));
          });
          D.spark = 1;
          D.flash.set((a.x + b.x) / 2 / R, (a.y + b.y) / 2 / R, (a.z + b.z) / 2 / R, 0);
        }
      }
      const f = D.spark * (0.6 + 0.4 * Math.random());
      D.flash.w = f;
      bolts.visible = f > 0.02 && !!D.path;
      if (bolts.visible) {
        bolts.material.uniforms.uF.value = f;
        const P = bolts.geometry.attributes.position;
        D.path.forEach((v, i) => {
          a.copy(v).sub(B.eye);
          b.copy(D.path[Math.min(13, i + 1)]).sub(D.path[Math.max(0, i - 1)]);
          n.crossVectors(b, a)
            .normalize()
            .multiplyScalar(R * 0.011 + a.length() * 0.0035);
          P.setXYZ(i * 2, a.x - n.x, a.y - n.y, a.z - n.z);
          P.setXYZ(i * 2 + 1, a.x + n.x, a.y + n.y, a.z + n.z);
        });
        P.needsUpdate = true;
        bolts.geometry.attributes.uv.needsUpdate = false;
      }
    },
    clear() {
      laid = null;
      D.path = null;
      D.spark = 0;
      for (const m of [blades, tail, dust, bolts]) if (m) m.visible = false;
    },
  };
  void clamp;
  void age;
  return D;
}
