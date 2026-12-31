/* Smoke, ash and steam over damage. Soft lit puffs that climb out of hot holes and burning ground, spread as they rise,
   and drift away on the wind. White steam stands over holes the sea is running back into. */
import * as THREE from 'three';
import { R, MOBILE, V3, sunDir, rand, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';

export function makeSmoke(at) {
  const WS = at.sun;
  const { eye, state, Deform, Fire } = at;

  const N = MOBILE ? 240 : 460,
    VS =
      LOG_PARS_V +
      `attribute vec4 aA; attribute vec3 aB; uniform float uPx; varying vec4 vA; varying vec3 vB; varying float vF;
void main(){
  vA=aA;
  vB=aB;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  float px=aA.x*uPx/max(-mv.z,1.0);
  vF=1.0-smoothstep(180.0,420.0,px);
  gl_PointSize=aA.y>0.0 ? min(px,300.0) : 0.0;` +
      LOG_V +
      `}`;
  // aA: size, opacity, seed, daylight. aB: whiteness (0 smoke, 1 steam), firelight from below, turn
  const FS =
    LOG_PARS_F +
    `uniform vec3 uSunV; varying vec4 vA; varying vec3 vB; varying float vF;
float h(vec2 p){
  return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);
}
float vn(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);
}
void main(){ ` +
    LOG_F +
    `
 vec2 c=gl_PointCoord*2.0-1.0;
 c.y=-c.y;
 float s=sin(vB.z), k=cos(vB.z);
 vec2 r=mat2(k,s,-s,k)*c;
 float n=vn(r*2.2+vA.z*40.0)*0.55+vn(r*5.0+vA.z*90.0)*0.3+vn(r*11.0+vA.z*17.0)*0.15, d=length(c)+(n-0.5)*0.9;
  float a=smoothstep(1.0,0.2,d)*smoothstep(1.0,0.78,length(c))*vA.y*vF;
  if(a<0.004) discard; /* the noise could carry a puff out to the edge of its square, and steam over the sea came out as a patchwork of squares */
  vec3 nn=normalize(vec3(c+(vec2(vn(r*3.0+9.0),vn(r*3.0+31.0))-0.5)*0.9,sqrt(max(1.0-dot(c,c),0.05))));
  float l=clamp(dot(nn,uSunV)*0.5+0.5,0.0,1.0)*vA.w;      // billows lit from the sun's side
  vec3 alb=mix(vec3(0.060,0.050,0.045)*(0.6+0.9*n),vec3(0.62,0.66,0.70),vB.x), col=alb*(l*1.9+0.10)+vec3(1.3,0.32,0.05)*vB.y*smoothstep(0.75,0.1,d)*(0.35+0.9*n);
  gl_FragColor=vec4(col,a); }`;
  const w = new Float32Array(N * 3),
    v = new Float32Array(N * 3),
    p = new Float32Array(N * 3),
    A = new Float32Array(N * 4),
    B = new Float32Array(N * 3),
    age = new Float32Array(N).fill(9),
    life = new Float32Array(N).fill(1),
    sz = new Float32Array(N),
    op = new Float32Array(N);
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [
    ['position', p, 3],
    ['aA', A, 4],
    ['aB', B, 3],
  ])
    g.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSunV: { value: new V3() }, uPx: { value: 900 } },
    vertexShader: VS,
    fragmentShader: FS,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Points(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  let next = 0,
    live = 0;
  const up = new V3(),
    d = new V3();
  /** size km, white 0..1, glow 0..1 */
  function puff(dir, height, size, white, glow, opacity = 0.42) {
    if (white > 0.3) {
      const la = Math.asin(dir.z),
        lo = Math.atan2(dir.y, dir.x),
        // steam: thinner the wider it is, and over fire it burns off to a faint, orange-lit wisp
        f = Fire.f[Math.min(127, ((la / Math.PI + 0.5) * 128) | 0) * 256 + Math.min(255, (((lo / Math.PI) * 0.5 + 0.5) * 256) | 0)];
      opacity *= Math.min(1, 150 / size) * (1 - 0.75 * Math.min(1, f * 1.5));
      glow = Math.max(glow, Math.min(1, f) * 0.6);
      white *= 1 - 0.5 * Math.min(1, f);
    }
    const i = next;
    next = (i + 1) % N;
    const o = i * 3;
    height += Math.min(0, at.ground.groundAt(dir)) * 0.7; // out of the hole, not off the old surface
    w[o] = dir.x * (R + height);
    w[o + 1] = dir.y * (R + height);
    w[o + 2] = dir.z * (R + height);
    const climb = size * rand(0.1, 0.22) + 3,
      l = Math.hypot(dir.x, dir.y) || 1,
      wind = size * rand(0.05, 0.12) + 2; // eastwards, faster aloft
    v[o] = dir.x * climb - (dir.y / l) * wind + rand(-1, 1) * size * 0.03;
    v[o + 1] = dir.y * climb + (dir.x / l) * wind + rand(-1, 1) * size * 0.03;
    v[o + 2] = dir.z * climb + rand(-1, 1) * size * 0.03;
    age[i] = 0;
    life[i] = rand(8, 15);
    sz[i] = size;
    op[i] = opacity;
    A[i * 4 + 2] = Math.random();
    B[o] = white;
    B[o + 1] = glow;
    B[o + 2] = Math.random() * 6;
  }
  let acc = 0,
    pour = 0;
  function clear() {
    age.fill(9);
  }
  function update(dt, camera, viewH, flooding) {
    mat.uniforms.uSunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    mat.uniforms.uPx.value = viewH * 0.5 * camera.projectionMatrix.elements[5] * at.s;
    if (state.phase === 'alive') {
      acc += dt * (MOBILE ? 16 : 28);
      const hot = Deform.list.filter(c => !c.soft && !c.clear && c.r > 8 && !(c.lim === 0) && Deform.heat(c, state.t) > 0.2);
      while (acc >= 1) {
        acc -= 1;
        if (hot.length && Math.random() < 0.6) {
          const c = hot[(Math.random() * hot.length) | 0],
            h = Deform.heat(c, state.t);
          d.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(c.a * 0.7);
          up.set(c.x, c.y, c.z).add(d).normalize();
          puff(
            up,
            2 + c.r * 0.05,
            Math.min(420, 12 + c.r * rand(0.35, 0.7)),
            c.sea ? 0.85 : 0.0,
            (c.sea ? 0.25 : 0.7) * h,
            (c.r > 200 ? 0.22 : 0.5) * Math.min(1, h * 1.6),
          );
        } else if (Fire.burning > 0)
          for (let q = 0; q < 24; q++) {
            const i = (Math.random() * 256) | 0,
              j = (Math.random() * 128) | 0;
            if (Fire.f[j * 256 + i] < 0.35) continue;
            const la = ((j + Math.random()) / 128 - 0.5) * Math.PI,
              lo = ((i + Math.random()) / 256 - 0.5) * 2 * Math.PI;
            up.set(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la));
            puff(up, 4, rand(90, 260), 0, 0.35, 0.34);
            break;
          }
      }
      // the sea pours over the rims of holes too deep to fill, and goes up as steam
      pour += dt * (MOBILE ? 9 : 16);
      if (pour >= 1) {
        const deep = Deform.list
          .filter(c => c.sea && !c.soft && !c.through && c.r > 40 && (c.floor || c.depth) > 260)
          .concat(Deform.drains());
        while (pour >= 1) {
          pour -= 1;
          if (!deep.length) {
            pour = 0;
            break;
          }
          const c = deep[(Math.random() * deep.length) | 0];
          for (let q = 0; q < 6; q++) {
            up.set(c.x, c.y, c.z);
            d.randomDirection().cross(up).normalize();
            up.applyAxisAngle(d, c.a * rand(0.85, 1.5));
            if (at.ground.isSea(up)) {
              puff(up, 6, Math.min(520, 60 + c.r * 0.4), 1, 0.05, 0.4);
              break;
            }
          }
        }
      }
      if (flooding)
        for (const c of flooding) {
          d.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(c.a * 0.8);
          up.set(c.x, c.y, c.z).add(d).normalize();
          puff(up, 3, Math.min(380, 14 + c.r * 0.5), 1, 0, 0.5);
        }
    }
    live = 0;
    const out = state.phase === 'gone' ? 5 : state.phase === 'cracking' ? 3 : 1;
    for (let i = 0; i < N; i++) {
      const o = i * 3,
        q = i * 4;
      if (age[i] >= 1) {
        A[q + 1] = 0;
        continue;
      }
      live++;
      age[i] += (dt / life[i]) * out;
      const t = Math.min(1, age[i]),
        slow = Math.exp(-t * 1.6);
      for (let k = 0; k < 3; k++) {
        w[o + k] += v[o + k] * slow * dt;
        p[o + k] = w[o + k] - (k === 0 ? eye.x : k === 1 ? eye.y : eye.z);
      }
      const r = Math.hypot(w[o], w[o + 1], w[o + 2]);
      A[q] = sz[i] * (0.8 + 2.4 * Math.sqrt(t));
      A[q + 1] = op[i] * Math.min(1, t * 8) * (1 - t) * (1 - t * 0.4);
      A[q + 3] = Math.min(1, Math.max(0, ((w[o] * WS.x + w[o + 1] * WS.y + w[o + 2] * WS.z) / r) * 4 + 0.5));
      B[o + 1] *= Math.exp(-dt * 0.5);
      B[o + 2] += dt * 0.05;
    }
    mesh.visible = live > 0;
    if (live) for (const k in g.attributes) g.attributes[k].needsUpdate = true;
  }
  return { mesh, puff, clear, update };
}
