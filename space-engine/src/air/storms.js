/* Weather on the other worlds.
     Mars    three great dust storms wander round the planet: tan clouds from orbit, and inside one the sun goes dim,
             the sky turns brown, sand streams past and the ship is thrown about. Dust devils stalk the plains near
             you.
     Venus   lightning in the cloud lid: the ceiling flares, bolts run through it, the ground lights up and the thunder
             follows. Seen from space the night side flickers.
     Giants  the same flicker deep in their clouds. */
import * as THREE from 'three';
import { MOBILE, V3, eye, state, rand, clamp, sstep, llToDir, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, LATE, V4 } from '../engine/world.js';
import { noiseTex } from '../destroy/billow.js';
import { Lamp } from './skyfall.js';

export const U = {
  uSto: { value: [V4(), V4(), V4()] },
  uBolt: { value: [V4(), V4()] },
}; // storms: direction, size (radians). flashes: direction, strength

export const STORM_GLSL = `uniform vec4 uSto[3];
// how deep in dust a spot is. n: unit direction
float stormAt(vec3 n, float rag){
  float s=0.0;
  for(int i=0;i<3;i++){
    float d=length(n-uSto[i].xyz)/uSto[i].w;
    s=max(s,1.0-smoothstep(0.45,1.0,d+rag));
  }
  return s;
}
`;

export const BOLT_GLSL = `uniform vec4 uBolt[2];\n`;

const home = [
    [-15, -96, 0.27],
    [34, 40, 0.34],
    [-42, 150, 0.3],
  ].map(([la, lo, r], i) => ({ d: llToDir(la, lo), r, i })),
  n = new V3(),
  a = new V3(),
  b = new V3(),
  p = new V3();

export const group = new THREE.Group();
export const now = { dust: 0, wind: 0 };
export const events = { thunder: null };

const PRE = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

/* sand streaming past: an endless field round the camera, as in ringrocks.js */
const NS = MOBILE ? 900 : 1700,
  BOX = 0.42,
  sg = new THREE.InstancedBufferGeometry();
sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
sg.setIndex([0, 1, 2, 0, 2, 3]);

sg.setAttribute(
  'aS',
  new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: NS * 4 }, () => Math.random()),
    4,
  ),
);

sg.instanceCount = NS;

const sand = new THREE.Mesh(
  sg,
  new THREE.ShaderMaterial({
    ...PRE,
    side: THREE.DoubleSide,
    uniforms: { ...LATE.U, uE: { value: new V3() }, uW: { value: new V3(1, 0, 0) }, uK: { value: 0 }, uDay: { value: 1 } },
    vertexShader:
      LOG_PARS_V +
      `
attribute vec4 aS;
uniform vec3 uE, uW;
uniform float uK;
varying vec2 vC;
varying float vA;
void main(){
  vec3 c=(fract(aS.xyz-uE+0.5)-0.5)*${BOX.toFixed(2)};
  float d=length(c);
  vec3 s=normalize(cross(uW,c));
  float big=step(0.95,aS.w), l=mix(0.008+0.02*aS.w,0.10,big), w=max(mix(0.0003,0.034,big),d*0.0022);
  vec3 q=c+uW*position.x*l+s*position.y*w;
  vC=position.xy;
  vA=mix(0.95,0.42,big)*step(fract(aS.w*7.7)*0.9,uK)*(1.0-smoothstep(0.13,0.21,d))*smoothstep(0.004,0.03,d)*uK;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uDay; varying vec2 vC; varying float vA; void main(){ ` +
      LOG_F +
      `
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float a=(1.0-vC.x*vC.x)*(1.0-vC.y*vC.y)*vA;
 if(a<0.004) discard;
 gl_FragColor=vec4(vec3(1.02,0.68,0.42)*(uDay*0.8+0.02)*a,a);
 }`,
  }),
);

sand.frustumCulled = false;
sand.renderOrder = 6;
group.add(sand);
/* dust devils */
const dg = new THREE.CylinderGeometry(1, 1, 1, 28, 24, true);
dg.translate(0, 0.5, 0);

