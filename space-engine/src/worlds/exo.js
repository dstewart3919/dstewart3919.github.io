/* Worlds of other suns. Where a planet is known to be there it has its real name, but nobody has seen one from close
   by: what it looks like is made up here, always the same for the same star.
   There are two bodies to do it with, one of rock and one of gas, and they are dressed anew for each star: the
   graphics chip paints their maps (a second or less, in the jump), and the rock world's sea, ice, clouds, air and
   green come from the same terraforming everything else has (terra.js). */
import * as THREE from 'three';
import { V3, AU, SUN_AT, SUN_KM, state, clamp, V4 } from '../engine/world.js';
import { SUN, EXO, EXOG, Sys } from './worlds.js';
import { Light } from '../engine/light.js';
import { tint } from './stars.js';
import * as Sun from '../sun/sun.js';

const seedOf = s => {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  },
  rng = s => () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

const NOISE = `
precision highp float;
varying vec2 vUv;
uniform vec3 uSeed;
uniform float uMode;
vec3 h3(vec3 p){
  p=fract(p*vec3(0.1031,0.1030,0.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx)*2.0-1.0;
}
float gn(vec3 x){
  vec3 i=floor(x), f=fract(x), u=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);
}
float fbm(vec3 p, int n){
  float s=0.0, a=0.5;
  for(int i=0;i<9;i++){
    if(i>=n) break;
    s+=a*gn(p);
    p=p*2.03+vec3(1.7,9.2,3.1);
    a*=0.5;
  }
  return s;
}
float rid(vec3 p, int n){
  float s=0.0, a=0.5, w=1.0;
  for(int i=0;i<8;i++){
    if(i>=n) break;
    float r=1.0-abs(gn(p))*1.7;
    r*=r*w;
    w=clamp(r*1.6,0.0,1.0);
    s+=a*r;
    p=p*2.07+vec3(5.1,1.3,7.7);
    a*=0.5;
  }
  return s;
}
vec3 dirOf(){ float lo=(vUv.x-0.5)*6.2831853, la=(vUv.y-0.5)*3.14159265; return vec3(cos(la)*cos(lo),cos(la)*sin(lo),sin(la)); }\n`;

const ROCK =
  NOISE +
  `uniform vec4 uK; uniform vec3 uA, uB, uC, uD; // uK: continents, mountains, craters, rivers. colours: low, middle, high, dust
float pit(vec3 d, float f, float dens){
  vec3 p=d*f, i=floor(p);
  float s=0.0;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 c=i+vec3(float(x),float(y),float(z)), o=h3(c+uSeed.zxy)*0.5+0.5;
    if(o.x>dens) continue;
    float r=0.18+0.32*o.y*o.y, q=length(p-c-0.5-(o-0.5)*0.6)/r;
    if(q<2.0) s+=(q<1.0 ? -1.0+1.25*q*q*q : 0.25*exp(-(q-1.0)*4.0))*r*2.2;
  }
  return s;
}
float height(vec3 d){
  vec3 p=d*1.35+uSeed;
  vec3 w=vec3(fbm(p+3.1,4),fbm(p+7.7,4),fbm(p+11.3,4));
  float c=fbm(p+w*1.1,7)*uK.x;
  float m=rid(d*2.6+uSeed.yzx+w*0.5,7), belt=smoothstep(-0.05,0.30,fbm(d*1.8+uSeed.zyx,4));
  float h=0.46+c*0.62+uK.y*belt*(m-0.35)*0.42;
  float cr=pit(d,3.0,0.5)*0.30+pit(d,7.0,0.45)*0.13+pit(d,17.0,0.45)*0.05;
  h+=uK.z*cr*0.55;
  h-=uK.w*0.10*pow(rid(d*4.2+uSeed.zyx+w*0.8,5),3.0);
  return clamp(h+0.02*fbm(d*24.0+uSeed,4),0.0,1.0);
}
void main(){
  vec3 d=dirOf();
  float h=height(d);
  if(uMode<0.5){
    float v=floor(h*65535.0);
    gl_FragColor=vec4(floor(v/256.0)/255.0,mod(v,256.0)/255.0,0.0,1.0);
    return;
  }
  float a=fbm(d*3.1+uSeed*1.7,6), b=fbm(d*17.0+uSeed,6), e=fbm(d*70.0+uSeed.yxz,4), str=0.5+0.5*sin(h*46.0+a*7.0);
  vec3 c=mix(uA,uB,smoothstep(0.34,0.52,h+a*0.18));
  c=mix(c,uC,smoothstep(0.56,0.80,h+b*0.10));
  c=mix(c,uD,smoothstep(0.02,0.30,a+0.25*b)*0.62);
  c*=0.86+0.16*str*smoothstep(0.4,0.7,h);
  c*=1.0+b*0.9+e*0.7;
  c*=1.0+uK.z*0.25*pit(d,17.0,0.45);
  gl_FragColor=vec4(pow(clamp(c,0.0,1.0),vec3(1.0/2.2)),1.0);
  }`;

