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
  `
attribute vec4 iP; uniform vec3 uUpV;
attribute vec4 iA;
attribute vec4 iB;
varying vec2 vC;
varying vec4 vA;
varying vec3 vB;
varying vec2 vR;
uniform float uNear;
// iA: size, age 0..1, seed, heat. iB: direction of travel (view follows), stretch
void main(){
  vec4 mv=modelViewMatrix*vec4(iP.xyz,1.0);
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
  vec2 off=ax*q.x*str+vec2(-ax.y,ax.x)*q.y;
  mv.xy+=off*iA.x*s;
  float near=iA.x*s/max(-mv.z,1e-6);
  vA=iA;
  vB=vec3(1.0-smoothstep(0.45,1.1,near),iB.w,iP.w+dot(off,uUpV.xy)); // z: how high above the ground it lands on, in its own sizes
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `// near: drawn as if a little nearer, so that it is not cut off in a straight line where it meets the ground
#ifdef USE_LOGDEPTHBUF
  vFragDepth-=uNear*min(iA.x*s,0.35*gl_Position.w);
#endif
}`;

const FS =
  LOG_PARS_F +
  `uniform sampler2D tN; uniform vec3 uSunV, uSoil; varying vec2 vC; varying vec4 vA; varying vec3 vB; varying vec2 vR;
