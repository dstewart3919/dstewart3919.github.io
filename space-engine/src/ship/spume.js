/* White water in the air, and bubbles under the sea: walls of spray, columns, mist, drops. One pool, one draw call.
   Every puff's whole path is worked out in the vertex shader from how it was thrown (with air drag and its fall), so
   thousands of them cost the page nothing once they are made. Positions in the world's own km. */
import * as THREE from 'three';
import { MOBILE, V3, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { LOSS } from '../picture/undersea.js';

const N = MOBILE ? 1300 : 2600;

/** what white water is made of. r: heaps, like cauliflower; g: torn sheets and threads; b: single drops */
let tex = null;

function sprayTex() {
  if (tex) return tex;
  const S = 128,
    px = new Uint8Array(S * S * 4),
    dots = n => Array.from({ length: n * n * 3 }, () => Math.random()),
    // how far to the nearest of n x n scattered points, in cells; and that point's own random number
    near = (P, n, x, y) => {
      const u = (x / S) * n,
        v = (y / S) * n,
        i = Math.floor(u),
        j = Math.floor(v);
      let d = 9,
        e = 9,
        id = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const k = (((j + b + n) % n) * n + ((i + a + n) % n)) * 3,
            q = Math.hypot(i + a + P[k] - u, j + b + P[k + 1] - v);
          if (q < d) {
            e = d;
            d = q;
            id = P[k + 2];
          } else if (q < e) e = q;
        }
      return [d, e, id];
    },
    A = [4, 9, 18].map(n => [n, dots(n)]),
    T = [5, 11].map(n => [n, dots(n)]),
    D = [26, dots(26)];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4,
        h = A.map(([n, P]) => 1 - Math.min(1, near(P, n, x, y)[0])),
        w = near(A[1][1], 9, x, y)[0] * 5,
        t = T.map(([n, P]) => {
          const q = near(P, n, (x + w + S) % S, y);
          return Math.max(0, 1 - (q[1] - q[0]) * 2.4);
        }),
        q = near(D[1], D[0], x, y);
      px[i] = 255 * Math.min(1, h[0] * 0.58 + h[1] * 0.3 + h[2] * 0.16);
      px[i + 1] = 255 * Math.min(1, t[0] * 0.65 + t[1] * 0.5);
      px[i + 2] = 255 * Math.max(0, Math.min(1, (0.05 + 0.34 * q[2] * q[2] - q[0]) * 7 + 0.5));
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

export const MIST = 0, // soft spray
  SHEET = 1, // solid water that tears
  DROPS = 2, // a handful of drops, drawn out along their way
  BUBBLE = 3; // under water: rises, and is gone at the surface

const VS =
  LOG_PARS_V +
  `
attribute vec4 iP, iV, iS, iK; // where (from uOrg) and when, km | speed, life | size, growth, drag, pull | how thick, kind, seed, tint
uniform vec3 uOrg, uUp;
uniform float uNow, uH0;
varying vec2 vC;
varying vec4 vA;
varying vec3 vB;
varying vec2 vR;
varying vec2 vD;
void main(){
  float t=uNow-iP.w, L=iV.w;
  if(t<0.0 || t>=L){ gl_Position=vec4(0.0,0.0,-2.0,1.0); vC=vec2(0.0); vA=vec4(0.0); vB=vec3(0.0); vR=vec2(1.0,0.0); vD=vec2(1.0); return; }
  float k=max(iS.z,0.02), e=exp(-k*t), q=(1.0-e)/k, kind=iK.y;
  vec3 p=iP.xyz+iV.xyz*q-uUp*iS.w*(t-q)/k, v=iV.xyz*e-uUp*iS.w*q;
  float size=iS.x+iS.y*t/(1.0+0.28*t), h=dot(p,uUp)+uH0;
  if(kind>2.5){ float s=max(h+size*0.4,0.0); p-=uUp*s; h-=s; }
  vec4 mv=modelViewMatrix*vec4(p+uOrg,1.0);
  float sc=length(modelViewMatrix[0].xyz);
  vec3 d=(modelViewMatrix*vec4(v,0.0)).xyz;
  float dl=length(d), side=length(d.xy)/max(dl,1e-9), str=kind>1.5 && kind<2.5 ? 2.6 : kind>0.5 && kind<1.5 ? 0.9 : 0.0;
  float an=iK.z*40.0+t*0.35*(fract(iK.z*7.0)-0.5);
  vec2 ax=str>0.0 && side>0.05 ? normalize(d.xy) : vec2(cos(an),sin(an));
  vec2 c=position.xy, off=ax*c.x*(1.0+str*side)+vec2(-ax.y,ax.x)*c.y;
  vC=c; vR=ax;
  mv.xy+=off*size*sc;
  float u=t/L, near=size*sc/max(-mv.z,1e-6);
  vA=vec4(iK.x*smoothstep(0.0,0.05,u)*(1.0-smoothstep(0.55,1.0,u))*(1.0-smoothstep(0.35,1.0,near))*smoothstep(0.004,0.03,-mv.z),u,iK.z,kind);
  vB=vec3(h/size+dot(off,(modelViewMatrix*vec4(uUp,0.0)).xy/sc)*0.9,iK.w,h);
  vD=vec2(-mv.z,size*sc);
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `
#ifdef USE_LOGDEPTHBUF
  vFragDepth-=0.012*min(size*sc,0.3*gl_Position.w);
#endif
}`;

const FS =
  LOG_PARS_F +
  `
