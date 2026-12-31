/* The star map, close in: a sun's own family drawn as a place and not as a chart of dots.
   Worlds are lit balls with a day and a night side (ours from their own maps, other suns' from their recipe), Saturn
   has its rings, the star burns and throws rays, orbits are ribbons that glow brightest just behind their world and
   fade round, and under it all lies a ruled disc in the plane of the orbits: rings a fixed distance apart that re-rule
   themselves as you pull back, the band where water stays liquid, and the dust that glows near a sun.
   Further out: the icy belt past Neptune, the bubble the sun's wind blows (teardrop, nose into the wind), the far
   cloud of comets. Among the nearest stars: range rings in the galaxy's plane and a stalk from each star down to it,
   so depth can be read.
   Everything stays in its true place; only the balls are larger than life (galaxy.js). Nothing here can be tapped:
   galaxy.js owns the things. */
import * as THREE from 'three';
import { V3, MOBILE, clamp } from '../engine/world.js';

const ADD = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
};

const OVER = { ...ADD, blendDst: THREE.OneMinusSrcAlphaFactor }; /* colour already multiplied by its cover */
const quad = new THREE.PlaneGeometry(2, 2),
  QV = 'varying vec2 vQ; void main(){ vQ=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';

const N3 = `float h3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float v3(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fb3(vec3 p){ return 0.5*v3(p)+0.3*v3(p*2.1+7.0)+0.2*v3(p*4.3+3.0); }`;

/* a world: uMode 0 its own map (a cell of assets/orbs.webp), 1 rock from three colours, 2 gas in bands, 3 a comet (a
   spark and a tail away from the star) */
const BODY =
  N3 +
  `
uniform sampler2D tMap;
uniform vec3 uL, uAir, uC0, uC1, uC2, uRn, uFx, uFy, uFz;
uniform vec2 uAt;
uniform vec4 uRing;
uniform float uMode, uSpin, uM, uK, uSeed, uBands;
varying vec2 vQ;
void main(){
  vec2 q=vQ*uM;
  float r2=dot(q,q), r=sqrt(r2);
  vec4 o=vec4(0.0);
  vec3 glow=vec3(0.0); /* o: the ball and rings, colour not yet multiplied by cover. glow: light added on top, which must reach nothing at the square's edge */
  if(uMode>2.5){
    vec2 l=normalize(uL.xy+vec2(1e-4,0.0));
    float al=-dot(q,l), ac=dot(q,vec2(-l.y,l.x));
    float tail=step(0.0,al)*exp(-al*0.9)*exp(-ac*ac*(26.0/(1.0+al*3.0)))*0.8;
    float head=exp(-r2*26.0)*1.6+exp(-r2*5.0)*0.25;
    gl_FragColor=vec4((vec3(0.75,0.9,1.0)*tail+vec3(1.0,0.95,0.85)*head)*uK*smoothstep(uM,uM*0.7,r),0.0); return; }
  if(r2<1.0){
    vec3 n=vec3(q,sqrt(1.0-r2));
    vec3 b=vec3(dot(n,uFx),dot(n,uFy),dot(n,uFz));
    float lon=atan(b.y,b.x)+uSpin, lat=asin(clamp(b.z,-1.0,1.0));
    vec3 c;
    if(uMode<0.5){
      vec2 uv=vec2(fract(lon/6.2831853+0.5),lat/3.14159265+0.5);
      c=pow(texture2D(tMap,(uAt+clamp(uv,vec2(0.004,0.008),vec2(0.996,0.992)))/3.0).rgb,vec3(2.2));
    }
    else { vec3 p=vec3(cos(lon)*cos(lat),sin(lon)*cos(lat),sin(lat));
      if(uMode<1.5){
        float f=fb3(p*2.3+uSeed);
        c=mix(uC0,uC1,smoothstep(0.36,0.62,f));
        c=mix(c,uC2,smoothstep(0.55,0.8,fb3(p*5.5+uSeed+9.0)));
        c*=0.75+0.5*v3(p*14.0+uSeed);
      }
      else {
        float s=lat*uBands+1.1*fb3(vec3(p.xy*2.5,p.z*7.0)+uSeed);
        c=mix(uC0,uC1,0.5+0.5*sin(s));
        c=mix(c,uC2,smoothstep(0.5,0.9,fb3(vec3(p.xy*3.0,p.z*14.0)+uSeed+4.0))*0.7);
      }
      }
    float d=dot(n,uL), lit=smoothstep(-0.10,0.30,d)*(0.25+0.75*max(d,0.0));
    vec3 col=c*(lit*1.9+0.022)+uAir*pow(1.0-n.z,2.5)*max(d+0.35,0.0)*1.5;
    float a=smoothstep(1.0,1.0-2.5*fwidth(r),r); o=vec4(col,a); }
  if(dot(uAir,uAir)>0.0 && r>=0.97){
    float h=exp(-(r-1.0)*11.0)*max(dot(normalize(q),uL.xy)+0.45,0.0);
    glow=uAir*h*0.75*(1.0-o.a)*smoothstep(uM,mix(1.0,uM,0.55),r);
  }
  if(uRing.z>0.5){ float rz=sign(uRn.z)*max(abs(uRn.z),0.06); float z=-(q.x*uRn.x+q.y*uRn.y)/rz; vec3 p=vec3(q,z); float rr=length(p);
    if(rr>uRing.x && rr<uRing.y && (r2>=1.0 || z>sqrt(max(1.0-r2,0.0)))){ float u=(rr-uRing.x)/(uRing.y-uRing.x);
      float dens=(0.30+0.70*smoothstep(0.24,0.30,u))*(1.0-0.9*smoothstep(0.035,0.0,abs(u-0.60)))*smoothstep(0.0,0.04,u)*smoothstep(1.0,0.95,u)*(0.8+0.2*sin(u*90.0));
      float al=dot(p,uL), off=length(p-uL*al), sh=al<0.0 ? mix(0.10,1.0,smoothstep(0.92,1.06,off)) : 1.0; /* the world's own shadow across them */
      vec3 rc=vec3(0.86,0.76,0.60)*(0.10+1.25*sh*(0.45+0.55*abs(dot(uRn,uL))));
      float a=dens*0.88, na=o.a+(1.0-o.a)*a;
      o.rgb=(o.rgb*o.a*(1.0-a)+rc*a)/max(na,1e-4);
      o.a=na;
      }
      }
  gl_FragColor=vec4(pow(max(o.rgb,0.0),vec3(0.4545))*o.a+sqrt(max(glow,0.0)),o.a)*uK; }`;