const devils = Array.from({ length: MOBILE ? 4 : 6 }, () => {
  const m = new THREE.Mesh(
    dg,
    new THREE.ShaderMaterial({
      ...PRE,
      side: THREE.DoubleSide,
      uniforms: {
        ...LATE.U,
        tN: { value: null },
        uT: { value: 0 },
        uK: { value: 0 },
        uSeed: { value: Math.random() * 9 },
        uDay: { value: 1 },
        uH: { value: 1 },
        uR: { value: 0.1 },
      },
      vertexShader:
        LOG_PARS_V +
        `
uniform float uT, uSeed, uH, uR;
varying vec2 vU;
varying float vF;
void main(){
  vU=uv;
  float h=position.y, w=uR*(0.16+0.30*h+0.75*h*h*h+0.55*exp(-h*26.0));
  vec3 q=vec3(position.x*w,h*uH,position.z*w);
  q.xz+=uR*vec2(sin(h*5.0+uT*0.7+uSeed),cos(h*4.0-uT*0.6+uSeed*2.0))*h*0.9;
  vec4 mv=modelViewMatrix*vec4(q,1.0);
  vec3 nn=normalize(normalMatrix*vec3(position.x,0.0,position.z));
  vF=abs(dot(nn,normalize(-mv.xyz)));
  gl_Position=projectionMatrix*mv;` +
        LOG_V +
        `}`,
      fragmentShader:
        LOG_PARS_F +
        `
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP;
uniform sampler2D tN;
uniform float uT, uK, uSeed, uDay;
varying vec2 vU;
varying float vF;
void main(){` +
        LOG_F +
        `
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float h=vU.y;
 vec2 q=vec2(vU.x*2.0+uT*0.55+h*0.8,h*2.2-uT*0.22+uSeed);
 float n=texture2D(tN,q).r*0.6+texture2D(tN,vec2(vU.x*5.0+uT*1.1,h*5.0-uT*0.4)).g*0.4;
 float a=smoothstep(0.30,0.72,n+0.16*(1.0-h))*smoothstep(0.0,0.75,vF)*(1.0-smoothstep(0.55,1.0,h))*uK*0.92;
 if(a<0.004) discard;
 gl_FragColor=vec4(vec3(0.66,0.40,0.23)*(uDay*(0.55+0.55*n)+0.02)*a,a);
 }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  m.visible = false;
  group.add(m);
  return { m, on: false, d: new V3(), t: 0, life: 1, h: 1, r: 0.1, v: new V3() };
});

/* a bolt: a jagged ribbon with a fork, remade for each flash */
const BN = 40,
  bp = new Float32Array(BN * 2 * 3),
  bg = new THREE.BufferGeometry();
bg.setAttribute('position', new THREE.BufferAttribute(bp, 3).setUsage(THREE.DynamicDrawUsage));

{
  const s = new Float32Array(BN * 2),
    ix = [];
  for (let i = 0; i < BN * 2; i++) s[i] = i & 1 ? 1 : -1;
  for (let i = 0; i < BN - 1; i++) if (i !== 25) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  bg.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  bg.setIndex(ix);
}

const bolt = new THREE.Mesh(
  bg,
  new THREE.ShaderMaterial({
    ...PRE,
    side: THREE.DoubleSide,
    uniforms: { ...LATE.U, uK: { value: 0 } },
    vertexShader:
      LOG_PARS_V +
      `attribute float aS; varying float vS; void main(){ vS=aS; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); ` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uK; varying float vS; void main(){ ` +
      LOG_F +
      `
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float x=abs(vS);
 gl_FragColor=vec4((vec3(1.0,0.93,1.0)*exp(-x*x*60.0)*9.0+vec3(0.75,0.50,1.0)*exp(-x*3.2)*(1.0-x)*1.5)*uK,0.0);
 }`,
  }),
);

bolt.frustumCulled = false;
bolt.visible = false;
bolt.renderOrder = 7;
group.add(bolt);
const path = Array.from({ length: BN }, () => new V3());
let next = 1.5,
  flash = null,
  slot = 0;

function strike(w, alt, S) {
  const up = n.copy(eye).sub(w.C).normalize().clone(),
    low = w.air.shell && alt < w.air.shell.h * w.s;
  const f = (flash = { w, t: 0, k: rand(0.6, 1.2), at: new V3(), bolt: false, flick: rand(18, 34) });
  if (low) {
    const far = rand(50, 120);
    a.randomDirection().cross(up).normalize();
    if (S && Math.random() < 0.7) {
      b.copy(S.f).addScaledVector(up, -S.f.dot(up));
      if (b.lengthSq() > 0.02) a.copy(b.normalize()).applyAxisAngle(up, rand(-0.2, 0.2));
    }
    f.at
      .copy(up)
      .multiplyScalar(w.R + rand(24, 34))
      .addScaledVector(a, far);
    f.bolt = true;
    const down = Math.random() < 0.8,
      dir = down
        ? b.copy(up).negate().addScaledVector(p.randomDirection(), 0.35).normalize()
        : b.crossVectors(up, a).addScaledVector(p.randomDirection(), 0.3).normalize(),
      len = down ? 30 : rand(18, 40);
    for (let i = 0; i < BN; i++) {
      if (i === 26) {
        path[i].copy(path[11]);
        dir.addScaledVector(p.randomDirection(), 0.7).normalize();
        continue;
      }
      if (!i) {
        path[0].copy(f.at);
        continue;
      }
      path[i]
        .copy(path[i - 1])
        .addScaledVector(dir, (len / 26) * rand(0.6, 1.4))
        .addScaledVector(p.randomDirection(), (len / 26) * 0.75);
    }
    f.far = far;
    f.dir = f.at.clone().normalize();
    f.at.add(w.C);
  } else {
    f.dir = up.addScaledVector(a.randomDirection(), 0.85).normalize().clone();
    f.far = 1e9;
  }
  f.slot = slot = 1 - slot;
}

/** w: the world you are at. fly: in flight view. Returns nothing; now.dust and now.wind say how it is where you are */
export function update(dt, w, S, fly) {
  for (const s of home) {
    n.copy(s.d).applyAxisAngle(a.set(0, 0, 1), Math.sin(state.t * 0.006 + s.i * 2) * 0.1);
    U.uSto.value[s.i].set(n.x, n.y, n.z, s.r * (1 + 0.08 * Math.sin(state.t * 0.05 + s.i)));
  }
  const mars = w.name === 'mars' && w.state.phase === 'alive',
    alt = Math.max(0, w.eye.length() - 6371) * w.s;
  let want = 0;
  if (mars && w.awake) {
    n.copy(w.eye).normalize();
    for (const q of U.uSto.value) want = Math.max(want, 1 - sstep(0.45, 1.0, Math.hypot(n.x - q.x, n.y - q.y, n.z - q.z) / q.w));
    want *= 1 - sstep(16, 46, alt);
  }
  now.dust = want;
  now.wind += (want - now.wind) * Math.min(1, dt * 1.5);
  const day = clamp(n.copy(w.eye).normalize().dot(w.sun) * 3 + 0.2, 0, 1);
  sand.visible = now.wind > 0.02 && fly;
  if (sand.visible) {
    sand.quaternion.copy(w.Q);
    const u = n.copy(w.eye).normalize(),
      W = sand.material.uniforms;
    W.uW.value
      .set(-u.y, u.x, 0)
      .normalize()
      .addScaledVector(u, 0.12 * Math.sin(state.t * 0.9))
      .normalize();
    W.uK.value = now.wind;
    W.uDay.value = day * (1 - 0.5 * now.wind);
    drift.addScaledVector(W.uW.value, dt * 0.19);
    for (const c of ['x', 'y', 'z']) {
      const v = (w.eye[c] * w.s - drift[c]) / BOX;
      W.uE.value[c] = v - Math.floor(v);
    }
    if (S && !S.landed) state.shake = Math.max(state.shake, 0.16 * now.wind);
  }
  // dust devils: only on fair ground, by day, near you
  const fair = mars && fly && alt < 14 && day > 0.25 && now.wind < 0.4;
  for (const D of devils) {
    if (!D.on) {
      if (!fair) continue;
      D.on = true;
      D.t = 0;
      D.life = rand(35, 80);
      D.h = rand(0.7, 3.2);
      D.r = D.h * rand(0.1, 0.17);
      const u = n.copy(w.eye).normalize();
      a.randomDirection().cross(u).normalize();
      if (S && Math.random() < 0.65) {
        w.inw(S.f, b);
        f_.copy(b);
        b.addScaledVector(u, -f_.dot(u));
        if (b.lengthSq() > 0.01) a.copy(b.normalize()).applyAxisAngle(u, rand(-0.6, 0.6));
      }
      D.d.copy(u).multiplyScalar(w.R).addScaledVector(a, rand(2.5, 11)).normalize();
      D.v.randomDirection().cross(u).normalize().multiplyScalar(rand(0.006, 0.022));
    }
    D.t += dt;
    D.d.multiplyScalar(w.R).addScaledVector(D.v, dt).normalize();
    w.outw(D.d, p)
      .multiplyScalar(w.R + w.groundAt(D.d))
      .add(w.C)
      .sub(eye);
    const l = p.length(),
      k = Math.min(1, D.t / 6) * clamp((D.life - D.t) / 8, 0, 1);
    if (D.t > D.life || l > 24 || !mars) {
      D.on = false;
      D.m.visible = false;
      continue;
    }
    D.m.visible = fly;
    D.m.position.copy(p);
    D.m.quaternion.setFromUnitVectors(a.set(0, 1, 0), w.outw(D.d, b));
    const V = D.m.material.uniforms;
    V.tN.value = noiseTex();
    V.uT.value = state.t % 900;
    V.uK.value = k;
    V.uDay.value = day;
    V.uH.value = D.h;
    V.uR.value = D.r;
    if (S && l < D.r * 3 + 0.25 && !S.landed) {
      const f = (1 - l / (D.r * 3 + 0.25)) * k;
      state.shake = Math.max(state.shake, 0.7 * f);
      now.wind = Math.max(now.wind, 0.7 * f);
    }
  }
  // lightning
  U.uBolt.value.forEach(v => {
    v.w *= Math.exp(-dt * 9);
  });
  bolt.visible = false;
  if ((w.name === 'venus' || (w.gas && !w.star && !w.far)) && w.awake && w.state.phase === 'alive') {
    next -= dt;
    if (next < 0 && !flash) {
      next = w.gas ? rand(0.5, 2.5) : alt < 60 ? rand(1.5, 6) : rand(0.3, 1.6);
      strike(w, alt, S);
    }
  } else flash = null;
  if (flash) {
    const f = flash;
    f.t += dt;
    const k = f.k * Math.exp(-f.t * 5) * (0.55 + 0.45 * Math.sin(f.t * f.flick * 6.28));
    w.inw(f.dir, b);
    U.uBolt.value[f.slot].set(b.x, b.y, b.z, Math.max(0, k));
    if (f.bolt && fly) {
      bolt.visible = k > 0.03;
      if (bolt.visible) {
        bolt.material.uniforms.uK.value = k * 1.3;
        for (let i = 0; i < BN; i++) {
          a.copy(path[i]).add(f.w.C).sub(eye);
          b.copy(path[Math.min(BN - 1, i + 1)])
            .sub(path[Math.max(0, i - 1)])
            .cross(a)
            .normalize()
            .multiplyScalar(Math.max(0.16, a.length() * 0.0085) * (i > 25 ? 0.6 : 1));
          bp.set([a.x - b.x, a.y - b.y, a.z - b.z, a.x + b.x, a.y + b.y, a.z + b.z], i * 6);
        }
        bg.attributes.position.needsUpdate = true;
      }
      Lamp.sky(f.at, 900 * Math.max(0, k), 16, [0.85, 0.75, 1.0]);
    }
    if (!f.told) {
      f.told = true;
      if (f.bolt && events.thunder) events.thunder(f.far);
    }
    if (f.t > 0.9) flash = null;
  }
}

group.traverse(o => {
  if (o.isMesh) o.layers.set(LATE.LAYER);
}); // drawn after the air, or it would be painted over them (post.js)
const drift = new V3(),
  f_ = new V3();
