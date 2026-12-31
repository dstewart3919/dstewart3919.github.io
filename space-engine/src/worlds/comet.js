/* The comet: a world of its own (worlds.js), a slab of dark rock 5,000 km long, on a real orbit round the sun.
   While you are with it, time runs fast: a whole trip round the sun, from out past Mars in to inside Mercury's path
   and back, takes five minutes, and the ship is carried along. Its tails grow as it nears the sun: a straight blue one
   of gas, pushed directly away from the sun, and a wide, pale, curved one of dust that lags behind. Vents blow on the
   side in sunlight. It can also be steered into another world. */
import * as THREE from 'three';
import { V3, MOBILE, eye, state, clamp, sstep, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, LATE, GLOW, AU, SUN_AT } from '../engine/world.js';
import { COMET, WORLDS, EARTH, hold } from './worlds.js';
import { noiseTex } from '../destroy/billow.js';
import { generateRock } from '../vendor/rock-smasher/js/rock.js';
import { near as nearSun } from '../sun/sun.js';

const SUN = SUN_AT; // where the sun truly is

const Q = 0.32,
  E = 0.8,
  A = Q / (1 - E),
  T = 300; // nearest to the sun (AU), how long-drawn the orbit is, its half length, seconds round

const C0 = COMET.C.clone(),
  u0 = C0.clone().sub(SUN),
  r0 = u0.length() / AU;
u0.normalize();
const N = new V3().crossVectors(u0, new V3(0.3, 0.2, 1)).normalize();
const nu0 = -Math.acos(clamp(((Q * (1 + E)) / r0 - 1) / E, -1, 1)),
  P = u0.clone().applyAxisAngle(N, -nu0),
  O = new V3().crossVectors(N, P); // on its way in
const E0 = 2 * Math.atan(Math.sqrt((1 - E) / (1 + E)) * Math.tan(nu0 / 2)),
  M0 = E0 - E * Math.sin(E0);
let M = M0;

const at = (m, out) => {
  let e = m;
  for (let i = 0; i < 12; i++) e -= (e - E * Math.sin(e) - m) / (1 - E * Math.cos(e));
  return out
    .copy(P)
    .multiplyScalar((Math.cos(e) - E) * A * AU)
    .addScaledVector(O, Math.sqrt(1 - E * E) * Math.sin(e) * A * AU)
    .add(SUN);
};

const _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  old = new V3(),
  toSun = new V3(),
  back = new V3(),
  ghost = COMET.C.clone();

export const group = new THREE.Group();

let Ship0 = null,
  seen = null,
  until = 0,
  pace = 0,
  run = null,
  act = 0,
  shown = 1,
  gone = 0,
  dist = r0;

const K = COMET.R / 65; // the lengths below were chosen when it was 65 km in radius

export const events = { hit() {}, tip() {} };
/* ----- the tails and the glow round the head: one shape drawn with one sum along each line of sight, so it is right
   from the ground of the Earth, from beside it, and from inside */
const g = new THREE.CylinderGeometry(1, 1, 1, 20, 6, false);
g.translate(0, 0.5, 0);

