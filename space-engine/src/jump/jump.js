/* The jump drive. Three parts: the ship turns to its target and the stars stretch (charge), a tunnel of light fills
   the screen while the ship is moved and the ground at the far end is made (tunnel), then the tunnel opens from its
   middle onto the new world (out).
   In the last seconds the far end opens as a window on the real picture: the ship is already on its way in to the new
   world, from far off, along the line it will come out on.
   So the world you see down there is the world you arrive at, in its own light and in its own place, and it grows by
   coming nearer. Nothing stands in for it.
   There is no loading screen and no flash. The tunnel is one full-screen shader (post.js draws it where the world
   would be). */
import * as THREE from 'three';
import { sstep, clamp } from '../engine/world.js';
import { noiseTex } from '../destroy/billow.js';

const lerp3 = (a, b, t) => a + (b - a) * t;

export const CHARGE = 3.9;

const PULL = 2.6,
  TUNNEL = 5.6,
  OUT = 1.9,
  // PULL: the drive is at full strength. NEAR: for the last seconds of the tunnel the new world itself is seen through
  // its far end
  NEAR = 3.0;

/* the colour of the way to each world */
const HUE = {
  earth: [0.32, 0.62, 1.0],
  moon: [0.62, 0.7, 0.95],
  mars: [1.0, 0.42, 0.2],
  mercury: [0.95, 0.72, 0.48],
  venus: [1.0, 0.74, 0.28],
  jupiter: [1.0, 0.58, 0.34],
  saturn: [1.0, 0.8, 0.48],
  uranus: [0.35, 0.95, 0.95],
  neptune: [0.28, 0.42, 1.0],
  comet: [0.45, 0.9, 0.95],
  sun: [1.0, 0.5, 0.12],
  nebula: [1.0, 0.24, 0.42],
  ceres: [0.8, 0.74, 0.66],
  pulsar: [0.42, 0.5, 1.0],
  edge: [0.46, 0.34, 1.0],
  exo: [0.45, 0.8, 0.75],
  exog: [0.95, 0.62, 0.4],
  pillars: [1.0, 0.55, 0.35],
  disc: [1.0, 0.78, 0.45],
  jets: [1.0, 0.4, 0.3],
  shells: [0.45, 0.85, 1.0],
  cloud: [0.55, 0.3, 0.35],
  dwarf: [0.85, 0.25, 0.55],
  beyond: [0.7, 0.75, 1.0],
  hole: [1.0, 0.62, 0.25],
};

/** the colour of the way to a world, each 0 to 1 */
export const hue = w => HUE[w.name] || HUE.nebula;