uniform sampler2D tN;
uniform vec3 uSunV, uSunC, uAmb, uDeep, uDim;
varying vec2 vC;
varying vec4 vA;
varying vec3 vB;
varying vec2 vR;
varying vec2 vD;
uniform highp sampler2D tSceneD;
uniform vec4 uScene;
uniform float uUnder; // depth of what is drawn already; 1 over the picture's size, log2(far+1), 1: use it
${LOSS}
void main(){
  if(vA.x<=0.002) discard; ` +
  LOG_F +
  `
  float t=vA.y, kind=vA.w, d=length(vC), soft=1.0;
  vec2 so=vec2(vA.z*7.3,vA.z*3.1);
  if(uScene.w>0.5){ // it is drawn after the ship, so that it can stand before it: what else hides it is looked up
    float z=texture2D(tSceneD,gl_FragCoord.xy*uScene.xy).r, far=exp2(z*uScene.z)-1.0;
    soft=z>0.99999 ? 1.0 : smoothstep(-0.25,0.45,(far-vD.x)/vD.y);
    if(soft<0.004) discard;
  }
  vec3 gone=uUnder>0.5 ? exp(-WEXT*vD.x) : vec3(1.0);
  // the sun's way across the puff, in the puff's own turned frame
  vec2 sd=uSunV.xy/max(length(uSunV.xy),0.2), ld=vec2(sd.x*vR.x+sd.y*vR.y,-sd.x*vR.y+sd.y*vR.x)*0.055;
  vec2 w1=vC*0.30+so-vec2(t*0.07,0.0), w2=vC*0.83+so.yx+vec2(t*0.10,t*0.05);
  float a, r1=texture2D(tN,w1).r, r2=texture2D(tN,w2+(r1-0.5)*0.12).r;
  vec3 col;
  if(kind>2.5 && uUnder<0.5) discard;
  if(kind>2.5){ // bubbles: bright rims, thick in the middle of the cloud
    float edge=1.0-smoothstep(0.22,0.95,d+(r1-0.55)*0.75), rim=1.0-smoothstep(0.8,1.0,d); edge*=rim;
    float body=edge*smoothstep(0.30,0.85,r1*0.6+r2*0.5), q1=texture2D(tN,vC*0.95+so*2.3).b, q2=texture2D(tN,vC*1.9+so*4.1+r1*0.1).b;
    float bb=max(q1,q2*0.8)*edge;
    a=vA.x*soft*clamp(body*0.42+bb*0.85*smoothstep(0.1,0.5,r2),0.0,1.0);
    col=(vec3(0.42,0.62,0.66)+bb*0.38)*(uSunC*(0.45+0.35*r2)+uAmb*1.5);
    gl_FragColor=vec4(col*gone*uDim*a,a*0.8*gone.b);
    return;
  }
  if(uUnder>0.5) discard;
  float relief=(r1-texture2D(tN,w1+ld).r)*1.5+(r2-texture2D(tN,w2+ld*1.4).r)*1.0, l;
  if(kind>1.5){ // drops
    vec4 q=texture2D(tN,vC*vec2(0.62,0.95)+so*2.3);
    a=q.b*smoothstep(1.0,0.35,d)*(1.0-0.5*t);
    l=0.75+relief*0.3;
  } else {
    float solid=step(0.5,kind), g=texture2D(tN,vC*vec2(0.42,0.60)+so*1.3+(r1-0.5)*0.15).g;
    float body=1.02-d*1.05+(r1*0.62+r2*0.38-0.62)*1.7-t*0.34;
    // a sheet of water: heaps that break up into threads and then into drops as it goes
    float sheet=body+(g-0.45)*(0.35+1.3*t)-0.10;
    a=mix(smoothstep(0.0,0.60,body)*(0.25+0.75*r2),smoothstep(0.0,0.13,sheet),solid);
    l=0.46+relief*2.6+dot(vec2(vC.x*vR.x-vC.y*vR.y,vC.x*vR.y+vC.y*vR.x),uSunV.xy)*0.42+0.16*uSunV.z;
  }
  a*=vA.x*smoothstep(-0.55,0.25,vB.x)*soft;
  if(a<0.004) discard;
  l=clamp(l,0.0,1.15);
  float thro=pow(clamp(-uSunV.z*0.5+0.5,0.0,1.0),5.0), self=mix(0.42,1.0,smoothstep(-0.4,2.6,vB.x))*(0.82+0.26*fract(vA.z*17.0)); // low down it stands in its own shade
  vec3 c=vec3(0.86,0.90,0.92);
  col=c*(uSunC*self*(0.03+0.66*l+thro*1.2*(1.0-a))+uAmb*(0.8+0.6*r2)*mix(0.6,1.0,self));
  col=mix(col,col*vec3(0.50,0.84,0.88)+uDeep*uSunC*0.35,clamp(vB.y*(1.05-l)*(1.0-0.5*t),0.0,0.7));   // thick water is green in its shade
  gl_FragColor=vec4(col*a,a); }`;

export function makeSpume() {
  const g = new THREE.InstancedBufferGeometry(),
    at = {};
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k of ['iP', 'iV', 'iS', 'iK']) {
    at[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(k, at[k]);
  }
  at.iV.array.fill(0);
  const U = {
      tN: { value: sprayTex() },
      uOrg: { value: new V3() },
      uUp: { value: new V3(0, 0, 1) },
      uNow: { value: 0 },
      uH0: { value: 0 },
      uSunV: { value: new V3() },
      uSunC: { value: new V3(1, 1, 1) },
      uAmb: { value: new V3() },
      uDeep: { value: new V3(0.01, 0.1, 0.1) },
      uDim: { value: new V3(1, 1, 1) }, // what is left of the light down there
      uUnder: { value: 0 },
      tSceneD: { value: null },
      uScene: { value: new THREE.Vector4(1, 1, 1, 0) },
    },
    mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: U,
        vertexShader: VS,
        fragmentShader: FS,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
    ),
    org = new V3(1e9, 0, 0);
  g.instanceCount = N;
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  let next = 0,
    now = 0,
    last = -1,
    from = -1,
    count = 0;
  return {
    mesh,
    U,
    N,
    /** p: km from the world's middle. vel: km/s. size, grow: km, km/s. life: s. thick 0..1. drag: 1/s. pull: km/s2.
        delay: s. tint: how green its shade is */
    add(p, vel, size, grow, life, thick, drag, pull, kind = MIST, delay = 0, tint = 0) {
      if (now > last || org.distanceToSquared(p) > 3600) {
        // nothing left in the air, or far from where the last were made: measure from here
        if (org.distanceToSquared(p) > 9) {
          at.iV.array.fill(0);
          count = N;
          org.copy(p);
        }
      }
      const i = next * 4;
      at.iP.array.set([p.x - org.x, p.y - org.y, p.z - org.z, now + delay], i);
      at.iV.array.set([vel.x, vel.y, vel.z, life], i);
      at.iS.array.set([size, grow, drag, pull], i);
      at.iK.array.set([thick, kind, Math.random(), tint], i);
      if (from < 0) from = next;
      count++;
      next = (next + 1) % N;
      last = Math.max(last, now + delay + life);
    },
    clear() {
      at.iV.array.fill(0);
      count = N;
      from = 0;
      last = -1;
    },
    get live() {
      return now < last;
    },
    /** eye: the camera in the world's own km. sunIn: the sun's direction in the camera's own frame */
    update(dt, eye, sunIn, day, low, R, deep) {
      now += dt;
      if (now > 5000 && now > last) {
        now = 0;
        last = -1;
        at.iV.array.fill(0);
        count = N;
        from = 0;
      }
      mesh.visible = now < last;
      if (from >= 0) {
        for (const k in at) {
          const a = at[k];
          // three.js forgets the ranges once it has sent them; until then they add up
          if (count >= N || a.updateRanges.length > 12) {
            a.clearUpdateRanges();
            a.addUpdateRange(0, N * 4);
          } else if (from + count <= N) a.addUpdateRange(from * 4, count * 4);
          else {
            a.addUpdateRange(from * 4, (N - from) * 4);
            a.addUpdateRange(0, (from + count - N) * 4);
          }
          a.needsUpdate = true;
        }
        from = -1;
        count = 0;
      }
      if (!mesh.visible) return;
      U.uUnder.value = deep > 0 ? 1 : 0;
      const k = deep / 1000;
      U.uDim.value.set(Math.exp(-9 * k) + 0.02, Math.exp(-2.5 * k) + 0.03, Math.exp(-1.5 * k) + 0.035);
      U.uNow.value = now;
      U.uOrg.value.subVectors(org, eye);
      U.uUp.value.copy(org).normalize();
      U.uH0.value = org.length() - R;
      U.uSunV.value.copy(sunIn);
      U.uSunC.value.set(1, 0.42 + 0.54 * low, 0.18 + 0.72 * low).multiplyScalar(1.35 * day);
      U.uAmb.value.set(0.13, 0.18, 0.26).multiplyScalar(0.04 + day);
    },
  };
}
