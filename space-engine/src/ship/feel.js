/* Small things that make space feel like a place. All of it is about the ship and the eye:
     planetlight   the lit side of the world below throws its own colour up onto the hull
     jets          puffs of white gas from the nose and wingtips whenever the ship starts, stops or changes a turn; the
                   gas freezes, and the crystals stay behind
     dust          a few fine grains in empty space: still points when you are, streaks when you are fast, brightest
                   looking towards the sun
     dark          how far the eye has got used to the dark, 0 to 1: slow to open, quick to close (main.js lights more
                   stars with it)
     sling         worlds bend the way of the ship and hand it some of their speed */
import * as THREE from 'three';
import { MOBILE, V3, eye, state, sunDir, clamp, sstep, rand, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { Light } from '../engine/light.js';

const OVER = {
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  },
  GLOWS = { ...OVER, blendDst: THREE.OneFactor };

const SHINE = {
  earth: [0.4, 0.62, 1.0, 1.0],
  moon: [0.95, 0.92, 0.86, 0.45],
  mars: [1.0, 0.46, 0.24, 0.9],
  mercury: [0.95, 0.86, 0.74, 0.45],
  venus: [1.0, 0.84, 0.52, 1.5],
  jupiter: [1.0, 0.7, 0.42, 1.2],
  saturn: [1.0, 0.84, 0.52, 1.2],
  uranus: [0.46, 0.95, 1.0, 1.0],
  neptune: [0.28, 0.48, 1.0, 1.0],
  ceres: [0.9, 0.86, 0.8, 0.25],
  comet: [0.7, 0.85, 1.0, 0.25],
  exo: [0.7, 0.8, 0.8, 0.7],
  exog: [0.9, 0.8, 0.7, 1.0],
};

export const bounce = new THREE.DirectionalLight(0xffffff, 0),
  Feel = { dark: 0, sling: 1, bend: 0, shine: 0 };
const _a = new V3(),
  _b = new V3(),
  _q = new THREE.Quaternion();

/** light from the world on the hull. fill: the ship's soft light, whose axis is turned to stand on that world */
export function planetlight(S, at, fill) {
  const w = S.at,
    c = SHINE[w.name];
  if (!c || w.star || w.far || w.state.phase === 'gone') {
    bounce.intensity *= 0.9;
    Feel.shine = 0;
    fill.position.set(0, 1, 0);
    return;
  }
  _a.copy(S.pos).sub(w.C);
  const r = _a.length(),
    n = _a.divideScalar(r),
    mu = n.dot(sunDir),
    near = Math.min(1, w.R / r),
    lit = sstep(-0.42, 0.85, mu),
    L = Math.max(Light.col.x, Light.col.y, Light.col.z),
    k = lit * near * near * c[3] * Math.min(1.3, L);
  Feel.shine = k;
  bounce.intensity += (7.0 * k - bounce.intensity) * 0.1;
  bounce.color.setRGB(c[0], c[1], c[2]);
  bounce.position.copy(at).addScaledVector(n, -10);
  bounce.target.position.copy(at);
  bounce.target.updateMatrixWorld();
  fill.position.copy(n);
  const g = Math.min(1, near * near * 1.2) * lit * c[3] * 1.0;
  fill.groundColor.lerp(tint.setRGB(c[0], c[1], c[2]), Math.min(0.95, g * 1.6));
  const m = 1 + 18 * g;
  fill.intensity *= m;
  fill.color.multiplyScalar(1 / m); /* it comes from below only */
}

const tint = new THREE.Color();

/* ---- jets ---- */
const NOZ = [
    [-0.004, 0.0008, -0.036, -1, 0, 0],
    [0.004, 0.0008, -0.036, 1, 0, 0],
    [0, 0.003, -0.034, 0, 1, 0],
    [0, -0.001, -0.034, 0, -1, 0],
    [-0.04, 0.0012, 0.018, 0, 1, 0],
    [-0.04, -0.0002, 0.018, 0, -1, 0],
    [0.04, 0.0012, 0.018, 0, 1, 0],
    [0.04, -0.0002, 0.018, 0, -1, 0],
  ],
  PER = 40; // place and way of each; the nose is -z

const jg = new THREE.InstancedBufferGeometry();

{
  const n = NOZ.length * PER,
    H = new Float32Array(n * 4),
    P = new Float32Array(n * 3),
    D = new Float32Array(n * 4);
  NOZ.forEach((z, e) => {
    for (let i = 0; i < PER; i++) {
      const o = e * PER + i;
      H.set([Math.random(), Math.random(), Math.random(), Math.random()], o * 4);
      P.set(z.slice(0, 3), o * 3);
      D.set([z[3], z[4], z[5], e], o * 4);
    }
  });
  jg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  jg.setIndex([0, 1, 2, 0, 2, 3]);
  jg.setAttribute('aH', new THREE.InstancedBufferAttribute(H, 4));
  jg.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 3));
  jg.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 4));
  jg.instanceCount = n;
}