const tail = new THREE.Mesh(
  g,
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    ...GLOW,
    uniforms: {
      ...LATE.U,
      tN: { value: null },
      uC: { value: new V3() },
      uAx: { value: new V3() },
      uCv: { value: new V3() },
      uFw: { value: new V3() },
      uFar: { value: 6e8 },
      uL: { value: 1 },
      uK: { value: 0 },
      uT: { value: 0 },
      uHead: { value: 2500 },
      uNear: { value: 1 },
    },
    vertexShader: `
uniform vec3 uC, uAx, uCv;
uniform float uL, uHead;
varying vec3 vD;
void main(){
  vec3 s=normalize(cross(uAx,uCv)), v=cross(s,uAx);
  float x=position.y*position.y*uL*1.15;
  vec3 p=uC+uAx*(x-uHead*14.0*(1.0-position.y))+(s*position.x+v*position.z)*(uHead*14.0+max(x,0.0)*0.68);
  vD=normalize(p)*1000.0;
  gl_Position=projectionMatrix*viewMatrix*vec4(vD,1.0);
}`,
    fragmentShader: `
uniform highp sampler2D tSceneD;
uniform sampler2D tN;
uniform vec3 uSceneP, uC, uAx, uCv, uFw;
uniform float uFar, uL, uK, uT, uHead, uNear;
varying vec3 vD;
void main(){
  if(uSceneP.z<0.5) discard;
  vec3 d=normalize(vD);
  float z=texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r, lim=z>0.9995 ? 1e10 : (exp2(z*log2(uFar+1.0))-1.0)/max(dot(d,uFw),0.05);
  float tn=dot(uC,d);
  vec3 q=d*tn-uC;
  float s=sqrt(uHead*uHead+dot(q,q));
  vec3 col=vec3(0.62,0.86,0.80)*0.30*uHead/s*(atan((min(lim,1e9)-tn)/s)+atan(tn/s))*uNear*pow(max(0.0,1.0-length(q)/(uHead*13.0)),2.0);   // the head: light falling off all round it
  float da=dot(d,uAx);
  vec3 dp=d-uAx*da, cp=uC-uAx*dot(uC,uAx);
  float tc=clamp(dot(cp,dp)/max(dot(dp,dp),1e-7),0.0,4e9), xe=-dot(uC,uAx);
  if(da>1e-4) tc=min(tc,max(0.0,(0.4*uL-xe)/da));
  else if(da<-1e-4) tc=min(tc,max(0.0,xe/-da));
  float xc=clamp(dot(d*tc-uC,uAx),0.0,uL), h=0.45*(uHead*0.5+0.040*xc), a0=-min(log(tc/h+sqrt(tc*tc/h/h+1.0)),3.4), m=uL*1.6/h, a1=log(m+sqrt(m*m+1.0)), st=(a1-a0)/20.0;
  float ion=0.0, dust=0.0;
  for(int i=0;i<20;i++){
    float u=a0+(float(i)+0.5)*st, e=exp(u), t=tc+h*0.5*(e-1.0/e);
    if(t<0.0 || t>lim) continue;
    float dt=h*0.5*(e+1.0/e)*st;
    vec3 p=d*t-uC;
    float x=dot(p,uAx);
    if(x<-uHead || x>uL*1.1) continue;
    float X=max(x,0.0), f=X/uL, on=smoothstep(-uHead,uHead*0.8,x); // it gathers round the head, it does not start at a wall
    dt*=on;
    vec3 o=p-uAx*x;
    float w=uHead*0.5+0.040*X, r2=dot(o,o)/(w*w);
    if(r2<16.0) ion+=min(dt/w,1.6)*exp(-r2)*(1.0-smoothstep(0.35,1.0,f))*(0.35+0.65*exp(-f*5.0));
    vec3 od=o-uCv*0.20*X*X/uL;
    float wd=uHead*0.7+0.13*X, r3=dot(od,od)/(wd*wd);
    if(r3<16.0) dust+=min(dt/wd,1.1)*exp(-r3)*pow(max(0.0,1.0-f/0.85),1.5)*(0.25+0.75*exp(-f*7.0));
    }
  vec3 pc=d*tc-uC;
  vec3 sd=normalize(cross(uAx,uCv));
  vec3 vv=cross(sd,uAx);
  float lx=log(max(xc,uHead)/uHead), wi=uHead*0.5+0.040*xc;
  float ang=dot(pc,vv)/wi+dot(pc,sd)/wi*0.6;
  float n1=texture2D(tN,vec2(ang*0.16,lx*0.10-uT*0.010)).r, n2=texture2D(tN,vec2(ang*0.40+n1*0.12,lx*0.21-uT*0.022)).g, n3=texture2D(tN,vec2(dot(pc,vv)/(uHead+0.13*xc)*0.30,lx*0.05-uT*0.003)).r;
  float fil=mix(1.0,0.25+1.9*smoothstep(0.30,0.85,n1*0.5+n2*0.5),smoothstep(0.3,1.6,lx));
  col+=vec3(0.20,0.46,1.0)*ion*0.30*fil*mix(0.06,1.0,uNear)+vec3(1.0,0.86,0.64)*dust*0.24*(0.6+0.8*n3)*mix(0.035,1.0,uNear);
  col*=uK*(1.0-0.8*smoothstep(0.90,0.999,da)); // looking straight down the tail it would pile up into a bright plug
  gl_FragColor=vec4(col/(1.0+max(col.r,max(col.g,col.b))*0.9),1.0);
  }`,
  }),
);