const STAR =
  N3 +
  `uniform vec3 uC; uniform float uT, uK, uCore; varying vec2 vQ;
void main(){ vec2 q=vQ; float r=length(q), a=atan(q.y,q.x), core=smoothstep(uCore,uCore*0.86,r), u=r/uCore;
  float gran=0.80+0.40*v3(vec3(q/uCore*5.0,uT*0.5)), limb=sqrt(max(1.0-u*u,0.0)); vec3 hot=mix(uC,vec3(1.0),0.55);
  vec3 c=mix(uC,vec3(1.0),0.30+0.35*limb)*core*(0.42+0.58*limb)*gran*1.02; float x=max(u-0.9,0.0);
  float rays=0.55+0.45*v3(vec3(cos(a)*2.5,sin(a)*2.5,uT*0.12))+0.30*v3(vec3(cos(a)*8.0,sin(a)*8.0,uT*0.25+4.0));
  c+=uC*(exp(-x*1.5)*0.60+exp(-x*0.42)*0.17*rays+exp(-x*0.13)*0.045)*(1.0-core);
  c+=hot*(exp(-abs(q.y)*70.0)+exp(-abs(q.x)*70.0))*exp(-r*3.2)*0.45;
  gl_FragColor=vec4(c*uK*smoothstep(1.0,0.6,r),1.0); }`;

/* a line with width: orbits (glowing behind their world) and the dashed way to what is chosen */
const RIB_V = `attribute vec3 aN; attribute float aSide, aU; uniform vec2 uPx; uniform float uPh, uW, uTrail; varying float vS, vG, vU;
void main(){
  vec4 a=projectionMatrix*viewMatrix*vec4(position,1.0), b=projectionMatrix*viewMatrix*vec4(aN,1.0);
  vec2 d=(b.xy/b.w-a.xy/a.w)/uPx;
  d=normalize(d+vec2(1e-5,0.0));
  float f=fract(uPh-aU);
  vG=uTrail*exp(-f*6.5);
  float w=uW*(1.0+1.8*vG);
  if(a.w<=0.0 || b.w<=0.0) w=0.0;
  a.xy+=vec2(-d.y,d.x)*aSide*w*uPx*a.w;
  vS=aSide;
  vU=aU;
  gl_Position=a;
  }`;