const jets = new THREE.Mesh(
  jg,
  new THREE.ShaderMaterial({
    ...OVER,
    uniforms: { uT: { value: 0 }, uN: { value: new Float32Array(8) }, uL: { value: 1 } },
    vertexShader:
      LOG_PARS_V +
      `
attribute vec4 aH, aD;
attribute vec3 aP;
uniform float uT, uN[8];
varying vec2 vC;
varying float vA;
void main(){
  float k=0.0;
  for(int i=0;i<8;i++) if(abs(aD.w-float(i))<0.5) k=uN[i];
  float g=fract(uT/(0.20+0.12*aH.x)+aH.y);
  vec3 s=vec3(aH.z-0.5,aH.w-0.5,aH.x-0.5);
  vec3 p=aP+aD.xyz*(0.034*g*(0.6+0.4*k)*(0.6+0.8*aH.w))+s*0.0075*g;
  vC=position.xy;
  vA=k*(1.0-g)*(1.0-g)*smoothstep(0.0,0.04,g)*0.42;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  mv.xy+=position.xy*(0.00022+0.0030*g*g+0.0010*g);
  gl_Position=vA>0.004 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `varying vec2 vC; varying float vA; uniform float uL; void main(){ ` +
      LOG_F +
      ` float d=dot(vC,vC); if(d>1.0) discard; float a=(1.0-d)*(1.0-d)*vA; gl_FragColor=vec4(vec3(0.90,0.95,1.0)*(0.75+1.1*uL)*a,a*0.45); }`,
  }),
);

jets.frustumCulled = false;
jets.renderOrder = 8;
jets.visible = false;

/* the crystals: left where they were let go, so they fall behind at once if you are moving */
const NC = MOBILE ? 90 : 160,
  cp = new Float32Array(NC * 3),
  cc = new Float32Array(NC),
  C = Array.from({ length: NC }, () => ({ p: new V3(), v: new V3(), t: 9, l: 1, s: Math.random() })),
  cg = new THREE.BufferGeometry();

cg.setAttribute('position', new THREE.BufferAttribute(cp, 3).setUsage(THREE.DynamicDrawUsage));
cg.setAttribute('aK', new THREE.BufferAttribute(cc, 1).setUsage(THREE.DynamicDrawUsage));
let cn = 0;

const crystals = new THREE.Points(
  cg,
  new THREE.ShaderMaterial({
    ...GLOWS,
    uniforms: { uPx: { value: 800 } },
    vertexShader:
      LOG_PARS_V +
      `
attribute float aK;
uniform float uPx;
varying float vK;
void main(){
  vK=aK;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=aK>0.01 ? projectionMatrix*mv : vec4(2.0,2.0,2.0,1.0);
  gl_PointSize=clamp(uPx*0.00055/max(-mv.z,1e-4),1.4,5.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `varying float vK; void main(){ ` +
      LOG_F +
      ` vec2 q=gl_PointCoord*2.0-1.0; float d=dot(q,q); if(d>1.0) discard; gl_FragColor=vec4(vec3(0.85,0.93,1.0)*vK*(1.0-d)*1.5,1.0); }`,
  }),
);

crystals.frustumCulled = false;
crystals.renderOrder = 7;
crystals.visible = false;

export const dbg = {
  get w() {
    return [w1.x, w1.y, w1.z, acc.x, acc.y, acc.z];
  },
};

export const hull = new THREE.Group(),
  loose = new THREE.Group();
hull.add(jets);
loose.add(crystals); // hull: moves with the ship. loose: relative to the eye

const last = new THREE.Quaternion(),
  w0 = new V3(),
  w1 = new V3(),
  acc = new V3();

let fresh = true;

function steer(dt, S, out, px) {
  const N = jets.material.uniforms.uN.value;
  _q.copy(last).invert().multiply(S.q);
  last.copy(S.q);
  if (_q.w < 0) {
    _q.x *= -1;
    _q.y *= -1;
    _q.z *= -1;
    _q.w *= -1;
  }
  w1.set(_q.x, _q.y, _q.z).multiplyScalar(2 / Math.max(dt, 1e-3));
  if (fresh || w1.length() > 4) {
    w1.set(0, 0, 0);
    fresh = false;
  }
  acc
    .copy(w1)
    .sub(w0)
    .multiplyScalar(1 / Math.max(dt, 1e-3));
  w0.lerp(w1, Math.min(1, dt * 14));
  const f = 1 - Math.exp(-dt * 22),
    g = Math.exp(-dt * 5.5),
    x = w1.x,
    y = w1.y,
    z = w1.z + ((S.bank - (S.bank0 ?? S.bank)) / Math.max(dt, 1e-3)) * 0.5;
  S.bank0 = S.bank;
  const put = (i, v) => {
      const k = clamp((v - 0.1) * 1.3, 0, 1) * out;
      N[i] += (k - N[i]) * (k > N[i] ? f : 1 - g);
    },
    ax = clamp(acc.x * 0.07, -1, 1) + x * 0.35,
    ay = clamp(acc.y * 0.07, -1, 1) + y * 0.35,
    az = z * 0.7; // turning left (y up): gas goes out to the right of the nose
  put(1, ay);
  put(0, -ay);
  put(3, ax);
  put(2, -ax);
  put(5, -az - ax * 0.3);
  put(4, az + ax * 0.3);
  put(6, -az + ax * 0.3);
  put(7, az - ax * 0.3);
  let any = 0;
  for (let i = 0; i < 8; i++) {
    any = Math.max(any, N[i]);
    if (N[i] > 0.25 && Math.random() < dt * 16 * N[i]) {
      const c = C[(cn = (cn + 1) % NC)],
        z = NOZ[i];
      c.p.set(z[0], z[1], z[2]).applyQuaternion(S.q).add(S.pos);
      c.v
        .set(z[3], z[4], z[5])
        .multiplyScalar(rand(0.01, 0.03))
        .add(_a.randomDirection().multiplyScalar(0.007))
        .applyQuaternion(S.q)
        .addScaledVector(S.f, S.speed * 0.9995);
      c.t = 0;
      c.l = rand(2.5, 6);
    }
  }
  jets.visible = any > 0.01 && !S.inside;
  let live = false;
  for (let i = 0; i < NC; i++) {
    const c = C[i];
    if (c.t >= c.l) {
      cc[i] = 0;
      continue;
    }
    c.t += dt;
    c.p.addScaledVector(c.v, dt);
    live = true;
    cp[i * 3] = c.p.x - eye.x;
    cp[i * 3 + 1] = c.p.y - eye.y;
    cp[i * 3 + 2] = c.p.z - eye.z;
    const u = c.t / c.l;
    cc[i] = Math.min(1, c.t * 6) * (1 - u) * (0.25 + 1.3 * Math.pow(Math.abs(Math.sin(c.t * (3 + 5 * c.s) + c.s * 40)), 8));
  }
  crystals.visible = live;
  if (live) {
    cg.attributes.position.needsUpdate = cg.attributes.aK.needsUpdate = true;
    crystals.material.uniforms.uPx.value = px;
  }
}

/* ---- dust ---- */
const ND = MOBILE ? 260 : 460,
  BOX = 1.7,
  dg = new THREE.InstancedBufferGeometry();
dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
dg.setIndex([0, 1, 2, 0, 2, 3]);

dg.setAttribute(
  'aS',
  new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: ND * 4 }, () => Math.random()),
    4,
  ),
);

