/* Everything a small blast throws: stones, clods and slabs of turf that fly, bounce, roll and come to rest, grit, and
   puffs of dust, thrown earth and fire. From the user's Terrain Destruction System (js/debris.js). Clods burst where
   they land and become loose ground again; a slide carries off what lies on it.
   There is one set of it for all worlds. It lives on the square of ground that was hit last (ground/fields.js), in that
   square's own units, with y up; when another square is hit, what is still in the air is carried over (move). */
import * as THREE from 'three';
import { MOBILE, V3, V4, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, rand as rr } from '../engine/world.js';
import { N, CELL, HALF, clamp, mix, smooth, noise } from '../ground/cells.js';

const rnd = Math.random,
  FREE = 0,
  FLY = 1,
  REST = 2,
  up = { x: 0, y: 1, z: 0 };

/* ---------- shapes ---------- */
/** a ball cut by flat planes, then roughened */
function rockGeo(detail, cuts, rough, sd) {
  const g = new THREE.IcosahedronGeometry(1, detail),
    p = g.attributes.position,
    P = [];
  for (let i = 0; i < cuts; i++) {
    const a = i * 2.39996 + noise(i * 3.1 + sd, 1) * 0.9,
      b = clamp(1 - ((i + 0.5) / cuts) * 2 + noise(i * 7.7, sd) * 0.35, -1, 1),
      s = Math.sqrt(1 - b * b);
    P.push([Math.cos(a) * s, b, Math.sin(a) * s, 0.58 + 0.24 * (noise(i * 5.3, sd + 9) * 0.5 + 0.5) + (i % 3 ? 0 : 0.1)]);
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    let r = 1;
    for (const c of P) {
      const d = x * c[0] + y * c[1] + z * c[2];
      if (d > 0.05) r = Math.min(r, c[3] / d);
    }
    r *= 1 + rough * noise(x * 3.1 + sd, y * 3.1 + z * 2.3) + rough * 0.5 * noise(x * 7 + sd, z * 7 + y * 5);
    p.setXYZ(i, x * r, y * r, z * r);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** a torn piece of turf: ragged outline, soil and roots below */
function slabGeo(sd) {
  const n = 9,
    top = [],
    bot = [],
    v = [],
    c = [0, 0.2, 0],
    b = [0.05, -0.56, 0];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      r = 0.74 + 0.34 * noise(i * 2.7 + sd, 4);
    top.push([Math.cos(a) * r, 0.15 + 0.05 * noise(i, sd), Math.sin(a) * r]);
    bot.push([Math.cos(a) * r * 0.72, -0.3 - 0.2 * Math.abs(noise(i * 3, sd)), Math.sin(a) * r * 0.72]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    v.push(...c, ...top[j], ...top[i], ...top[i], ...top[j], ...bot[i], ...top[j], ...bot[j], ...bot[i], ...b, ...bot[i], ...bot[j]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

function inst(base, attrs, n) {
  const g = new THREE.InstancedBufferGeometry(),
    out = {};
  g.index = base.index;
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  for (const k of attrs) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(k, a);
    out[k] = a;
  }
  g.instanceCount = 0;
  return [g, out];
}

const send = (a, from, n) => {
  a.clearUpdateRanges();
  a.addUpdateRange(from * 4, n * 4);
  a.needsUpdate = true;
};

/* ---------- shaders ---------- */
const U = {
  uSun: { value: new V3(0, 1, 0) }, // in the square's own directions
  uSunC: { value: new V3(1, 1, 1) },
  uAmb: { value: new V3(0.1, 0.13, 0.18) },
  uEye: { value: new V3() },
  uL: { value: V4() }, // a blast's light: where, how strong
  uNow: { value: 0 },
  uG: { value: 9.81 },
  uLay: { value: 0 },
  uPx: { value: 0.001 },
  uEarth: { value: [new V3(), new V3(), new V3(), new V3()] },
  uTint: { value: [new V3(), new V3(), new V3(), new V3()] }, // turns the picture of each layer to its colour here
  uPics: { value: V4() }, // and which picture that is (fields.js, soilOf)
  tWn: { value: null },
  tGround: { value: null },
  tSA: { value: null },
  tSB: { value: null },
  // the ground's own colour here, off the maps the ground is painted from, and the one the blast was mixed with
  tDay: { value: null },
  tSharp: { value: null },
  uShC: { value: V4() },
  uLand: { value: V4() }, // w: is there one?
  uAt: { value: [new V3(), new V3(), new V3()] }, // the square's middle and sides on the round world
};

const LAND = `
uniform sampler2D tDay, tSharp; uniform vec4 uShC, uLand; uniform vec3 uAt[3];
vec3 landK(vec3 p){
  if(uLand.w<=0.0) return vec3(1.0);
  vec3 up=normalize(uAt[0]+uAt[1]*p.x+uAt[2]*p.z);
  float lo=atan(up.y,up.x)/6.2831853+0.5;
  vec3 c=pow(textureLod(tDay,vec2(lo,asin(clamp(up.z,-1.0,1.0))/3.14159265+0.5),0.0).rgb,vec3(2.2));
  vec2 q=vec2(lo,0.5-0.5*log((1.0+up.z)/(1.0-up.z))/6.2831853)-uShC.xy;
  q.x-=floor(q.x);
  q/=uShC.z;
  if(uShC.w>0.0 && q.x<1.0 && q.y>0.0 && q.y<1.0){
    vec4 t=textureLod(tSharp,q,0.0);
    c=mix(c,pow(t.rgb,vec3(2.2)),t.a*uShC.w);
  }
  return clamp(c*uLand.w/max(uLand.rgb,vec3(0.012)),vec3(0.2),vec3(2.2));
}
`;

const COMMON = `
precision highp sampler2DArray;
uniform highp sampler2DArray tWn; uniform float uLay, uNow, uG, uPx;
uniform vec3 uSun, uSunC, uAmb, uEye, uEarth[4]; uniform vec4 uL;
float hAt(vec2 p){
  return max(abs(p.x),abs(p.y))>${(HALF - 0.4).toFixed(2)} ? -1.0e4 : textureLod(tWn,vec3((p/${CELL}+${(N / 2).toFixed(1)})/${N}.0,uLay),0.0).g;
}
vec3 lit(vec3 p, vec3 n){
  vec3 q=uL.xyz-p;
  return uSunC*max(dot(n,uSun),0.0)*1.9+uAmb*(0.65+0.35*n.y)+vec3(1.0,0.46,0.15)*uL.w*(0.35+0.65*max(dot(n,normalize(q)),0.0))/(1.0+dot(q,q)/40.0);
}
`;

const bodyV =
    LOG_PARS_V +
    COMMON +
    `
attribute vec4 iP, iQ, iS, iC; varying vec3 vO, vN, vON, vP; varying vec4 vC; varying float vA;
vec3 rot(vec4 q, vec3 v){ return v+2.0*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  vec3 p=iP.xyz+rot(iQ,position*iS.xyz*iP.w);
  vP=p; vO=position*iS.xyz*iP.w+iS.w*7.0; vON=normal; vN=rot(iQ,normalize(normal/iS.xyz)); vC=vec4(iC.xyz,iS.w);
  vA=clamp((p.y-hAt(p.xz))/(iP.w*0.9)+0.35,0.25,1.0);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);` +
    LOG_V +
    '}',
  bodyF =
    LOG_PARS_F +
    COMMON +
    `
uniform highp sampler2DArray tGround;
uniform float uWhat;
uniform vec3 uTint[4];
uniform vec4 uPics;
varying vec3 vO, vN, vON, vP;
varying vec4 vC;
varying float vA;
void main(){` +
    LOG_F +
    `
  vec3 a=abs(vON);
  vec2 uv=a.y>a.x&&a.y>a.z ? vO.xz : a.x>a.z ? vO.zy : vO.xy;
  float L=uWhat<0.5 ? 3.0 : uWhat<1.5 ? (vC.x>0.6 ? 1.0 : 0.0) : 0.0;
  vec4 t=texture(tGround,vec3(uv*0.42,uPics[int(L)]));
  vec3 al=pow(t.rgb,vec3(2.2))*uTint[int(L)];
  if(uWhat<0.5) al=mix(al*(0.72+0.56*vC.w),mix(uEarth[0],uEarth[1],0.5)*(0.7+0.6*t.a),smoothstep(0.45,0.75,t.a*0.35+vC.x+vN.y*0.12)*0.8);
  else al*=0.8+0.45*vC.w;
  al=mix(al,al*0.16,vC.z);
  vec3 c=al*lit(vP,normalize(vN))*vA*(0.7+0.4*t.a), hot=vec3(2.6,0.52,0.05)*vC.y*vC.y*(1.2-t.a);
  gl_FragColor=vec4(c+hot,1.0+dot(hot,vec3(0.3)));
}`,
  gritV =
    LOG_PARS_V +
    COMMON +
    LAND +
    `
attribute vec4 iA, iB, iD; varying vec2 vQ; varying vec3 vC, vP; varying float vS;
void main(){
  float age=uNow-iA.w, life=iD.x;
  if(age<0.0||age>life){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
  float k=iD.y, t=min(age,iD.z), e=exp(-k*t);
  vec3 v0=iB.xyz, G=vec3(0.0,-uG/k,0.0), p=iA.xyz+(v0-G)*(1.0-e)/k+G*t, v=(v0-G)*e+G;
  bool down=age>=iD.z;
  float s=iB.w*(down ? 1.0-smoothstep(life-1.2,life,age) : 1.0);
  if(down){ p.y=max(hAt(p.xz),-900.0)+s*0.4; v=vec3(0.0); }
  mat3 M=mat3(modelViewMatrix);
  float km=length(M[0]);
  vec4 c=modelViewMatrix*vec4(p,1.0);
  vec3 vv=M*v/km;
  float sp=length(vv.xy);
  vec2 d=sp>0.5 ? vv.xy/sp : vec2(cos(iA.x*9.0),sin(iA.x*9.0));
  float st=1.0+min(sp*0.030/s*0.35,3.2);
  s=max(s*km,-c.z*uPx*0.7);
  c.xy+=(d*position.x*st+vec2(-d.y,d.x)*position.y)*s;
  vQ=position.xy; vS=fract(iD.w*17.0); vP=p;
  vC=mix(mix(uEarth[0],uEarth[1],smoothstep(0.1,0.6,iD.w)),uEarth[3]*0.8,smoothstep(0.82,0.88,iD.w))*(0.65+0.6*vS)*mix(vec3(1.0),landK(p),0.6);
  gl_Position=projectionMatrix*c;` +
    LOG_V +
    '}',
  gritF =
    LOG_PARS_F +
    COMMON +
    `
varying vec2 vQ; varying vec3 vC, vP; varying float vS;
void main(){
  float a=atan(vQ.y,vQ.x), r=length(vQ);
  if(r>0.72+0.2*sin(a*3.0+vS*20.0)+0.1*sin(a*7.0+vS*50.0)) discard;` +
    LOG_F +
    `
  gl_FragColor=vec4(vC*lit(vP,normalize(vec3(vQ.x,0.55+vQ.y,0.4))),1.0);
}`,
  puffV =
    LOG_PARS_V +
    COMMON +
    LAND +
    `
attribute vec4 iA, iB, iC; varying vec2 vU, vR; varying vec4 vB, vC; varying vec3 vP, vL; varying float vUp;
void main(){
  float cr=cos(iB.x), sr=sin(iB.x);
  mat3 M=mat3(modelViewMatrix);
  M/=length(M[0]);
  vec3 R=vec3(M[0][0],M[1][0],M[2][0]), Up=vec3(M[0][1],M[1][1],M[2][1]), F=vec3(M[0][2],M[1][2],M[2][2]);
  vec2 q=vec2(position.x*cr-position.y*sr,position.x*sr+position.y*cr);
  vec3 p=iA.xyz+(R*q.x+Up*q.y)*iA.w, l=vec3(dot(uSun,R),dot(uSun,Up),dot(uSun,F));
  float f=floor(iB.y+0.5);
  vP=p; vU=(vec2(mod(f,4.0),floor(f/4.0))+vec2(position.x*0.5+0.5,0.5-position.y*0.5)*0.984+0.008)*0.25;
  vL=vec3(l.x*cr+l.y*sr,-l.x*sr+l.y*cr,l.z);
  vB=iB;
  vC=vec4(iC.rgb*mix(vec3(1.0),landK(iA.xyz),0.9),iC.w);
  vUp=q.y;
  vR=vec2(Up.y*sr,Up.y*cr);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);` +
    LOG_V +
    `
#ifdef USE_LOGDEPTHBUF
  vFragDepth-=min(iA.w*length(modelViewMatrix[0].xyz)*0.8,0.35*gl_Position.w); // as if a little nearer: it is not cut off in a line where it meets the ground
#endif
}`,
  puffF =
    LOG_PARS_F +
    COMMON +
    `
uniform sampler2D tSA, tSB; varying vec2 vU, vR; varying vec4 vB, vC; varying vec3 vP, vL; varying float vUp;
vec3 hot(float t){
  return vec3(1.5,0.26,0.02)*smoothstep(0.22,0.7,t)*t*1.7+vec3(2.0,0.72,0.12)*smoothstep(0.45,1.15,t)*t*1.5+vec3(2.2,1.9,1.35)*smoothstep(1.0,2.0,t)*t*1.8;
}
void main(){
  vec4 A=texture2D(tSA,vU), B=texture2D(tSB,vU);
  float er=vC.w, al=smoothstep(er,er+0.45+0.45*(1.0-er),B.b*(0.55+0.45*B.b)+(A.b-0.5)*0.12*step(0.01,er))*vB.z;
  al*=smoothstep(-0.05,0.35+vB.z*0.6,vP.y-hAt(vP.xz));
  al*=smoothstep(0.8,5.0,distance(vP,uEye));
  if(al<0.004) discard;` +
    LOG_F +
    `
  // light from the sky: from above, or down onto the folds when it is looked at from above; little gets into the creases
  float fold=max(max(A.r,A.g),max(A.b,B.r)), pic=clamp(0.5+0.62*(A.b-B.r)+0.18*(A.r-A.g),0.0,1.0), top=mix(pic,clamp(0.5+0.75*(vR.y*(A.b-B.r)+vR.x*(A.r-A.g)),0.0,1.0),clamp(length(vR)*1.2-0.2,0.0,0.8));
  float crease=smoothstep(0.12,0.75,fold);
  vec3 s=vL*vL;
  float L=(vL.x>0.0 ? A.r : A.g)*s.x+(vL.y>0.0 ? A.b : B.r)*s.y+(vL.z>0.0 ? B.g*(0.12+0.88*crease*pic)*1.25 : mix(0.75,0.12,B.b))*s.z;
  L=mix(L,L*L*1.5,0.72)*(smoothstep(-0.4,1.0,vUp)*0.25+0.75);
  vec3 q=uL.xyz-vP, c=vC.rgb*(uSunC*(L*1.95+0.05)+uAmb*(0.10+1.25*top*top)*(0.35+0.65*crease)+vec3(1.0,0.46,0.15)*uL.w*(0.25+B.g*B.g*1.4)/(1.0+dot(q,q)/40.0)), e=vec3(0.0);
  if(vB.w>0.02){
    e=hot(vB.w*(2.05-B.g*1.95+(A.b-A.r)*0.35)*smoothstep(0.05,0.75,B.b))*1.35;
    c*=exp(-vB.w*1.5);
  }
  gl_FragColor=vec4((c+e)*al,al*mix(1.0,0.72,clamp(vB.w,0.0,1.0)));
}`;

/* ---------- what flies ---------- */
class Pool {
  constructor(type, geo, n) {
    this.type = type;
    this.n = n;
    this.next = this.top = 0;
    [this.geo, this.a] = inst(geo, ['iP', 'iQ', 'iS', 'iC'], n);
    this.P = this.a.iP.array; // place, size
    this.Q = this.a.iQ.array;
    this.S = this.a.iS.array; // shape, chance
    this.C = this.a.iC.array; // how dirty, how hot, how burnt
    this.st = new Uint8Array(n);
    this.v = new Float32Array(n * 3);
    this.w = new Float32Array(n * 3);
    this.t = new Float32Array(n);
    this.sit = new Float32Array(n);
    this.changed = false;
  }
}

const s = MOBILE ? 1 : 2.2,
  G = (type, geos, n) => geos.map(g => new Pool(type, g, Math.round(n * s)));
let big, med, clod, slab, pools, grit, puffs;
const WIND = [0.7, 0.35];

export const Dirt = {
  U,
  group: null,
  site: null, // the square everything is on, and its world: { f, B, soil }
  now: 0,
  live: 0,
  /** made at the first hit, or while loading (warm) */
  make(tGround, tWn) {
    if (this.group) return this.group;
    U.tGround = tGround;
    U.tWn = tWn;
    big = G('rock', [rockGeo(2, 13, 0.05, 1.3), rockGeo(2, 17, 0.055, 5.1)], 26);
    med = G('rock', [rockGeo(1, 9, 0.07, 2.2), rockGeo(1, 12, 0.08, 6.4)], 150);
    clod = G('clod', [rockGeo(1, 3, 0.16, 3.3), rockGeo(1, 4, 0.2, 7.2)], 150);
    slab = G('slab', [slabGeo(1.1)], 40);
    pools = [...big, ...med, ...clod, ...slab];
    grit = new Grit(MOBILE ? 5000 : 14000);
    puffs = new Puffs(MOBILE ? 420 : 900);
    const load = f => {
      const t = new THREE.TextureLoader().load(f);
      t.flipY = false;
      return { value: t };
    };
    U.tSA = load('assets/smokeA.webp');
    U.tSB = load('assets/smokeB.webp');
    const mat = (v, f, o = {}, u = {}) =>
      new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, side: THREE.DoubleSide, ...o });
    const g = (this.group = new THREE.Group());
    g.matrixAutoUpdate = false;
    const put = (geo, m, order = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.frustumCulled = false;
      o.renderOrder = order;
      g.add(o);
    };
    const mats = { rock: 0, clod: 1, slab: 2 };
    for (const k in mats) mats[k] = mat(bodyV, bodyF, { side: THREE.FrontSide }, { uWhat: { value: mats[k] } });
    for (const p of pools) put(p.geo, mats[p.type]);
    put(grit.geo, mat(gritV, gritF));
    put(
      puffs.geo,
      mat(puffV, puffF, {
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
      7,
    );
    g.visible = false;
    return g;
  },

  /* ---------- the ground under it ---------- */
  height(x, z) {
    const { f, B } = this.site;
    if (f.cells.inside(x, z)) return f.cells.height(x, z);
    _p.copy(f.at)
      .addScaledVector(f.X, x * f.km)
      .addScaledVector(f.Z, z * f.km)
      .normalize(); // off the square: the planet's own
    return (
      _p
        .multiplyScalar(6371 + B.ground.groundAt(_p))
        .sub(f.at)
        .dot(f.Y) / f.km
    );
  },
  /** another square is hit: what is in the air goes on from there */
  move(site) {
    const was = this.site;
    if (was && was.f === site.f) return;
    this.site = site;
    if (!was || was.B !== site.B) {
      this.clear();
      return;
    }
    const a = was.f,
      b = site.f,
      k = a.km / b.km,
      ax = [a.X, a.Y, a.Z],
      bx = [b.X, b.Y, b.Z],
      M = bx.map(q => ax.map(p => q.dot(p) * k)),
      o = bx.map(q => _p.subVectors(a.at, b.at).dot(q) / b.km);
    const turn = (d, i, at) => {
      const x = d[i],
        y = d[i + 1],
        z = d[i + 2];
      for (let q = 0; q < 3; q++) d[i + q] = M[q][0] * x + M[q][1] * y + M[q][2] * z + (at ? o[q] : 0);
    };
    for (const p of pools) {
      for (let i = 0; i < p.top; i++) {
        if (!p.st[i]) continue;
        turn(p.P, i * 4, true);
        p.P[i * 4 + 3] *= k;
        turn(p.v, i * 3, false);
        p.sit[i] *= k;
      }
      p.changed = true;
    }
    for (let i = 0; i < puffs.c; i++) {
      turn(puffs.d, i * K, true);
      turn(puffs.d, i * K + 3, false);
      for (const q of [6, 7, 20]) puffs.d[i * K + q] *= k;
    }
    grit.turn(turn, k);
  },

  /* ---------- throwing ---------- */
  body(type, x, y, z, vx, vy, vz, r, o = {}) {
    const set = type === 'rock' ? (r > 0.34 ? big : med) : type === 'clod' ? clod : slab,
      p = set[(rnd() * set.length) | 0];
    let i = p.next;
    for (let q = 0; q < 24; q++)
      if (!p.st[(i + q) % p.n]) {
        i = (i + q) % p.n;
        break;
      }
    p.next = (i + 1) % p.n;
    if (i >= p.top) p.top = i + 1;
    p.st[i] = FLY;
    p.t[i] = p.sit[i] = 0;
    const a = i * 4,
      sp = Math.min(14, (Math.hypot(vx, vy, vz) * 0.55) / Math.max(0.35, r * 2));
    p.P.set([x, y, z, r], a);
    p.v.set([vx, vy, vz], i * 3);
    p.w.set([rr(-sp, sp), rr(-sp, sp), rr(-sp, sp)], i * 3);
    const q = [rr(-1, 1), rr(-1, 1), rr(-1, 1), rr(-1, 1)],
      l = 1 / Math.hypot(...q);
    p.Q.set(
      q.map(v => v * l),
      a,
    );
    p.S.set([rr(0.8, 1.4), rr(0.6, 1.05), rr(0.75, 1.2), rnd()], a);
    p.C.set([o.dirt ?? rnd(), o.heat || 0, o.burn || 0, 0], a);
    p.changed = true;
  },
  /** everything near a blast is shoved */
  shove(x, y, z, R, pow) {
    for (const p of pools)
      for (let i = 0; i < p.top; i++) {
        if (!p.st[i]) continue;
        const a = i * 4,
          b = i * 3,
          dx = p.P[a] - x,
          dy = p.P[a + 1] - y + R * 0.35,
          dz = p.P[a + 2] - z,
          d = Math.hypot(dx, dy, dz) + 0.1;
        if (d > R * 2.4) continue;
        const k = (pow * Math.pow(1 - d / (R * 2.4), 1.5)) / (1 + p.P[a + 3] * 1.6);
        p.v[b] += (dx / d) * k;
        p.v[b + 1] += Math.abs(dy / d) * k + k * 0.35;
        p.v[b + 2] += (dz / d) * k;
        for (let q = 0; q < 3; q++) p.w[b + q] += rr(-6, 6) * k * 0.1;
        p.st[i] = FLY;
        p.t[i] = 0;
        if (d < R) p.C[a + 2] = Math.min(1, p.C[a + 2] + 0.35);
      }
  },
  puff: o => puffs.add(o),
  grit(x, y, z, vx, vy, vz, size, tone) {
    grit.add(this, x, y, z, vx, vy, vz, size, tone);
  },
  crumbs(x, y, z, n, v, lift, size) {
    for (let i = 0; i < n; i++) {
      const a = rr(0, 6.28),
        s = v * Math.sqrt(rnd()) * 1.2;
      this.grit(x, y, z, Math.cos(a) * s, v * lift * rr(0.5, 1.7), Math.sin(a) * s, Math.max(0.015, size * rr(0.35, 1.2)), rnd());
    }
  },
  dust(x, y, z, size, v, life, alpha) {
    const { soil } = this.site;
    if (!soil.air) return;
    const a = rr(0, 6.28);
    puffs.add({
      x,
      y,
      z,
      vx: Math.cos(a) * v,
      vy: rr(0.1, 0.9) * v,
      vz: Math.sin(a) * v,
      size: size * rr(0.6, 1.1),
      grow: size * 1.6,
      life: life * rr(0.7, 1.3),
      kind: rnd() < 0.5 ? 1 : 0,
      alpha,
      c: soil.dust,
      drag: 1.8,
      lift: 0.05,
    });
  },

  /* ---------- time ---------- */
  step(dt, g, air) {
    const h = dt / Math.max(1, Math.ceil(dt / 0.017)),
      C = this.site.f.cells;
    this.live = 0;
    for (const p of pools) {
      const { P, Q, v, w, st, t } = p,
        isClod = p.type === 'clod',
        isSlab = p.type === 'slab';
      for (let i = 0; i < p.top; i++) {
        if (!st[i]) continue;
        const a = i * 4,
          b = i * 3,
          r = P[a + 3];
        if (p.C[a + 1] > 0) {
          p.C[a + 1] = Math.max(0, p.C[a + 1] - dt * 0.55);
          p.changed = true;
        }
        if (st[i] === REST) {
          // buried by dirt, carried by the ground, or left hanging
          if (!C.inside(P[a], P[a + 2])) continue;
          const gb = C.at(P[a], P[a + 2], C.base),
            top = gb + C.at(P[a], P[a + 2], C.loose),
            y = P[a + 1] - p.sit[i];
          if (top < y - 0.05) {
            st[i] = FLY;
            t[i] = 0;
          } else if (gb > y + 0.02) {
            P[a + 1] = gb + p.sit[i];
            p.changed = true;
          }
          if (top > P[a + 1] + r * 1.3 && top - P[a + 1] > 0.5) this.free(p, i);
          continue;
        }
        this.live++;
        p.changed = true;
        t[i] += dt;
        const kd = (air * (isClod ? 0.16 : isSlab ? 0.22 : 0.05)) / Math.max(0.12, r);
        for (let q = dt; q > 1e-6; q -= h) {
          const dr = 1 / (1 + kd * Math.hypot(v[b], v[b + 1], v[b + 2]) * h * 0.12);
          v[b] *= dr;
          v[b + 1] = v[b + 1] * dr - g * h;
          v[b + 2] *= dr;
          for (let k = 0; k < 3; k++) P[a + k] += v[b + k] * h;
          const c = r * (isSlab ? 0.24 : 0.62);
          if (P[a + 1] > 60 + c) continue;
          const gy = this.height(P[a], P[a + 2]);
          if (gy + c <= P[a + 1]) continue;
          if (C.inside(P[a], P[a + 2])) C.normal(P[a], P[a + 2], up);
          else if (t[i] > 1.5) {
            this.free(p, i); // far out, on ground that nobody works out: gone
            break;
          }
          const vn = v[b] * up.x + v[b + 1] * up.y + v[b + 2] * up.z;
          if (vn < 0) {
            const hit = -vn;
            if (isClod && hit > 2.2 + r * 2 && t[i] > 0.15) {
              this.burst(p, i, hit); // dirt breaks up and joins the ground
              break;
            }
            if (hit > 4 && r > 0.16) this.dust(P[a], gy + r * 0.3, P[a + 2], r * 1.6 + 0.25, hit * 0.12, 1.4, 0.34);
            const e = isSlab ? 0.08 : hit < 1.2 ? 0 : 0.24,
              tx = v[b] - vn * up.x,
              ty = v[b + 1] - vn * up.y,
              tz = v[b + 2] - vn * up.z,
              fr = Math.max(0, 1 - ((isSlab ? 0.75 : 0.42) * (1 + e) * hit) / (Math.hypot(tx, ty, tz) + 1e-5)),
              kk = isSlab ? fr : Math.max(fr, hit < 1 ? 0.985 : 0.72),
              iw = 1 / Math.max(0.05, r * 0.8);
            v[b] = tx * kk - e * vn * up.x;
            v[b + 1] = ty * kk - e * vn * up.y;
            v[b + 2] = tz * kk - e * vn * up.z;
            w[b] = mix(w[b], (up.y * v[b + 2] - up.z * v[b + 1]) * iw, 0.35);
            w[b + 1] = mix(w[b + 1], (up.z * v[b] - up.x * v[b + 2]) * iw, 0.35);
            w[b + 2] = mix(w[b + 2], (up.x * v[b + 1] - up.y * v[b]) * iw, 0.35);
          }
          P[a + 1] = gy + c;
          const roll = isSlab ? 7 : up.y < 0.84 ? 0.25 : 2.6 * (0.5 + 0.5 / (r + 0.3)),
            dm = 1 / (1 + roll * h);
          v[b] *= dm;
          v[b + 2] *= dm;
          for (let k = 0; k < 3; k++) w[b + k] *= dm;
          if (t[i] > 0.5 && Math.hypot(v[b], v[b + 1], v[b + 2]) < 0.42 && up.y > 0.62) {
            p.sit[i] = r * rr(0.18, 0.5);
            P[a + 1] = gy + p.sit[i];
            st[i] = REST;
            break;
          }
        }
        if (st[i] !== FLY && !isSlab) continue;
        if (isSlab && t[i] > 0.3 && P[a + 1] < this.height(P[a], P[a + 2]) + r * 0.6) {
          // a slab of turf comes to lie flat, grass up or grass down
          C.inside(P[a], P[a + 2]) ? C.normal(P[a], P[a + 2], up) : ((up.x = up.z = 0), (up.y = 1));
          lie(Q, a, up, st[i] === REST ? 1 : Math.min(1, dt * 9));
        }
        if (st[i] !== FLY) continue;
        const wx = w[b] * dt * 0.5,
          wy = w[b + 1] * dt * 0.5,
          wz = w[b + 2] * dt * 0.5,
          x = Q[a],
          y = Q[a + 1],
          z = Q[a + 2],
          W = Q[a + 3],
          nx = x + wx * W + wy * z - wz * y,
          ny = y + wy * W + wz * x - wx * z,
          nz = z + wz * W + wx * y - wy * x,
          nw = W - wx * x - wy * y - wz * z,
          l = 1 / Math.hypot(nx, ny, nz, nw);
        Q[a] = nx * l;
        Q[a + 1] = ny * l;
        Q[a + 2] = nz * l;
        Q[a + 3] = nw * l;
      }
      while (p.top && !st[p.top - 1]) p.top--;
    }
  },
  free(p, i) {
    p.st[i] = FREE;
    p.P[i * 4 + 3] = 0;
    p.changed = true;
  },
  burst(p, i, hit) {
    const a = i * 4,
      r = p.P[a + 3],
      x = p.P[a],
      z = p.P[a + 2],
      y = this.height(x, z);
    this.site.f.cells.drop(x, z, r * r * r * 5.5, 0.15 + 0.5 * p.C[a]);
    this.crumbs(x, y + r * 0.4, z, Math.min(9, (2 + r * 16) | 0), hit * 0.22, 0.5, r * 0.26);
    if (rnd() < 0.35) this.dust(x, y + r * 0.5, z, r * 2.4 + 0.2, hit * 0.1, 1.8, 0.34);
    this.free(p, i);
  },
  puffsStep(dt) {
    puffs.step(dt, this.site.f.cells, WIND);
  },
  /** hand it all to the graphics card */
  send(eye) {
    for (const p of pools)
      if (p.changed) {
        p.geo.instanceCount = p.top;
        for (const k in p.a) send(p.a[k], 0, p.top);
        p.changed = false;
      }
    grit.send();
    return puffs.write(eye);
  },
  get resting() {
    return !this.live && !puffs.c && this.now > grit.till;
  },
  clear() {
    if (!pools) return;
    for (const p of pools) {
      p.st.fill(0);
      p.P.fill(0);
      p.top = p.next = 0;
      p.changed = true;
    }
    grit.clear();
    puffs.c = 0;
  },
};

const _p = new V3();

const _q = new THREE.Quaternion(),
  _t = new THREE.Quaternion(),
  _y = new V3(),
  _n = new V3();

/** turn the piece at a so that its flat side lies along the ground, k: how much of the way */
function lie(Q, a, n, k) {
  _q.fromArray(Q, a);
  _y.set(0, 1, 0).applyQuaternion(_q);
  _n.set(n.x, n.y, n.z);
  if (_y.dot(_n) < -0.3) _n.negate();
  _t.setFromUnitVectors(_y, _n).multiply(_q);
  _q.slerp(_t, k).normalize().toArray(Q, a);
}

/** written once as it is thrown, and flown by the graphics card */
class Grit {
  constructor(n) {
    const q = new THREE.PlaneGeometry(2, 2);
    q.deleteAttribute('normal');
    q.deleteAttribute('uv');
    this.n = n;
    this.i = this.hi = this.max = 0;
    this.lo = n;
    this.till = 0;
    [this.geo, this.a] = inst(q, ['iA', 'iB', 'iD'], n);
    this.clear();
  }
  add(D, x, y, z, vx, vy, vz, size, tone) {
    const o = this.i * 4,
      i = this.i,
      { soil } = D.site,
      k = soil.air ? 0.22 + 0.012 / size : 0.004,
      F = -soil.g / k,
      T = D.site.f.cells;
    // when it lands, by walking the same curve the shader draws
    let t = 0,
      hit = 9;
    for (let s = 0; s < 24; s++) {
      t += 0.16 + t * 0.12;
      const e = (1 - Math.exp(-k * t)) / k,
        X = x + vx * e,
        Z = z + vz * e;
      if (y + (vy - F) * e + F * t < (T.inside(X, Z) ? T.height(X, Z) : y - 3)) {
        hit = t;
        break;
      }
      if (t > 11) break;
    }
    const life = Math.max(rr(3.5, 7), hit + 1.5);
    this.a.iA.array.set([x, y, z, D.now], o);
    this.a.iB.array.set([vx, vy, vz, size], o);
    this.a.iD.array.set([life, k, hit, tone], o);
    this.till = Math.max(this.till, D.now + life);
    this.i = (i + 1) % this.n;
    this.lo = Math.min(this.lo, i);
    this.hi = Math.max(this.hi, i + 1);
    this.max = Math.max(this.max, i + 1);
  }
  turn(turn, k) {
    for (let i = 0; i < this.max; i++) {
      turn(this.a.iA.array, i * 4, true);
      turn(this.a.iB.array, i * 4, false);
      this.a.iB.array[i * 4 + 3] *= k;
    }
    this.lo = 0;
    this.hi = this.max;
  }
  send() {
    if (this.hi <= this.lo) return;
    for (const k in this.a) send(this.a[k], this.lo, this.hi - this.lo);
    this.geo.instanceCount = this.max;
    this.lo = this.n;
    this.hi = 0;
  }
  clear() {
    this.a.iA.array.fill(-1e6);
    this.lo = this.till = 0;
    this.hi = this.max;
  }
}

/** puffs, sorted from far to near each frame. Pictures 0 to 7 are billows, 8 to 11 thin dust, 12 to 15 thrown earth */
const K = 22; // x y z vx vy vz size grow age life turn spin picture alpha r g b heat cool drag lift kind

class Puffs {
  constructor(n) {
    const q = new THREE.PlaneGeometry(2, 2);
    q.deleteAttribute('normal');
    q.deleteAttribute('uv');
    this.n = n;
    this.d = new Float32Array(n * K);
    this.c = 0;
    [this.geo, this.a] = inst(q, ['iA', 'iB', 'iC'], n);
    this.ord = new Uint16Array(n);
    this.key = new Float32Array(n);
  }
  add(o) {
    let i = this.c;
    if (i >= this.n) {
      i = (rnd() * this.n) | 0;
      if (this.d[i * K + 17] > 0.1) i = (rnd() * this.n) | 0; // rather an old one than fire
    } else this.c++;
    const k = o.kind || 0;
    this.d.set(
      [
        ...[o.x, o.y, o.z, o.vx || 0, o.vy || 0, o.vz || 0, o.size, o.grow ?? o.size, -(o.wait || 0), o.life],
        ...[o.rot ?? rr(0, 6.28), o.spin ?? rr(-0.35, 0.35), (k === 2 ? 12 + rnd() * 4 : k === 1 ? 8 + rnd() * 4 : rnd() * 8) | 0],
        ...[o.alpha ?? 1, o.c[0], o.c[1], o.c[2], o.heat || 0, o.cool || 1, o.drag ?? 1.5, o.lift || 0, k],
      ],
      i * K,
    );
  }
  step(dt, T, wind) {
    const d = this.d;
    for (let i = 0; i < this.c; i++) {
      const b = i * K;
      d[b + 8] += dt;
      if (d[b + 8] < 0) continue;
      if (d[b + 8] >= d[b + 9]) {
        this.c--;
        if (i < this.c) d.copyWithin(b, this.c * K, this.c * K + K);
        i--;
        continue;
      }
      const t = d[b + 8] / d[b + 9],
        k = Math.exp(-d[b + 19] * dt),
        earth = d[b + 21] === 2,
        wx = earth ? 0 : wind[0],
        wz = earth ? 0 : wind[1];
      d[b + 3] = wx + (d[b + 3] - wx) * k;
      d[b + 4] = d[b + 4] * k + d[b + 20] * dt;
      d[b + 5] = wz + (d[b + 5] - wz) * k;
      for (let q = 0; q < 3; q++) d[b + q] += d[b + 3 + q] * dt;
      d[b + 6] += d[b + 7] * dt * Math.exp(-t * 3.2);
      d[b + 10] += d[b + 11] * dt * (1 - t * 0.7);
      d[b + 17] *= Math.exp(-dt / d[b + 18]);
      if (!earth && T.inside(d[b], d[b + 2])) {
        const g = T.height(d[b], d[b + 2]) + d[b + 6] * 0.22; // it rolls over the ground, not into it
        if (d[b + 1] < g) {
          d[b + 1] += (g - d[b + 1]) * Math.min(1, dt * 9);
          if (d[b + 4] < 0) d[b + 4] = 0;
        }
      }
    }
  }
  write(eye) {
    const { d, key, ord } = this,
      A = this.a.iA.array,
      B = this.a.iB.array,
      C = this.a.iC.array;
    let n = 0;
    for (let i = 0; i < this.c; i++)
      if (d[i * K + 8] >= 0) {
        key[i] = -Math.hypot(d[i * K] - eye.x, d[i * K + 1] - eye.y, d[i * K + 2] - eye.z);
        ord[n++] = i;
      }
    ord.subarray(0, n).sort((a, b) => key[a] - key[b]);
    for (let q = 0; q < n; q++) {
      const b = ord[q] * K,
        o = q * 4,
        t = d[b + 8] / d[b + 9],
        earth = d[b + 21] === 2,
        fade = earth ? 1 - smooth(0.45, 1, t) * 0.5 : 1 - smooth(0.3, 1, t);
      A[o] = d[b];
      A[o + 1] = d[b + 1];
      A[o + 2] = d[b + 2];
      A[o + 3] = d[b + 6];
      B[o] = d[b + 10];
      B[o + 1] = d[b + 12];
      B[o + 2] = d[b + 13] * Math.min(1, d[b + 8] * 14) * fade;
      B[o + 3] = d[b + 17];
      C[o] = d[b + 14];
      C[o + 1] = d[b + 15];
      C[o + 2] = d[b + 16];
      C[o + 3] = earth ? smooth(0.15, 1, t) * 0.95 : smooth(0.12, 1, t) * 0.6;
    }
    this.geo.instanceCount = n;
    if (n) for (const k in this.a) send(this.a[k], 0, n);
    return n;
  }
}
