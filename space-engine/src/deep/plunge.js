/* Falling into the black hole. One way in and no way back:
     outside 1.5 radii   the ship spirals down, faster and faster. You can still pull out.
     from there on       it swings round and fires its engines at the sky, and falls all the same. All the light there
                         is closes to a circle over the hole's mouth, turning blue, and shrinks to a point (it does so
                         by itself: blackhole.js bends every ray, and fewer and fewer of them get out).
     inside              dark, with the last light going past as thin rings, and lines of light all falling to one
                         point. Then a round window opens there on another sky, and you are thrown out of it somewhere
                         else, each time a different place.
   What is inside a real one nobody knows, and nothing says there is a way out: that part is made up, and the game says
   so.
   localStorage space-engine-plunge = off keeps the ship two radii out, as up to v83. */
import { PLUNGE_OFF } from '../engine/settings.js';
import * as THREE from 'three';
import { V3, state, clamp, sstep } from '../engine/world.js';
import * as BH from './blackhole.js';
import * as Crush from '../sun/crush.js';

export const OFF = PLUNGE_OFF;

/** on: the hole has the ship. held: past the point where it could still pull out. r: how far from the middle, in radii */
export const Fall = { on: false, held: false, r: 99, t: 0, to: null, up: 0 }; // up: seconds left of climbing away after you pull out
export const events = { start() {}, held() {}, through() {}, creak() {} };

const FLOOR = 2.02,
  rel = new V3(),
  n = new V3(),
  side = new V3(),
  v = new V3(),
  look = new V3(),
  p0 = new V3(),
  Q = new THREE.Quaternion();

let creak = 2,
  last = null;
const unit = w => w.R * BH.BRS,
  here = S => S.at.deep === 'hole';

export function begin(S) {
  if (OFF || Fall.on || !here(S)) return;
  Fall.on = true;
  Fall.held = false;
  Fall.t = 0;
  S.auto = null;
  S.landed = false;
  events.start();
}

export function leave(S) {
  if (!Fall.on || Fall.held) return;
  Fall.on = false;
  Fall.up = 6;
  if (S) S.auto = null;
}

/** somewhere else: any of these, never the same twice running. list: worlds */
export function pick(list) {
  const L = list.filter(w => w !== last);
  Fall.fresh = true;
  return (last = Fall.to = L[Math.floor(Math.random() * L.length)]);
}

/** at the hole, before the ship moves by itself. True: it is falling, and has been moved. jumping: the jump drive has
    it */
