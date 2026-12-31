/* The smoke over volcanoes, the fountain of lava in the crater and the steam where a flow runs into the sea. Nothing is
   kept from one frame to the next: where each puff and each drop is follows from the clock alone, worked out on the
   graphics chip, so a plume stands there complete however one comes upon it, from the ground or from space.
   Used by ground/volcano.js. Lengths km. */
import * as THREE from 'three';
import { R, V3, MOBILE, LATE, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { LIGHT_GLSL } from '../engine/light.js';
import { noiseTex } from '../destroy/billow.js';
import { Lamp } from './skyfall.js';

/** the colour of hot rock. t: 0 about 450 degrees, 1 fresh from the vent, 1200. Wien's law at the wavelengths of red,
    green and blue; the brightness squeezed, as no screen shows a range of 100,000 to 1 (Lava Systems) */
export const LAVACOL = `
vec3 lavaCol(float t){
  float T=720.0+780.0*clamp(t,0.0,1.1);
  vec3 c=vec3(1.0,0.235,0.020)*exp(-14388.0/vec3(0.610,0.550,0.465)*(1.0/T-1.0/1500.0));
  return c/max(c.r,1e-9)*pow(c.r,0.46)*7.5*smoothstep(0.1,0.32,t);
}`;

const NP = MOBILE ? 110 : 190,
  NF = MOBILE ? 150 : 300;

const PUFF_V =
  LOG_PARS_V +
  `attribute vec4 iS; attribute float iO;
uniform vec3 uUp, uWind, uSun, uAt; uniform float uTime, uTall, uFat, uLife, uGlow; uniform vec2 uBs;
${LIGHT_GLSL}
varying vec2 vC; varying vec4 vA; varying float vFar; varying vec3 vSun; varying float vG;
void main(){
  float t=uTime/uLife+iO, a=fract(t), n=floor(t), s1=fract(iS.x+n*0.618), s2=fract(iS.y+n*0.382), s3=fract(iS.z+n*0.271);
  // it shoots up, slows, and is carried off by the wind
  float h=uTall*(1.0-pow(1.0-a,2.4)), r=uFat*(0.16+1.25*pow(a,0.72));
  vec3 e1=normalize(cross(uUp,vec3(0.31,0.52,0.79))), e2=cross(uUp,e1);
  float w=6.2832*(s1+a*0.7*(s2-0.5)), q=r*0.62*sqrt(s2);
  vec3 p=uUp*(h+r*0.55*(s3-0.35)*smoothstep(0.0,0.3,a))+(e1*cos(w)+e2*sin(w))*q+uWind*(uTall*(0.10*a+1.05*a*a));
  float z=r*(0.62+0.5*s3);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float an=6.2832*s1+(s2-0.5)*a*2.2, c=cos(an), s=sin(an);
  vC=position.xy;
  vec2 o=mat2(c,s,-s,c)*position.xy;
  mv.xy+=o*z*uBs.x;
  float d=length(mv.xyz)/uBs.x;
  vFar=d;
  vA=vec4(a,s1,s2,smoothstep(0.0,0.035,a)*(1.0-smoothstep(0.55,1.0,a))*smoothstep(z*0.35,z*1.3,d));
  vSun=sunAt(uAt+p,uSun)*smoothstep(-0.10,0.12,dot(normalize(uAt+p),uSun));
  vG=uGlow*exp(-h/(uFat*0.75));
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `}`;

const PUFF_F =
  LOG_PARS_F +
  `