export const Jump = {
  phase: null,
  t: 0,
  to: null,
  wait: null,
  spot: null,
  next: null,
  aim: null,
  // next: another star's system to be set up on the way (exo.js), aim: a point to turn to instead, name: what to call
  // it. wait: a world to jump to as soon as the ship is clear of the air
  name: null,
  U: {
    tN: { value: null },
    uT: { value: 0 },
    uIn: { value: 0 },
    uOut: { value: 0 },
    uAsp: { value: 1 },
    uMid: { value: new THREE.Vector2(0.5, 0.54) },
    uWin: { value: 0 },
    uGo: { value: 0 },
    uTint: { value: new THREE.Vector3(0.45, 0.6, 1) },
    uFrom: { value: new THREE.Vector3(0.45, 0.6, 1) },
    tBack: { value: null },
    uHole: { value: 0 },
  },
  near: null, // seconds to the end of the tunnel, below zero, once the window is open; it runs on through 'out'
  /** no drive and no charge: the ship has fallen through a black hole (plunge.js) and is on its way out of it
      somewhere else */
  throat(w, from) {
    this.start(w, from);
    this.phase = 'tunnel';
    this.U.uIn.value = 1;
    this.U.uHole.value = 1;
  },
  start(w, from) {
    this.U.uHole.value = 0;
    // a place with no colour of its own must still be reachable: the deep places of v72 had none, and the jump to
    // them failed
    const H = HUE[w.name] || HUE.nebula,
      F = HUE[from ? from.name : 'earth'] || HUE.earth;
    this.U.uTint.value.set(...H);
    this.U.uFrom.value.set(...F);
    this.U.uGo.value = 0;
    this.wait = null;
    this.phase = 'charge';
    this.t = 0;
    this.to = w;
    this.moved = false;
    this.near = null;
    this.U.uWin.value = 0;
    this.U.tN.value = noiseTex();
    this.U.uIn.value = this.U.uOut.value = 0;
  },
  stop() {
    this.phase = this.wait = this.to = this.near = null;
  },
  get on() {
    return !!this.phase;
  },
  /** the picture is nothing but tunnel: the world need not be drawn */
  get full() {
    return this.phase === 'tunnel' && (this.t > 0.62 || this.U.uHole.value > 0.5) && this.near === null;
  },
  /** how much of the picture the window takes up: its radius in picture heights */
  get window() {
    return this.near === null ? 0 : 0.018 * Math.exp(0.97 * (this.near + NEAR)) * sstep(-NEAR, -NEAR + 0.5, this.near);
  },
  /** how fast the ship still is as it nears the new world, 1 to 0 (swift.js) */
  get rush() {
    return this.near === null ? 0 : Math.pow(clamp((OUT - this.near) / (OUT + NEAR), 0, 1), 1.6);
  },
  /** how hard the engines push, and how much the view widens, 0..1 */
  get push() {
    return !this.phase
      ? 0
      : this.phase === 'charge'
        ? Math.pow(Math.min(1, this.t / PULL), 1.6)
        : this.phase === 'tunnel'
          ? 1
          : Math.max(0, 1 - this.t / OUT);
  },
  /** light thrown on the ship: { r, g, b, k } */
  get glow() {
    const U = this.U,
      g = U.uGo.value,
      k = !this.phase
        ? 0
        : this.phase === 'charge'
          ? Math.pow(U.uIn.value, 2) * 1.4
          : this.phase === 'tunnel'
            ? 1 + 0.25 * Math.sin(U.uT.value * 23) * Math.sin(U.uT.value * 9.1)
            : 1 - U.uOut.value;
    return {
      k,
      r: lerp3(U.uFrom.value.x, U.uTint.value.x, g),
      g: lerp3(U.uFrom.value.y, U.uTint.value.y, g),
      b: lerp3(U.uFrom.value.z, U.uTint.value.z, g),
    };
  },
  get left() {
    return !this.phase ? 0 : this.phase === 'charge' ? CHARGE - this.t : 0;
  },
  /** arrive: called once, in the middle of the tunnel, to move the ship. ready: is the ground at the far end finished? */
  update(dt, arrive, ready) {
    if (!this.phase) return;
    this.t += dt;
    const U = this.U;
    U.uT.value = (U.uT.value + dt * (0.4 + 0.6 * this.push)) % 512;
    if (this.phase === 'charge') {
      U.uIn.value = Math.pow(clamp(this.t / PULL, 0, 1), 2) * 0.3 + 0.25 * sstep(CHARGE - 0.6, CHARGE, this.t);
      if (this.t >= CHARGE) {
        this.phase = 'tunnel';
        this.t = 0;
      }
    } else if (this.phase === 'tunnel') {
      U.uGo.value = sstep(0.8, TUNNEL * 0.8, this.t);
      U.uIn.value = U.uHole.value > 0.5 ? 1 : 0.55 + 0.45 * sstep(0, 0.6, this.t);
      if (!this.moved && this.t > 0.75) {
        this.moved = true;
        arrive(this.to, this.spot);
      }
      if (this.near !== null) {
        this.near += dt;
        if (this.near >= 0) {
          this.phase = 'out';
          this.t = this.near;
        }
      } else if (this.moved && this.t >= TUNNEL - NEAR && (ready() || this.t > TUNNEL + 25)) this.near = -NEAR;
    } else {
      this.near += dt;
      U.uOut.value = clamp(this.t / OUT, 0, 1);
      if (this.t >= OUT) {
        this.phase = this.to = this.near = null;
        U.uIn.value = U.uOut.value = 0;
      }
    }
    U.uWin.value = this.window;
  },
};

/* The picture. Everything is worked out from how deep each point of the tunnel is (z) and the angle round it (a). The
   tunnel bends, so the middle of the far end wanders and the near walls sweep past at their own pace. In it, from back
   to front: a glow at the far end, two sheets of cloud turning against each other, bright threads of plasma, hoops
   that rush by, lightning along the walls, and streaks of light close to you. Colours run from the world you leave to
   the one you are going to. */