dg.instanceCount = ND;

const dust = new THREE.Mesh(
  dg,
  new THREE.ShaderMaterial({
    ...GLOWS,
    uniforms: {
      uE: { value: new V3() },
      uF: { value: new V3(0, 0, 1) },
      uSun: { value: sunDir },
      uV: { value: 0 },
      uK: { value: 0 },
      uPx: { value: 0.001 },
    },
    vertexShader:
      LOG_PARS_V +
      `
attribute vec4 aS;
uniform vec3 uE, uF, uSun;
uniform float uV, uK, uPx;
varying vec2 vC;
varying float vA;
void main(){
  vec3 c=(fract(aS.xyz-uE+0.5)-0.5)*${BOX.toFixed(2)};
  float d=length(c);
  vec3 v=c/max(d,1e-4);
  float w=max(0.00010+0.00016*aS.w,d*uPx*0.62), l=max(w,0.055*uV*(0.5+aS.w));
  vec3 s=normalize(cross(uF,c)+1e-5), q=l>w*1.5 ? uF : normalize(cross(s,v));
  float mu=max(dot(v,uSun),0.0);
  vC=position.xy;
  vA=(0.42+0.55*mu+2.2*pow(mu,10.0))*(0.25+0.75*aS.w)*(1.0-smoothstep(${(BOX * 0.3).toFixed(2)},${(BOX * 0.49).toFixed(2)},d))*smoothstep(0.03,0.16,d)*uK/(1.0+0.6*l/w*0.05);
  gl_Position=vA>0.004 ? projectionMatrix*viewMatrix*vec4(c+q*position.x*l+s*position.y*w,1.0) : vec4(2.0,2.0,2.0,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `varying vec2 vC; varying float vA; void main(){ ` +
      LOG_F +
      ` float a=(1.0-vC.y*vC.y)*(1.0-vC.x*vC.x)*vA; if(a<0.002) discard; gl_FragColor=vec4(vec3(1.0,0.93,0.82)*a,1.0); }`,
  }),
);

dust.frustumCulled = false;
dust.renderOrder = 6;
dust.visible = false;
loose.add(dust);
const drift = new V3();
let vv = 0;

/** S: the ship. w: the world in view. out: 0 in thick air, 1 in empty space. fl: flight view. px: pixels a unit at
    distance 1. view: which way the eye looks. seen: how much of the sun is not hidden */
export function update(dt, S, w, out, fl, px, view, seen, jump) {
  const go = fl && !jump;
  hull.position.subVectors(S.pos, eye);
  hull.quaternion.copy(S.q);
  jets.material.uniforms.uT.value = state.t % 500;
  jets.material.uniforms.uL.value = 0.25 + 0.75 * seen;
  if (go && !S.landed) steer(dt, S, out, px);
  else {
    fresh = true;
    jets.visible = false;
    crystals.visible = false;
    jets.material.uniforms.uN.value.fill(0);
  }
  const k = go ? out * (w.star || w.far ? 0.25 : 1) * (0.15 + 0.85 * seen) : 0;
  vv += ((S.landed ? 0 : 0.3 * Math.pow(Math.log10(1 + S.speed * 2), 1.35)) - vv) * (1 - Math.exp(-dt * 3));
  dust.visible = k > 0.02;
  if (dust.visible) {
    const U = dust.material.uniforms;
    drift.addScaledVector(S.f, (dt * vv) / BOX);
    for (const c of ['x', 'y', 'z']) {
      drift[c] = ((drift[c] % 1) + 1) % 1;
      U.uE.value[c] = drift[c];
    }
    U.uF.value.copy(S.f);
    U.uV.value = vv;
    U.uK.value = k;
    U.uPx.value = 1 / px;
  }
  // the eye: anything bright in view closes it in a moment, the dark opens it slowly
  let glare = 0;
  {
    const mu = view.dot(sunDir);
    glare = seen * sstep(0.2, 0.92, mu);
    if (!w.star && !w.far && w.state.phase !== 'gone') {
      _a.copy(w.C).sub(eye);
      const d = _a.length(),
        size = Math.min(1, w.R / d);
      _b.copy(_a).divideScalar(d);
      const day = sstep(-0.35, 0.6, -_b.dot(sunDir)),
        inView = sstep(-0.3, 0.75, _b.dot(view) + size * 0.6);
      glare = Math.max(glare, inView * sstep(0.02, 0.45, size) * day * 0.95);
    }
    if (w.star || w.far) glare = 1;
    if (w.state.phase === 'gone' || w.state.phase === 'cracking') glare = Math.max(glare, 0.8);
  }
  const want = jump ? 0 : (1 - glare) * out;
  Feel.dark += (want - Feel.dark) * (1 - Math.exp(-dt * (want > Feel.dark ? 0.28 : 3.2)));
  Feel.glare = glare;
}

/** worlds pull the ship's way round towards them, and one that is passed close by hands on speed. Called while flying
    by hand. free: how little the pilot is steering, 0..1 */
export function pull(dt, S, free, thr) {
  const w = S.at,
    n = _a.copy(S.pos).sub(w.C),
    r = n.length();
  n.divideScalar(r);
  const R = w.R * (w.star ? Math.max(1, w.G || 1) : 1),
    m = w.small || w.far || w.state.phase === 'gone' ? 0 : w.star ? 1.5 : w.gas ? 1.35 : w.name === 'moon' || w.name === 'ceres' ? 0.6 : 1,
    x = R / r,
    hi = sstep(0.1, 0.3, (r - R) / R),
    across = 1 - Math.abs(S.f.dot(n));
  // how close it will pass, in radii: it is never drawn down into the ground, only round it
  const s = S.f.dot(n),
    miss = (r * Math.sqrt(Math.max(0, 1 - s * s))) / R;
  const rate =
    Math.min(0.55, ((1.05 * m * x) / r) * S.speed) *
    hi *
    (0.35 + 0.65 * free) *
    (s < 0 ? sstep(1.22, 1.75, miss) * (S.f.dot(n) > -0.985 ? 1 : 0) : 1 - sstep(0.75, 0.97, s));
  Feel.bend = rate;
  if (rate > 1e-5 && across > 0.01) {
    _b.crossVectors(S.f, n).negate().normalize();
    S.q.premultiply(_q.setFromAxisAngle(_b, rate * dt)).normalize();
    S.axes();
  }
  const gain = m * hi * sstep(0.22, 0.65, x) * sstep(0.15, 0.6, across) * Math.min(1, thr * 1.4);
  if (gain > 0.03) Feel.sling += (1 + 1.1 * gain - Feel.sling) * (1 - Math.exp(-dt * (1 + 1.1 * gain > Feel.sling ? 0.55 : 0.07)));
  else Feel.sling += (1 - Feel.sling) * (1 - Math.exp(-dt * 0.1));
}
