/* Saturn's rings from inside: tumbling ice and rock, from pebbles to small mountains. The pieces are an endless field
   that repeats around the camera (each keeps its place as you pass and fades in at the edge of its box), so a few
   hundred a size are enough. How many there are follows the ring's own picture: thick in the bright rings, none in the
   gaps. The flat sheet you see from afar (terrain.js) thins out where these take over.
   Life size would be a sheet some ten metres thick; here it is a kilometre, so there is something to fly through. */
import * as THREE from 'three';
import { MOBILE, V3, eye, state, clamp, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { SATURN } from './worlds.js';
import * as Glare from '../destroy/glare.js';
import { generateRock } from '../vendor/rock-smasher/js/rock.js';

export const group = new THREE.Group();
group.visible = false;

const LAYERS = [
  // box: how far the field reaches (km), n, lo..hi: radius (km), thick: half the depth of the sheet
  { box: 0.7, n: MOBILE ? 260 : 500, lo: 0.0006, hi: 0.004, thick: 0.2 },
  { box: 4, n: MOBILE ? 800 : 1500, lo: 0.006, hi: 0.045, thick: 0.45 },
  { box: 26, n: MOBILE ? 900 : 1700, lo: 0.04, hi: 0.36, thick: 0.75 },
  { box: 110, n: MOBILE ? 800 : 1500, lo: 0.16, hi: 1.05, thick: 1.0 },
];

const VS =
  LOG_PARS_V +
  `attribute vec4 aS, aR; uniform vec3 uE; uniform float uBox, uThick, uDen, uT; varying vec3 vN, vO, vW; varying float vK;
vec3 spin(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c); }
void main(){
  vec3 c=vec3((fract(aS.xy-uE.xy+0.5)-0.5)*uBox,(aS.z*2.0-1.0)*abs(aS.z*2.0-1.0)*uThick-uE.z);
  float d=length(c), k=(1.0-smoothstep(uBox*0.34,uBox*0.49,d))*step(aR.w,uDen);
  float a=uT*(0.05+0.5*fract(aR.w*91.7))+aR.w*50.0;
  vec3 ax=normalize(aR.xyz-0.5);
  vec3 p=spin(position*vec3(1.0,0.72+0.5*fract(aR.w*13.1),0.8+0.4*fract(aR.w*37.7)),ax,a)*aS.w*k;
  vN=spin(normal,ax,a);
  vO=position+aR.xyz*9.0;
  vK=fract(aR.w*57.3);
  vW=c+p;
  gl_Position=k>0.001 ? projectionMatrix*modelViewMatrix*vec4(vW,1.0) : vec4(2.0,2.0,2.0,1.0);` +
  LOG_V +
  `}`;

const FS =
  LOG_PARS_F +
  `
uniform vec3 uSun;
uniform float uLit;
uniform vec3 uPl, uGl;
varying vec3 vN, vO, vW;
varying float vK;
float h(vec3 p){
  p=fract(p*0.3183+0.1);
  p*=17.0;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float n3(vec3 x){
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){ ` +
  LOG_F +
  `
 float a=n3(vO*2.3), b=n3(vO*7.1), c=n3(vO*19.0);
 vec3 n=normalize(normalize(vN)+(vec3(b,c,a)-0.5)*0.55), v=normalize(-vW);
 float dirt=smoothstep(0.45,0.8,a*0.6+b*0.4+vK*0.18);
 vec3 alb=mix(vec3(0.62,0.66,0.72),vec3(0.27,0.21,0.17),dirt)*(0.55+0.6*c)*(0.7+0.5*vK);
  float l=max(dot(n,uSun),0.0), sp=pow(max(dot(n,normalize(uSun+v)),0.0),mix(70.0,14.0,dirt))*(1.0-dirt), thru=pow(max(dot(-v,uSun),0.0),5.0)*(1.0-dirt)*0.35;
  float ps=max(dot(n,uPl),0.0);
  gl_FragColor=vec4(alb*(l*1.02*uLit+(vec3(0.18,0.15,0.10)*0.55+uGl)*ps+vec3(0.030,0.033,0.040))+vec3(0.9,0.95,1.0)*(sp*0.8+thru)*uLit+step(0.965,c)*sp*3.0*uLit,1.0);
  }`;

let dens = null;
const c = new V3();

const parts = [],
  loc = new V3(),
  pl = { value: new V3() },
  glow = { value: new V3() },
  _g = new V3(),
  lit = { value: 1 },
  UT = { value: 0 };

function make() {
  const g0 = generateRock({
    form: 'boulder',
    curve: 1,
    seed: 5,
    size: 2,
    detail: MOBILE ? 5 : 8,
    facets: 9,
    cut: 0.5,
    sharp: 0.6,
    lumps: 0.5,
    rough: 0.5,
    elong: 0.2,
    flat: 0.15,
  });
  for (const L of LAYERS) {
    const g = new THREE.InstancedBufferGeometry(),
      S = new Float32Array(L.n * 4),
      Q = new Float32Array(L.n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(g0.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(g0.normal, 3));
    g.setIndex(new THREE.BufferAttribute(g0.index, 1));
    for (let i = 0; i < L.n; i++) {
      S.set([Math.random(), Math.random(), Math.random(), L.lo + (L.hi - L.lo) * Math.pow(Math.random(), 3)], i * 4);
      Q.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4));
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(Q, 4));
    g.instanceCount = L.n;
    const U = {
      uE: { value: new V3() },
      uBox: { value: L.box },
      uThick: { value: L.thick },
      uDen: { value: 0 },
      uT: UT,
      uSun: { value: SATURN.sun },
      uLit: lit,
      uPl: pl,
      uGl: glow,
    };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS }));
    m.frustumCulled = false;
    group.add(m);
    parts.push({ L, U, S, Q, aS: g.attributes.aS, worn: new Map() });
  }
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas');
    c.width = im.width;
    c.height = 1;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, im.width, 1, 0, 0, im.width, 1);
    const d = x.getImageData(0, 0, im.width, 1).data;
    dens = Float32Array.from({ length: im.width }, (_, i) => d[i * 4 + 3] / 255);
  };
  im.src = SATURN.rings.map;
}