const GAS =
  NOISE +
  `
uniform vec4 uK;
uniform vec3 uA, uB, uC, uD;
void main(){
  vec3 d=dirOf();
  float z=d.z;
  vec3 q=vec3(d.xy*1.2,z*3.0)+uSeed;
  float w=fbm(q*1.6,6);
  float jet=gn(vec3(z*uK.x,1.3,uSeed.x))*0.5;
  float a=atan(d.y,d.x);
  vec3 r=vec3(cos(a+jet*3.0)*cos(asin(z)),sin(a+jet*3.0)*cos(asin(z)),z);
  vec3 tw=vec3(fbm(r*vec3(4.0,4.0,9.0)+uSeed,6),fbm(r*vec3(4.0,4.0,9.0)+uSeed.yzx,6),0.0);
  float zz=z+tw.x*uK.y*0.11+w*0.02;
  float b1=gn(vec3(zz*uK.x,uSeed.y,2.0))*1.4, b2=gn(vec3(zz*uK.x*2.7,uSeed.z,5.0)), fine=fbm(r*vec3(9.0,9.0,46.0)+tw*2.6+uSeed,6);
  float k=b1+b2*0.45+fine*0.55*uK.z;
  vec3 c=mix(uA,uB,smoothstep(-0.45,0.10,k));
  c=mix(c,uC,smoothstep(0.08,0.62,k));
  c=mix(c,uD,smoothstep(0.10,0.42,tw.y+0.4*fine)*0.55*(1.0-abs(z)));
  vec3 s=normalize(vec3(cos(uSeed.x),sin(uSeed.x),-0.38+0.2*sin(uSeed.y)));
  vec3 dv=d-s;
  dv.z*=1.9;
  float sd=length(dv)/(0.10+0.12*uK.w);
  if(uK.w>0.0 && sd<1.7){
    float ring=sin(sd*13.0+tw.x*7.0+atan(dv.z,dv.x*s.y-dv.y*s.x)*1.0)*0.5+0.5;
    c=mix(c,mix(uD*1.1,uC,ring*0.55),1.0-smoothstep(0.75,1.25,sd+tw.x*0.4));
  }
  c*=1.0+fine*0.35; c*=mix(1.0,0.72,smoothstep(0.75,1.0,abs(z))); gl_FragColor=vec4(pow(clamp(c,0.0,1.0),vec3(1.0/2.2)),1.0); }`;

const uni = () => ({
    uSeed: { value: new V3() },
    uMode: { value: 0 },
    uK: { value: V4() },
    uA: { value: new V3() },
    uB: { value: new V3() },
    uC: { value: new V3() },
    uD: { value: new V3() },
  }),
  cam = new THREE.Camera(),
  scene = new THREE.Scene(),
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));

quad.frustumCulled = false;
scene.add(quad);
let mats = null;

