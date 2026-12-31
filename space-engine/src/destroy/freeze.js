/* Freeze and shatter. A cold bolt lands, and frost runs from there round the whole world: seas set, fires go out, the
   sky thins, and the cold goes on down to the core. After that the world is as brittle as glass. The next real hit
   rings through it: white cracks race out from the spot, and it comes apart in clean, slow, glittering shards, with no
   fire at all.
   The look of the ice is in the ground's shader (terrain.js, uFrost) and in the pieces' (destroy.js). Here: how far it
   has got, and the glitter. One per world (destroy.js). */
import * as THREE from 'three';
import { R, MOBILE, V3, clamp, sstep, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';

export const events = { start() {}, frozen() {}, shatter() {} };
const RUN = 9; // seconds to run round the world

export function makeFreeze(H) {
  const { B, group, items, state, Fire } = H,
    U = H.ground;
  let F = null,
    glit = null;
  const GU = {
    uE: { value: B.eye },
    uS: { value: B.sun },
    uT: { value: 0 },
    uG: { value: 0 },
    uK: { value: 0 },
    uPx: { value: 1 },
    uD: { value: new V3(1, 0, 0) },
  };
  function build() {
    const n = MOBILE ? 9000 : 18000,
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
    glit = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
        uniforms: GU,
        vertexShader:
          LOG_PARS_V +
          `
attribute vec4 aS;
uniform vec3 uE, uS, uD;
uniform float uT, uG, uK, uPx;
varying vec4 vC;
varying float vF;
void main(){
  float h=aS.x*aS.x, v=0.030+0.26*h+0.10*max(dot(position,uD),0.0), r=0.35+0.66*sqrt(aS.y);
  vec3 P=position*${R}.0*(r+v*uG)+(aS.wzy-0.5)*${R}.0*0.022*uG;
  float d=dot(P,uS), dark=d<0.0 && uG<4.0 ? smoothstep(${(R * 0.9).toFixed(1)},${(R * 1.1).toFixed(1)},length(P-uS*d)) : 1.0;
      vec4 mv=modelViewMatrix*vec4(P-uE,1.0);
      float tw=pow(max(sin(uT*(1.6+5.0*aS.z)+aS.w*60.0),0.0),26.0); /* it turns, and for a moment catches the sun */
      vF=tw;
      vec3 tint=mix(vec3(0.55,0.75,1.0),vec3(1.0),aS.z);
      vC=vec4(tint*(0.10+5.0*tw)*(0.06+dark),uK*exp(-uG/38.0)*smoothstep(0.0,0.3,uG));
      gl_Position=vC.a>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
      gl_PointSize=clamp(uPx*${(R * 0.0055).toFixed(1)}*(0.4+aS.w)*length(modelViewMatrix[0].xyz)/max(-mv.z,1e-3)*(1.0+1.4*tw),1.5,12.0);` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `varying vec4 vC; varying float vF; void main(){ ` +
          LOG_F +
          `
 vec2 q=gl_PointCoord*2.0-1.0;
 float r=length(q);
 if(r>1.0) discard;
 float s=exp(-r*r*5.0)+vF*0.8*(exp(-abs(q.x)*14.0)*(1.0-abs(q.y))+exp(-abs(q.y)*14.0)*(1.0-abs(q.x)));
 gl_FragColor=vec4(vC.rgb*s*vC.a,1.0);
 }`,
      }),
    );
    glit.frustumCulled = false;
    glit.visible = false;
    glit.renderOrder = 6;
    group.add(glit);
  }
  const api = {
    get part() {
      if (!glit) build();
      return glit;
    },
    get on() {
      return !!F;
    }, // * frozen right through
    get brittle() {
      return !!F && F.t > RUN && state.phase === 'alive';
    },
    start(dir) {
      if (F || state.phase !== 'alive') return;
      const S = (F = { d: dir.clone(), t: 0, hp: 0.1, atmo: state.atmoK, told: false });
      U.uFrost.value.set(dir.x, dir.y, dir.z, 0.001);
      events.start(B);
      items.push({
        update(dt) {
          if (F !== S) return false;
          S.t += dt;
          const u = clamp(S.t / RUN, 0, 1),
            a = 0.04 + (Math.PI + 0.7) * (0.25 * u + 0.75 * u * u * (1.5 - 0.5 * u));
          U.uFrost.value.w = a;
          if (state.phase === 'gone') return false;
          state.atmoK = Math.min(state.atmoK, S.atmo * (1 - 0.72 * sstep(0.2, 1, u)));
          S.q = (S.q || 0) + dt;
          if (S.q > 0.25 && Fire.any !== false) {
            S.q = 0;
            Fire.quench(S.d, Math.min(3.2, a * 0.95), 0.35);
          }
          if (u < 1) state.shake = Math.max(state.shake, 0.05 + 0.07 * u);
          if (u >= 1 && !S.told) {
            S.told = true;
            H.set();
            events.frozen(B);
          }
        },
      });
    },
    /** something struck it. True: that broke it */
    hit(dir, amount) {
      if (!api.brittle) return false;
      F.hp -= amount;
      if (F.hp > 0) return false;
      GU.uD.value.copy(dir);
      U.uShat.value.set(dir.x, dir.y, dir.z, 0.001);
      events.shatter(B);
      H.shatter(dir);
      return true;
    },
    /** while the cracks run: t seconds since the hit */
    ring(t) {
      U.uShat.value.w = 0.02 + 2.6 * t;
    },
    /** the shards, g seconds after */
    after(t, g, px) {
      if (!glit) build();
      GU.uT.value = t % 900;
      GU.uG.value = g;
      GU.uK.value = 0.9;
      GU.uPx.value = px;
      glit.visible = g < 110;
    },
    clear() {
      F = null;
      U.uFrost.value.w = 0;
      U.uShat.value.w = 0;
      if (glit) glit.visible = false;
    },
  };
  return api;
}