void main(){ ` +
  LOG_F +
  ` float t=vA.y; vec2 so=vec2(vA.z*7.3,vA.z*3.1), p=vC*vec2(mix(0.30,0.16,min(vB.y,1.0)),0.30);
  float n1=texture2D(tN,p+so-vec2(t*0.10,0.0)).r, n2=texture2D(tN,p*2.3+so.yx+(n1-0.5)*0.22+vec2(t*0.16,0.0)).g, n=n1*0.6+n2*0.4;
  float d=length(vC), body=1.0-d+(n-0.5)*1.5*(0.5+0.5*t);
  body-=t*0.40;
  float a=smoothstep(0.02,0.42,body)*vB.x*(1.0-smoothstep(0.62,1.0,t))*smoothstep(-0.05,0.45,vB.z);
  if(a<0.004) discard;
  float mist=step(vA.w,0.0)*step(-1.5,vA.w);                                                                     // heat below zero: healing mist, green and soft
  float T=clamp(vA.w*(1.08-t*1.9)+(body-0.45)*0.9+(n2-0.5)*1.1,0.0,1.6)*step(0.11,vA.w);                          // hottest inside and early; cools in patches
  vec3 fire=vec3(2.6,0.34,0.03)*smoothstep(0.08,0.55,T)+vec3(1.9,1.35,0.22)*smoothstep(0.45,1.0,T)+vec3(1.0,1.0,0.8)*smoothstep(1.1,1.6,T);
  vec2 g=vec2(vC.x*vR.x-vC.y*vR.y,vC.x*vR.y+vC.y*vR.x);
  vec3 nn=normalize(vec3(g+(vec2(n1,n2)-0.5)*1.5,0.55));
  float l=clamp(dot(nn,uSunV)*0.6+0.4,0.0,1.0);
  vec3 soot=vec3(0.085,0.070,0.062)*(0.5+n)*(0.12+1.5*l); float cover=a*mix(0.55,0.72,smoothstep(0.5,0.1,T));
  vec3 col=(fire*0.62+soot)*cover; if(mist>0.5){ col=vec3(0.10,0.62,0.24)*a*(0.25+0.9*n)*0.55; cover=a*0.06; }
  if(vA.w<-1.5){
    // thrown dirt and dust, or below -2.5 white water
    float wet=step(vA.w,-2.5), jet=min(vB.y,1.0);
    if(jet>0.0){
      // a stream of clods or drops, not one smooth blade
      float n3=texture2D(tN,vC*vec2(1.25,0.62)+so*1.7).g, n4=texture2D(tN,vC*vec2(2.6,1.4)-so).r;
      float b2=(1.0-d)*0.8+(n3-0.5)*mix(3.2,2.0,wet)+(n4-0.5)*1.5-mix(0.18,0.02,wet)-t*0.55;
      a=smoothstep(0.0,mix(0.3,0.75,wet),b2)*vB.x*(1.0-smoothstep(0.6,1.0,t))*smoothstep(1.0,0.7,d)*smoothstep(-0.05,0.35,vB.z); }
    vec3 c=mix(uSoil*(0.55+0.9*fract(vA.z*13.0))*mix(1.25,0.6,jet),vec3(0.80,0.87,0.92),wet);
    cover=a*mix(mix(0.62,0.95,jet),mix(0.42,0.85,jet),wet);
    col=c*(0.35+1.0*n)*(0.16+1.15*l)*cover; }
  gl_FragColor=vec4(col,cover); }`;

/** soil: the colour of thrown dirt (heat -2) */
export function makeBillow(eye, N = MOBILE ? 220 : 420, soil = [0.2, 0.15, 0.105], near = 0) {
  const w = new Float32Array(N * 3),
    v = new Float32Array(N * 3),
    age = new Float32Array(N).fill(9),
    life = new Float32Array(N).fill(1),
    s0 = new Float32Array(N),
    s1 = new Float32Array(N),
    heat = new Float32Array(N),
    seed = new Float32Array(N),
    str = new Float32Array(N),
    drag = new Float32Array(N),
    pull = new Float32Array(N),
    foot = new Float64Array(N), // the ground under it, as a radius. 0: it is not near any
    far = new Float32Array(N);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new Float32Array(N * 4),
    A = new Float32Array(N * 4),
    D = new Float32Array(N * 4);
  for (const [k, a, n] of [
    ['iP', P, 4],
    ['iA', A, 4],
    ['iB', D, 4],
  ])
    g.setAttribute(k, new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tN: { value: noiseTex() },
      uSunV: { value: new V3() },
      uSoil: { value: new V3(...soil) },
      uNear: { value: near },
      uUpV: { value: new V3() },
    },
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
  let next = 0,
    floor = 0;
  const order = [],
    n = new V3(),
    q = new V3();
  /** p, vel: km and km/s. from, to: radius at the start and end. heat: 1 white-hot, 0.5 dull red, 0.1 smoke alone, -1
      healing mist.
      -2 dirt and dust,
      -3 white water. stretch: 0 a round billow, 2 a jet. g: how hard it falls back, km/s2 */
  function add(p, vel, from, to, secs, ht = 1, stretch = 0, dr = 1.6, delay = 0, g = 0) {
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
    pull[i] = g;
    foot[i] = floor;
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
    mat.uniforms.uUpV.value.copy(eye).normalize().transformDirection(camera.matrixWorldInverse);
    order.length = 0;
    for (let i = 0; i < N; i++) {
      if (age[i] >= 1) continue;
      age[i] += dt / life[i];
      if (age[i] >= 1 || age[i] < 0) continue;
      const o = i * 3,
        f = Math.exp(-dt * drag[i]);
      let r = 0;
      if (pull[i]) {
        const d = (dt * pull[i]) / Math.hypot(w[o], w[o + 1], w[o + 2]);
        for (let k = 0; k < 3; k++) v[o + k] -= w[o + k] * d;
      }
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
      P[m * 4] = w[o] - eye.x;
      P[m * 4 + 1] = w[o + 1] - eye.y;
      P[m * 4 + 2] = w[o + 2] - eye.z;
      const size = s0[i] + (s1[i] - s0[i]) * (1 - Math.pow(1 - t, 2.6));
      P[m * 4 + 3] = foot[i] ? (Math.hypot(w[o], w[o + 1], w[o + 2]) - foot[i]) / size : 99;
      A.set([size, t, seed[i], heat[i]], m * 4);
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
    /** what is added from now on stands on ground at this radius, and fades out where it touches it */
    floor: v => (floor = v),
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