/** paint a world's maps. Returns { day: texture, elev, w, h } */
export function paint(renderer, B) {
  const Rr = B.recipe,
    gas = B.gas;
  if (!mats) {
    const V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
    mats = {
      rock: new THREE.ShaderMaterial({ uniforms: uni(), vertexShader: V, fragmentShader: ROCK, depthTest: false }),
      gas: new THREE.ShaderMaterial({ uniforms: uni(), vertexShader: V, fragmentShader: GAS, depthTest: false }),
    };
  }
  const m = gas ? mats.gas : mats.rock,
    U = m.uniforms;
  U.uSeed.value.set(...Rr.seed);
  U.uK.value.set(...Rr.k);
  for (const [i, k] of ['uA', 'uB', 'uC', 'uD'].entries()) U[k].value.set(...Rr.col[i]);
  quad.material = m;
  const was = renderer.getRenderTarget(),
    old = B.painted;
  const W = gas ? 1024 : 2048,
    rt = new THREE.WebGLRenderTarget(W, W / 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  rt.texture.wrapS = THREE.RepeatWrapping;
  rt.texture.anisotropy = 8;
  U.uMode.value = 1;
  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  let elev = new Uint16Array(2),
    w = 1,
    h = 1;
  if (!gas) {
    w = 1024;
    h = 512;
    const r2 = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }),
      px = new Uint8Array(w * h * 4);
    U.uMode.value = 0;
    renderer.setRenderTarget(r2);
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(r2, 0, 0, w, h, px);
    elev = new Uint16Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const o = ((h - 1 - y) * w + x) * 4;
        elev[y * w + x] = px[o] * 256 + px[o + 1];
      }
    r2.dispose();
  }
  renderer.setRenderTarget(was);
  B.painted = rt;
  if (old) old.dispose();
  return { day: rt.texture, elev, w, h };
}

/* what kind of place it is */
const KINDS = {
  // terra: air, cloud, sea, ice, life
  living: {
    terra: [1, 0.9, 0.55, 0.32, 1],
    k: [1.1, 1, 0, 0.6],
    col: [
      [0.3, 0.22, 0.13],
      [0.36, 0.28, 0.17],
      [0.34, 0.31, 0.28],
      [0.44, 0.33, 0.18],
    ],
    say: 'Seas, clouds and something green',
  },
  ocean: {
    terra: [1, 1.15, 0.86, 0.22, 0.45],
    k: [1.0, 0.9, 0, 0.3],
    col: [
      [0.16, 0.13, 0.11],
      [0.26, 0.22, 0.17],
      [0.32, 0.29, 0.25],
      [0.34, 0.27, 0.18],
    ],
    say: 'Almost all ocean',
  },
  ice: {
    terra: [0.7, 0.45, 0.4, 1, 0],
    k: [0.9, 1.1, 0.25, 0.2],
    col: [
      [0.28, 0.32, 0.38],
      [0.44, 0.48, 0.54],
      [0.6, 0.65, 0.7],
      [0.36, 0.38, 0.4],
    ],
    say: 'Frozen over',
  },
  desert: {
    terra: [0.55, 0.12, 0, 0.05, 0],
    k: [1.0, 1.0, 0.25, 1],
    col: [
      [0.33, 0.14, 0.06],
      [0.5, 0.27, 0.12],
      [0.58, 0.4, 0.24],
      [0.62, 0.42, 0.2],
    ],
    say: 'Dry, dusty and wide open',
  },
  violet: {
    terra: [0.6, 0.3, 0.16, 0.1, 0],
    k: [1.1, 1.0, 0.15, 0.8],
    col: [
      [0.13, 0.1, 0.17],
      [0.27, 0.2, 0.3],
      [0.4, 0.33, 0.38],
      [0.42, 0.26, 0.24],
    ],
    say: 'Purple rock and shallow lakes',
  },
  scorched: {
    terra: [0.1, 0, 0, 0, 0],
    k: [0.9, 1.3, 0.5, 0.4],
    col: [
      [0.045, 0.035, 0.035],
      [0.12, 0.07, 0.05],
      [0.3, 0.13, 0.05],
      [0.42, 0.22, 0.06],
    ],
    say: 'Scorched black, close to its star',
  },
  barren: {
    terra: [0, 0, 0, 0, 0],
    k: [0.7, 0.7, 1, 0],
    col: [
      [0.13, 0.125, 0.12],
      [0.24, 0.225, 0.21],
      [0.36, 0.34, 0.32],
      [0.2, 0.17, 0.14],
    ],
    say: 'Bare, cratered rock',
  },
};