/** how thick the ring is under a point: 0 outside it. p: true km from Saturn's middle */
export function thick(p) {
  if (!dens) return 0;
  const r = Math.hypot(p.x, p.y) / SATURN.R0,
    x = (r - SATURN.rings.r0) / (SATURN.rings.r1 - SATURN.rings.r0);
  return x < 0 || x > 1 ? 0 : dens[Math.min(dens.length - 1, Math.floor(x * dens.length))];
}

/** is a point (true km) by the rings? Gives the height over the sheet, or null */
export function by(p) {
  loc.copy(p).sub(SATURN.C).applyQuaternion(SATURN.Qi);
  const r = Math.hypot(loc.x, loc.y) / SATURN.R0,
    R = SATURN.rings;
  return r > R.r0 - 0.03 && r < R.r1 + 0.03 ? loc.z : null;
}

export const warm = () => {
  if (!parts.length) make();
  return group;
};

export function update(dt) {
  const near = eye.distanceTo(SATURN.C) < SATURN.R0 * 2.6,
    z = near ? by(eye) : null,
    on = z !== null && Math.abs(z) < 75;
  group.visible = on;
  if (near && !parts.length) make();
  if (!on) return;
  UT.value = state.t % 5000;
  if (gone.length) heal(dt);
  Glare.on(eye, glow.value, _g);
  group.quaternion.copy(SATURN.Q);
  loc.copy(eye).sub(SATURN.C).applyQuaternion(SATURN.Qi);
  const k = thick(loc),
    b = loc.dot(SATURN.sun) / SATURN.R0,
    off = Math.sqrt(Math.max(0, loc.lengthSq() / SATURN.R0 ** 2 - b * b));
  lit.value = b < 0 ? clamp((off - 0.985) / 0.03, 0, 1) : 1;
  pl.value.copy(loc).normalize().negate();
  for (const { L, U } of parts) {
    const m = L.box;
    U.uE.value.set((((loc.x / m) % 1) + 1) % 1, (((loc.y / m) % 1) + 1) % 1, loc.z);
    U.uDen.value += (Math.min(1, k * 1.15) - U.uDen.value) * Math.min(1, dt * 1.5 + (U.uDen.value === 0 ? 1 : 0));
  }
}

/* ----- shot at (blaster.js) ----- */
const gone = []; // broken ones, back in the field after a while: it is endless, so nobody sees them come

