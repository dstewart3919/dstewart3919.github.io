/* Two ways to end a world that take a while (destroy.js, one set per world):
     burnsky   a hit so hard the air itself catches: a wall of fire starts round it, runs over the whole planet and
               closes on the far side. The sky is gone behind it, and comes back only thinly spinapart it turns faster
               and faster and flattens. The air goes first, then the sea and the crust leave the equator in long arcs;
               it catches fire, cracks, and flies apart into a disc
   Lengths in the world's own km. */
import * as THREE from 'three';
import { R, MOBILE, V3, clamp, sstep, rand, LATE, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { noiseTex } from './billow.js';
import { spun } from '../worlds/orbits.js';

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
  },
  OVER = { ...LIGHT, blendDst: THREE.OneMinusSrcAlphaFactor };

const HIDE = `uniform highp sampler2D tSceneD; uniform vec3 uSceneP;`,
  HIDDEN = ` if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard; `;

export function makeRuin(H) {
  const { B, group, items, state, orbit } = H,
    U = {
      uE: { value: B.eye },
      uS: { value: B.sun },
      uT: { value: 0 },
      uK: { value: 0 },
      tN: { value: noiseTex() },
      uD: { value: new V3(1, 0, 0) },
      uTh: { value: 0 },
      ...LATE.U,
    };
  let wall = null,
    dome = null,
    fling = null;
  const FU = {
    ...U,
    uK: { value: 0 },
    uA: { value: 0 },
    uF: { value: 0 },
    uAir: { value: 0 },
    uSea: { value: 0 },
    uRock: { value: 0 },
    uPx: { value: 800 },
  };
  const basis = `vec3 e=normalize(abs(uD.z)<0.9 ? cross(uD,vec3(0.0,0.0,1.0)) : cross(uD,vec3(1.0,0.0,0.0))), e2=cross(uD,e);`;
  function build() {
    if (B.air) {
      wall = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1, MOBILE ? 260 : 420, 10),
        new THREE.ShaderMaterial({
          ...OVER,
          uniforms: U,
          vertexShader:
            LOG_PARS_V +
            `
uniform vec3 uE, uD;
uniform float uT, uTh;
varying vec2 vC;
varying float vA;
void main(){
  ${basis} float a=(position.x+0.5)*6.2831853, v=position.y+0.5;
  float w=0.045*sin(a*5.0+uT*0.5)+0.026*sin(a*13.0-uT*0.9)+0.012*sin(a*31.0+uT*1.7);
  float s=smoothstep(0.0,0.5,uTh)*smoothstep(3.14159,2.6,uTh);
  float th=uTh+w*s-0.055*v*v*(1.0+0.6*sin(a*9.0+uT*1.3));
  float h=(300.0+210.0*sin(a*7.0+uT*0.8)*sin(a*3.0-uT*0.4)+110.0*sin(a*23.0-uT*1.6))*(0.35+0.65*smoothstep(0.05,0.6,uTh));
  vec3 d=uD*cos(th)+(e*cos(a)+e2*sin(a))*sin(th);
  vC=vec2(a/6.2831853*max(0.15,sin(uTh))*9.0,v);
  vA=a;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(d*(${R}.0+2.0+h*v)-uE,1.0);` +
            LOG_V +
            `}`,
          fragmentShader:
            LOG_PARS_F +
            HIDE +
            `uniform sampler2D tN; uniform float uT, uK; varying vec2 vC; varying float vA; void main(){ ` +
            LOG_F +
            HIDDEN +
            `
 float v=vC.y;
 float n=texture2D(tN,vec2(vC.x*0.55,v*0.42-uT*0.34)).r, m=texture2D(tN,vec2(vC.x*1.7+n*0.25,v*0.95-uT*0.72)).g, k=texture2D(tN,vec2(vC.x*4.4,v*2.1-uT*1.1)).r;
 float f=n*0.55+m*0.33+k*0.18;
 float a=smoothstep(0.10+0.62*v,0.30+0.66*v,f)*(1.0-smoothstep(0.82,1.0,v));
 float hot=clamp((f-0.28-0.45*v)*3.2,0.0,1.0);
 vec3 c=mix(vec3(0.75,0.10,0.015),vec3(1.0,0.42,0.07),smoothstep(0.0,0.45,hot));
 c=mix(c,vec3(1.0,0.86,0.55),smoothstep(0.45,1.0,hot));
 gl_FragColor=vec4(c*(0.5+3.0*hot*hot)*a*uK,a*0.75*uK);
 }`,
        }),
      );
      wall.renderOrder = 8;
      dome = new THREE.Mesh(
        new THREE.SphereGeometry(R + 34, 96, 64),
        new THREE.ShaderMaterial({
          ...LIGHT,
          side: THREE.FrontSide,
          uniforms: U,
          vertexShader:
            LOG_PARS_V +
            `uniform vec3 uE; varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position-uE,1.0); ` +
            LOG_V +
            `}`,
          fragmentShader:
            LOG_PARS_F +
            HIDE +
            `uniform sampler2D tN; uniform vec3 uD, uE; uniform float uT, uK, uTh; varying vec3 vP; void main(){ ` +
            LOG_F +
            HIDDEN +
            `
 vec3 n=normalize(vP), V=normalize(uE-vP);
 ${basis} float d=acos(clamp(dot(n,uD),-1.0,1.0)), a=atan(dot(n,e2),dot(n,e));
 vec2 q=vec2(dot(n,e),dot(n,e2))*2.3+dot(n,uD)*0.9;
 float s=texture2D(tN,q*0.6-normalize(q+0.01)*uT*0.03).r, m=texture2D(tN,q*2.1+s*0.3).g;
 float x=uTh+0.10*(s-0.5)+0.045*sin(a*5.0+uT*0.5)-d;
 if(x<-0.02) discard;
 float g=1.0-max(dot(n,V),0.0);
 float fil=pow(1.0-abs(m*2.0-1.0),4.0);
 float f=exp(-x*3.0)*(0.10+0.8*s*s+1.1*fil*s)+exp(-abs(x)*46.0)*1.6+exp(-x*1.1)*0.10*g*g;
 vec3 c=mix(vec3(0.85,0.12,0.02),vec3(1.0,0.60,0.20),clamp(f*1.1,0.0,1.0));
 gl_FragColor=vec4(c*f*uK*0.85,1.0);
 }`,
        }),
      );
      dome.renderOrder = 7;
    }
    {
      const n = MOBILE ? 14000 : 26000,
        g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute(
        'aS',
        new THREE.BufferAttribute(
          Float32Array.from({ length: n * 4 }, () => Math.random()),
          4,
        ),
      );
      fling = new THREE.Points(
        g,
        new THREE.ShaderMaterial({
          ...OVER,
          uniforms: FU,
          vertexShader:
            LOG_PARS_V +
            `
attribute vec4 aS;
uniform vec3 uE, uS;
uniform float uT, uA, uF, uAir, uSea, uRock, uPx;
varying vec4 vC;
varying float vM, vR;
void main(){
  vR=aS.x*50.0+uT*(aS.y-0.5)*9.0;
  float kind=fract(aS.x*7.13), T=3.5+4.5*aS.y, g=fract(uT/T+aS.w), t=g*T;
  float mist=step(kind,0.30), sea=step(0.30,kind)*step(kind,0.66), rock=step(0.66,kind);
  float on=mist*uAir+sea*uSea+rock*uRock;
          float al=aS.x*6.2831853*19.0+aS.z*0.7;
          al=mod(al,6.2831853);
          al=mix(al,floor(al/6.2831853*5.0)/5.0*6.2831853+0.55*(aS.z-0.5)*(0.4+g),0.86); /* it leaves in arms */
          vec2 r=vec2(cos(al),sin(al)), q=vec2(-r.y,r.x);
          float sp=(0.75+0.5*aS.z)*(0.45+0.55*uF), R0=${R}.0*(1.0+0.27*uF)*(0.985+0.02*mist);
          vec2 p=r*(R0+${R}.0*(0.050*t+0.020*t*t)*sp)+q*${R}.0*0.20*t*sp;
          float z=${R}.0*(aS.y-0.5)*(0.16+0.05*t*(aS.z-0.3))*(0.6+0.4*mist);
          float c=cos(-uA), s=sin(-uA);
          vec3 P=vec3(p.x*c-p.y*s,p.x*s+p.y*c,z);
          float d=dot(P,uS), dark=d<0.0 ? smoothstep(${(R * 0.95).toFixed(1)},${(R * 1.05).toFixed(1)},length(P-uS*d)) : 1.0;
          vec4 mv=modelViewMatrix*vec4(P-uE,1.0);
          float lit=0.05+dark;
          float hot=rock*step(0.55,aS.z)*(1.0-g);
          vec3 col=mist*vec3(0.55,0.75,1.0)*lit+sea*mix(vec3(0.35,0.65,1.0),vec3(0.95,0.98,1.0),aS.z)*lit*1.5+rock*(vec3(0.62,0.50,0.40)*lit+vec3(3.4,1.0,0.16)*hot);
          float al_=on*smoothstep(0.0,0.05,g)*(1.0-g)*(mist>0.5 ? 0.11 : 0.85);
          vC=vec4(col,al_);
          vM=mist;
          gl_Position=al_>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
          float px=uPx*length(modelViewMatrix[0].xyz)/max(-mv.z,1e-3);
          gl_PointSize=mist>0.5 ? clamp(px*${R}.0*(0.05+0.10*g),3.0,46.0) : clamp(px*(46.0+330.0*aS.z*aS.z*aS.z*aS.z*rock+40.0*sea*aS.z),1.7,9.0);` +
            LOG_V +
            `}`,
          fragmentShader:
            LOG_PARS_F +
            `varying vec4 vC; varying float vM, vR; void main(){ ` +
            LOG_F +
            `
 vec2 q=gl_PointCoord*2.0-1.0;
 float r=dot(q,q), sh=1.0;
 if(vM<0.5){
   float c=cos(vR), s=sin(vR);
   q=vec2(q.x*c-q.y*s,(q.x*s+q.y*c)*1.5);
   r=max(abs(q.x+0.35*q.y),max(abs(q.y),abs(q.x*0.6-q.y*0.9)));
   r*=1.05;
   sh=0.45+0.95*step(0.1*q.x,q.y);
 }
 if(r>1.0) discard;
 float a=vC.a*(vM>0.5 ? (1.0-r)*(1.0-r) : smoothstep(1.0,0.75,r));
 gl_FragColor=vec4(vC.rgb*sh*a,a);
 }`,
        }),
      );
      fling.renderOrder = 6;
    }
    for (const m of [wall, dome, fling])
      if (m) {
        m.frustumCulled = false;
        m.visible = false;
        if (m !== fling) m.layers.set(LATE.LAYER);
        group.add(m);
      }
  }
  let sky = null,
    whirl = null;
  const api = {
    spinning: false,
    flat: 0,
    get parts() {
      if (!fling) build();
      return [wall, dome, fling].filter(Boolean);
    },
    get can() {
      return !!B.air && state.atmoK > 0.3 && state.phase === 'alive' && !sky;
    },
    /** the air catches at dir */
    ignite(dir) {
      if (sky || !B.air) return;
      sky = { t: 0, d: dir.clone(), closed: false };
      U.uD.value.copy(dir);
      if (B.Fire.order) B.Fire.order = null;
      const S = sky,
        RUN = 10;
      items.push({
        update(dt) {
          if (sky !== S) return false;
          S.t += dt;
          const u = clamp(S.t / RUN, 0, 1),
            th = 0.1 + (Math.PI - 0.1) * (0.35 * u + 0.65 * u * u * (1.6 - 0.6 * u)),
            gone = state.phase === 'gone';
          U.uT.value = S.t;
          U.uTh.value = th;
          const k = sstep(0, 0.5, S.t) * (gone ? 0 : 1);
          H.ground.uBurnt.value.set(S.d.x, S.d.y, S.d.z, gone ? 0 : th + 0.6 * sstep(0.8, 1, u));
          U.uK.value = u < 1 ? k : k * Math.exp(-(S.t - RUN) * 0.9);
          wall.visible = u < 1 && !gone;
          dome.visible = U.uK.value > 0.01;
          if (state.phase === 'alive' || state.phase === 'cracking')
            state.atmoK = Math.min(state.atmoK, 1 - (0.985 * (1 - Math.cos(th))) / 2);
          if (u < 1 && state.phase === 'alive') {
            if (!B.gas) {
              const k1 = (th / Math.PI) * 0.99;
              B.Fire.sweep(S.k || 0, k1, H.now(), S.d);
              S.k = k1;
            }
            H.hurt((0.42 * H.HEALTH * dt) / RUN);
            state.shake = Math.max(state.shake, 0.16 + 0.25 * u);
          }
          if (!B.gas && state.phase === 'alive' && S.t < RUN + 26) {
            const F = B.Fire;
            S.fd = (S.fd || 0) + dt;
            if (S.fd > 0.2) {
              const e = Math.exp(-S.fd / 2.6);
              S.fd = 0;
              for (let n = 0; n < F.f.length; n++)
                if (F.f[n] > 0) {
                  F.f[n] = F.f[n] < 0.03 ? 0 : F.f[n] * e * (0.9 + 0.1 * F.rnd[n]);
                  F.fuel[n] = Math.min(F.fuel[n], 0.05);
                }
              F.upload();
            }
          } // it does not stay to feed on the ground
          if (u >= 1 && !S.closed) {
            S.closed = true;
            if (!gone) H.close(S.d.clone().negate());
          }
          if (S.t > RUN + 6) {
            wall.visible = dome.visible = false;
            if (state.phase !== 'alive' || state.atmoK > 0.5) {
              sky = null;
              return false;
            }
            state.atmoK += dt * 0.004;
          }
        },
      });
    },
    /** and round and round it goes */
    spin(dir) {
      if (whirl || state.phase !== 'alive') return;
      const s = B.spinA || 0,
        W = (whirl = { t: 0, w: 0, a0: s, hit: false });
      api.spinning = true;
      items.push({
        update(dt) {
          if (whirl !== W) return false;
          W.t += dt;
          const t = W.t,
            gone = state.phase === 'gone';
          if (gone) {
            api.spinning = false;
            H.ground.uFlat.value = 0;
            FU.uAir.value *= Math.exp(-dt * 2);
            FU.uSea.value *= Math.exp(-dt);
            FU.uRock.value *= Math.exp(-dt * 0.35);
            FU.uT.value += dt;
            fling.visible = FU.uRock.value > 0.02;
            if (!fling.visible) {
              whirl = null;
              return false;
            }
            return;
          }
          W.w = 2.1 * Math.pow(sstep(0, 17, t), 1.25) + 0.12 * sstep(0, 1.5, t);
          const da = W.w * dt,
            f = (api.flat = sstep(3, 18, t));
          H.ground.uFlat.value = f;
          if (B.first) spun.earth += da;
          else B.spinA = (B.spinA || 0) + da;
          W.a = (W.a || 0) + da;
          orbit.yaw -= da;
          if (H.ship) H.ship(da, W.w);
          if (B.air) state.atmoK = Math.min(state.atmoK, 1 - 0.97 * sstep(2, 9, t));
          FU.uT.value += dt * (0.6 + 0.6 * f);
          FU.uA.value = W.a % 6.2831853;
          FU.uF.value = f;
          FU.uAir.value = B.air ? sstep(1.5, 4, t) * (1 - sstep(9, 13, t)) : 0;
          FU.uSea.value = B.first ? sstep(4, 8, t) * (1 - 0.6 * sstep(14, 18, t)) : 0;
          FU.uRock.value = sstep(6, 12, t);
          FU.uPx.value = H.px();
          fling.visible = true;
          state.shake = Math.max(state.shake, 0.05 + 0.3 * f);
          if (!W.hit && t > 4.5) {
            W.hit = true;
            H.die(dir);
          }
        },
      });
    },
    /** the pieces of a world that spun apart keep turning, and spread out into a disc */
    throwPieces(chunks) {
      if (!api.flat) return;
      for (const c of chunks) {
        const v = Math.max(60, c.v.length()),
          k = c.off.length();
        c.off.x *= 1.24;
        c.off.y *= 1.24;
        c.off.z *= 0.72;
        c.v.x *= 1.05;
        c.v.y *= 1.05;
        c.v.z *= 0.3;
        const s = (1.25 * v) / Math.max(k, 1);
        c.v.x -= c.off.y * s;
        c.v.y += c.off.x * s;
      }
      api.flat = 0;
    },
    clear() {
      if (B.first ? spun.earth : B.spinA) {
        orbit.yaw += (B.first ? spun.earth : B.spinA) % 6.283185307;
        if (B.first) spun.earth = 0;
        else B.spinA = 0;
      }
      sky = whirl = null;
      H.ground.uBurnt.value.set(0, 0, 0, 0);
      api.spinning = false;
      api.flat = 0;
      H.ground.uFlat.value = 0;
      for (const m of [wall, dome, fling]) if (m) m.visible = false;
      FU.uAir.value = FU.uSea.value = FU.uRock.value = 0;
    },
  };
  void rand;
  return api;
}