const RIB_F = `
uniform vec3 uC;
uniform float uK, uDash, uT;
varying float vS, vG, vU;
void main(){
  float e=1.0-abs(vS), k=smoothstep(0.0,0.7,e)*(1.0+3.2*vG);
  if(uDash>0.0) k*=step(0.42,fract(vU*uDash-uT));
  gl_FragColor=vec4(mix(uC,vec3(1.0),0.35*vG)*uK*k,1.0);
}`;

const GRID_V =
  'uniform vec2 uCen; uniform float uH; varying vec2 vP; void main(){ vP=uCen+position.xy*uH; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }';

const GRID_F = `uniform float uD, uK, uHz0, uHz1, uZod; uniform vec3 uC; varying vec2 vP;
float ring(float r, float s){
  float x=r/s, w=fwidth(x);
  return (1.0-smoothstep(0.0,1.6*w,abs(fract(x+0.5)-0.5)))*step(0.5*s,r)*clamp(1.0-w*2.5,0.0,1.0); /* where the rings crowd together (seen edge on, or far off) they fade instead of fusing into a bar */
}
void main(){ float r=length(vP), l=log(uD*0.55)/2.302585, s=pow(10.0,floor(l)), f=fract(l), px=length(fwidth(vP))+1e-9;
  float g=ring(r,s)*(1.0-f)*0.45+ring(r,s*10.0)*(0.45+0.55*f)+ring(r,s*100.0)*f*0.6;
  float ang=atan(vP.y,vP.x), sp=(1.0-smoothstep(0.0,1.6*px,abs(fract(ang/0.5235988+0.5)-0.5)*0.5235988*r))*smoothstep(s*2.0,s*8.0,r)*0.35;
  float far=smoothstep(uD*5.0,uD*1.2,r);
  float band=smoothstep(uHz0*0.88,uHz0,r)*smoothstep(uHz1*1.12,uHz1,r)*step(1e-6,uHz1), zod=uZod>0.0 ? exp(-r/uZod)*0.11+exp(-r/(uZod*5.0))*0.035 : 0.0;
  gl_FragColor=vec4((uC*(g+sp)*0.42+vec3(0.16,0.75,0.36)*band*(0.050+0.05*g)+vec3(1.0,0.80,0.55)*zod)*uK*far,1.0); }`;

const CLOUD_V =
  'attribute float aB; uniform vec3 uO; uniform float uD, uK, uT, uSz; varying vec4 vC; uniform vec3 uCol; void main(){ vC=vec4(uCol,uK*aB*(0.72+0.28*sin(uT*1.7+aB*97.0))); gl_Position=projectionMatrix*viewMatrix*vec4((position-uO)*uD,1.0); gl_PointSize=uSz*(0.6+aB); }';
const CLOUD_F =
  'varying vec4 vC; void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; gl_FragColor=vec4(vC.rgb*vC.a*exp(-r*3.5),1.0); }';
const HELIO_V =
  'uniform float uT; varying vec3 vN, vV, vP; void main(){ vec3 p=position; float t=max(-p.x,0.0); p.x-=t*t*2.2; p.yz*=1.0+0.22*t; vP=position; vN=normalize(mat3(modelMatrix)*vec3(position.x*(1.0-0.6*t),position.yz)); vec4 w=modelMatrix*vec4(p,1.0); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }';
const HELIO_F =
  N3 +
  'uniform float uT, uK; varying vec3 vN, vV, vP; void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.4), fl=0.55+0.45*v3(vP*3.2+vec3(-uT*0.22,0.0,0.0))+0.25*v3(vP*9.0+vec3(-uT*0.5,2.0,0.0)), nose=smoothstep(-0.3,1.0,vP.x); gl_FragColor=vec4(mix(vec3(0.30,0.34,1.0),vec3(1.0,0.50,0.85),nose*0.7)*f*fl*(0.35+0.9*nose)*uK,1.0); }';