tail.frustumCulled = false;
tail.renderOrder = 4;
group.add(tail);

/* the rocks that travel with it: broken off the slab, strung out down the tail, tumbling. Dark and glossy with a dull
   glow, as it is */
const SW = MOBILE ? 48 : 84,
  swarm = [],
  swMat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new V3(0, 0, 1) } },
    vertexShader:
      LOG_PARS_V +
      `
varying vec3 vN, vP;
void main(){
  vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0);
  vN=normalize(mat3(instanceMatrix)*normal);
  vP=position;
  gl_Position=projectionMatrix*mv;` +
      LOG_V +
      ` }`,
    fragmentShader:
      LOG_PARS_F +
      `uniform vec3 uSun; varying vec3 vN, vP; void main(){ ` +
      LOG_F +
      `
 vec3 n=normalize(vN);
 float d=max(dot(n,uSun),0.0), s=sin(vP.x*4.2+sin(vP.y*3.4)*2.0)*sin(vP.y*3.9+sin(vP.z*3.0)*2.0)*sin(vP.z*4.6+sin(vP.x*2.6)*2.0), seam=smoothstep(0.035,0.0,abs(s));
 vec3 c=vec3(0.030,0.033,0.045)*(0.12+1.7*d)+vec3(0.05,0.10,0.22)*pow(d,6.0)*0.25;
 c=mix(c,vec3(1.0,0.40,0.07)*1.1,seam*0.6);
 gl_FragColor=vec4(c,1.0);
 }`,
  }),
  swM = new THREE.Matrix4(),
  swQ = new THREE.Quaternion(),
  swS = new V3(),
  swP = new V3(),
  swA = new V3(),
  swB = new V3();

{
  let sd = 91;
  const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let s = 0; s < 3; s++) {
    const g0 = generateRock({
        form: 'boulder',
        curve: 1,
        seed: [11, 37, 83][s],
        size: 2,
        detail: 2,
        facets: [9, 13, 7][s],
        cut: 0.55,
        sharp: 0.6,
        lumps: [0.75, 0.6, 0.95][s],
        rough: 0.5,
        elong: [0.5, 0.2, 0.7][s],
        flat: [0.55, 0.4, 0.65][s],
      }),
      g = new THREE.BufferGeometry();
    let mr = 0;
    for (let i = 0; i < g0.position.length; i += 3) mr = Math.max(mr, Math.hypot(g0.position[i], g0.position[i + 1], g0.position[i + 2]));
    for (let i = 0; i < g0.position.length; i++) g0.position[i] /= mr;
    g.setAttribute('position', new THREE.BufferAttribute(g0.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(g0.normal, 3));
    g.setIndex(new THREE.BufferAttribute(g0.index, 1));
    const n = Math.ceil(SW / 3),
      m = new THREE.InstancedMesh(g, swMat, n);
    m.frustumCulled = false;
    m.visible = false;
    group.add(m);
    const list = [];
    for (let i = 0; i < n; i++) {
      const u = Math.pow(rr(), 1.6);
      list.push({
        u,
        a: rr() * 6.283,
        w: 0.25 + rr(),
        s: (0.035 + 0.15 * Math.pow(rr(), 3)) * (1 - 0.5 * u),
        ax: new V3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize(),
        sp: (rr() - 0.5) * 0.5,
        ph: rr() * 6.283,
      });
    }
    swarm.push({ m, list });
  }
}

/* ----- vents: thin fans of gas and ice dust, where the sun is on the ground */
const jg = new THREE.CylinderGeometry(1, 0.05, 1, 28, 10, true);
jg.translate(0, 0.5, 0);
const jets = [];

