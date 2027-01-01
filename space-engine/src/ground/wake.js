/* Water that something has disturbed: a square of sea round the ship, a grid that wraps round as the ship goes, where
   the ship's own pressure presses a trench, blasts lift domes and dig holes, and what they push aside runs off as waves
   with foam on them. After the Sea State Ocean app (its blasts, its low jet). surf.js reads it and adds it to the sea.
   Also here, as formulas, what is too wide or too fine for the grid: the rings of a great hit, the ripples of a
   slipstream, and the V that a shock wave draws on the water. Lengths on the map are km (surf.js: vQ), heights m. */
import { SIMS_FULL } from '../engine/settings.js';
import * as THREE from 'three';
import { MOBILE } from '../engine/world.js';

const N = MOBILE ? 256 : 384,
  CELL = 4, // m
  SIZE = (N * CELL) / 1000, // km
  STEP = 1 / 30,
  SEG = 16, // pushes a step can take
  RINGS = 4;

const FS = `
precision highp float;
precision highp sampler2D;
uniform sampler2D uS;
uniform vec4 uC;
uniform vec4 uA[${SEG}], uB[${SEG}];
uniform int uN;
out vec4 o;
#define NN ${N}
#define DX ${CELL.toFixed(1)}
const float S=${(N * CELL).toFixed(1)}, DT=${STEP.toFixed(5)};
vec4 at(ivec2 c){ return texelFetch(uS,ivec2((c.x+NN)%NN,(c.y+NN)%NN),0); }
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec2 q=(vec2(c)+0.5)*DX, w=q+S*floor((uC.xy-q)/S+0.5), w0=q+S*floor((uC.zw-q)/S+0.5);  // which spot of the sea this cell is now, and was
  vec4 s=at(c);
  if(distance(w,w0)>1.0) s=vec4(0.0);
  vec4 a=at(c+ivec2(1,0)), b=at(c-ivec2(1,0)), d=at(c+ivec2(0,1)), e=at(c-ivec2(0,1)), av=(a+b+d+e)*0.25;
  float lap=4.0*(av.x-s.x);
  float v=s.y+(118.0*lap/(DX*DX))*DT;
  v=mix(v,av.y,0.03)*exp(-DT*0.22);
  float h=(s.x+v*DT)*exp(-DT*0.10);
  float steep=length(vec2(a.x-b.x,d.x-e.x))/(2.0*DX);
  float f=max(mix(s.z,av.z,0.012)*exp(-DT*0.20),smoothstep(0.34,0.75,steep)*0.85), bub=mix(s.w,av.w,0.02)*exp(-DT*0.11);
  for(int i=0;i<${SEG};i++){
    if(i>=uN) break;
    vec4 A=uA[i], B=uB[i];
    vec2 l=A.zw-A.xy;
    float t=clamp(dot(w-A.xy,l)/max(dot(l,l),1e-4),0.0,1.0), r=abs(B.x), x=length(w-A.xy-l*t)/r;
    if(x>3.2) continue;
    float g=exp(-x*x), k=B.x<0.0 ? (1.0-x*x)*g : g;
    h+=B.y*k; v+=B.z*k; f=max(f,min(B.w*(B.x<0.0 ? smoothstep(0.35,0.9,x)*exp(-pow(x-1.0,2.0)*3.0) : g),1.25)); bub=max(bub,B.w*g*0.9);
  }
  vec2 m=abs(w-uC.xy)/(S*0.5);
  float edge=1.0-smoothstep(0.86,0.99,max(m.x,m.y));
  o=vec4(clamp(h,-26.0,26.0),clamp(v,-60.0,60.0),f,bub)*mix(0.80,1.0,edge); }`;

/** height, slopes, foam, for surf.js to look up smoothly */
const SHOW = `precision highp float; precision highp sampler2D; uniform sampler2D uS; layout(location=0) out vec4 o;
#define NN ${N}
vec4 at(ivec2 c){ return texelFetch(uS,ivec2((c.x+NN)%NN,(c.y+NN)%NN),0); }
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec4 s=at(c), a=at(c+ivec2(1,0)), b=at(c-ivec2(1,0)), d=at(c+ivec2(0,1)), e=at(c-ivec2(0,1));
  o=vec4(s.x,vec2(a.x-b.x,d.x-e.x)/${(2 * CELL).toFixed(1)},s.z); }`;

/** for both of the sea's shaders */
export const WAKE_GLSL = `
uniform highp sampler2D tWk; uniform vec4 uWk; // middle of the square, 1 over its size, how much of it shows
uniform vec4 uJwA;
uniform vec4 uJwB; // the ship low over the water: where, heading | how hard it presses, shock, slope of the shock's line, breadth
uniform vec4 uRg[${RINGS}], uRgK[${RINGS}]; // rings from great hits: middle, radius (km), height (m) | wavelength, breadth of the train (km), foam
float wkMask(vec2 q){ vec2 m=abs(q-uWk.xy)*uWk.z*2.0; return uWk.w*(1.0-smoothstep(0.80,0.95,max(m.x,m.y))); }
// height of the rings, m
float ringH(vec2 q){
  float h=0.0;
  for(int i=0;i<${RINGS};i++){
    if(uRg[i].w==0.0) break;
    float x=(length(q-uRg[i].xy)-uRg[i].z)/uRgK[i].y;
    if(abs(x)>2.6) continue;
    h+=uRg[i].w*exp(-x*x)*cos(x*uRgK[i].y/uRgK[i].x*6.2831853);
  }
  return h;
}
`;

