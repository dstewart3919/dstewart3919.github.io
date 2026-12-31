/* Cut a world clean in two. You draw a line; a beam runs along it, and the two halves come apart like an opened book,
   so you see what is inside: thin crust, dark mantle, the liquid core and the hot iron heart, each world with its own
   layers. The melt in the middle stretches into strands and tears. Then the halves' own weight pulls them back and
   they slam together. The seam stays: a molten trench right round the world, burning on both sides. A world that is
   already badly hurt does not survive it.
   There is no second model. The ground itself is drawn twice (post.js), each time cut off at the plane (CUT_GLSL, in
   terrain.js) and moved with its half, craters, seas, cities and all.
   Here are the two inner faces, the strands, and the motion. Everything is in the world's own units (radius R). d: how
   far off the middle the cut is, in radii. */
import * as THREE from 'three';
import { R, MOBILE, V3, clamp, rand, sstep, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { ROCK_GLSL, tRock } from '../ground/pom.js';
import { NOISE_GLSL, tNz } from '../engine/noise.js';

// a clean cut, but through rock: a few km of roughness
const JAG = `float cutJ(vec3 p){ return (sin(p.x*37.0+sin(p.y*23.0)*2.0)+sin(p.y*41.0+sin(p.z*29.0)*2.0)+sin(p.z*31.0+p.x*17.0))*0.0011+sin(p.x*131.0+p.y*97.0+p.z*113.0)*0.0007; }\n`;

export const cutUniforms = () => ({
  uCut: { value: new THREE.Vector4(0, 0, 1, 0) },
  uCutS: { value: 0 },
  uCutA: { value: new THREE.Vector4(1, 0, 0, -9) },
  uCutG: { value: 0 },
});

/** for the ground: uCut = the plane, uCutS = which half is being drawn (0: no cut), uCutA = the way the beam runs and
    how far it has got, uCutG = how hot the seam is */
export const CUT_GLSL =
  `uniform vec4 uCut, uCutA; uniform float uCutS, uCutG;\n` +
  JAG +
  `bool cutOff(vec3 p){ if(uCutS==0.0) return false; return (dot(p,uCut.xyz)-uCut.w+cutJ(p))*uCutS<0.0; }
vec3 cutGlow(vec3 p){ if(uCutG<=0.0 || dot(p,uCutA.xyz)>uCutA.w) return vec3(0.0); float x=abs(dot(p,uCut.xyz)-uCut.w+cutJ(p)), tip=exp(-pow((uCutA.w-dot(p,uCutA.xyz))*9.0,2.0)); return (vec3(1.0,0.86,0.62)*exp(-x*x*90000.0)*3.4+vec3(1.0,0.36,0.07)*exp(-x*75.0)*(0.9+1.6*tip))*uCutG; }\n`;

/* what is inside, in radii: the solid heart, the melt, the lower mantle, where the crust begins. ice: how pale the
   mantle is */
const INSIDE = {
    earth: [0.19, 0.546, 0.895, 0.994],
    moon: [0.14, 0.21, 0.62, 0.975],
    mars: [0, 0.53, 0.86, 0.985],
    mercury: [0.41, 0.83, 0.92, 0.985],
    venus: [0, 0.53, 0.88, 0.994],
    ceres: [0, 0, 0.72, 0.91, 1],
    comet: [0, 0, 0.5, 0.9, 1],
    exo: [0.21, 0.52, 0.88, 0.993],
  },
  GASIN = [0.07, 0.19, 0.8, 0.985];

const FACE_V =
  LOG_PARS_V +
  JAG +
  `
uniform vec3 uN, uSunL, uEyeL;
uniform float uSide;
varying vec3 vQ, vV;
void main(){
  vec3 q=position/${R}.0;
  float j=cutJ(q);
  vec3 p=position-uN*j*${R}.0;
  vQ=p/${R}.0;
  vV=uEyeL-p;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);` +
  LOG_V +
  `}`;

const FACE_F =
  LOG_PARS_F +
  ROCK_GLSL +
  NOISE_GLSL +
  `uniform vec3 uN, uSunL, uTint; uniform vec4 uIn; uniform float uSide, uT, uHot, uGas, uIce; varying vec3 vQ, vV;
vec3 fire(float h){
  vec3 c=mix(vec3(0.05,0.004,0.0),vec3(0.62,0.08,0.008),smoothstep(0.0,0.30,h));
  c=mix(c,vec3(1.15,0.34,0.035),smoothstep(0.24,0.58,h));
  c=mix(c,vec3(1.45,0.80,0.20),smoothstep(0.54,0.88,h));
  return mix(c,vec3(1.6,1.30,0.80),smoothstep(0.86,1.3,h));
}
void main(){ ` +
  LOG_F +
  `
 vec3 n=uN*(-uSide), V=normalize(vV), L=normalize(uSunL);
 float r=length(vQ);
 float w1=vno(vQ*4.0+2.0), w2=vno(vQ*13.0+5.0), w3=vno(vQ*37.0), rr=r+(w1-0.5)*0.022+(w2-0.5)*0.012+(w3-0.5)*0.005;
 vec3 c=vec3(0.0), e=vec3(0.0);
 float lit=max(dot(n,L),0.0);
  vec3 a1=normalize(cross(uN,abs(uN.z)<0.9 ? vec3(0.0,0.0,1.0) : vec3(1.0,0.0,0.0))), a2=cross(uN,a1);
  vec2 uv=vec2(dot(vQ,a1),dot(vQ,a2));
  float an=atan(uv.y,uv.x);
  if(uGas>0.5){ // a giant: cloud, then liquid hydrogen, then hydrogen squeezed until it is a metal, then a small hot core
    float band=vno(vec3(rr*30.0,an*1.2,3.0))*0.6+vno(vec3(rr*80.0,an*2.5,9.0))*0.4, sw=vno(vec3(uv*7.0+w1*2.0,uT*0.06)); 
    vec3 top=uTint*(0.45+0.75*band), sea=mix(vec3(0.17,0.12,0.10),uTint*vec3(0.75,0.55,0.42),0.35+0.5*sw), met=mix(vec3(0.05,0.075,0.12),vec3(0.36,0.46,0.60),pow(sw,2.0)*1.3+0.25*w2);
    float k1=smoothstep(uIn.w-0.035,uIn.w,rr), k2=smoothstep(uIn.z-0.05,uIn.z+0.03,rr);
    c=mix(met,sea,k2);
    c=mix(c,top,k1);
    c*=lit*1.7+0.10;
    c+=met*pow(max(dot(reflect(-V,n),L),0.0),14.0)*1.6*(1.0-k2);
    float h=1.0-smoothstep(uIn.y-0.02,uIn.z,rr);
    e=fire(0.20+0.55*pow(h,2.2)+0.18*(sw-0.5)*h)*pow(h,1.3)*0.95;
    if(rr<uIn.y) e=fire(0.78+0.35*w2-0.25*rr/uIn.y);
    }
  else {
    float heat=clamp((uIn.w-rr)/max(uIn.w-uIn.y,0.05),0.0,1.0)*(1.0-uIce), layer=rr>uIn.w ? 6.0 : rr>uIn.z ? 5.0 : 0.0; float line=0.0;
    if(rr>uIn.y || uIn.y<=0.0){
      Rk k=rkMat(vQ*vec3(1.0),n,V,L,layer,layer<0.5 ? 2.3 : 4.6,0.10);
      Rk k2=rkMat(vQ+3.3,n,V,L,layer<0.5 ? 0.0 : 5.0,layer<0.5 ? 6.1 : 15.0,0.085);
      k.alb=mix(k.alb,k2.alb,0.45);
      k.h=mix(k.h,k2.h,0.45);
      k.n=normalize(k.n+k2.n);
      vec3 tone=rr>uIn.w ? vec3(0.62,0.50,0.40) : rr>uIn.z ? vec3(0.46,0.30,0.19) : vec3(0.36,0.17,0.10);
      tone=mix(tone,mix(vec3(0.34,0.32,0.31),vec3(0.62,0.70,0.80),smoothstep(uIn.z-0.02,uIn.z+0.02,rr)),uIce);
      k.alb=mix(vec3(dot(k.alb,vec3(0.33))),k.alb,0.35)*0.7+0.03;
      k.alb*=tone*3.0*(0.6+0.8*w1);
      k.hot*=smoothstep(0.12,0.5,heat);
      if(uIce>0.5) k.hot=0.0;
      c=rockLit(k,V,L,layer,clamp(heat*1.05+uHot*0.5,0.0,1.0)*(1.0-uIce),0.07);
      float vein=1.0-abs(vno(vec3(uv*3.2+w1,2.0))*2.0-1.0);
      vein=pow(vein,12.0)*smoothstep(0.25,0.8,heat);
      e=fire(0.12+0.52*pow(heat,2.4)+0.30*(1.0-k.h)*heat+vein*0.55)*(0.10+0.72*pow(heat,2.0)+vein*0.8)*(1.0-uIce);
      line=exp(-pow((rr-uIn.z)/0.006,2.0))*0.5+exp(-pow((rr-uIn.w)/0.004,2.0))*0.6;
      c*=1.0-line;
      e+=fire(0.8)*exp(-max(rr-uIn.y,0.0)*34.0)*step(0.01,uIn.y)*0.9;
      }
    else {
      float q=rr/uIn.y, f1=vno(vec3(uv*5.0/uIn.y*0.55+w1*1.6,uT*0.10)), f2=vno(vec3(uv*13.0+f1*2.4,uT*0.17+4.0)), f3=vno(vec3(uv*34.0+f2*2.0,uT*0.25));
      float st=1.0-abs(f2*2.0-1.0);
      float h=0.50+0.42*f1+0.26*pow(st,3.0)-0.16*f3+0.14*(1.0-q); // the melt, turning over in slow cells
      if(rr<uIn.x){
        float g=w3*0.5+w2*0.5;
        e=vec3(1.50,1.20,0.82)*(0.72+0.36*g);
        e*=1.0-0.35*exp(-pow((rr-uIn.x)/0.006,2.0));
      } else e=fire(h)*0.98+fire(1.0)*exp(-pow((rr-uIn.x)/0.02,2.0))*0.25*step(0.01,uIn.x);
      }
  }
  e+=(vec3(1.0,0.42,0.10)*0.9+vec3(0.5))*uHot*uHot*0.55; float pk=max(e.r,e.g); e*=1.0/(1.0+pk*0.22); gl_FragColor=vec4(c+e,1.0+pk*0.30); }`;

const STR_F =
  LOG_PARS_F +
  NOISE_GLSL +
  `uniform float uT, uPull, uK; varying vec2 vU; varying vec3 vN, vV; void main(){ ` +
  LOG_F +
  `
 float a=vU.x, y=vU.y*2.0-1.0;
 vec3 q=vec3(cos(a)*3.0,sin(a)*3.0,y*0.5+uT*0.12);
 float n=vno(q*1.4+vec3(0.0,0.0,uPull*0.6))*0.6+vno(q*4.1)*0.4, th=uPull*1.05*(1.0-0.55*y*y);
 if(n<th) discard;
 float rim=1.0-smoothstep(0.0,0.14,n-th), f=abs(dot(normalize(vN),normalize(vV)));
 vec3 c=mix(vec3(1.35,0.62,0.12),vec3(1.0,0.22,0.025),rim*0.8+0.3*vno(q*9.0));
 c*=(0.55+0.55*f)*(0.7+0.6*vno(q*6.0+uT*0.3))*uK;
 gl_FragColor=vec4(c,1.0+c.r*0.35);
 }`;

const SWEEP = 1.15,
  APART = 10.5,
  SEG = MOBILE ? 144 : 224,
  RAD = 14,
  BU = 40,
  BV = 12;

export function makeSlice(H) {
  const { B, group, items, eye, state, orbit, Earth, Deform, Fire, Billow, Embers, Ship } = H,
    U = Earth.U,
    kind = B.gas ? GASIN : INSIDE[B.name] || INSIDE.earth;
  let cut = null;
  const _a = new V3(),
    _b = new V3(),
    _c = new V3(),
    _q = new THREE.Quaternion(),
    _q2 = new THREE.Quaternion();
  const faceMat = side =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        tRock,
        tNz,
        uN: { value: new V3() },
        uSunL: { value: new V3() },
        uEyeL: { value: new V3() },
        uTint: { value: new V3(0.8, 0.7, 0.6) },
        uIn: { value: new THREE.Vector4(...kind) },
        uSide: { value: side },
        uT: { value: 0 },
        uHot: { value: 1 },
        uGas: { value: B.gas ? 1 : 0 },
        uIce: { value: kind[4] || 0 },
      },
      vertexShader: FACE_V,
      fragmentShader: FACE_F,
    });
  let faces = null,
    strands = null;
  const TINT = { jupiter: [0.86, 0.7, 0.52], saturn: [0.9, 0.78, 0.55], uranus: [0.55, 0.82, 0.86], neptune: [0.3, 0.45, 0.86] };
  function build() {
    faces = [1, -1].map(s => {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), faceMat(s));
      m.frustumCulled = false;
      return m;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((BU + 1) * (BV + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((BU + 1) * (BV + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = [],
      ix = [];
    for (let j = 0; j <= BV; j++) for (let i = 0; i <= BU; i++) uv.push((i / BU) * Math.PI * 2, j / BV);
    for (let j = 0; j < BV; j++)
      for (let i = 0; i < BU; i++) {
        const o = j * (BU + 1) + i;
        ix.push(o, o + 1, o + BU + 1, o + BU + 1, o + 1, o + BU + 2);
      }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    strands = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { tNz, uT: { value: 0 }, uPull: { value: 0 }, uK: { value: 1 } },
        vertexShader:
          LOG_PARS_V +
          `
varying vec2 vU;
varying vec3 vN, vV;
void main(){
  vU=uv;
  vN=normalMatrix*normal;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;` +
          LOG_V +
          `}`,
        fragmentShader: STR_F,
      }),
    );
    strands.frustumCulled = false;
  }
  /** the round face of the cut, out to the ground as it is now, so craters and trenches notch its edge */
  function outline(c) {
    const P = [],
      I = [],
      rho = Math.sqrt(1 - c.d * c.d);
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2,
        u = _a.copy(c.e1).multiplyScalar(Math.cos(a)).addScaledVector(c.e2, Math.sin(a));
      let q = rho;
      for (let k = 0; k < 5; k++) {
        _b.copy(c.n).multiplyScalar(c.d).addScaledVector(u, q).normalize();
        const top = 1 + Earth.groundAt(_b) / R;
        q = Math.sqrt(Math.max(0.0025, top * top - c.d * c.d));
      }
      for (let j = 0; j <= RAD; j++) {
        const f = Math.pow(j / RAD, 0.8);
        _b.copy(c.n)
          .multiplyScalar(c.d)
          .addScaledVector(u, q * f)
          .multiplyScalar(R);
        P.push(_b.x, _b.y, _b.z);
      }
    }
    for (let i = 0; i < SEG; i++)
      for (let j = 0; j < RAD; j++) {
        const o = i * (RAD + 1) + j;
        I.push(o, o + 1, o + RAD + 1, o + RAD + 1, o + 1, o + RAD + 2);
      }
    return [P, I];
  }
  const ring = (c, a, out) =>
    out
      .copy(c.n)
      .multiplyScalar(c.d)
      .addScaledVector(c.e1, Math.cos(a) * c.rho)
      .addScaledVector(c.e2, Math.sin(a) * c.rho)
      .normalize();
  /** cut along the line between two sight lines from the eye (directions out in space). False if it misses */
  function start(from, d1, d2) {
    if (cut || state.phase !== 'alive') return false;
    const p = B.inw(d1, new V3()),
      q = B.inw(d2, new V3()),
      n = new V3().crossVectors(p, q);
    if (n.lengthSq() < 1e-6) return false;
    n.normalize();
    let d = n.dot(from) / R;
    if (Math.abs(d) > 0.86) return false;
    const view = from.clone().normalize();
    const e1 = view.clone().addScaledVector(n, -view.dot(n)).normalize(),
      e2 = new V3().crossVectors(n, e1),
      f = (2 - 3 * d + d * d * d) / 4; // e1: the near side. f: the share of the world on the side the normal points to
    cut = {
      n,
      d,
      e1,
      e2,
      rho: Math.sqrt(1 - d * d),
      t: 0,
      dir: Math.sign(q.clone().sub(p).dot(e2)) || 1,
      w: [2 * (1 - f), 2 * f],
      half: [0, 1].map(() => ({ q: new THREE.Quaternion(), o: new V3() })),
      ship: 0,
      open: false,
      spit: 0,
      k: 0,
      turned: 0,
      u: 0,
    };
    B.cut = api;
    state.phase = 'cut';
    if (!faces) build();
    U.uCut.value.set(n.x, n.y, n.z, d);
    {
      const v = e2.clone().multiplyScalar(cut.dir);
      U.uCutA.value.set(v.x, v.y, v.z, -2);
    }
    U.uCutG.value = 1;
    const [P, I] = outline(cut);
    for (const m of faces) {
      m.geometry.dispose();
      m.geometry = new THREE.BufferGeometry();
      m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      m.geometry.setIndex(I);
      const u = m.material.uniforms;
      u.uN.value.copy(n);
      if (B.gas) u.uTint.value.set(...(TINT[B.name] || B.tint || [0.8, 0.7, 0.6]));
      m.visible = false;
      group.add(m);
    }
    strands.visible = false;
    group.add(strands);
    const beam = H.makeRay('powerful');
    group.add(beam);
    cut.beam = beam;
    if (Ship.at === B && Ship.alt / B.s < R * 0.35) {
      B.toLocal(Ship.pos, _a).divideScalar(R);
      cut.ship = _a.dot(n) - d >= 0 ? 1 : 2;
    }
    if (api.sound) api.sound('cut');
    return true;
  }
  /** where a half is at a moment: x 0..1 through the time apart */
  function pose(c) {
    const x = c.x,
      up = x < 0.42 ? Math.sin(((x / 0.42) * Math.PI) / 2) : 1 - Math.pow((x - 0.42) / 0.58, 2.6),
      k = (c.k = Math.max(0, up)),
      T = -0.62; // opened like a book towards you; thrown apart, hanging, then falling faster and faster
    c.half.forEach((h, i) => {
      const s = i ? -1 : 1,
        w = Math.min(1.5, c.w[i]);
      h.q.setFromAxisAngle(c.e2, s * T * k * w);
      h.o
        .copy(c.n)
        .multiplyScalar(s * k * w * R * 0.68)
        .addScaledVector(c.e1, -c.d * 0.0);
    });
  }
  /** how far back both halves fit on this screen, whichever way they part */
  const far = c => {
    const q = _q.copy(H.camQ()).invert(),
      v = _d.copy(c.n).applyQuaternion(q),
      t = Math.tan((29 * Math.PI) / 180),
      as = Math.min(1.6, innerWidth / innerHeight);
    return R * clamp(Math.max((Math.abs(v.x) * 0.82 + 0.94) / (t * as), (Math.abs(v.y) * 0.82 + 0.94) / (t * 0.72)), 4.2, 7.6);
  };
  const place = (h, p, out) => out.copy(p).applyQuaternion(h.q).add(h.o);
  function update(dt) {
    const c = cut;
    if (!c) return false;
    c.t += dt;
    const t = c.t,
      was = c.half.map(h => ({ q: h.q.clone(), o: h.o.clone() }));
    // the camera steps back and swings round, so that you look into the opening
    if (state.mode === 'strike' && t < 5 && H.watched()) {
      const e = 1 - Math.exp(-dt * 1.1);
      orbit.dist += (Math.max(orbit.dist, c.far || (c.far = far(c))) - orbit.dist) * e;
      const want = _a.copy(c.e1).applyAxisAngle(c.e2, 0.3),
        cur = _b.copy(B.eye).normalize();
      if (want.dot(cur) < 0.998) {
        cur.lerp(want, e * 0.9).normalize();
        orbit.yaw += Math.atan2(Math.sin(Math.atan2(cur.y, cur.x) - orbit.yaw), Math.cos(Math.atan2(cur.y, cur.x) - orbit.yaw));
        orbit.pitch = Math.asin(clamp(cur.z, -0.98, 0.98));
      }
    }
    if (t < SWEEP) {
      const g = -1.05 + (2.15 * t) / SWEEP;
      U.uCutA.value.w = g;
      const a = Math.asin(clamp(g, -1, 1)) * c.dir,
        p = ring(c, a, _c),
        top = p.clone().multiplyScalar(R + Earth.groundAt(p)),
        up = _a.set(0, -1, 0).applyQuaternion(H.camQ()),
        from = eye.clone().addScaledVector(up, orbit.dist * 0.22);
      H.layRay(c.beam, from, top, Math.abs(g) < 1.02 ? 62 : 0, 1.2, eye, state.t);
      if (c.beam.visible) {
        H.Energy.flare(0, top, 620, [1, 0.3, 0.03], 1, 0, 0.13);
        H.Energy.spark(top, p, 5, 1500, { size: 20, life: 1.7, wide: 0.7 });
      }
      c.spit += dt * 60;
      while (c.spit > 1) {
        c.spit--;
        Embers.add(
          _a.copy(top).addScaledVector(p, 40),
          _b.copy(p).multiplyScalar(rand(300, 1100)).addScaledVector(_d.randomDirection(), 420),
          rand(40, 110),
          rand(1, 2.6),
        );
        if (Math.random() < 0.35) Billow.add(top, _b.copy(p).multiplyScalar(rand(200, 700)), 70, rand(180, 330), rand(0.8, 1.6), 1.1, 1.2);
      }
      state.shake = Math.max(state.shake, 0.22);
      c.x = 0;
      return;
    }
    if (!c.open) {
      c.open = true;
      c.beam.visible = false;
      U.uCutA.value.w = 3;
      for (const m of faces) m.visible = true;
      state.shake = Math.max(state.shake, 0.9);
      if (api.sound) api.sound('open');
      H.shock(ring(c, 0, new V3()), R * 2.6, 1.0);
      H.pulse(ring(c, 0, _c), 0.8);
      for (let i = 0; i < (MOBILE ? 34 : 60); i++) {
        const p = ring(c, rand(0, 6.283), _c);
        Billow.add(
          _a.copy(p).multiplyScalar(R * rand(0.86, 1)),
          _b.copy(p).multiplyScalar(rand(500, 1500)).addScaledVector(_d.randomDirection(), 300),
          120,
          rand(300, 620),
          rand(1, 2.2),
          rand(0.8, 1.2),
          1.3,
        );
      }
      const D = H.rubble();
      for (let i = 0; i < (MOBILE ? 40 : 80); i++) {
        const p = ring(c, rand(0, 6.283), _c);
        D.spawn(
          _a.copy(p).multiplyScalar(R * 1.03),
          _b.copy(p).multiplyScalar(rand(150, 520)).addScaledVector(_d.randomDirection(), 180),
          rand(40, 170),
          0.9,
          rand(7, 14),
        );
      }
    }
    c.x = clamp((t - SWEEP) / APART, 0, 1);
    pose(c);
    const hot = Math.exp(-(t - SWEEP) * 1.5);
    U.uCutG.value = 0.25 + 0.75 * hot;
    state.atmoK = 1 - sstep(0, 0.13, c.x);
    if (c.ship && Ship.at === B) {
      const i = c.ship - 1,
        h = c.half[i],
        w = was[i],
        dq = _q.copy(B.Q).multiply(h.q).multiply(_q2.copy(w.q).invert()).multiply(_q2.copy(B.Qi)),
        o0 = B.outw(w.o, new V3()).multiplyScalar(B.s).add(B.C),
        dv = B.outw(_a.copy(h.o).sub(w.o), new V3()).multiplyScalar(B.s);
      Ship.carried(B, o0, dv, dq.clone());
    }
    faces.forEach((m, i) => {
      const h = c.half[i],
        u = m.material.uniforms,
        qi = _q.copy(h.q).invert();
      m.quaternion.copy(h.q);
      m.position.copy(h.o).sub(eye);
      u.uEyeL.value.copy(eye).sub(h.o).applyQuaternion(qi);
      u.uSunL.value.copy(B.sun).applyQuaternion(qi);
      u.uT.value = state.t % 900;
      u.uHot.value = hot;
    });
    {
      const rc = Math.sqrt(Math.max(0, kind[1] ** 2 - c.d * c.d)),
        pull = sstep(0.06, 0.62, c.k) * 0.95 + (c.x > 0.42 ? 0.4 : 0) * sstep(0.42, 0.55, c.x);
      strands.visible = rc > 0.06 && c.k > 0.004 && pull < 1 && !B.gas;
      if (strands.visible) {
        const g = strands.geometry,
          P = g.attributes.position;
        for (let j = 0; j <= BV; j++) {
          const v = j / BV,
            y = v * 2 - 1,
            pin = 1 - 0.8 * Math.min(1, c.k * 1.7) * (1 - y * y);
          for (let i = 0; i <= BU; i++) {
            const a = (i / BU) * Math.PI * 2,
              r = rc * pin * (0.93 + 0.07 * Math.sin(a * 5 + 2)) * R;
            _c.copy(c.n)
              .multiplyScalar(c.d * R)
              .addScaledVector(c.e1, Math.cos(a) * r)
              .addScaledVector(c.e2, Math.sin(a) * r);
            place(c.half[1], _c, _a);
            place(c.half[0], _c, _b);
            _a.lerp(_b, v).sub(eye);
            P.setXYZ(j * (BU + 1) + i, _a.x, _a.y, _a.z);
          }
        }
        P.needsUpdate = true;
        g.computeVertexNormals();
        const u = strands.material.uniforms;
        u.uT.value = state.t % 900;
        u.uPull.value = pull;
        u.uK.value = 1;
      }
    }
    if (!B.gas && kind[1] > 0.1) {
      c.spit += dt * (MOBILE ? 26 : 46) * (c.x < 0.75 ? 1 : 2);
      while (c.spit > 1) {
        c.spit--;
        const rc = Math.sqrt(Math.max(0.01, kind[1] ** 2 - c.d * c.d)) * Math.sqrt(Math.random()) * R,
          a = rand(0, 6.283),
          i = Math.random() < 0.5 ? 0 : 1,
          s = i ? 1 : -1;
        _c.copy(c.n)
          .multiplyScalar(c.d * R)
          .addScaledVector(c.e1, Math.cos(a) * rc)
          .addScaledVector(c.e2, Math.sin(a) * rc);
        place(c.half[i], _c, _a);
        _b.copy(c.n)
          .multiplyScalar(s * rand(120, 520))
          .addScaledVector(_d.randomDirection(), 150);
        if (Math.random() < 0.24) Billow.add(_a, _b, 90, rand(190, 420), rand(1.0, 2.1), rand(0.75, 1.05), 0.9);
        else Embers.add(_a, _b, rand(40, 130), rand(1.2, 3.2));
      }
    }
    state.shake = Math.max(state.shake, 0.1 + 0.35 * sstep(0.7, 1, c.x));
    if (c.x >= 1) {
      slam(c);
      return false;
    }
  }
  const _d = new V3();
  /** together again */
  function slam(c) {
    cut = null;
    B.cut = null;
    for (const m of faces) m.visible = false;
    strands.visible = false;
    group.remove(...faces, strands, c.beam);
    c.beam.material.dispose();
    U.uCutS.value = 0;
    state.phase = 'alive';
    state.shake = 1.7;
    if (api.sound) api.sound('slam');
    const face = ring(c, 0, new V3());
    H.shock(face, R * 3, 1.4);
    H.pulse(face, 1.15);
    const N = B.gas ? 24 : MOBILE ? 64 : 84;
    let i = 0,
      cool = 1;
    const off = rand(0, 6);
    items.push({
      update(dt) {
        cool = Math.max(0, cool - dt / 9);
        U.uCutG.value = cool * cool;
        state.atmoK = state.phase === 'gone' ? state.atmoK : Math.min(1, state.atmoK + dt * 0.16);
        for (let k = 0; k < 6 && i < N && state.phase !== 'gone'; k++, i++) {
          const dir = ring(c, off + (((i * 37) % N) / N) * Math.PI * 2 + rand(-0.03, 0.03), new V3()),
            wet = Earth.isSea(dir),
            r = rand(150, 235);
          if (!B.gas) {
            Deform.mold(dir, r, rand(170, 330), state.t).sea = false;
            Earth.invalidate(dir, (r * 2.6) / R);
          } else if (i % 4 === 0) B.Gas.hit(dir, 620, 520);
          Earth.scarAt(dir, r * 1.5, 1, 0.8, 0.75);
          if (i % 4 === 0) Fire.bleed(dir, 0.05, rand(0.16, 0.36), state.t, { fuel: 3, sea: true, tau: 9 });
          if (i % 16 === 0) {
            H.Weather.hit(dir, 500);
            if (!B.gas) {
              B.Lava.hit(dir, 260, 1);
              if (wet) B.Sea.hit(dir, 420);
            }
          }
        }
        return (cool > 0 && state.phase !== 'gone') || i < N ? undefined : false;
      },
    });
    for (let k = 0; k < (MOBILE ? 70 : 130); k++) {
      const p = ring(c, rand(0, 6.283), _c),
        s = Math.random() < 0.5 ? 1 : -1;
      Billow.add(
        _a.copy(p).multiplyScalar(R * 1.005),
        _b
          .copy(p)
          .multiplyScalar(rand(400, 1500))
          .addScaledVector(c.n, s * rand(50, 420))
          .addScaledVector(_d.randomDirection(), 180),
        rand(90, 180),
        rand(320, 700),
        rand(1.4, 3.4),
        rand(0.75, 1.15),
        rand(0, 1.3),
        1.4,
        rand(0, 0.3),
      );
    }
    const D = H.rubble();
    for (let k = 0; k < (MOBILE ? 90 : 170); k++) {
      const p = ring(c, rand(0, 6.283), _c);
      D.spawn(
        _a.copy(p).multiplyScalar(R * 1.03),
        _b.copy(p).multiplyScalar(rand(220, 760)).addScaledVector(_d.randomDirection(), 220),
        rand(40, 200),
        1,
        rand(9, 18),
      );
    }
    for (let k = 0; k < 90; k++) {
      const p = ring(c, rand(0, 6.283), _c);
      Embers.add(
        _a.copy(p).multiplyScalar(R * 1.01),
        _b.copy(p).multiplyScalar(rand(300, 1400)).addScaledVector(_d.randomDirection(), 300),
        rand(50, 130),
        rand(2, 5),
      );
    }
    H.hit(face);
    H.hurt(1.75);
    Ship.reground && Ship.at === B && Ship.reground();
  }
  const api = {
    start,
    tick: update,
    sound: null,
    get on() {
      return !!cut && cut.open;
    },
    get cutting() {
      return cut;
    },
    /** one half of the ground is about to be drawn: put it where it belongs. i: 0 or 1 */
    dress(i, g) {
      const c = cut,
        h = c.half[i];
      U.uCutS.value = i ? -1 : 1;
      U.uSun.value = (c.sun || (c.sun = new V3())).copy(B.sun).applyQuaternion(_q.copy(h.q).invert());
      g.quaternion.copy(B.Q).multiply(h.q);
      g.position
        .copy(c.eye || eye)
        .applyQuaternion(h.q)
        .add(h.o)
        .sub(eye)
        .applyQuaternion(B.Q)
        .multiplyScalar(B.s);
      g.updateMatrixWorld(true);
    },
    undress(g) {
      U.uCutS.value = 0;
      U.uSun.value = B.sun;
      g.quaternion.copy(B.Q);
      g.position.set(0, 0, 0);
      g.updateMatrixWorld(true);
    },
    /** the eye, told from the half it is over: the ground keeps its fine detail there */
    seen(e) {
      const c = cut,
        p = c.eye || (c.eye = new V3());
      let best = 1e9,
        k = 0;
      c.half.forEach((h, i) => {
        _a.copy(eye).sub(h.o).applyQuaternion(_q.copy(h.q).invert());
        const side = (_a.dot(c.n) / R - c.d) * (i ? -1 : 1),
          far = _a.length() + (side < 0 ? -side * R * 2 : 0);
        if (far < best) {
          best = far;
          k = i;
        }
      });
      const h = c.half[k];
      p.copy(eye).sub(h.o).applyQuaternion(_q.copy(h.q).invert());
      e.copy(p);
    },
    up(p, out) {
      const h = cut.half[Math.max(0, cut.ship - 1)];
      B.toLocal(p, out);
      if (cut.ship) out.sub(h.o);
      return B.outw(out, out).normalize();
    },
    /** height over whatever is there, for a point in the world's own units: over a half, or out from the faces in the
        gap */
    alt(p) {
      const c = cut;
      let gap = 1e9;
      for (let i = 0; i < 2; i++) {
        const h = c.half[i],
          q = _a.copy(p).sub(h.o).applyQuaternion(_q.copy(h.q).invert()),
          side = (q.dot(c.n) / R - c.d) * (i ? -1 : 1);
        if (side >= -1e-4 && (!c.ship || c.ship === i + 1 || q.length() < R * 1.2)) {
          const a = Earth.altitude(q);
          if (a < gap) gap = a;
        } else gap = Math.min(gap, Math.max(-side * R, q.length() - R, 1));
      }
      return gap;
    },
    clear() {
      if (!cut) {
        U.uCutG.value = 0;
        return;
      }
      cut.beam.material.dispose();
      cut = null;
      B.cut = null;
      U.uCutS.value = U.uCutG.value = 0;
      for (const m of faces || []) m.visible = false;
      if (strands) strands.visible = false;
      state.atmoK = 1;
    },
    warm(kit) {
      if (!faces) build();
      for (const m of [faces[0], strands]) {
        const g = new THREE.BufferGeometry();
        for (const [n, k] of [
          ['position', 3],
          ['normal', 3],
          ['uv', 2],
        ])
          g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k).fill(0.5), k));
        kit.add(new THREE.Mesh(g, m.material));
      }
    },
  };
  return api;
}
