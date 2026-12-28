/* Fire and soot thrown out by a blast. Ragged billows and jets that start white-hot, cool through orange and red, and
   end as dark smoke lit by the sun. One pool, one draw call, used by every impact, every breaking piece and the end of
   a world, in place of the old glowing spheres. */
import * as THREE from 'three';
import { MOBILE, V3, sunDir, rand, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';

/** soft tiling noise in two scales, made once: looking it up is much cheaper than working it out for every pixel of
    overlapping fire */
let tex = null;

export function noiseTex() {
  if (tex) return tex;
  const S = 128,
    px = new Uint8Array(S * S * 4),
    oct = (seed, f0) => {
      const lat = [0, 1, 2, 3].map(k => {
        const n = f0 << k;
        return Float32Array.from({ length: n * n }, () => Math.random());
      });
      return (x, y) => {
        let s = 0,
          a = 0.5;
        for (let k = 0; k < 4; k++) {
          const n = f0 << k,
            u = (x / S) * n,
            v = (y / S) * n,
            i = u | 0,
            j = v | 0;
          let f = u - i,
            g = v - j;
          f = f * f * (3 - 2 * f);
          g = g * g * (3 - 2 * g);
          const L = lat[k],
            p = (a1, b1) => L[(b1 % n) * n + (a1 % n)];
          s += a * ((p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - g) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * g);
          a *= 0.5;
        }
        return s / 0.9375;
      };
    };
  const A = oct(1, 4),
    B = oct(2, 8);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      px[i] = A(x, y) * 255;
      px[i + 1] = B(x, y) * 255;
      px[i + 3] = 255;
    }
  tex = new THREE.DataTexture(px, S, S);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const VS =
  LOG_PARS_V +
  `attribute vec3 iP; attribute vec4 iA; attribute vec4 iB; varying vec2 vC; varying vec4 vA; varying vec3 vB; varying vec2 vR;
// iA: size, age 0..1, seed, heat. iB: direction of travel (view follows), stretch
void main(){
  vec4 mv=modelViewMatrix*vec4(iP,1.0);
  float s=length(modelViewMatrix[0].xyz);
  vec3 d=(modelViewMatrix*vec4(iB.xyz,0.0)).xyz;
  float dl=length(d);
  d/=max(dl,1e-9);
  float side=length(d.xy);
  float str=1.0+iB.w*side;
  float an=iA.z*40.0+(iA.y*0.7)*(fract(iA.z*7.0)-0.5);
  vec2 ax=iB.w>0.01 && side>0.02 ? d.xy/side : vec2(cos(an),sin(an));
  vec2 q=position.xy;
  vC=q;
  vR=ax;
  mv.xy+=(ax*q.x*str+vec2(-ax.y,ax.x)*q.y)*iA.x*s;
  float near=iA.x*s/max(-mv.z,1e-6);
  vA=iA;
  vB=vec3(1.0-smoothstep(0.45,1.1,near),iB.w,0.0);
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `}`;

const FS =
  LOG_PARS_F +
  `uniform sampler2D tN; uniform vec3 uSunV; varying vec2 vC; varying vec4 vA; varying vec3 vB; varying vec2 vR;