const MARK_F = `uniform float uT, uMode, uK; uniform vec3 uC; varying vec2 vQ; void main(){ float r=length(vQ), a=0.0;
  if(uMode<0.5){
    for(int i=0;i<2;i++){
      float ph=fract(uT*0.45+0.5*float(i));
      a+=smoothstep(0.05,0.0,abs(r-(0.34+0.62*ph)))*(1.0-ph)*0.9;
    }
    a+=smoothstep(0.035,0.0,abs(r-0.34))*0.8;
  }
  else { float ang=atan(vQ.y,vQ.x)+uT*0.5, g=smoothstep(0.10,0.20,abs(fract(ang/1.5707963)-0.5)); a=smoothstep(0.04,0.0,abs(r-0.80))*g; }
  gl_FragColor=vec4(uC*a*uK,1.0); }`;

const u = v => ({ value: v }),
  _a = new V3(),
  _b = new V3(),
  _m = new THREE.Matrix4();

export function make(scene) {
  const tMap = u(null);
  new THREE.TextureLoader().load('assets/orbs.webp', t => {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    tMap.value = t;
  });
  let C = null;
  const bodies = new Map(),
    stars = new Map(),
    marks = [],
    ribs = [],
    grids = new Map();
  const pxOf = depth => C.px / Math.max(depth, 1e-4); /* pixels to one unit of the scene at that depth */
  const toView = (v, out) => out.copy(v).applyMatrix3(C.inv);
  function ribbon(n, col, closed = true) {
    const m = closed ? n + 1 : n,
      g = new THREE.BufferGeometry(),
      P = new Float32Array(m * 6),
      Nx = new Float32Array(m * 6),
      S = new Float32Array(m * 2),
      U = new Float32Array(m * 2),
      I = [];
    for (let i = 0; i < m; i++) {
      S[i * 2] = -1;
      S[i * 2 + 1] = 1;
      U[i * 2] = U[i * 2 + 1] = i / (closed ? n : n - 1);
      if (i < m - 1) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aN', new THREE.BufferAttribute(Nx, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSide', new THREE.BufferAttribute(S, 1));
    g.setAttribute('aU', new THREE.BufferAttribute(U, 1));
    g.setIndex(I);
    const mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...ADD,
        side: THREE.DoubleSide,
        uniforms: {
          uC: u(new V3(...col)),
          uK: u(0),
          uPx: u(new THREE.Vector2()),
          uPh: u(0),
          uW: u(1.3),
          uTrail: u(1),
          uDash: u(0),
          uT: u(0),
        },
        vertexShader: RIB_V,
        fragmentShader: RIB_F,
      }),
    );
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
    const o = {
      mesh,
      n,
      U: mesh.material.uniforms,
      /** pts: Float64Array of true places (km), or a function i -> V3; O, D: the map's middle and scale */
      put(pts, O, D) {
        const at = (i, out, k) => {
          const j = closed ? i % n : Math.min(i, n - 1);
          if (typeof pts === 'function') {
            const v = pts(j);
            out[k] = (v.x - O.x) / D;
            out[k + 1] = (v.y - O.y) / D;
            out[k + 2] = (v.z - O.z) / D;
          } else {
            out[k] = (pts[j * 3] - O.x) / D;
            out[k + 1] = (pts[j * 3 + 1] - O.y) / D;
            out[k + 2] = (pts[j * 3 + 2] - O.z) / D;
          }
        };
        for (let i = 0; i < m; i++) {
          at(i, P, i * 6);
          P[i * 6 + 3] = P[i * 6];
          P[i * 6 + 4] = P[i * 6 + 1];
          P[i * 6 + 5] = P[i * 6 + 2];
        }
        for (let i = 0; i < m; i++) {
          const j = i < m - 1 ? i + 1 : closed ? 1 : i,
            s = i < m - 1 || closed ? 1 : -1; /* the last point of an open line looks back, mirrored */
          for (let c = 0; c < 3; c++) {
            const v = s > 0 ? P[j * 6 + c] : 2 * P[i * 6 + c] - P[(i - 1) * 6 + c];
            Nx[i * 6 + c] = Nx[i * 6 + 3 + c] = v;
          }
        }
        g.attributes.position.needsUpdate = g.attributes.aN.needsUpdate = true;
      },
    };
    ribs.push(o);
    return o;
  }
  function bodyMesh(key) {
    let b = bodies.get(key);
    if (b) return b;
    const m = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        ...OVER,
        uniforms: {
          tMap,
          uL: u(new V3(0, 0, 1)),
          uAir: u(new V3()),
          uC0: u(new V3(1, 1, 1)),
          uC1: u(new V3(1, 1, 1)),
          uC2: u(new V3(1, 1, 1)),
          uRn: u(new V3(0, 1, 0)),
          uFx: u(new V3(1, 0, 0)),
          uFy: u(new V3(0, 1, 0)),
          uFz: u(new V3(0, 0, 1)),
          uAt: u(new THREE.Vector2()),
          uRing: u(new THREE.Vector4(0, 0, 0, 0)),
          uMode: u(0),
          uSpin: u(0),
          uM: u(1.5),
          uK: u(1),
          uSeed: u(0),
          uBands: u(9),
        },
        vertexShader: QV,
        fragmentShader: BODY,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    scene.add(m);
    b = { m, U: m.material.uniforms, used: false };
    bodies.set(key, b);
    return b;
  }
  function starMesh(key) {
    let b = stars.get(key);
    if (b) return b;
    const m = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        ...ADD,
        uniforms: { uC: u(new V3(1, 1, 1)), uT: u(0), uK: u(1), uCore: u(0.13) },
        vertexShader: QV,
        fragmentShader: STAR,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 4;
    scene.add(m);
    b = { m, U: m.material.uniforms, used: false };
    stars.set(key, b);
    return b;
  }
  function gridMesh(key) {
    let b = grids.get(key);
    if (b) return b;
    const m = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        ...ADD,
        side: THREE.DoubleSide,
        uniforms: {
          uCen: u(new THREE.Vector2()),
          uH: u(1),
          uD: u(1),
          uK: u(0),
          uHz0: u(0),
          uHz1: u(0),
          uZod: u(0),
          uC: u(new V3(0.45, 0.62, 1)),
        },
        vertexShader: GRID_V,
        fragmentShader: GRID_F,
      }),
    );
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.renderOrder = 0;
    scene.add(m);
    b = { m, U: m.material.uniforms, used: false };
    grids.set(key, b);
    return b;
  }
  const cloud = (n, fill, col, sz) => {
    const A = new Float32Array(n * 3),
      B = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = fill(i);
      A.set([v.x, v.y, v.z], i * 3);
      B[i] = 0.25 + 0.75 * Math.random() ** 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(A, 3));
    g.setAttribute('aB', new THREE.BufferAttribute(B, 1));
    const p = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        ...ADD,
        uniforms: { uO: u(new V3()), uD: u(1), uK: u(0), uT: u(0), uSz: u(sz), uCol: u(new V3(...col)) },
        vertexShader: CLOUD_V,
        fragmentShader: CLOUD_F,
      }),
    );
    p.frustumCulled = false;
    p.visible = false;
    scene.add(p);
    return p;
  };
  let kuiper = null,
    oort = null,
    helio = null,
    route = null,
    drops = null;
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        ...ADD,
        uniforms: { uT: u(0), uMode: u(i), uK: u(0), uC: u(new V3(...(i ? [1, 0.72, 0.3] : [0.35, 1, 0.75]))) },
        vertexShader: QV,
        fragmentShader: MARK_F,
      }),
    );
    m.frustumCulled = false;
    m.visible = false;
    m.renderOrder = 8;
    scene.add(m);
    marks.push(m);
  }
  const place = (m, pos, half) => {
    m.position.copy(pos);
    m.quaternion.copy(C.cam.quaternion);
    m.scale.setScalar(half);
    m.visible = true;
  };
  return {
    ribbon,
    /** before anything else each frame. cam, px (pixels to a unit at depth 1), t, w, h, D (km to a unit), O (the
        middle, km), up/side/fwd: the plane of the orbits */
    begin(ctx) {
      C = ctx;
      C.inv = new THREE.Matrix3().setFromMatrix4(ctx.cam.matrixWorldInverse);
      for (const s of [bodies, stars, grids]) for (const b of s.values()) b.used = false;
      for (const m of marks) m.visible = false;
      for (const r of ribs) r.U.uPx.value.set(2 / ctx.w, 2 / ctx.h);
      if (route) route.mesh.visible = false;
      if (drops) drops.visible = false;
    },
    /** a burning star. pos: in the scene; R: its true radius in km; returns how many pixels wide its ball is */
    star(key, pos, depth, R, col, k) {
      const b = starMesh(key),
        core = Math.max(R / C.D, 7.5 / pxOf(depth)),
        half = core / 0.13;
      b.used = true;
      place(b.m, pos, Math.min(half, 60));
      b.U.uCore.value = (0.13 * half) / Math.min(half, 60);
      b.U.uC.value.set(col[0], col[1], col[2]);
      b.U.uT.value = C.t;
      b.U.uK.value = k;
      return core * pxOf(depth);
    },
    /** a world. spec: { R km, min (pixels, smallest radius it is drawn at), mode, at [cell], cols, air [r,g,b], ring
        [r0, r1] in radii, tilt, seed, bands, spin }. sun: where its star is, in the scene. Returns its radius in
        pixels */
    body(key, spec, pos, depth, sun, k) {
      const b = bodyMesh(key),
        U = b.U,
        rad = Math.max(spec.R / C.D, spec.min / pxOf(depth)),
        M = spec.mode === 3 ? 7 : spec.ring ? spec.ring[1] * 1.08 : spec.air ? 1.5 : 1.15;
      b.used = true;
      place(b.m, pos, rad * M);
      U.uM.value = M;
      U.uK.value = k;
      U.uMode.value = spec.mode;
      U.uSpin.value = C.t * (spec.spin || 0.12) + (spec.seed || 0);
      toView(_a.copy(sun).sub(pos).normalize(), U.uL.value).normalize();
      toView(C.side, U.uFx.value);
      toView(C.fwd, U.uFy.value);
      toView(C.up, U.uFz.value);
      if (spec.at) U.uAt.value.set(spec.at[0], spec.at[1]);
      if (spec.cols) {
        U.uC0.value.fromArray(spec.cols[0]);
        U.uC1.value.fromArray(spec.cols[1] || spec.cols[0]);
        U.uC2.value.fromArray(spec.cols[2] || spec.cols[0]);
      }
      U.uSeed.value = spec.seed || 0;
      U.uBands.value = spec.bands || 9;
      if (spec.air) U.uAir.value.fromArray(spec.air);
      else U.uAir.value.set(0, 0, 0);
      if (spec.ring) {
        U.uRing.value.set(spec.ring[0], spec.ring[1], 1, 0);
        const t = spec.tilt || 0.466;
        toView(_b.copy(C.up).multiplyScalar(Math.cos(t)).addScaledVector(C.side, Math.sin(t)), U.uRn.value).normalize();
      } else U.uRing.value.z = 0;
      return rad * pxOf(depth);
    },
    /** the ruled disc. star: its middle (km); n, ux, uy: the plane; unit: km to one mark (an AU, a light year); hz:
        [inner, outer] of the liquid-water band in units, zod: reach of the dust glow */
    grid(key, star, n, ux, uy, unit, k, hz, zod, col) {
      const b = gridMesh(key);
      k *= THREE.MathUtils.smoothstep(Math.abs(_a.copy(C.cam.position).normalize().dot(n)), 0.1, 0.4);
      b.used = true;
      b.m.visible = k > 0.004;
      if (!b.m.visible) return;
      const s = _a.copy(star).sub(C.O).divideScalar(C.D),
        c = _b.copy(n).multiplyScalar(s.dot(n)),
        H = 9;
      _m.makeBasis(new V3().copy(ux).multiplyScalar(H), new V3().copy(uy).multiplyScalar(H), n).setPosition(c);
      b.m.matrix.copy(_m);
      b.m.matrixWorldNeedsUpdate = true;
      const U = b.U,
        d = c.clone().sub(s);
      U.uCen.value.set((d.dot(ux) * C.D) / unit, (d.dot(uy) * C.D) / unit);
      U.uH.value = (H * C.D) / unit;
      U.uD.value = C.D / unit;
      U.uK.value = k;
      U.uHz0.value = hz ? hz[0] : 0;
      U.uHz1.value = hz ? hz[1] : 0;
      U.uZod.value = zod || 0;
      if (col) U.uC.value.fromArray(col);
    },
    /** the icy belt past Neptune and the far cloud of comets. AU: km; frame: the orbits' plane; k1, k2: how strongly */
    outer(AU, k1, k2) {
      if (!kuiper) {
        kuiper = cloud(
          MOBILE ? 1400 : 2800,
          () => {
            const a = Math.random() * 6.283,
              r = 30 + 20 * Math.random() ** 0.8 + (Math.random() < 0.12 ? 25 * Math.random() : 0),
              z = (Math.random() + Math.random() - 1) * r * 0.16;
            return new V3()
              .addScaledVector(C.side, Math.cos(a) * r)
              .addScaledVector(C.fwd, Math.sin(a) * r)
              .addScaledVector(C.up, z);
          },
          [0.62, 0.78, 1.0],
          3.0,
        );
        oort = cloud(
          MOBILE ? 1600 : 3200,
          () => {
            const v = new V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
              r = 2 * Math.pow(25, Math.random()),
              inner = r < 12 ? 0.35 : 1;
            v.z *= inner;
            return v.multiplyScalar(r); /* thousands of AU; the inner part is a thick ring */
          },
          [0.55, 0.66, 1.0],
          3.4,
        );
      }
      kuiper.visible = k1 > 0.01;
      oort.visible = k2 > 0.01;
      for (const [p, k, un] of [
        [kuiper, k1, AU],
        [oort, k2, AU * 1000],
      ]) {
        const U = p.material.uniforms;
        U.uK.value = k;
        U.uT.value = C.t;
        U.uD.value = un / C.D;
        U.uO.value.copy(C.O).divideScalar(un);
      }
    },
    /** the bubble blown by the sun's wind. nose: the way it faces (into the wind between the stars), r: km to the nose */
    helio(nose, r, k) {
      if (!helio) {
        helio = new THREE.Mesh(
          new THREE.SphereGeometry(1, 56, 36),
          new THREE.ShaderMaterial({
            ...ADD,
            side: THREE.DoubleSide,
            uniforms: { uT: u(0), uK: u(0) },
            vertexShader: HELIO_V,
            fragmentShader: HELIO_F,
          }),
        );
        helio.frustumCulled = false;
        helio.renderOrder = 2;
        scene.add(helio);
      }
      const s = r / C.D;
      helio.visible = k > 0.01 && s < 120;
      if (!helio.visible) return;
      helio.position.copy(C.O).multiplyScalar(-1 / C.D);
      helio.scale.setScalar(s);
      helio.quaternion.setFromUnitVectors(_a.set(1, 0, 0), nose);
      helio.material.uniforms.uT.value = C.t;
      helio.material.uniforms.uK.value = k;
    },
    /** 0: you are here (pulsing), 1: what is chosen (turning brackets). r: radius in pixels */
    mark(i, pos, depth, r, k) {
      const m = marks[i];
      place(m, pos, r / pxOf(depth));
      m.material.uniforms.uT.value = C.t;
      m.material.uniforms.uK.value = k;
    },
    /** a dashed line that runs from where you are to what is chosen. a, b: true places (km); len: its length on screen
        in pixels */
    route(a, b, len, k) {
      if (!route) {
        route = ribbon(2, [1, 0.72, 0.3], false);
        route.U.uTrail.value = 0;
        route.U.uW.value = 1.2;
        route.mesh.renderOrder = 7;
      }
      const P = [a, b];
      route.put(i => P[i], C.O, C.D);
      route.U.uDash.value = len / 16;
      route.U.uT.value = C.t * 1.6;
      route.U.uK.value = k;
      route.mesh.visible = k > 0.01;
    },
    /** stalks from stars down to the galaxy's plane. list: [star, foot] pairs in the scene */
    stalks(list, k) {
      if (!drops) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(160 * 6), 3).setUsage(THREE.DynamicDrawUsage));
        drops = new THREE.LineSegments(
          g,
          new THREE.ShaderMaterial({
            ...ADD,
            uniforms: { uK: u(0) },
            vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }',
            fragmentShader: 'uniform float uK; void main(){ gl_FragColor=vec4(vec3(0.40,0.55,0.95)*uK,1.0); }',
          }),
        );
        drops.frustumCulled = false;
        scene.add(drops);
      }
      const A = drops.geometry.attributes.position,
        n = Math.min(list.length, 160);
      for (let i = 0; i < n; i++) {
        A.setXYZ(i * 2, list[i][0].x, list[i][0].y, list[i][0].z);
        A.setXYZ(i * 2 + 1, list[i][1].x, list[i][1].y, list[i][1].z);
      }
      A.needsUpdate = true;
      drops.geometry.setDrawRange(0, n * 2);
      drops.material.uniforms.uK.value = k;
      drops.visible = k > 0.01 && n > 0;
    },
    /** after everything: what was not asked for this frame is hidden */
    end() {
      for (const s of [bodies, stars, grids]) for (const b of s.values()) if (!b.used) b.m.visible = false;
    },
    clamp,
  };
}