const GASES = [
  [
    [0.42, 0.24, 0.13],
    [0.72, 0.55, 0.38],
    [0.86, 0.78, 0.66],
    [0.6, 0.24, 0.1],
  ],
  [
    [0.08, 0.18, 0.42],
    [0.18, 0.4, 0.66],
    [0.55, 0.74, 0.84],
    [0.85, 0.88, 0.9],
  ],
  [
    [0.1, 0.26, 0.24],
    [0.26, 0.52, 0.44],
    [0.66, 0.8, 0.62],
    [0.2, 0.34, 0.5],
  ],
  [
    [0.22, 0.1, 0.26],
    [0.48, 0.28, 0.46],
    [0.78, 0.62, 0.7],
    [0.86, 0.5, 0.32],
  ],
  [
    [0.05, 0.05, 0.09],
    [0.14, 0.13, 0.24],
    [0.34, 0.24, 0.32],
    [0.6, 0.22, 0.12],
  ],
];

/* planets that are really known: rock world's letter and kind, gas world's letter */
const KNOWN = {
  'Proxima Centauri': ['b', 'violet'],
  'Alpha Centauri': [null, 'living'],
  "Barnard's Star": ['b', 'scorched'],
  'Lalande 21185': ['b', 'desert'],
  'Epsilon Eridani': [null, 'ice', 'b'],
  'Ross 128': ['b', 'ocean'],
  'Tau Ceti': ['e', 'desert'],
  "Luyten's Star": ['b', 'living'],
  "Teegarden's Star": ['b', 'ocean'],
  'Gliese 581': ['c', 'violet', 'b'],
  'TRAPPIST-1': ['e', 'living'],
  '51 Pegasi': [null, 'barren', 'b'],
  '55 Cancri': ['e', 'scorched', 'd'],
  'HD 209458': [null, 'desert', 'b'],
  'Kepler-186': ['f', 'ice'],
  'Kepler-452': ['b', 'living'],
  Pollux: [null, 'scorched', 'b'],
  'Wolf 359': [null, 'barren'],
  Fomalhaut: [null, 'ice'],
  Vega: [null, 'desert'],
  Sirius: [null, 'barren'],
};

/** what is at a star: its size (suns), colour, and its two worlds */
export function plan(star) {
  const r = rng(seedOf(star.name));
  r();
  r();
  const K = KNOWN[star.name] || [],
    T = star.T,
    bc = T < 4500 ? 1.3 * ((4500 - T) / 1000) ** 2 : T > 1e4 ? 6 * Math.log10(T / 1e4) : 0,
    L = star.lum * Math.pow(10, 0.4 * bc),
    size = clamp(Math.sqrt(L) * (5772 / T) ** 2, 0.12, 900),
    names = Object.keys(KINDS),
    kind = K[1] || names[Math.floor(r() * names.length)],
    hot = kind === 'scorched' ? 0.35 : kind === 'ice' ? 1.7 : 1,
    au = clamp(Math.sqrt(L) * hot, 0.012, 60),
    G = GASES[Math.floor(r() * GASES.length)],
    lit = 0.8 + 0.4 * r();
  const sd = () => [r() * 60 + 3, r() * 60 + 3, r() * 60 + 3],
    q = KINDS[kind],
    sh = c => c.map(v => v * (0.85 + 0.3 * r()));
  return {
    star,
    size,
    T,
    L,
    au,
    kind,
    say: q.say,
    rock: { real: !!K[0], title: star.name + ' ' + (K[0] || 'b'), seed: sd(), k: q.k, col: q.col.map(sh), terra: q.terra },
    gas: {
      real: !!K[2],
      title: star.name + ' ' + (K[2] || 'c'),
      seed: sd(),
      k: [7 + r() * 9, 0.5 + r(), 0.6 + 0.7 * r(), r() < 0.6 ? r() : 0],
      col: G.map(c => c.map(v => v * lit)),
    },
    d1: [r() * 6.28, (r() - 0.5) * 0.3],
    d2: [r() * 6.28, (r() - 0.5) * 0.3],
    far: au * (2.6 + 3 * r()),
    tilt: [r() * 0.8, r() * 6.28, r() * 0.5, r() * 6.28],
  };
}