const spot = (P, i, l, out) => {
  const m = P.L.box,
    q = P.S[i * 4 + 2] * 2 - 1;
  let x = P.S[i * 4] - l.x / m + 0.5,
    y = P.S[i * 4 + 1] - l.y / m + 0.5;
  x = (x - Math.floor(x) - 0.5) * m;
  y = (y - Math.floor(y) - 0.5) * m;
  return out.set(x, y, q * Math.abs(q) * P.L.thick - l.z);
};

/** the first piece of ice in the way of a shot. p: true km, dir: true direction. at(out) says where it is */
export function aim(p, dir, reach = 45) {
  if (!group.visible) return null;
  const l = new V3().copy(p).sub(SATURN.C).applyQuaternion(SATURN.Qi),
    d = c.copy(dir).applyQuaternion(SATURN.Qi).clone(),
    o = new V3();
  let best = null,
    least = reach;
  for (const P of parts) {
    if (P.L.hi < 0.03) continue;
    for (let i = 0; i < P.L.n; i++) {
      const s = P.S[i * 4 + 3];
      if (s < 0.015 || P.Q[i * 4 + 3] > P.U.uDen.value) continue;
      spot(P, i, l, o);
      const along = o.dot(d),
        far = o.length();
      if (along <= s || far - s > least || far > P.L.box * 0.42) continue;
      const miss = Math.sqrt(Math.max(0, far * far - along * along)) - s * 0.9;
      if (miss > along * 0.02) continue;
      least = far - s;
      best = { P, i, s, l: far };
    }
  }
  return best;
}

/** where a piece is now, true km, nearest to p */
export function placeOf(r, p, out) {
  loc.copy(p).sub(SATURN.C).applyQuaternion(SATURN.Qi);
  return spot(r.P, r.i, loc, out).applyQuaternion(SATURN.Q).add(p);
}

export const whole = r => r.P.S[r.i * 4 + 3] > 0;

/** a bolt lands on it. True: that broke it */
export function chip(r) {
  const o = r.i * 4 + 3,
    s = r.P.S[o];
  if (!s) return true;
  const n = (r.P.worn.get(r.i) || 0) + 1;
  if (n < clamp(Math.ceil(s * 14), 1, 18)) {
    r.P.worn.set(r.i, n);
    return false;
  }
  r.P.worn.delete(r.i);
  r.P.S[o] = 0;
  r.P.aS.needsUpdate = true;
  gone.push({ r, s, t: 50 });
  return true;
}

function heal(dt) {
  for (let i = gone.length - 1; i >= 0; i--) {
    const q = gone[i];
    if ((q.t -= dt) > 0) continue;
    q.r.P.S[q.r.i * 4 + 3] = q.s;
    q.r.P.aS.needsUpdate = true;
    gone.splice(i, 1);
  }
}

/** does the ship run into one? p: true km, moved out of it if so. Returns the size of what it hit, or 0 */
export function bump(p, r) {
  if (!group.visible) return 0;
  loc.copy(p).sub(SATURN.C).applyQuaternion(SATURN.Qi);
  if (Math.abs(loc.z) > 1.8) return 0;
  for (const { L, U, S, Q } of parts) {
    if (L.hi < 0.03) continue;
    const m = L.box,
      D = U.uDen.value;
    for (let i = 0; i < L.n; i++) {
      if (Q[i * 4 + 3] > D) continue;
      const s = S[i * 4 + 3];
      if (s < 0.012) continue;
      let x = S[i * 4] - loc.x / m + 0.5;
      x = (x - Math.floor(x) - 0.5) * m;
      if (x > s + r || x < -s - r) continue;
      let y = S[i * 4 + 1] - loc.y / m + 0.5;
      y = (y - Math.floor(y) - 0.5) * m;
      if (y > s + r || y < -s - r) continue;
      const q = S[i * 4 + 2] * 2 - 1,
        zz = q * Math.abs(q) * L.thick - loc.z,
        d = Math.hypot(x, y, zz),
        lim = s * 0.85 + r;
      if (d < lim && d > 1e-6) {
        p.addScaledVector(c.set(-x, -y, -zz).divideScalar(d).applyQuaternion(SATURN.Q), lim - d);
        return s;
      }
    }
  }
  return 0;
}
