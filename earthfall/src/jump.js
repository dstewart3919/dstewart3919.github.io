/* The jump drive. Three parts: the ship turns to its target and the stars stretch (charge), a tunnel of light fills the screen while the
   ship is moved and the ground at the far end is made (tunnel), then the tunnel opens from its middle onto the new world (out).
   There is no loading screen and no flash. The tunnel is one full-screen shader (post.js draws it where the world would be). */
import * as THREE from 'three';
import { state, sstep, clamp } from './world.js';
import { noiseTex } from './billow.js';

const CHARGE = 2.4, TUNNEL = 5.2, OUT = 1.7;
export const Jump = {
  phase: null, t: 0, to: null, wait: null, // wait: a world to jump to as soon as the ship is clear of the air
  U: { tN: { value: null }, uT: { value: 0 }, uIn: { value: 0 }, uOut: { value: 0 }, uAsp: { value: 1 }, uTint: { value: new THREE.Vector3(0.45, 0.6, 1) } },
  start(w) { this.wait = null; this.phase = 'charge'; this.t = 0; this.to = w; this.moved = false; this.U.tN.value = noiseTex(); this.U.uIn.value = this.U.uOut.value = 0; },
  stop() { this.phase = this.wait = this.to = null; },
  get on() { return !!this.phase; },
  /** the picture is nothing but tunnel: the world need not be drawn */
  get full() { return this.phase === 'tunnel' && this.t > 0.45; },
  /** how hard the engines push, and how much the view widens, 0..1 */
  get push() { return !this.phase ? 0 : this.phase === 'charge' ? Math.pow(this.t / CHARGE, 1.6) : this.phase === 'tunnel' ? 1 : Math.max(0, 1 - this.t / OUT); },
  get left() { return !this.phase ? 0 : this.phase === 'charge' ? CHARGE - this.t : 0; },
  /** arrive: called once, in the middle of the tunnel, to move the ship. ready: is the ground at the far end finished? */
  update(dt, arrive, ready) {
    if (!this.phase) return; this.t += dt; const U = this.U; U.uT.value = (U.uT.value + dt * (0.4 + 0.6 * this.push)) % 512;
    if (this.phase === 'charge') { U.uIn.value = Math.pow(clamp(this.t / CHARGE, 0, 1), 2) * 0.55; if (this.t >= CHARGE) { this.phase = 'tunnel'; this.t = 0; } }
    else if (this.phase === 'tunnel') { U.uIn.value = 0.55 + 0.45 * sstep(0, 0.45, this.t); if (!this.moved && this.t > 0.6) { this.moved = true; arrive(this.to); } if (this.t >= TUNNEL && (ready() || this.t > TUNNEL + 4)) { this.phase = 'out'; this.t = 0; } }
    else { U.uOut.value = clamp(this.t / OUT, 0, 1); if (this.t >= OUT) { this.phase = this.to = null; U.uIn.value = U.uOut.value = 0; } } }
};
export const HYPER_FS = `uniform sampler2D tN; uniform float uT, uIn, uOut, uAsp; uniform vec3 uTint; varying vec2 vUv;
float hs(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){ vec2 p=(vUv-vec2(0.5,0.52))*vec2(uAsp,1.0); p+=0.02*vec2(sin(uT*1.7),cos(uT*1.3))*uIn; float r=length(p)+1e-4, a=atan(p.y,p.x)/6.2831853+0.5; float z=0.16/r, l=log(r);
  float tun=smoothstep(0.55,1.0,uIn), str=smoothstep(0.02,0.5,uIn);
  // the walls of the tunnel: two sheets of cloud racing past, turning against each other, bent by a slow swirl
  float sw=0.35*sin(uT*0.6)*z*0.12; float n1=texture2D(tN,vec2(a*2.0+sw+z*0.05,z*0.22+uT*0.85)).r, n2=texture2D(tN,vec2(a*4.0-sw-z*0.08,z*0.10+uT*1.5)).g, n3=texture2D(tN,vec2(a*9.0+n1*0.25,z*0.035+uT*2.3)).r;
  float wall=pow(n1*0.55+n2*0.45,2.2)*2.6*(0.45+0.9*n3), rim=smoothstep(0.02,0.35,r);
  vec3 c=mix(vec3(0.10,0.16,0.85),uTint*vec3(0.9,1.1,1.25),clamp(wall*0.9,0.0,1.0))*wall*rim; c+=vec3(0.55,0.24,1.0)*pow(n2,4.0)*2.8*rim; c+=vec3(0.9,0.96,1.0)*smoothstep(0.62,0.86,n3)*smoothstep(0.35,0.7,n1)*0.9*rim;
  c*=tun*0.62; c*=mix(vec3(0.55,0.62,1.0),vec3(1.0),smoothstep(0.25,1.1,max(c.r,c.g))); c+=uTint*(0.022/(r+0.03))*tun*(0.75+0.25*sin(uT*9.0));                                                   // a far light at the end of it
  // stars drawn out into lines, longer and faster the harder the drive pulls
  vec3 s=vec3(0.0); for(int i=0;i<4;i++){ float k=float(i), N=70.0+k*46.0, u=a*N, id=floor(u), h=hs(id+k*311.0); float w=abs(fract(u)-0.5+(h-0.5)*0.5); float sp=0.55+h*0.9, len=(0.10+0.75*str*(0.4+h))*(0.4+uIn);
    float q=fract(h*7.13+(l*0.30)-uT*sp*(0.25+1.1*uIn)); float ln=smoothstep(len,0.0,q)*smoothstep(0.0,0.03,q); float th=clamp(0.07+0.16/(r*N*0.12+0.2),0.05,0.4);
    s+=mix(vec3(0.62,0.76,1.0),vec3(1.0,0.86,1.0),hs(id*3.1+k))*ln*smoothstep(th,0.0,w)*step(0.35,hs(id*1.7+k*9.0))*smoothstep(0.03,0.28,r)*(0.6+1.6*h); }
  c+=s*str*(1.0+0.25*tun);
  // coming in it closes from the edges; going out it opens from the middle
  float cover=max(tun,smoothstep(1.25-uIn*2.0,1.65-uIn*2.0,r)*0.35*str), open=uOut*uOut*1.9; if(uOut>0.0){ float edge=smoothstep(open-0.22,open+0.10,r+0.05*(n1-0.5)); cover*=edge; c*=edge; c+=uTint*exp(-pow((r-open)/0.05,2.0))*1.1*(1.0-uOut); }
  gl_FragColor=vec4(c,cover); }`;