export function step(S, dt, jumping) {
  if (jumping || !here(S)) {
    if (Fall.on || Fall.r < 99) {
      Fall.on = Fall.held = false;
      Fall.r = 99;
    }
    Fall.up = 0;
    BH.U.uFall.value = 0;
    return false;
  }
  const w = S.at,
    k = unit(w);
  rel.copy(S.pos).sub(w.C);
  let r = rel.length() / k;
  n.copy(rel).normalize();
  Fall.r = r;
  if (Fall.up > 0) {
    /* pulled out: it swings round and climbs away, then it is yours */
    Fall.up -= dt;
    const back = sstep(6, 4.6, Fall.up);
    BH.U.uFall.value *= Math.exp(-dt * 2);
    look
      .copy(n)
      .multiplyScalar(back * 2 - 1)
      .addScaledVector(side.crossVectors(BH.U.uAz.value, n).normalize(), 0.7)
      .normalize();
    S.turnTo(v.copy(S.pos).addScaledVector(look, 1e5), dt, 1.9, false);
    const go = (0.3 * back + (0.25 * back * r) / 4) * Math.min(dt, 0.1);
    S.pos.copy(w.C).addScaledVector(n, (r + go) * k);
    S.speed = (go * k) / Math.max(dt, 1e-4);
    S.push = 3;
    S.throttle = 0.35;
    S.heat *= Math.exp(-dt * 1.5);
    S.bank *= Math.exp(-dt * 2);
    state.shake = Math.max(state.shake, 0.12 * (1 - back));
    Fall.r = r + go;
    return true;
  }
  if (!Fall.on) {
    /* flown by hand: it is stopped at two radii, unless it is headed in under power */
    if (r < FLOOR) {
      S.pos.copy(w.C).addScaledVector(n, FLOOR * k);
      r = FLOOR;
    }
    if (!OFF && r < FLOOR * 1.05 && S.f.dot(n) < -0.3 && S.throttle > 0.1) begin(S);
    else return false;
  }
  Fall.t += dt;
  const h = Math.min(dt, 0.1);
  if (!Fall.held && r < 1.5) {
    Fall.held = true;
    events.held();
  }
  /* down, and round the way the disc turns. It slows as it nears the edge: that is where there is something to see */
  const rate = Math.min(0.1 * r + 0.25, 0.004 + 0.27 * Math.sqrt(Math.max(r - 1, 0))) * sstep(0, 1.6, Fall.t),
    spin = (0.95 / Math.pow(Math.max(r, 1), 1.25)) * sstep(0, 2.5, Fall.t) * (0.25 + 0.75 * sstep(1.0, 2.0, r)),
    r1 = Math.max(1.0, r - rate * h);
  p0.copy(S.pos);
  n.applyAxisAngle(BH.U.uAz.value, spin * h);
  S.pos.copy(w.C).addScaledVector(n, r1 * k);
  v.copy(S.pos).sub(p0);
  S.speed = dt > 0 ? v.length() / dt : S.speed;
  v.normalize();
  Fall.r = r1;
  /* nose first to begin with, then it turns to face the way it came */
  const back = sstep(2.9, 1.75, r1);
  side.crossVectors(BH.U.uAz.value, n).normalize();
  look.copy(n).multiplyScalar(-1).addScaledVector(side, 0.55).normalize();
  if (back > 0) {
    const a = Math.PI * back * 0.985;
    look
      .copy(n)
      .multiplyScalar(-Math.cos(a))
      .addScaledVector(side, 0.55 * (1 - back) + Math.sin(a))
      .normalize();
  }
  S.turnTo(v.copy(S.pos).addScaledVector(look, 1e5), dt, 2.4, false);
  {
    const l = v.copy(BH.U.uAz.value).addScaledVector(S.f, -BH.U.uAz.value.dot(S.f)).normalize(),
      roll = Math.atan2(side.crossVectors(S.u, l).dot(S.f), S.u.dot(l));
    if (Math.abs(S.f.dot(BH.U.uAz.value)) < 0.96)
      S.q.premultiply(Q.setFromAxisAngle(S.f, clamp(roll, -1, 1) * Math.min(1, dt * 1.2))).normalize();
    S.axes();
  }
  S.push = back > 0.5 ? 3 : 1;
  S.throttle = back > 0.5 ? 1 : 0.5;
  S.bank += (0.05 * Math.sin(state.t * 2.1) * back - S.bank) * Math.min(1, dt * 2);
  S.pitchVis *= Math.exp(-dt * 2);
  S.heat += (0.55 * sstep(3.4, 1.6, r1) * sstep(1.005, 1.2, r1) - S.heat) * Math.min(1, dt * 1.5);
  const deep = sstep(1.9, 1.01, r1);
  BH.U.uFall.value = deep * deep;
  state.shake = Math.max(state.shake, 0.1 * sstep(4, 2, r1) + 0.32 * deep);
  creak -= dt;
  if (creak < 0) {
    creak = 2.4 - 1.7 * deep;
    events.creak(0.25 + 0.75 * deep);
  }
  Fall.pull = 0.5 * sstep(1.35, 1.0, r1);
  if (r1 < 1.0012) {
    Fall.on = Fall.held = false;
    BH.U.uFall.value = 0;
    S.heat = 0;
    events.through();
  }
  return true;
}

/** just before the picture: the light is drawn towards the middle of what is left of the sky */
export function draw(camera, S) {
  if (!Fall.on || !(Fall.pull > 0.01)) return;
  v.copy(S.pos).sub(S.at.C).normalize().multiplyScalar(1e4).applyMatrix4(camera.matrixWorldInverse);
  if (v.z > -10) return;
  v.applyMatrix4(camera.projectionMatrix);
  const x = v.x * 0.5 + 0.5,
    y = v.y * 0.5 + 0.5,
    rim = Math.min(x * camera.aspect, (1 - x) * camera.aspect, y, 1 - y);
  if (rim > 0.05) Crush.set(x, y, Math.min(rim * 0.98, 0.46), Fall.pull);
}