export const HYPER_FS = `uniform sampler2D tN, tBack; uniform float uT, uIn, uOut, uAsp, uGo, uWin; uniform vec2 uMid; uniform vec3 uTint, uFrom; varying vec2 vUv;
float hs(float n){ return fract(sin(n*127.1)*43758.5453); }
float nz(vec2 p){ return texture2D(tN,p).r; }
vec2 bendAt(float z){
  return vec2(sin(z*0.55+uT*0.9)*0.055+sin(z*0.23-uT*0.6)*0.05,cos(z*0.47+uT*0.75)*0.045+sin(z*0.31+uT*0.5)*0.035)*min(z*0.45,1.5)*0.24;
}
// nearly straight: it only leans a little
void main(){ vec2 asp=vec2(uAsp,1.0), p0=(vUv-uMid)*asp; float str=smoothstep(0.0,0.5,uIn), full=smoothstep(0.55,1.0,uIn);
  vec3 near=mix(uFrom,uTint,uGo), deep=mix(uFrom*vec3(0.35,0.4,0.9)+vec3(0.0,0.0,0.12),uTint*vec3(0.35,0.4,0.9)+vec3(0.0,0.0,0.12),uGo);
  vec3 c=vec3(0.0);
  // walls, near to far: each step looks at the tunnel's own bend at that depth
  float rr=length(p0)+1e-4;
  vec2 p=p0;
  float z=0.0;
  for(int i=0;i<5;i++){
    float q=0.30/(length(p)+0.05);
    z=mix(z,q,0.6);
    p=p0-bendAt(z)*full;
  }
  float r=length(p)+1e-4, a=atan(p.y,p.x)/6.2831853+0.5;
  z=0.30/r;
  {
    float A=a*6.2831853;
    a+=(0.55*sin(A+z*0.10+1.3)+0.30*sin(A*2.0-z*0.07+uT*0.11)+0.16*sin(A*3.0+4.0))*0.085;
  }
  // no two parts of the wall alike: the pattern would repeat round the ring otherwise
  float run=uT*3.6, tw=z*0.045+uT*0.05, fog=exp(-z*0.17), mouth=smoothstep(0.0,0.5,z);
  float s1=nz(vec2(a*2.0+tw,z*0.16+run*0.22)), s2=texture2D(tN,vec2(a*3.0-tw*1.6+s1*0.18,z*0.09+run*0.34)).g, s3=nz(vec2(a*8.0+tw*2.0+s2*0.22,z*0.045+run*0.55));
  float body=smoothstep(0.28,0.80,s1*0.6+s2*0.4), thread=pow(1.0-abs(s2*2.0-1.0),9.0)*0.9+pow(1.0-abs(nz(vec2(a*5.0-tw*3.0,z*0.12+run*0.42))*2.0-1.0),14.0)*1.3;
  vec3 sat2=near*near*1.15;
  vec3 wall=mix(deep*deep*0.10,sat2*0.62,body*body)*(0.20+1.0*body*(0.4+0.9*s3));
  wall+=mix(sat2,vec3(1.0),0.22)*thread*0.62*(0.25+1.0*s3);
  wall*=mix(vec3(1.0),vec3(0.75,0.85,1.25),smoothstep(1.0,7.0,z));
  // torn places in the wall: through them the stars outside go by as lines
  float gap=smoothstep(0.52,0.74,nz(vec2(a*3.0-tw*0.7+0.31,z*0.055+run*0.13))*0.75+s1*0.25);
  vec2 sq=vec2(a*150.0,z*1.1+run*1.9), si=floor(sq);
  float sr=hs(si.x*3.1+si.y*57.0), sl=step(0.80,sr)*smoothstep(0.42,0.0,abs(fract(sq.x)-0.5))*smoothstep(0.5,0.0,abs(fract(sq.y)-0.5));
  wall=mix(wall,deep*deep*0.05+mix(vec3(0.75,0.86,1.0),near,0.3)*sl*(0.5+2.6*fract(sr*31.0)),gap*0.90);
  wall+=mix(sat2,vec3(1.0),0.12)*pow(max(1.0-abs(gap*2.0-1.0),0.0),4.0)*0.40*(0.3+s3);   // and their edges burn
  // fine strands that wind round you, and a slow heartbeat running down the tube ahead of the ship
  float fine=pow(1.0-abs(nz(vec2(a*13.0+tw*5.0,z*0.21+run*0.62))*2.0-1.0),10.0)*pow(1.0-abs(nz(vec2(a*9.0-tw*4.0,z*0.17+run*0.50))*2.0-1.0),3.0);
  wall+=mix(sat2,vec3(1.0),0.22)*fine*1.5*smoothstep(0.25,0.9,z);
  wall*=wall/(wall+0.22);
  wall*=0.92+0.42*exp(-pow((fract(z*0.055-uT*0.55)-0.5)*7.0,2.0));
  float hz=z*0.55+run*0.42, id=floor(hz), hq=fract(hz)-0.5, on=step(0.62,hs(id));
  wall+=mix(near,vec3(1.0),0.25)*on*(exp(-hq*hq*620.0)+0.30*exp(-(hq-0.11)*(hq-0.11)*1500.0))*(0.06+1.5*smoothstep(0.40,0.70,nz(vec2(a+id*0.21,id*0.37))*0.6+nz(vec2(a*2.0-id*0.3,id*0.71))*0.4))*1.5*smoothstep(0.4,1.2,z);                                    // hoops
  float bt=floor(uT*9.0), bs=hs(bt), ba=abs(fract(a-bs+0.5+0.035*(nz(vec2(z*0.23,bs*9.0))-0.5)*6.0+0.012*(nz(vec2(z*0.9,bs*3.0))-0.5)*6.0)-0.5);
  wall+=vec3(0.85,0.92,1.0)*step(0.60,hs(bt+7.0))*(exp(-ba*520.0)*3.0+exp(-ba*46.0)*0.35)*(1.0-fract(uT*9.0))*smoothstep(0.5,1.5,z);   // lightning
  c+=wall*full*fog*mouth*0.88;
  vec2 e=p0-bendAt(5.6)*full;
  float el=length(e);
  c+=(mix(near,vec3(1.0),0.6)*(0.016/(el*el*9.0+0.012))*0.55+near*near*0.20*exp(-el*6.0))*full*(0.85+0.15*sin(uT*21.0))*(1.0-0.75*smoothstep(0.02,0.07,uWin));   // the far end
  // light drawn out into lines, at three depths, bending with the tunnel
  for(int i=0;i<3;i++){
    float k=float(i), dz=1.2+k*1.6;
    vec2 q=p0-bendAt(dz)*full*0.6;
    float qr=length(q)+1e-4, qa=atan(q.y,q.x)/6.2831853+0.5+uT*0.012*(k-1.0)*full, N=46.0+k*38.0, u=qa*N, d=floor(u), h=hs(d+k*311.0);
    float w=abs(fract(u)-0.5+(h-0.5)*0.4), l=log(qr);
    float sp=0.5+h, len=(0.06+0.55*str*(0.35+h))*(0.4+0.9*uIn), f=fract(h*7.13+l*0.26-uT*sp*(0.10+1.0*uIn*uIn)), ln=smoothstep(len,0.0,f)*smoothstep(0.0,0.025,f), th=clamp(0.05+0.13/(qr*N*0.10+0.15),0.05,0.34);
    c+=mix(mix(vec3(0.75,0.84,1.0),near,0.35),vec3(1.0),h*0.6)*ln*smoothstep(th,0.0,w)*step(0.42,hs(d*1.7+k*9.0))*smoothstep(0.02,0.22,qr)*(0.35+1.4*h*h)*str*(1.15-0.72*full);
    }
  // going in, a mouth opens ahead of the ship and grows over everything; coming out, a window onto the new world opens in the same place
  float grow=smoothstep(0.40,1.0,uIn), rim=pow(grow,2.2)*2.4, wob=0.05*(nz(vec2(atan(p0.y,p0.x)/6.2831853*3.0+0.5,uT*0.5))-0.5)*4.0;
  float cover=grow>0.0 ? 1.0-smoothstep(rim-0.06,rim+0.02,rr+wob*min(rim,1.0)) : 0.0;
  cover=max(cover,step(0.999,uIn));
  vec3 lines=c;
  c*=mix(str*0.55*(1.0-full),1.0,cover);
  if(grow>0.0 && uIn<0.999) c+=mix(near,vec3(1.0),0.4)*(exp(-pow((rr+wob-rim)/0.030,2.0))*2.4+exp(-abs(rr+wob-rim)*9.0)*0.35)*(1.0-smoothstep(0.85,1.0,uIn));
  if(uWin>0.0){
    float sc=min(uWin/0.35,1.0), tornq=(nz(vec2(a*3.0+uT*0.07,uT*0.25))-0.5)*0.30+(nz(vec2(a*11.0-uT*0.1,uT*0.5))-0.5)*0.12, open=uWin*(1.0+tornq), k=smoothstep(open*0.86,open*1.10,rr);
    cover*=k;
    c*=k;
    float e2=(rr-open)/(0.07*open+0.004);
    float burn=0.25+1.5*pow(nz(vec2(a*6.0-uT*0.13,uT*0.35)),2.0)+0.6*s3;
    c+=mix(near*near*1.3,vec3(1.0),0.30)*exp(-e2*e2*(e2<0.0 ? 5.0 : 0.8))*0.75*burn*(1.0-uOut*uOut);
  }
  gl_FragColor=vec4(min(c,vec3(9.0)),clamp(cover,0.0,1.0)); }`;