void main(){ ` +
  LOG_F +
  ` float t=vA.y; vec2 so=vec2(vA.z*7.3,vA.z*3.1), p=vC*vec2(mix(0.30,0.16,min(vB.y,1.0)),0.30);
  float n1=texture2D(tN,p+so-vec2(t*0.10,0.0)).r, n2=texture2D(tN,p*2.3+so.yx+(n1-0.5)*0.22+vec2(t*0.16,0.0)).g, n=n1*0.6+n2*0.4;
  float d=length(vC), body=1.0-d+(n-0.5)*1.5*(0.5+0.5*t);
  body-=t*0.40;
  float a=smoothstep(0.02,0.42,body)*vB.x*(1.0-smoothstep(0.62,1.0,t));
  if(a<0.004) discard;
  float mist=step(vA.w,0.0);                                                                     // heat below zero: healing mist, green and soft
  float T=clamp(vA.w*(1.08-t*1.9)+(body-0.45)*0.9+(n2-0.5)*1.1,0.0,1.6);                          // hottest inside and early; cools in patches
  vec3 fire=vec3(2.6,0.34,0.03)*smoothstep(0.08,0.55,T)+vec3(1.9,1.35,0.22)*smoothstep(0.45,1.0,T)+vec3(1.0,1.0,0.8)*smoothstep(1.1,1.6,T);
  vec2 g=vec2(vC.x*vR.x-vC.y*vR.y,vC.x*vR.y+vC.y*vR.x);
  vec3 nn=normalize(vec3(g+(vec2(n1,n2)-0.5)*1.5,0.55));
  float l=clamp(dot(nn,uSunV)*0.6+0.4,0.0,1.0);
  vec3 soot=vec3(0.085,0.070,0.062)*(0.5+n)*(0.12+1.5*l); float cover=a*mix(0.55,0.72,smoothstep(0.5,0.1,T));
  vec3 col=(fire*0.62+soot)*cover; if(mist>0.5){ col=vec3(0.10,0.62,0.24)*a*(0.25+0.9*n)*0.55; cover=a*0.06; }
  gl_FragColor=vec4(col,cover); }`;

export function makeBillow(eye) {
  const N = MOBILE ? 220 : 420,
    w = new Float32Array(N * 3),
    v = new Float32Array(N * 3),
    age = new Float32Array(N).fill(9),
    life = new Float32Array(N).fill(1),
    s0 = new Float32Array(N),
    s1 = new Float32Array(N),
    heat = new Float32Array(N),
    seed = new Float32Array(N),
    str = new Float32Array(N),
    drag = new Float32Array(N),
    far = new Float32Array(N);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new Float32Array(N * 3),
    A = new Float32Array(N * 4),
    D = new Float32Array(N * 4);
  for (const [k, a, n] of [
    ['iP', P, 3],
    ['iA', A, 4],
    ['iB', D, 4],
  ])
    g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { tN: { value: noiseTex() }, uSunV: { value: new V3() } },
    vertexShader: VS,
    fragmentShader: FS,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  }); // fire adds light, soot covers what is behind it
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  mesh.visible = false;
  g.instanceCount = 0;
  let next = 0;
  const order = [],
    n = new V3(),
    q = new V3();
  /** p, vel: km and km/s. from, to: radius at the start and end. heat: 1 white-hot, 0.5 dull red, -1 healing mist.
      stretch: 0 a round billow, 2 a jet */
  function add(p, vel, from, to, secs, ht = 1, stretch = 0, dr = 1.6, delay = 0) {
    const i = next;
    next = (i + 1) % N;
    w.set([p.x, p.y, p.z], i * 3);
    v.set([vel.x, vel.y, vel.z], i * 3);
    age[i] = -delay / secs;
    life[i] = secs;
    s0[i] = from;
    s1[i] = to;
    heat[i] = ht;
    seed[i] = Math.random();
    str[i] = stretch;
    drag[i] = dr;
  }
  /** the fireball of a hit on the ground: a low skirt that runs outwards and a column that climbs */
  function hit(p, up, size, k = 1) {
    const c = Math.round((MOBILE ? 13 : 20) * k);
    for (let i = 0; i < c; i++) {
      const col = i % 3 === 0;
      n.randomDirection();
      n.addScaledVector(up, -n.dot(up)).normalize();
      q.copy(up)
        .multiplyScalar(col ? rand(0.9, 1.9) : rand(0.25, 0.8))
        .addScaledVector(n, col ? rand(0, 0.35) : rand(0.6, 1.3));
      const sp = size * rand(0.8, 1.7);
      add(
        n
          .multiplyScalar(size * rand(0, 0.4))
          .addScaledVector(up, size * 0.1)
          .add(p),
        q.multiplyScalar(sp),
        size * rand(0.16, 0.3),
        size * rand(0.45, 0.85),
        rand(1.3, 3.0),
        rand(0.75, 1.15),
        i % 4 === 1 ? 0.9 : 0,
        1.7,
        rand(0, 0.12),
      );
    }
  }
  /** gas let go where rock breaks */
  function crack(p, out, size, k = 1) {
    const c = Math.max(2, Math.round((MOBILE ? 4 : 7) * k));
    for (let i = 0; i < c; i++) {
      q.randomDirection().multiplyScalar(0.8).addScaledVector(out, 0.9);
      add(
        n
          .randomDirection()
          .multiplyScalar(size * 0.4)
          .add(p),
        q.multiplyScalar(size * rand(0.7, 1.8)),
        size * 0.2,
        size * rand(0.5, 1.0),
        rand(0.8, 1.9),
        rand(0.6, 1.0),
        i & 1 ? 1.2 : 0,
        1.8,
      );
    }
  }
  function update(dt, camera) {
    mat.uniforms.uSunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    order.length = 0;
    for (let i = 0; i < N; i++) {
      if (age[i] >= 1) continue;
      age[i] += dt / life[i];
      if (age[i] >= 1 || age[i] < 0) continue;
      const o = i * 3,
        f = Math.exp(-dt * drag[i]);
      let r = 0;
      for (let k = 0; k < 3; k++) {
        w[o + k] += v[o + k] * dt;
        v[o + k] *= f;
        const e = w[o + k] - (k === 0 ? eye.x : k === 1 ? eye.y : eye.z);
        r += e * e;
      }
      far[i] = r;
      order.push(i);
    }
    order.sort((a, b) => far[b] - far[a]);
    let m = 0;
    for (const i of order) {
      const o = i * 3,
        t = age[i],
        sl = Math.exp(-t * life[i] * drag[i]);
      P[m * 3] = w[o] - eye.x;
      P[m * 3 + 1] = w[o + 1] - eye.y;
      P[m * 3 + 2] = w[o + 2] - eye.z;
      A.set([s0[i] + (s1[i] - s0[i]) * (1 - Math.pow(1 - t, 2.6)), t, seed[i], heat[i]], m * 4);
      D.set([v[o], v[o + 1], v[o + 2], str[i] * (0.3 + 0.7 * sl)], m * 4);
      m++;
    }
    g.instanceCount = m;
    mesh.visible = m > 0;
    if (m) for (const k of ['iP', 'iA', 'iB']) g.attributes[k].needsUpdate = true;
  }
  return {
    mesh,
    add,
    hit,
    crack,
    update,
    clear() {
      age.fill(9);
    },
    get live() {
      return g.instanceCount;
    },
  };
}