uniform highp sampler2D tSceneD; uniform vec3 uSceneP, uHaze; varying float vFar; uniform sampler2D tN;
uniform vec3 uSunV, uDark, uPale;
uniform float uK, uThick, uLow;
varying vec2 vC;
varying vec4 vA;
varying vec3 vSun;
varying float vG;
void main(){
  float d=length(vC);
  if(d>1.0) discard;
  ` +
  LOG_F +
  `
  // drawn over the air (it would be fogged as if it were the sky behind it), so it looks for itself what stands before it
  float zs=texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r, soft=smoothstep(0.0,0.0016,zs-gl_FragDepth);
  if(uSceneP.z<0.5 || soft<=0.0) discard;
  vec2 so=vec2(vA.y*7.3,vA.z*5.1), p=vC*0.21+so;
  vec4 n1=texture2D(tN,p-vec2(0.0,vA.x*0.12)), n2=texture2D(tN,p*2.7+n1.xy*0.25+vA.x*0.1), n3=texture2D(tN,p*7.1+n2.xy*0.2);
  float n=n1.r*0.44+n2.g*0.33+n3.r*0.23, b=1.0-d*d*1.12+(n-0.5)*2.5, al=soft*smoothstep(0.06,0.46,b)*smoothstep(1.0,0.84,d)*vA.w*uThick*uK*mix(1.0,0.55,vA.x);
  if(al<0.004) discard;
  // heads of cloud: the noise is their relief, lit from the sun's side
  vec3 nn=normalize(vec3(vC*0.9+(vec2(n1.g,n1.b)-0.5)*1.7+(vec2(n2.r,n2.b)-0.5)*1.7+(vec2(n3.g,n3.b)-0.5)*1.1,sqrt(max(1.0-d*d,0.05))*0.8));
  float l=clamp(dot(nn,uSunV)*0.62+0.42,0.0,1.0), hollow=smoothstep(0.36,0.60,n);
  vec3 alb=mix(uDark,uPale,smoothstep(0.1,0.8,vA.x)*0.5+0.35*n), day=vSun;
  vec3 col=alb*(day*(0.20+1.35*l)*(0.38+0.62*hollow)+vec3(0.10,0.13,0.19)*max(day.g,0.004)*0.9);
  // lit from below by what comes out with it
  col+=vec3(1.0,0.22,0.03)*vG*(0.25+1.3*hollow)*(0.4+0.6*clamp(0.5-dot(nn.xy,uSunV.xy)*0.2,0.0,1.0))*(1.0-0.80*clamp(day.g,0.0,1.0));
  col=mix(uHaze*day.g,col,exp(-vFar/85.0));
  gl_FragColor=vec4(col,al); }`;

const DROP_V =
  LOG_PARS_V +
  `attribute vec4 iS;