for (let i = 0; i < 9; i++) {
  const m = new THREE.Mesh(
    jg,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      ...GLOW,
      uniforms: { ...LATE.U, tN: { value: null }, uK: { value: 0 }, uT: { value: 0 }, uSeed: { value: i * 0.37 } },
      vertexShader:
        LOG_PARS_V +
        `
varying vec2 vU;
varying vec3 vN, vV;
void main(){
  vU=uv;
  vN=normalMatrix*normalize(vec3(position.x,0.0,position.z));
  vec4 p=modelViewMatrix*vec4(position,1.0);
  vV=-p.xyz;
  gl_Position=projectionMatrix*p;` +
        LOG_V +
        `}`,
      fragmentShader:
        LOG_PARS_F +
        `
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP;
uniform sampler2D tN;
uniform float uK, uT, uSeed;
varying vec2 vU;
varying vec3 vN, vV;
void main(){` +
        LOG_F +
        `
 if(uSceneP.z<0.5 || gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float f=pow(abs(dot(normalize(vN),normalize(vV))),2.2), y=vU.y;
 float n=texture2D(tN,vec2(vU.x*3.0+uSeed,pow(y,0.6)*0.8-uT*0.10)).r*0.6+texture2D(tN,vec2(vU.x*7.0-uSeed,pow(y,0.6)*2.0-uT*0.21)).g*0.4;
 gl_FragColor=vec4(vec3(0.86,0.95,1.0)*f*pow(clamp(1.0-y,0.0,1.0),1.7)*(0.15+1.3*smoothstep(0.25,0.8,n))*uK,1.0);
 }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 5;
  group.add(m);
  const v = new V3(
    Math.cos(i * 2.4) * Math.sqrt(1 - (i / 4.5 - 0.89) ** 2),
    Math.sin(i * 2.4) * Math.sqrt(1 - (i / 4.5 - 0.89) ** 2),
    i / 4.5 - 0.89,
  );
  jets.push({ m, v, h: K * (70 + 60 * ((i * 0.618) % 1)), w: K * (16 + 14 * ((i * 0.38) % 1)) });
  m.quaternion.setFromUnitVectors(new V3(0, 1, 0), v);
}

/* ----- ice grains drifting up off the ground, all round you */
const NG = MOBILE ? 420 : 800,
  BOX = 0.5,
  gg = new THREE.BufferGeometry(),
  gp = new Float32Array(NG * 3),
  gs = new Float32Array(NG);

for (let i = 0; i < NG * 3; i++) gp[i] = Math.random();
for (let i = 0; i < NG; i++) gs[i] = Math.random();
gg.setAttribute('position', new THREE.BufferAttribute(gp, 3));
gg.setAttribute('aS', new THREE.BufferAttribute(gs, 1));

const snow = new THREE.Points(
  gg,
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...GLOW,
    uniforms: { ...LATE.U, uE: { value: new V3() }, uK: { value: 0 }, uPx: { value: 1 } },
    vertexShader:
      LOG_PARS_V +
      `
attribute float aS;
uniform vec3 uE;
uniform float uK, uPx;
varying float vA;
void main(){
  vec3 c=(fract(position-uE)-0.5)*${BOX.toFixed(2)};
  float d=length(c);
  vA=uK*(1.0-smoothstep(${(BOX * 0.3).toFixed(2)},${(BOX * 0.5).toFixed(2)},d))*smoothstep(0.003,0.02,d)*(0.35+0.65*aS);
  gl_Position=projectionMatrix*viewMatrix*vec4(c,1.0);
  gl_PointSize=clamp((0.00025+0.0006*aS*aS)*uPx/d,1.2,9.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform highp sampler2D tSceneD; uniform vec3 uSceneP; varying float vA; void main(){ ` +
      LOG_F +
      `
 if(uSceneP.z<0.5 || gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 vec2 q=gl_PointCoord*2.0-1.0;
 float a=max(0.0,1.0-dot(q,q))*vA;
 gl_FragColor=vec4(vec3(0.80,0.92,1.0)*a,1.0);
 }`,
  }),
);

snow.frustumCulled = false;
snow.renderOrder = 6;
group.add(snow);
const drift = new V3();
group.traverse(o => o.layers.set(LATE.LAYER));

/** is the ship travelling with it? */
/** the sky has turned (clock.js): its orbit turns with it. SUN is the same point as the sun's own place, already moved */
export function turn(a) {
  const Z = _z.set(0, 0, 1);
  for (const v of [u0, N, P, O]) v.applyAxisAngle(Z, a);
  if (run) {
    for (const v of [run.way, run.from, run.side]) if (v) v.applyAxisAngle(Z, a);
    return;
  } // on its way into a world: carry() places it
  old.copy(COMET.C);
  at(M, COMET.C);
  if (Ship0 && Ship0.at === COMET) {
    _a.copy(COMET.C).sub(old);
    Ship0.pos.add(_a);
    Ship0.camPos.add(_a);
  }
  if (!gone) ghost.copy(COMET.C);
}

const _z = new V3();
export const riding = S => (S.at === COMET && COMET.state.phase !== 'gone' && !S.goal()) || !!run;
export const steering = () => run && run.w;
/** AU from the sun, km/s along its orbit */
export function line() {
  return dist.toFixed(2) + ' AU from the sun, ' + Math.round(29.78 * Math.sqrt(Math.max(0, 2 / dist - 1 / A))) + ' km/s';
}

/** send it into a world, with the ship riding behind. The world has to be made already */
export function steer(w, S) {
  if (run || w === COMET || w.state.phase !== 'alive') return false;
  const way = w.C.clone().sub(COMET.C);
  run = { w, D: way.length(), way: way.normalize(), t: 0, from: S.at === COMET ? S.pos.clone().sub(COMET.C) : null };
  if (run.from) {
    S.landed = false;
    S.auto = null;
    S.throttle = 0;
    run.side = new V3().crossVectors(run.way, new V3(0, 0, 1)).normalize();
  }
  return true;
}

/** before the ship moves: move the comet along, and the ship with it. S: the ship, jump: is it in hyperspace */
export function carry(dt, S, jump) {
  Ship0 = S;
  old.copy(COMET.C);
  hold.w = null;
  if (run) {
    const r = run,
      w = r.w;
    r.t += dt;
    const end = w.R + COMET.R * 0.5;
    r.D -= Math.max((r.D - end) * 1.15, w.R * 0.34) * sstep(0, 2.5, r.t) * dt;
    const free = r.D < w.R * 3.2 + COMET.R * 6;
    COMET.C.copy(w.C).addScaledVector(r.way, -Math.max(r.D, end));
    if (r.from) {
      hold.w = free ? w : COMET;
      if (!free) {
        const k = sstep(0, 3.5, r.t);
        _a.copy(r.way)
          .multiplyScalar(-COMET.R * 5.2)
          .addScaledVector(r.side, COMET.R * 1.7);
        const l0 = r.from.length(),
          l1 = _a.length();
        _b.copy(r.from).lerp(_a, k);
        _b.setLength(l0 + (l1 - l0) * k);
        _c.copy(COMET.C).add(_b);
        const mv = _a.copy(_c).sub(S.pos);
        S.pos.copy(_c);
        S.camPos.add(mv);
        S.speed = 0;
        r.held = true;
      } else if (r.held) {
        r.held = false;
        S.speed = 0;
      }
      r.look = w.C;
    }
    if (r.D <= end) {
      if (r.from) {
        seen = w;
        until = state.t + 9;
      }
      run = null;
      const dir = r.way.clone().negate();
      ghost.copy(COMET.C);
      gone = 1;
      M = M0;
      at(M, COMET.C);
      pace = 0;
      hold.w = null;
      w.end.cometHit(dir, COMET.R);
      events.hit(w, dir);
    }
    return;
  }
  const on = riding(S) && !jump;
  pace += ((on ? 1 : 0) - pace) * Math.min(1, dt * 0.5);
  if (pace > 0.002) {
    M += (pace * dt * 2 * Math.PI) / T;
    if (M > Math.PI) M -= 2 * Math.PI;
    at(M, COMET.C);
    if (S.at === COMET) {
      _a.copy(COMET.C).sub(old);
      S.pos.add(_a);
      S.camPos.add(_a);
    }
  }
}

export const dbg = () => ({ on: swarm[0].m.visible, n: swarm[0].list.length, back: back.toArray(), act, shown, gone });
/** turn the ship to watch what is coming */
export const watch = () => (run && run.from ? run.w.C : Ship0 && Ship0.at === seen && state.t < until && !Ship0.throttle ? seen.C : null);

/** after the camera is set: which way the sun lies from here, and everything that glows. fw: where the camera looks,
    px: pixels per unit at distance 1, dim: how much daylight hides the sky */
export function update(dt, camera, px, dim) {
  gone = Math.max(0, gone - dt / 3);
  if (!gone) ghost.copy(COMET.C);
  const C = ghost;
  toSun.copy(SUN).sub(C);
  dist = toSun.length() / AU;
  toSun.normalize();
  COMET.au = dist;
  if (Ship0 && Ship0.at === COMET && !Ship0.auto && --look0 < 0) {
    look0 = 40;
    level(COMET.home.copy(eye).sub(COMET.C).normalize());
  } // it lands where it is, on the flattest ground near there
  COMET.from.copy(toSun).applyAxisAngle(N, 0.95);
  shown += ((COMET.state.phase === 'gone' ? 0 : 1) - shown) * Math.min(1, dt * 0.6);
  act =
    clamp(Math.pow(0.55 / dist, 1.3), 0.45, 1.6) /* never less than a clear tail: far from the sun it had none to speak of */ *
    (run ? 1.1 : 1) *
    shown *
    (gone ? gone : 1);
  const U = tail.material.uniforms,
    rel = _a.copy(C).sub(eye),
    d = rel.length(),
    tn = noiseTex();
  U.tN.value = tn;
  U.uC.value.copy(rel);
  back.copy(toSun).negate();
  U.uAx.value.copy(back);
  _b.crossVectors(N, back).normalize().negate();
  U.uCv.value.copy(_b.addScaledVector(back, -_b.dot(back)).normalize()); // the dust lags behind the way it goes
  U.uL.value = 1.2e6 + 2.6e7 * Math.min(1.2, act);
  U.uHead.value = Math.max(2500 * 2.4, d * 0.0024);
  U.uK.value =
    Math.min(1.25, 0.25 + act) *
    Math.min(1, act * 6) *
    (1 - 0.8 * dim) *
    (1 - 0.93 * nearSun) *
    (0.22 + 0.78 * sstep(9 * COMET.R, 70 * COMET.R, d)); // beside it the gas is thin: it used to lie over everything as a grey fog
  // still there when you ride with it: it used to fade to almost nothing close by
  U.uNear.value = 0.05 + 0.95 * sstep(400 * K, 30000 * K, d);
  U.uT.value = state.t % 1000;
  U.uFar.value = camera.far;
  U.uFw.value.set(0, 0, -1).applyQuaternion(camera.quaternion);
  tail.visible = act > 0.004;
  {
    const on = shown > 0.5 && !gone && d < 4e5 * K,
      R = COMET.R;
    swMat.uniforms.uSun.value.copy(toSun);
    swA.crossVectors(back, N).normalize();
    swB.crossVectors(back, swA).normalize();
    for (const S of swarm) {
      S.m.visible = on;
      if (!on) continue;
      S.list.forEach((r, i) => {
        const along = R * (2.2 + r.u * 22),
          side = R * (0.5 + 2.6 * r.u) * r.w,
          a = r.a + state.t * 0.01 * (1 - r.u);
        swP
          .copy(rel)
          .addScaledVector(back, along)
          .addScaledVector(swA, Math.cos(a) * side)
          .addScaledVector(swB, Math.sin(a) * side * 0.45);
        swQ.setFromAxisAngle(r.ax, r.ph + state.t * r.sp);
        swS.setScalar(R * r.s);
        S.m.setMatrixAt(i, swM.compose(swP, swQ, swS));
      });
      S.m.instanceMatrix.needsUpdate = true;
    }
  }
  const near = d < 6000 * K && !gone && COMET.awake && COMET.state.phase !== 'gone';
  for (const j of jets) {
    const k = near ? sstep(-0.15, 0.6, j.v.dot(toSun)) * Math.min(1.2, 0.25 + act) : 0;
    j.m.visible = k > 0.01;
    if (!j.m.visible) continue;
    j.m.position
      .copy(j.v)
      .multiplyScalar(COMET.R + COMET.groundAt(j.v) - 0.4)
      .add(rel);
    j.m.scale.set(j.w, j.h, j.w);
    const u = j.m.material.uniforms;
    u.uK.value = k * 0.16;
    u.uT.value = state.t % 1000;
    u.tN.value = tn;
  }
  const alt = d - COMET.R;
  snow.visible = near && alt < 200 + COMET.groundAt(_b.copy(rel).normalize().negate());
  if (snow.visible) {
    _b.copy(rel).normalize().negate();
    drift.addScaledVector(_b, (dt * 0.03) / BOX).addScaledVector(back, (dt * 0.012) / BOX);
    _c.copy(eye).sub(COMET.C).divideScalar(BOX).sub(drift);
    const S = snow.material.uniforms;
    S.uE.value.set(_c.x % 1, _c.y % 1, _c.z % 1);
    S.uK.value = (1 - sstep(20, 200, alt - COMET.groundAt(_b))) * Math.min(1, 0.3 + act) * (0.12 + 0.88 * sstep(-0.2, 0.3, _b.dot(toSun)));
    S.uPx.value = px;
  }
}

let look0 = 0;

const _u = new V3(),
  _v = new V3(),
  _t = new V3(),
  _best = new V3();

/** v97: the ground is jagged. Of the spots within about 25 degrees of n, the flattest, the nearer the better. Changes
    n */
function level(n) {
  if (!COMET.awake) return;
  const h = (a, b, e) => {
    _t.copy(_best)
      .addScaledVector(_u, a * e)
      .addScaledVector(_v, b * e)
      .normalize();
    return COMET.R + COMET.groundAt(_t);
  };
  let low = 1e9;
  const keep = _c.copy(n),
    from = _b.copy(n);
  _u.set(-n.y, n.x, 0.01).normalize();
  _v.crossVectors(n, _u);
  for (let i = 0; i < 40; i++) {
    const r = 0.45 * Math.sqrt(i / 40),
      a = i * 2.39996;
    _best
      .copy(from)
      .addScaledVector(_u, Math.cos(a) * r)
      .addScaledVector(_v, Math.sin(a) * r)
      .normalize();
    const e = 0.012,
      m = h(0, 0, e),
      s =
        (Math.abs(h(1, 0, e) - m) + Math.abs(h(-1, 0, e) - m) + Math.abs(h(0, 1, e) - m) + Math.abs(h(0, -1, e) - m)) / (m * e * 4) +
        r * 0.5;
    if (s < low) {
      low = s;
      keep.copy(_best);
    }
  }
  n.copy(keep);
}

export const debug = {
  get M() {
    return M;
  },
  set M(v) {
    M = v;
    old.copy(COMET.C);
    at(M, COMET.C);
    if (Ship0.at === COMET) {
      _a.copy(COMET.C).sub(old);
      Ship0.pos.add(_a);
      Ship0.camPos.add(_a);
    }
  },
  get act() {
    return act;
  },
  SUN,
  nearest() {
    let m = 1e30,
      n = '';
    const p = new V3();
    for (let i = 0; i < 2000; i++) {
      at((i / 2000) * 2 * Math.PI, p);
      for (const w of WORLDS)
        if (w !== COMET) {
          const d = p.distanceTo(w.C);
          if (d < m) {
            m = d;
            n = w.name;
          }
        }
    }
    return [n, m];
  },
  r0,
  EARTH,
};
