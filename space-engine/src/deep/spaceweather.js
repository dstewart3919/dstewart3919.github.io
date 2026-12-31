/* Weather between the worlds.
     Solar wind     thin streaks blowing straight away from the sun, thicker the nearer you are to it, in gusts. A
                    world's magnetic field keeps it out.
     Radiation belts   what those fields catch: glowing shells round Jupiter (by far the strongest), the Earth, Saturn,
                       Uranus and Neptune, each leaning with its magnet.
                    Inside one the counter ticks, the picture is speckled by particles going through it, and sparks
                    crawl over the hull.
     Micrometeors   now and then, and more often in the asteroid belt or behind the comet, a shower of grains: they
                    flash off the hull. */
import * as THREE from 'three';
import {
  MOBILE,
  V3,
  eye,
  state,
  sunDir,
  SUN_AT,
  AU,
  rand,
  clamp,
  sstep,
  GLOW,
  LOG_PARS_V,
  LOG_V,
  LOG_PARS_F,
  LOG_F,
} from '../engine/world.js';
import { JUPITER, EARTH, SATURN, URANUS, NEPTUNE, Sys, hereabouts } from '../worlds/worlds.js';
import { noiseTex } from '../destroy/billow.js';

export const group = new THREE.Group(),
  hull = new THREE.Group(); // hull: drawn with the ship
export const now = { gale: 0, /* a storm from the sun is going by (skyglow.js) */ wind: 0, rad: 0, hail: 0, note: '' };
export const events = { tick: null, ping: null, tip: null };
const add = { transparent: true, depthWrite: false, ...GLOW };
/* ----- the wind ----- */
const N = MOBILE ? 420 : 800,
  BOX = 3.2,
  g = new THREE.InstancedBufferGeometry();
g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
g.setIndex([0, 1, 2, 0, 2, 3]);

g.setAttribute(
  'aS',
  new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: N * 4 }, () => Math.random()),
    4,
  ),
);

g.instanceCount = N;