uniform vec3 uUp; uniform float uTime, uHigh, uSize; uniform vec2 uBs;
varying vec2 vC; varying float vT;
void main(){
  // thrown up, and down again: how long it flies follows from how fast it left
  vec3 e1=normalize(cross(uUp,vec3(0.31,0.52,0.79))), e2=cross(uUp,e1);
  float jet=0.62+0.38*sin(uTime*0.31+floor(iS.w*3.0)*2.1), g=0.0098*1.7, h=uHigh*(0.25+0.75*iS.x*iS.x)*jet, vz=sqrt(2.0*g*h), T=2.15*vz/g, t=fract(uTime/T+iS.y)*T, n=floor(uTime/T+iS.y);
  float w=6.2832*fract(iS.z+n*0.618), out_=vz*(0.05+0.20*fract(iS.w+n*0.382));
  vec3 e=e1*cos(w)+e2*sin(w), p=uUp*(vz*t-0.5*g*t*t)+e*(out_*t+uHigh*0.05*iS.w), v=uUp*(vz-g*t)+e*out_;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vec3 vv=(modelViewMatrix*vec4(v,0.0)).xyz;
  float side=length(vv.xy), z=uSize*(0.45+1.1*iS.w*iS.w)*uBs.x;
  z=max(z,-mv.z*0.0011); // from far off never less than a point of light
  vec2 ax=side>1e-9 ? vv.xy/side : vec2(0.0,1.0);
  mv.xy+=(ax*position.y*(1.0+2.6*side/max(length(vv),1e-9))+vec2(-ax.y,ax.x)*position.x)*z;
  vC=position.xy;
  vT=1.02-0.62*t/T-0.18*iS.w;
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `}`;

const DROP_F =
  LOG_PARS_F +
  `uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uK; varying vec2 vC; varying float vT; ${LAVACOL}
void main(){
  float d=length(vC);
  if(d>1.0) discard;
  ` +
  LOG_F +
  `
  if(uSceneP.z<0.5 || gl_FragDepth*0.9999>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
  gl_FragColor=vec4(lavaCol(vT)*0.75*smoothstep(1.0,0.35,d)*uK,1.0); }`;

export function makePlumes(B) {
  const v = value => ({ value }),
    GU = B.ground.U,
    seeds = (n, k) => {
      const a = new Float32Array(n * k);
      for (let i = 0; i < a.length; i++) a[i] = (Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
      for (let i = 0; i < a.length; i++) a[i] = Math.abs(a[i]);
      return a;
    },
    quads = n => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('iS', new THREE.InstancedBufferAttribute(seeds(n, 4), 4));
      g.instanceCount = n;
      return g;
    };
  const pg = quads(NP),
    o = new Float32Array(NP);
  for (let i = 0; i < NP; i++) o[i] = i / NP;
  pg.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 1));
  const dg = quads(NF),
    light = { uLit: GU.uLit, uRed: GU.uRed, uOcc: GU.uOcc };
  const pm = new THREE.ShaderMaterial({
      uniforms: {
        ...light,
        uSun: GU.uSun,
        uTime: GU.uTime,
        uBs: GU.uBs,
        tN: v(noiseTex()),
        uUp: v(new V3()),
        uAt: v(new V3()),
        uWind: v(new V3()),
        uTall: v(1),
        uFat: v(1),
        uLife: v(1),
        uGlow: v(0),
        uSunV: v(new V3()),
        uDark: v(new V3()),
        uPale: v(new V3()),
        uK: v(1),
        uThick: v(1),
        uLow: v(0),
        uHaze: v(B.name === 'venus' ? new V3(0.72, 0.56, 0.32) : new V3(0.3, 0.42, 0.62)),
        ...LATE.U,
      },
      vertexShader: PUFF_V,
      fragmentShader: PUFF_F,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    }),
    dm = new THREE.ShaderMaterial({
      uniforms: { ...LATE.U, uTime: GU.uTime, uBs: GU.uBs, uUp: v(new V3()), uHigh: v(0.4), uSize: v(0.006), uK: v(1) },
      vertexShader: DROP_V,
      fragmentShader: DROP_F,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
  const pool = { puff: [], drop: [] },
    wind = new V3(),
    a = new V3(),
    b = new V3();
  let used = { puff: 0, drop: 0 };
  const get = kind => {
    const L = pool[kind];
    let m = L[used[kind]++];
    if (!m) {
      const mat = kind === 'puff' ? pm : dm,
        q = {};
      m = new THREE.Mesh(kind === 'puff' ? pg : dg, mat);
      m.userData.set = q;
      m.frustumCulled = false;
      m.layers.set(LATE.LAYER);
      m.matrixAutoUpdate = false;
      m.renderOrder = kind === 'puff' ? 1 : 1.5;
      m.onBeforeRender = (r, sc, cam) => {
        const U = mat.uniforms;
        for (const k in q) {
          if (q[k].isVector3) U[k].value.copy(q[k]);
          else U[k].value = q[k];
        }
        if (U.uSunV) B.outw(B.sun, U.uSunV.value).transformDirection(cam.matrixWorldInverse);
        mat.uniformsNeedUpdate = true;
      };
      B.ground.group.add(m);
      L.push(m);
    }
    m.visible = true;
    return m;
  };
  const set = (m, at, up, o) => {
    m.position.subVectors(at, B.eye);
    m.updateMatrix();
    m.matrixWorldNeedsUpdate = true;
    const q = m.userData.set;
    q.uUp = (q.uUp || new V3()).copy(up);
    for (const k in o) q[k] = o[k] && o[k].isVector3 ? (q[k] || new V3()).copy(o[k]) : o[k];
  };
  const ASH = [new V3(0.065, 0.058, 0.053), new V3(0.26, 0.245, 0.23)],
    HAZE = [new V3(0.3, 0.3, 0.3), new V3(0.62, 0.63, 0.65)],
    STEAM = [new V3(0.62, 0.65, 0.68), new V3(0.8, 0.82, 0.84)];
  return {
    materials: [pm, dm],
    geometry: [pg, dg],
    pool,
    /** near: volcanoes that do something, nearest first. live: those whose lava is there (volcano.js) */
    update(dt, near, live) {
      used = { puff: 0, drop: 0 };
      const eye = B.eye;
      for (const s of near.slice(0, 7)) {
        const q = s.v,
          e3 = q.does === 3,
          fade = Math.min(1, Math.max(0, (2600 - s.d) / 700)),
          h = q.top - q.deep;
        // the wind up there: out of the west in the middle latitudes, out of the east in the tropics, more or less
        wind.set(-s.up.y, s.up.x, 0).normalize();
        a.crossVectors(s.up, wind);
        const east = Math.abs(q.la) > 24 ? 1 : -1;
        wind
          .multiplyScalar(east)
          .addScaledVector(a, 0.5 * Math.sin(q.i * 2.4))
          .normalize();
        a.copy(s.up).multiplyScalar(R + h);
        const [dark, pale] = e3 ? ASH : q.does === 2 ? HAZE : STEAM;
        set(get('puff'), a, s.up, {
          uAt: a,
          uWind: wind,
          uTall: e3 ? 5.2 + 1.8 * Math.sin(q.i * 1.7) : q.does === 2 ? 2.4 : 1.3,
          uFat: e3 ? 1.5 : q.does === 2 ? 0.75 : 0.42,
          uLife: e3 ? 85 : q.does === 2 ? 70 : 55,
          uGlow: e3 ? 0.85 : q.does === 2 ? 0.9 : 0,
          uDark: dark,
          uPale: pale,
          uThick: e3 ? 0.95 : q.does === 2 ? 0.42 : 0.4,
          uK: fade,
        });
        const L = live.get(q.i);
        if (!L || s.d > 500) continue;
        a.copy(s.up).multiplyScalar(R + L.lake);
        const low = Math.max(0, 1 - s.d / 500) * L.k;
        set(get('drop'), a, s.up, { uHigh: e3 ? (q.shield ? 0.2 : 0.34) : 0.06, uSize: e3 ? 0.0075 : 0.004, uK: Math.min(1, low * 4) });
        if (s === near[0] && s.d < 160) {
          a.copy(s.up).multiplyScalar(R + L.lake + 0.12);
          if (!B.first) B.toWorld(b.copy(a), a);
          Lamp.sky(a, (e3 ? 0.34 : 0.16) * L.k * (0.88 + 0.12 * Math.sin(GU.uTime.value * 2.3)), 0.35, [1, 0.27, 0.05]);
        }
        if (s.d < 120)
          for (const e of L.ends) {
            if (!e.sea) continue;
            for (let k = 0; k < 3; k++) a.setComponent(k, q.up[k] * (R + e.h) + q.e[k] * e.a + q.n[k] * e.b);
            const l = a.length();
            a.multiplyScalar((R + 0.004) / l);
            set(get('puff'), a, s.up, {
              uAt: a,
              uWind: wind,
              uTall: 0.7,
              uFat: 0.3,
              uLife: 26,
              uGlow: 0.35,
              uDark: STEAM[0],
              uPale: STEAM[1],
              uThick: 0.7,
              uK: L.k,
            });
          }
      }
      for (const k of ['puff', 'drop']) for (let i = used[k]; i < pool[k].length; i++) pool[k][i].visible = false;
    },
  };
}