export const WAKE_F = `
// the slipstream's ripples, the shock's V and the rings: slope, foam, roughness
void wkFine(vec2 q, vec3 P, float dist, inout vec2 sl, inout float fo, inout float rg){
  if(uJwB.x>0.0 || uJwB.y>0.0){
    vec2 d=(q-uJwA.xy)*1000.0/uJwB.w, pp=vec2(-uJwA.w,uJwA.z);
    float b=-dot(d,uJwA.zw), a=dot(d,pp), w=6.0+max(b,0.0)*0.2;
    float e=smoothstep(-15.0,-3.0,b)*exp(-max(b,0.0)/60.0)*exp(-a*a/(w*w))*uJwB.x, f=1.0-smoothstep(0.4,1.6,dist);
    if(e>0.01){ // scoured into fine, hurrying ripples
      float n=vno(vec3(b*0.3-uTime*9.0,a*0.8,3.0));
      sl+=(pp*cos(a*5.2+n*7.0)*0.26+uJwA.zw*cos(b*3.4-uTime*40.0+n*8.0)*0.22+(vec2(vno(vec3(d*2.6+uTime*5.0,1.0)),vno(vec3(d*2.6-uTime*5.0,7.0)))-0.5)*0.55)*e*f;
      rg+=0.10*e; fo+=smoothstep(0.5,0.85,vno(vec3(b*0.09-uTime*2.0,a*1.7,5.0))*0.7+0.3*n)*e*0.85;
    }
    if(uJwB.y>0.0 && b>-4.0 && b<520.0){ // past the speed of sound its shock draws a V on the water
      float x=(abs(a)-b*uJwB.z)/(1.4+b*0.014), g=exp(-x*x)*exp(-max(b,0.0)/240.0)*uJwB.y;
      sl+=pp*sign(a)*x*g*0.60; fo+=g*(0.18+0.85*vno(vec3(d*0.9,2.0))); rg+=g*0.12;
    }
  }
  for(int i=0;i<${RINGS};i++){
    if(uRg[i].w==0.0) break;
    vec2 d=q-uRg[i].xy;
    float r=max(length(d),1e-5), x=(r-uRg[i].z)/uRgK[i].y;
    if(abs(x)>2.6) continue;
    float k=6.2831853/uRgK[i].x, g=exp(-x*x)*uRg[i].w, ph=x*uRgK[i].y*k;
    sl-=d/r*(-g*sin(ph)*k-2.0*x/uRgK[i].y*g*cos(ph))*0.001*-1.0;
    float tn=vno(vec3(q*7.0/uRgK[i].x,4.0))*0.5+vno(vec3(q*19.0/uRgK[i].x,9.0))*0.3+vno(vec3(q*52.0/uRgK[i].x,2.0))*0.2;
    fo+=uRgK[i].z*exp(-x*x)*smoothstep(0.40,0.62,tn+0.16*cos(ph))*smoothstep(-0.2,0.7,cos(ph));
  }
}
`;

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
  scene = new THREE.Scene(),
  cam = new THREE.Camera();
quad.frustumCulled = false;
scene.add(quad);

const pass = (fragmentShader, uniforms) =>
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.0,1.0); }',
      fragmentShader,
    }),
  v = value => ({ value }),
  v4 = () => new THREE.Vector4(0, 0, 0, 0);