const wind = new THREE.Mesh(
  g,
  new THREE.ShaderMaterial({
    ...add,
    side: THREE.DoubleSide,
    uniforms: { uE: { value: new V3() }, uW: { value: new V3(1, 0, 0) }, uK: { value: 0 }, uPx: { value: 0.001 } },
    vertexShader:
      LOG_PARS_V +
      `
attribute vec4 aS;
uniform vec3 uE, uW;
uniform float uK, uPx;
varying vec2 vC;
varying float vA;
void main(){
  vec3 c=(fract(aS.xyz-uE+0.5)-0.5)*${BOX.toFixed(2)};
  float d=length(c);
  vec3 s=normalize(cross(uW,c));
  float l=0.05+0.16*aS.w*aS.w, w=max(0.00035,d*uPx*0.8);
  vC=position.xy;
  vA=step(fract(aS.w*7.7),0.25+0.75*uK)*(1.0-smoothstep(${(BOX * 0.3).toFixed(2)},${(BOX * 0.48).toFixed(2)},d))*smoothstep(0.10,0.35,d)*uK*(0.4+0.6*aS.w);
  gl_Position=projectionMatrix*viewMatrix*vec4(c+uW*position.x*l+s*position.y*w,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `varying vec2 vC; varying float vA; void main(){ ` +
      LOG_F +
      `
 float t=vC.x*0.5+0.5;
 float a=(1.0-vC.y*vC.y)*t*t*(1.0-smoothstep(0.92,1.0,t))*vA;
 if(a<0.003) discard;
 gl_FragColor=vec4(mix(vec3(1.0,0.55,0.25),vec3(1.0,0.92,0.78),t)*a*0.85,1.0);
 }`,
  }),
);

wind.frustumCulled = false;
wind.renderOrder = 6;
wind.visible = false;
group.add(wind);

/* ----- the belts: shells where r = L sin2 of the angle from the magnet's axis ----- */
const BELTS = [
  {
    w: JUPITER,
    tilt: 0.17,
    k: 1.0,
    L: [
      [1.75, 0.9, [1.0, 0.34, 0.42]],
      [2.7, 0.75, [0.86, 0.3, 0.75]],
      [4.2, 0.5, [0.52, 0.32, 1.0]],
      [6.2, 0.3, [0.3, 0.42, 1.0]],
    ],
    in_: 1.25,
    out: 7,
  },
  {
    w: EARTH,
    tilt: 0.19,
    k: 0.22,
    L: [
      [1.6, 0.8, [1.0, 0.62, 0.28]],
      [2.0, 0.4, [1.0, 0.48, 0.3]],
      [4.3, 0.55, [0.35, 0.72, 1.0]],
      [5.4, 0.4, [0.34, 0.48, 1.0]],
    ],
    in_: 1.3,
    out: 6.6,
  },
  {
    w: SATURN,
    tilt: 0.01,
    k: 0.3,
    L: [
      [2.9, 0.6, [0.55, 0.62, 1.0]],
      [4.6, 0.45, [0.42, 0.45, 1.0]],
    ],
    in_: 2.4,
    out: 5.6,
  },
  {
    w: URANUS,
    tilt: 1.02,
    k: 0.28,
    L: [
      [2.4, 0.6, [0.35, 0.95, 0.95]],
      [4.0, 0.4, [0.35, 0.6, 1.0]],
    ],
    in_: 1.5,
    out: 5,
  },
  {
    w: NEPTUNE,
    tilt: 0.82,
    k: 0.28,
    L: [
      [2.4, 0.6, [0.45, 0.5, 1.0]],
      [4.0, 0.4, [0.62, 0.4, 1.0]],
    ],
    in_: 1.5,
    out: 5,
  },
];

const SHELL = new THREE.PlaneGeometry(1, 1, 72, 34); // u: round, v: from pole to pole
const mats = [];

for (const b of BELTS) {
  b.g = new THREE.Group();
  b.lean = new THREE.Quaternion().setFromAxisAngle(new V3(Math.cos(1), Math.sin(1), 0), b.tilt);
  b.leanI = b.lean.clone().invert();
  for (const [L, k, col] of b.L) {
    const m = new THREE.Mesh(
      SHELL,
      new THREE.ShaderMaterial({
        ...add,
        side: THREE.DoubleSide,
        uniforms: {
          tN: { value: null },
          uL: { value: L * b.w.R },
          uR: { value: b.w.R },
          uK: { value: 0 },
          uT: { value: 0 },
          uC: { value: new V3(...col) },
          uB: { value: k },
        },
        vertexShader:
          LOG_PARS_V +
          `
uniform float uL, uR;
varying vec3 vN, vV;
varying vec2 vU;
varying float vR;
void main(){
  float lim=asin(sqrt(min(0.999,uR*1.02/uL))), th=lim+(3.14159265-2.0*lim)*(position.y+0.5), a=(position.x+0.5)*6.2831853, st=sin(th), ct=cos(th), r=uL*st*st;
  vec3 e=vec3(cos(a),sin(a),0.0), p=e*(r*st)+vec3(0.0,0.0,r*ct);
  vec2 t=vec2(3.0*st*st*ct,2.0*st*ct*ct-st*st*st);
  vec3 n=normalize(e*(-t.y)+vec3(0.0,0.0,t.x));
  vU=vec2(a,th);
  vR=r/uR;
  vec4 w=modelMatrix*vec4(p,1.0);
  vN=mat3(modelMatrix)*n;
  vV=-w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;` +
          LOG_V +
          `}`,
        fragmentShader:
          LOG_PARS_F +
          `uniform sampler2D tN; uniform vec3 uC; uniform float uK, uT, uB, uR; varying vec3 vN, vV; varying vec2 vU; varying float vR; void main(){ ` +
          LOG_F +
          `
 vec3 v=normalize(vV);
 float f=1.0-abs(dot(normalize(vN),v));
 float lat=abs(vU.y-1.5708);
 float a1=vU.x/6.2831853, n=texture2D(tN,vec2(a1*3.0+uT*0.010,vU.y*0.10)).r, n2=texture2D(tN,vec2(a1*11.0-uT*0.021,vU.y*0.22+n*0.2)).g, line=pow(0.5+0.5*sin(vU.x*46.0+n*9.0),6.0);
 float a=(0.05+0.95*pow(f,2.6))*(0.30+0.85*n*n2*2.0)*exp(-lat*lat*2.2)*(1.0+0.55*line*(1.0-f))*uB*uK;
 a*=smoothstep(0.0,0.20,1.0-f)*smoothstep(0.02,0.25,length(vV)/uR)*smoothstep(1.02,1.25,vR);
 gl_FragColor=vec4(uC*a,1.0);
 }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    b.g.add(m);
    mats.push(m.material);
  }
  b.g.visible = false;
  group.add(b.g);
}

/* ----- sparks off the hull ----- */
const NS = MOBILE ? 90 : 160,
  S = Array.from({ length: NS }, () => ({ on: false, p: new V3(), v: new V3(), t: 0, life: 1, c: 0 })),
  sg = new THREE.BufferGeometry(),
  sP = new Float32Array(NS * 12),
  sC = new Float32Array(NS * 16);

sg.setAttribute('position', new THREE.BufferAttribute(sP, 3).setUsage(THREE.DynamicDrawUsage));
sg.setAttribute('aC', new THREE.BufferAttribute(sC, 4).setUsage(THREE.DynamicDrawUsage));

{
  const ix = [];
  for (let i = 0; i < NS; i++) {
    const o = i * 4;
    ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }
  sg.setIndex(ix);
}

const sparks = new THREE.Mesh(
  sg,
  new THREE.ShaderMaterial({
    ...add,
    side: THREE.DoubleSide,
    vertexShader:
      LOG_PARS_V +
      `attribute vec4 aC; varying vec4 vC; void main(){ vC=aC; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
      LOG_V +
      `}`,
    fragmentShader: LOG_PARS_F + `varying vec4 vC; void main(){ ` + LOG_F + ` float x=1.0-vC.a*vC.a; gl_FragColor=vec4(vC.rgb*x,1.0); }`,
  }),
);

sparks.frustumCulled = false;
sparks.visible = false;
hull.add(sparks);
let nextS = 0;
/* grains going by */
const NG = MOBILE ? 60 : 120,
  gr = new THREE.InstancedBufferGeometry();
gr.setAttribute('position', g.attributes.position);
gr.setIndex(g.index);

gr.setAttribute(
  'aS',
  new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: NG * 4 }, () => Math.random()),
    4,
  ),
);

gr.instanceCount = NG;
const grains = new THREE.Mesh(gr, wind.material.clone());
grains.material.uniforms = { uE: { value: new V3() }, uW: { value: new V3() }, uK: { value: 0 }, uPx: { value: 0.001 } };
grains.frustumCulled = false;
grains.visible = false;
grains.renderOrder = 6;
group.add(grains);
/* what the particles do to the camera itself: specks and short tracks, gone in a frame */
const NF = 40,
  fp = new Float32Array(NF * 3),
  fg = new THREE.BufferGeometry();
fg.setAttribute('position', new THREE.BufferAttribute(fp, 3).setUsage(THREE.DynamicDrawUsage));

const specks = new THREE.Points(
  fg,
  new THREE.ShaderMaterial({
    ...add,
    depthTest: false,
    uniforms: { uS: { value: 2 } },
    vertexShader: `uniform float uS; void main(){ gl_Position=vec4(position.xy,0.0,1.0); gl_PointSize=uS*(1.0+position.z*1.6); }`,
    fragmentShader: `void main(){ vec2 q=gl_PointCoord*2.0-1.0; float a=1.0-dot(q,q); if(a<0.0) discard; gl_FragColor=vec4(vec3(0.75,0.85,1.0)*a*1.1,1.0); }`,
  }),
);

specks.frustumCulled = false;
specks.visible = false;
hull.add(specks);

const _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  drift = new V3(),
  drift2 = new V3(),
  way = new V3(1, 0, 0),
  _q = new THREE.Quaternion();

let gust = 0,
  hail = 0,
  due = 45,
  acc = 0,
  tk = 0,
  told = {};

/** how strong the radiation is at a point (true km), 0..1 */
export function radiation(p) {
  let best = 0;
  if (Sys.star || !state.fields) return 0;
  for (const b of BELTS) {
    const w = b.w;
    if (w.state.phase === 'gone') continue;
    _a.copy(p).sub(w.C);
    const r = _a.length() / w.R;
    if (r > b.out || r < 1.05) continue;
    _a.applyQuaternion(w.Qi).applyQuaternion(b.leanI).normalize();
    const c2 = Math.max(0.02, 1 - _a.z * _a.z),
      L = r / c2;
    if (L < b.in_ || L > b.out) continue;
    let k = 0;
    for (const [l, s] of b.L) k = Math.max(k, s * Math.exp(-Math.pow((L - l) / (0.22 * l), 2)));
    best = Math.max(best, k * sstep(0.03, 0.4, c2) * (0.25 + 0.75 * b.k));
  }
  return clamp(best * 1.1, 0, 1);
}

function spark(n, col, S0, wide) {
  for (let i = 0; i < n; i++) {
    const s = S[(nextS = (nextS + 1) % NS)];
    s.on = true;
    s.t = 0;
    s.life = rand(0.25, 0.75);
    if (!i) {
      _c.set(rand(-1, 1), 0, rand(-1, 1));
      _c.set(_c.x * 0.03, rand(0.0005, 0.004) * (1 - Math.abs(_c.x)), -0.018 + 0.034 * Math.abs(_c.x) + rand(0, 0.018));
    }
    s.p.copy(_c);
    s.v
      .randomDirection()
      .multiplyScalar(rand(0.02, 0.09) * wide)
      .add(_b.copy(S0).multiplyScalar(0.05 * wide));
    s.v.y = Math.abs(s.v.y);
    s.c = col;
  }
}

/** S: the ship. fl: in flight view. jump: in hyperspace. px: size of a pixel at distance 1. more: how grainy it is
    here (belt, comet), 0..1 */
export function update(dt, S_, w, fl, jump, px, more) {
  const home = !Sys.star && !w.far,
    alt = S_.alt,
    out = fl && !jump && !w.far && (!w.air || alt > w.air.km * 2.2) && alt > 15 ? sstep(15, 400, w.air ? alt - w.air.km * 2.2 : alt) : 0,
    t = state.t;
  now.rad += ((out && home ? radiation(S_.pos) : 0) - now.rad) * Math.min(1, dt * 2);
  {
    const d = eye.distanceTo(SUN_AT) / AU / (Sys.star ? Math.max(0.05, Math.sqrt(Sys.plan.L)) : 1);
    gust += (0.5 + 0.5 * Math.sin(t * 0.13) * Math.sin(t * 0.047 + 2) - gust) * Math.min(1, dt);
    let guard = 1;
    if (home)
      for (const b of BELTS) {
        const l = eye.distanceTo(b.w.C) / b.w.R;
        guard = Math.min(guard, sstep(b.out * 0.9, b.out * 1.5, l));
      }
    now.wind =
      out * clamp(0.2 / Math.pow(Math.max(d, 0.05), 1.15), 0, 1) * (0.45 + 0.75 * gust) * guard * (w.star && alt < 3e5 ? alt / 3e5 : 1);
    if (home) now.wind = Math.max(now.wind, out * 0.85 * now.gale);
    wind.visible = now.wind > 0.012;
    if (wind.visible) {
      const u = wind.material.uniforms;
      way.copy(sunDir).negate();
      u.uW.value.copy(way);
      drift.addScaledVector(way, (dt * (1.6 + 2.4 * now.wind)) / BOX).addScaledVector(S_.f, (-dt * Math.min(S_.speed, 6) * 0.6) / BOX);
      for (const c of ['x', 'y', 'z']) {
        drift[c] %= 1;
        u.uE.value[c] = ((-drift[c] % 1) + 1) % 1;
      }
      u.uK.value = now.wind;
      u.uPx.value = px;
    }
  }
  for (const b of BELTS) {
    const l = eye.distanceTo(b.w.C) / b.w.R,
      k =
        b.k *
        (1 - sstep(24, 60, l)) *
        sstep(1.05, 1.5, l) *
        (!state.fields || Sys.star || !hereabouts(b.w) || b.w.state.phase === 'gone' || jump === 'full' || w.far ? 0 : 1) *
        (state.mode === 'flight' ? 1 : 0.45);
    b.g.visible = k > 0.01;
    if (!b.g.visible) continue;
    b.g.position.copy(b.w.C).sub(eye);
    if (b.w.first) b.g.quaternion.copy(b.lean);
    else b.g.quaternion.copy(b.w.Q).multiply(b.lean);
    for (const m of b.g.children) {
      const u = m.material.uniforms;
      u.uK.value = k * 0.62;
      u.uT.value = t % 2000;
      u.tN.value = noiseTex();
    }
  }
  // micrometeors
  if (out > 0.5 && !w.star) {
    due -= dt * (1 + 2.5 * more);
    if (due < 0 && hail <= 0) {
      hail = rand(6, 11);
      due = rand(70, 150);
      _a.randomDirection();
      way2
        .copy(_a)
        .addScaledVector(S_.f, -_a.dot(S_.f) - 0.6)
        .normalize();
      if (!told.h && events.tip) {
        told.h = 1;
        events.tip('Micrometeors: grains of dust, hitting the hull.');
      }
    }
  } else if (hail > 0.6) hail = 0.6;
  hail = Math.max(0, hail - dt);
  now.hail = out * Math.min(1, hail / 1.2);
  grains.visible = now.hail > 0.02;
  if (grains.visible) {
    const u = grains.material.uniforms;
    u.uW.value.copy(way2);
    drift2.addScaledVector(way2, (dt * 9) / BOX);
    for (const c of ['x', 'y', 'z']) {
      drift2[c] %= 1;
      u.uE.value[c] = ((-drift2[c] % 1) + 1) % 1;
    }
    u.uK.value = 0.9 * now.hail;
    u.uPx.value = px;
    acc += dt * 7 * now.hail;
    while (acc > 1) {
      acc -= 1;
      if (Math.random() < 0.75) {
        _q.copy(S_.q).invert();
        spark(Math.floor(rand(4, 9)), 0, _a.copy(way2).applyQuaternion(_q), 1);
        state.shake = Math.max(state.shake, 0.07);
        if (events.ping) events.ping(rand(0.25, 1));
      }
    }
  }
  if (now.rad > 0.06) {
    tk += dt * (2 + 26 * now.rad * now.rad);
    while (tk > 1) {
      tk -= rand(0.4, 1.6);
      if (events.tick) events.tick(0.25 + 0.5 * now.rad);
    }
    if (Math.random() < dt * 5 * now.rad) spark(3, 1, _a.set(0, 0, 0), 0.35);
    if (!told.r && now.rad > 0.3 && events.tip) {
      told.r = 1;
      events.tip('You are in the radiation belt of ' + w.the + '. The specks are particles going straight through the camera.');
    }
  }
  {
    const n = Math.round(NF * now.rad * now.rad * rand(0.3, 1));
    specks.visible = n > 0;
    if (n) {
      for (let i = 0; i < n; i++) {
        fp[i * 3] = rand(-1, 1);
        fp[i * 3 + 1] = rand(-1, 1);
        fp[i * 3 + 2] = Math.random() ** 4;
      }
      fg.setDrawRange(0, n);
      fg.attributes.position.needsUpdate = true;
      specks.material.uniforms.uS.value = (2.2 * innerHeight) / 844;
    }
  }
  hull.position.subVectors(S_.pos, eye);
  hull.quaternion.copy(S_.q);
  _q.copy(S_.q).invert();
  const cam = _b.copy(eye).sub(S_.pos).applyQuaternion(_q).clone();
  let any = false;
  for (let i = 0; i < NS; i++) {
    const s = S[i],
      o = i * 12;
    if (s.on) {
      s.t += dt;
      if (s.t > s.life) s.on = false;
    }
    if (!s.on) {
      sP.fill(0, o, o + 12);
      continue;
    }
    any = true;
    s.p.addScaledVector(s.v, dt);
    const k = 1 - s.t / s.life,
      len = _a.copy(s.v).multiplyScalar(0.03 + 0.03 * k),
      side = _c
        .copy(s.p)
        .sub(cam)
        .cross(len)
        .normalize()
        .multiplyScalar(0.00022 + 0.0002 * k);
    sP.set(
      [
        s.p.x - side.x,
        s.p.y - side.y,
        s.p.z - side.z,
        s.p.x + side.x,
        s.p.y + side.y,
        s.p.z + side.z,
        s.p.x - len.x - side.x,
        s.p.y - len.y - side.y,
        s.p.z - len.z - side.z,
        s.p.x - len.x + side.x,
        s.p.y - len.y + side.y,
        s.p.z - len.z + side.z,
      ],
      o,
    );
    const c = s.c ? [1.6, 1.4, 4.2] : [4.0, 2.4, 1.0];
    for (let v = 0; v < 4; v++) {
      const f = (v < 2 ? 1 : 0.1) * k * k;
      sC.set([c[0] * f, c[1] * f, c[2] * f, v & 1 ? 1 : -1], i * 16 + v * 4);
    }
  }
  sparks.visible = any && !S_.inside;
  if (any) {
    sg.attributes.position.needsUpdate = sg.attributes.aC.needsUpdate = true;
  }
  now.note =
    now.hail > 0.3 ? 'Micrometeor shower' : now.rad > 0.22 ? 'In the radiation belt' : now.wind > 0.5 && !w.star ? 'Strong solar wind' : '';
}

const way2 = new V3(0, 0, 1);

export const debug = {
  hail(s = 8) {
    hail = s;
    way2.randomDirection();
  },
  BELTS,
};