/** give the two bodies the looks of a star's worlds, for the first time or again */
export function prepare(P) {
  EXO.next = P.rock;
  EXOG.next = P.gas;
  for (const w of [EXO, EXOG]) if (!w.awake && !w.coming) w.recipe = w.next;
}

EXO.paint = r => paint(r, EXO);
EXOG.paint = r => paint(r, EXOG);
let home = null;
const _q = new THREE.Quaternion(),
  _a = new V3();

/** move the scene to a star. P: from plan() */
export function enter(P, renderer) {
  SUN.leave(!Sys.star);
  if (!Sys.star) home = { phase: SUN.state.phase, integ: SUN.state.integ, G: SUN.G, light: Light.col.clone(), title: SUN.title };
  Sys.star = P.star;
  Sys.plan = P;
  SUN_AT.copy(Sys.at);
  SUN.title = P.star.name;
  SUN.the = P.star.name;
  SUN.state.phase = 'alive';
  SUN.state.integ = 1;
  SUN.G = SUN.G0 = P.size;
  const c = tint(P.T, new V3()),
    s = tint(5772, new V3());
  c.divide(s);
  c.divideScalar(Math.max(c.x, c.y, c.z));
  Light.col.copy(c).lerp(_a.set(1, 1, 1), 0.35);
  Sun.hue(c, P.T);
  const put = (w, r, d) => {
    w.C.copy(Sys.at).add(_a.set(Math.cos(d[1]) * Math.cos(d[0]), Math.cos(d[1]) * Math.sin(d[0]), Math.sin(d[1])).multiplyScalar(r * AU));
    w.au = r / Math.max(1e-6, Math.sqrt(P.L));
  };
  put(EXO, Math.max(P.au, (P.size * SUN_KM * 6) / AU), P.d1);
  put(EXOG, Math.max(P.far, (P.size * SUN_KM * 14) / AU), P.d2);
  for (const [w, o] of [
    [EXO, 0],
    [EXOG, 2],
  ]) {
    w.Q.setFromAxisAngle(_a.set(0, 0, 1), P.tilt[o + 1]).multiply(_q.setFromAxisAngle(_a.set(1, 0, 0), P.tilt[o]));
    w.Qi.copy(w.Q).invert();
    w.pole.set(0, 0, 1).applyQuaternion(w.Q);
    w.title = w.the = w.next.title;
    w.look = [w.gas ? 0.5 : 0.35, ...P[w.gas ? 'gas' : 'rock'].col[2].map((v, i, a) => v / Math.max(...a))];
  }
  {
    const t = P.rock.terra,
      B = { air: t[0], cloud: t[1], sea: t[2], ice: t[3], life: t[4] };
    EXO.born = B;
    Object.assign(EXO.terra, B);
    Object.assign(EXO.want, B);
    EXO.fresh = null;
  }
  for (const w of [EXO, EXOG]) {
    w.seen = false;
    if (w.awake && w.recipe !== w.next) {
      w.recipe = w.next;
      w.ground.remake(renderer);
      w.end.rebuild();
    } else w.recipe = w.next;
    w.tint = P[w.gas ? 'gas' : 'rock'].col[1];
    w.track();
  }
}

/** back to our own sun */
export function leave() {
  if (!Sys.star) return;
  Sys.star = Sys.plan = null;
  SUN.title = home.title;
  SUN.the = 'the sun';
  SUN.state.phase = home.phase;
  SUN.state.integ = home.integ;
  SUN.G = home.G;
  SUN.G0 = 1;
  Light.col.copy(home.light);
  Sun.hue(null);
  SUN.back();
  void state;
}