export function makeWake() {
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  none.needsUpdate = true;
  const U = {
      tWk: v(none),
      uWk: v(new THREE.Vector4(0, 0, 1 / SIZE, 0)),
      uJwA: v(new THREE.Vector4(0, 0, 1, 0)),
      uJwB: v(new THREE.Vector4(0, 0, 0, 4.4)),
      uRg: v(Array.from({ length: RINGS }, v4)),
      uRgK: v(Array.from({ length: RINGS }, () => new THREE.Vector4(1, 1, 0, 0))),
    },
    A = Array.from({ length: SEG }, v4),
    B = Array.from({ length: SEG }, v4),
    due = [],
    later = [],
    rings = [];
  let T = null,
    out = null,
    sim = null,
    show = null,
    cur = 0,
    acc = 0,
    live = 0,
    now = 0,
    wipe = true;
  const ctr = new THREE.Vector2(),
    was = new THREE.Vector2();
  function build() {
    const t = (type, filter) =>
      new THREE.WebGLRenderTarget(N, N, {
        type,
        minFilter: filter,
        magFilter: filter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        depthBuffer: false,
        generateMipmaps: false,
      });
    const kind = SIMS_FULL ? THREE.FloatType : THREE.HalfFloatType; // waves of metres, and they die away: 16 bits are enough
    T = [t(kind, THREE.NearestFilter), t(kind, THREE.NearestFilter)];
    out = t(THREE.HalfFloatType, THREE.LinearFilter);
    sim = pass(FS, { uS: v(null), uC: v(v4()), uA: v(A), uB: v(B), uN: v(0) });
    show = pass(SHOW, { uS: v(null) });
    U.tWk.value = out.texture;
  }
  const draw = (r, m, to) => {
    quad.material = m;
    r.setRenderTarget(to);
    r.render(scene, cam);
  };
  const self = {
    U,
    SIZE,
    get live() {
      return live > 0;
    },
    /** a push along a line from (x0, y0) to (x1, y1), km on the map. r: how broad, m (below 0: a trench with raised
        lips). dh: raised at once, m; dv: set moving, m/s; foam 0..1 */
    line(x0, y0, x1, y1, r, dh, dv, foam) {
      due.push([x0, y0, x1, y1, r, dh, dv, foam]);
      live = 14;
    },
    push(x, y, r, dh, dv, foam) {
      self.line(x, y, x, y, r, dh, dv, foam);
    },
    /** the same, for some time: f(share of it gone by, dt) is called every step */
    during(t0, t1, f) {
      later.push({ a: now + t0, b: now + t1, t0: now + t0, f });
      live = Math.max(live, t1 + 12);
    },
    /** the wave train of a great hit. R: size of the hit, km */
    ring(x, y, R, k = 1) {
      if (rings.length >= RINGS) rings.shift();
      const L = R * 2.1,
        c = Math.sqrt((9.81 * L * 1000) / 6.2832) / 1000; // km/s: waves of this length in deep water
      rings.push({ x, y, R, L, c, t: 0, k: Math.min(R * 60, 26) * k, end: 60 + Math.sqrt(R) * 40 });
    },
    clear() {
      due.length = later.length = rings.length = 0;
      live = 0;
      wipe = true;
      U.uWk.value.w = 0;
      for (const g of U.uRg.value) g.w = 0;
    },
    warm(r) {
      if (!T) build();
      const keep = r.getRenderTarget();
      sim.uniforms.uS.value = T[0].texture;
      draw(r, sim, T[1]);
      show.uniforms.uS.value = T[0].texture;
      draw(r, show, out);
      r.setRenderTarget(keep);
      wipe = true;
    },
    rings,
    /** the rings go on */
    roll(dt) {
      for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += dt) > rings[i].end) rings.splice(i, 1);
      for (let i = 0; i < RINGS; i++) {
        const g = rings[i],
          a = U.uRg.value[i],
          b = U.uRgK.value[i];
        if (!g) {
          a.w = 0;
          continue;
        }
        // the train goes at half the speed of its waves, a little more in a sea that is not deep for it
        const q = g.R * 1.2 + Math.max(g.c * 0.62, Math.min(0.17, g.R * 0.2)) * g.t;
        a.set(g.x, g.y, q, g.k * Math.min(1, g.t * 1.4) * Math.sqrt((g.R * 1.2) / q) * Math.max(0, 1 - g.t / g.end));
        b.set(g.L, g.R * (0.75 + g.t * 0.05), 0.75 * Math.max(0, 1 - (g.t / g.end) * 2.2), 0);
      }
    },
    /** at: the middle of the square, km on the map */
    update(dt, r, at) {
      self.roll(dt);
      if (live <= 0) {
        U.uWk.value.w = 0;
        wipe = true;
        return;
      }
      live -= dt;
      if (!T) build();
      const keep = r.getRenderTarget(),
        auto = r.autoClear;
      r.autoClear = false;
      if (wipe) {
        wipe = false;
        r.setClearColor(0, 0);
        for (const t of T) {
          r.setRenderTarget(t);
          r.clear(true, false, false);
        }
        ctr.copy(at);
        acc = STEP;
      }
      acc = Math.min(acc + dt, STEP * 4);
      let n = 0;
      while (acc >= STEP) {
        acc -= STEP;
        now += STEP;
        for (let i = later.length - 1; i >= 0; i--) {
          const e = later[i];
          if (now < e.a) continue;
          e.f((now - e.a) / Math.max(e.b - e.a, STEP), STEP);
          if (now >= e.b) later.splice(i, 1);
        }
        was.copy(ctr);
        ctr.copy(at);
        const k = Math.min(due.length, SEG);
        for (let i = 0; i < k; i++) {
          const d = due[i];
          A[i].set(d[0] * 1000, d[1] * 1000, d[2] * 1000, d[3] * 1000);
          B[i].set(d[4], d[5], d[6], d[7]);
        }
        due.splice(0, k);
        const u = sim.uniforms;
        u.uS.value = T[cur].texture;
        u.uC.value.set(ctr.x * 1000, ctr.y * 1000, was.x * 1000, was.y * 1000);
        u.uN.value = k;
        draw(r, sim, T[1 - cur]);
        cur = 1 - cur;
        n++;
      }
      if (n) {
        show.uniforms.uS.value = T[cur].texture;
        draw(r, show, out);
      }
      r.setRenderTarget(keep);
      r.autoClear = auto;
      U.uWk.value.set(ctr.x, ctr.y, 1 / SIZE, Math.min(1, live / 3));
    },
  };
  return self;
}
