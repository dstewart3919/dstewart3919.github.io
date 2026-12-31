/* Peeling a giant. Each shot blows one whole layer of it off into space: the cloud tops, the deep decks below them,
   the dark hydrogen, the ocean of liquid metal, until only the core is left, small and white-hot. The world really is
   smaller each time (its scale changes, so the ship, the air, weapons and the way down all agree), and what comes off
   is the very surface you were looking at: torn open where it was hit, the hole runs round to the far side while the
   rest is thrown outwards.
   What each layer looks like is in the ground's shader (terrain.js, uPeel). One per giant (destroy.js). */
import * as THREE from 'three';
import { R, MOBILE, V3, clamp, sstep, rand, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { SIZE, NAMES } from '../ship/depths.js';

export const events = { layer() {} };
const AIR = [1, 0.95, 0.75, 0.35, 0.1],
  RUN = 5.2;

export function makePeel(H) {
  const { B, group, items, state, orbit, Earth, Ship, Billow, Embers } = H;
  let shell = null,
    L = 0,
    on = null;
  const own = {
      uPeel: { value: 0 },
      uFr: { value: new THREE.Vector4(1, 0, 0, 0) },
      uGo: { value: 0 },
      uGrown: { value: 1 },
      uGsN: { value: 0 },
      uOff: { value: new V3() },
    },
    a = new V3(),
    b = new V3(),
    v = new V3();
  function build() {
    const W = MOBILE ? 128 : 192,
      N = W / 2,
      P = [],
      T = [],
      I = [];
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= W; i++) {
        const u = i / W,
          la = (j / N - 0.5) * Math.PI,
          lo = (u - 0.5) * 6.283185307;
        P.push(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la));
        T.push(u, j / N);
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < W; i++) {
        const p = j * (W + 1) + i,
          q = p + W + 1;
        I.push(p, p + 1, q, q, p + 1, q + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    g.setIndex(I);
    shell = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...Earth.U, ...own },
        vertexShader:
          LOG_PARS_V +
          `
uniform vec4 uFr;
uniform float uGo;
varying vec2 vUv;
varying vec3 vU, vV;
varying float vA;
void main(){
  vUv=uv;
  vU=position;
  float d=acos(clamp(dot(position,uFr.xyz),-1.0,1.0)), a=uFr.w-d;
  vA=a;
  float up_=max(a+0.25,0.0);
  float e=uGo*0.10+0.55*up_*up_+0.10*up_;
  vec3 away=normalize(position-uFr.xyz*0.75*exp(-d*1.5));
  vec3 p=position*(1.0+e)+(away-position)*up_*0.35;
  vec4 w=modelMatrix*vec4(p*${R}.0,1.0);
  vV=(cameraPosition-w.xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*w;` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          Earth.GROUND_GLSL +
          `
uniform vec4 uFr;
uniform float uGo;
varying vec2 vUv;
varying vec3 vU, vV;
varying float vA;
void main(){
  vec3 up=normalize(vU);
  vec3 e1=normalize(cross(uFr.xyz,abs(uFr.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), e2=cross(uFr.xyz,e1);
  float an=atan(dot(up,e2),dot(up,e1)), d=acos(clamp(dot(up,uFr.xyz),-1.0,1.0));
        vec3 q=vec3(cos(an),sin(an),0.0)*3.2+vec3(0.0,0.0,d*1.6);
        float str=vno(q*1.7+uGo)*0.45+vno(q*5.1)*0.28+vno(up*31.0)*0.17+vno(up*94.0)*0.10;
        float k=vA*0.95+0.10;
        float cut=str-k*0.62-0.06;
        if(cut<0.0) discard;   // it tears along lines that run away from the hit
        ` +
          LOG_F +
          `
 vec3 V=normalize(vV);
 vec3 c=shadeGround(vUv,up*(dot(up,V)<0.0 ? 1.0 : 1.0),up,up*${R}.0,0.0,16000.0,V,0.0,0.0);
 if(dot(up,V)<0.0) c*=vec3(0.42,0.30,0.24);
 float ed=smoothstep(0.075,0.0,cut)*smoothstep(-0.05,0.15,vA);
 c=mix(c,c*0.35,ed*0.6);
 emit(c,mix(vec3(1.5,0.30,0.04),vec3(3.0,1.5,0.5),ed*ed)*ed*ed*1.1*exp(-uGo*0.22));
 gl_FragColor=vec4(c*exp(-max(uGo-3.5,0.0)*0.35),1.0+gEm);
 }`,
      }),
    );
    shell.frustumCulled = false;
    shell.visible = false;
    group.add(shell);
  }
  /** make the world the size of its layer l. k: how much of the change (always all of it) */
  function size(l) {
    const was = B.s;
    B.s = B.s0 * SIZE[l];
    B.R = R * B.s;
    orbit.dist *= was / B.s;
    B.airK = AIR[l];
    Earth.U.uPeel.value = l;
    B.peeled = l;
    if (B.Gas) B.Gas.clear();
    B.Waves.clear();
    return was / B.s;
  }
  const api = {
    get part() {
      if (!shell) build();
      return shell;
    },
    get layer() {
      return L;
    },
    get busy() {
      return !!on;
    },
    /** true: it took a layer. False: there is nothing left to take but the core itself */
    hit(dir) {
      if (on || state.phase !== 'alive') return true;
      if (L >= 4) return false;
      if (!shell) build();
      const S = (on = { t: 0, d: dir.clone(), n: 0 });
      own.uPeel.value = L;
      const low = Ship.at === B && Ship.alt < B.R * 0.02,
        grown = size(++L);
      if (low) {
        Ship.landed = false;
      }
      own.uFr.value.set(dir.x, dir.y, dir.z, 0);
      own.uGo.value = 0;
      shell.visible = true;
      B.Waves.pulse(a.copy(dir).multiplyScalar(R * grown), 1.35);
      state.shake = Math.max(state.shake, 1.3);
      events.layer(B, L, NAMES[L]);
      H.hurt(L);
      items.push({
        update(dt) {
          if (on !== S) return false;
          S.t += dt;
          const t = S.t,
            u = t / RUN,
            f = 0.12 + 3.3 * (0.3 * u + 0.7 * u * u);
          own.uFr.value.w = f;
          own.uGo.value = t;
          shell.position.copy(B.eye).negate();
          shell.scale.setScalar(grown);
          if (state.phase === 'gone') {
            shell.visible = false;
            on = null;
            return false;
          }
          state.shake = Math.max(state.shake, 0.5 * Math.exp(-t / 3));
          // the camera closes in on what is left
          if (t > 4.5 && B.watched && orbit.dist > R * 3.5) orbit.dist += (R * 3.5 - orbit.dist) * (1 - Math.exp(-dt * 0.55));
          if (u < 1.05) {
            S.n += dt * (MOBILE ? 26 : 48);
            while (S.n >= 1) {
              S.n -= 1;
              const an = clamp(f - rand(0.0, 0.22), 0.02, 3.1);
              a.set(dir.y, -dir.x, 0.13)
                .cross(dir)
                .normalize()
                .applyAxisAngle(dir, Math.random() * 6.2832);
              b.crossVectors(dir, a).normalize();
              v.copy(dir).applyAxisAngle(b, an);
              const out = grown * (1.02 + 0.1 * Math.random());
              Billow.add(
                a.copy(v).multiplyScalar(R * out),
                b.copy(v).multiplyScalar(rand(500, 1500)).addScaledVector(dir, -350),
                R * 0.05 * grown,
                R * rand(0.09, 0.2) * grown,
                rand(1.6, 3.4),
                rand(0.55, 1.05),
                Math.random() < 0.4 ? 1.8 : 0,
                1.0,
              );
              if (Math.random() < 0.5) Embers.add(a, b.copy(v).multiplyScalar(rand(400, 1900)), rand(60, 150), rand(1.6, 4));
            }
          }
          if (t > 9.5) {
            shell.visible = false;
            on = null;
            return false;
          }
        },
      });
      return true;
    },
    clear() {
      on = null;
      if (shell) shell.visible = false;
      if (L) {
        L = 0;
        size(0);
        orbit.dist = Math.max(orbit.dist, R * 2.8);
      }
    },
  };
  void sstep;
  return api;
}