export const place = () =>
  Fall.up > 0
    ? 'Climbing away from the black hole'
    : !Fall.on
      ? null
      : Fall.r > 2.9
        ? 'Falling towards the black hole'
        : Fall.r > 1.5
          ? 'The last chance to pull out'
          : 'Past the point of no return';

/* Inside. Dark, not a tunnel of light: rings of light that slipped in with you go by, thin and exact, each a little
   broken; threads of light run in from all round to the one point ahead. The window at the end is the jump's own
   (jump.js: uWin, uMid, uOut), so the far side is the real place and it grows by coming nearer; here it is round and
   clean, with thin rings round it */
export const FS = `uniform sampler2D tN; uniform float uT, uOut, uAsp, uGo, uWin; uniform vec2 uMid; uniform vec3 uTint, uFrom; varying vec2 vUv;
float hs(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){
  vec2 p=(vUv-uMid)*vec2(uAsp,1.0);
  float r=length(p)+1e-4, a=atan(p.y,p.x)/6.2831853+0.5, l=log(r);
  vec3 near=mix(vec3(1.0,0.60,0.26),uTint,smoothstep(0.15,0.95,uGo)), c=vec3(0.0);
  /* rings going by, growing as they come; the further apart the closer they are */
  for(int k=0;k<2;k++){
    float x=l*1.55-uT*(1.15+0.35*float(k))+float(k)*0.37, id=floor(x), f=fract(x)-0.5, h=hs(id+float(k)*31.0), w=0.010+0.020*hs(id*3.1), br=smoothstep(0.30,0.72,texture2D(tN,vec2(a+h,h*7.0+uT*0.03)).r*0.6+texture2D(tN,vec2(a*2.0-h,h*3.0)).g*0.5);
    f+=0.05*(texture2D(tN,vec2(a*2.0+h*3.0,uT*0.05+h)).r-0.5);
    c+=mix(near,vec3(0.80,0.90,1.25),0.35+0.4*h)*step(0.35,h)*(exp(-f*f/(w*w))*1.5+exp(-abs(f)*24.0)*0.10)*br*smoothstep(0.03,0.16,r)*0.8; }
  /* threads falling to the middle */
  for(int k=0;k<3;k++){
    float N=70.0+60.0*float(k), tw=a+0.035*l*(1.0+0.4*float(k)), u=tw*N, d=floor(u), h=hs(d+float(k)*313.0), w=abs(fract(u)-0.5), f=fract(l*(0.30+0.2*h)+uT*(0.55+1.1*h)+h*9.0), ln=smoothstep(0.0,0.75,f)*smoothstep(1.0,0.96,f);
    c+=mix(near*near,vec3(0.70,0.85,1.3),h*h*h*0.8)*ln*smoothstep(0.32,0.0,w)*step(0.50,h)*(0.10+0.95*h*h*h)*smoothstep(0.015,0.20,r)*0.62;
    }
  {
    float n=texture2D(tN,vec2(a*2.0+0.03*l,l*0.25+uT*0.22)).r, m=texture2D(tN,vec2(a*5.0-0.05*l,l*0.4+uT*0.37)).g;
    c+=near*near*pow(clamp(n*0.7+m*0.5,0.0,1.0),4.0)*0.35*smoothstep(0.05,0.5,r);
  }
  /* smoke between them */
  c+=mix(near,vec3(1.0),0.5)*(0.0016/(r*r+0.0010))*0.20*(1.0-smoothstep(0.02,0.06,uWin));   /* the point ahead */
  c*=smoothstep(0.0,0.10,uGo*0.8+0.02);
  float cover=1.0;
  if(uWin>0.0){
    float e=(r-uWin)/(0.02+0.10*uWin);
    cover=smoothstep(uWin*0.93,uWin*1.02,r);
    c*=cover;
    float rim=exp(-pow((r-uWin*1.00)/(0.004+0.020*uWin),2.0))*1.7+exp(-pow((r-uWin*1.10)/(0.002+0.008*uWin),2.0))*0.9+exp(-pow((r-uWin*1.155)/(0.0015+0.004*uWin),2.0))*0.5+exp(-e*e)*0.22;
    c+=mix(near,vec3(0.92,0.96,1.15),0.55)*rim*(0.55+0.6*texture2D(tN,vec2(a*2.0+uT*0.05,uT*0.1)).r)*(1.0-uOut*uOut);
  }
  gl_FragColor=vec4(min(c,vec3(6.0)),cover); }`;
