/* Where the clouds are, for the eyes of this frame (after Guerrilla's Nubis3, which jumps over empty air by a stored
   distance;
   theirs is a volume, ours lies flat, as the cover of cloud is a map).
   Seen from the spot under the eye every ray runs in one direction, further and further out. So the map is laid out by
   direction (across) and distance (up, closer together near by), over just the part that is in view:
     cover   how much cloud there is, with wind, gaps over hits and all, as cloudCover gives it (weather.js)
     skip    coarser: from here outwards, where does the first cloud begin, and where does the last one end
   A ray that meets none is done after one look; the others march only from their first cloud to their last, so the
   same number of steps lies closer together. Up to v123 each step asked for the cover anew, in empty air too.
   Not while a hit lifts the air (the layer is no longer a ball then), and off with localStorage space-engine-skies =
   all. */
import * as THREE from 'three';
import { SKIES_ALL } from '../engine/settings.js';
import { R, V3 } from '../engine/world.js';
import { W, WEATHER_GLSL } from './weather.js';

const AZ = 256,
  AW = 128,
  CZ = 64,
  CW = 32,
  TOP = R + 9.5,
  LOW = R + 2.5;

const v4 = () => ({ value: new THREE.Vector4() });

export const U = {
  tCm: { value: null },
  tCk: { value: null },
  uCmA: v4(), // the middle direction, how wide, the nearest and the furthest distance (radians round the middle of the world)
  uCmX: { value: new V3() }, // that direction, as a vector along the ground, and what lies to its left
  uCmY: { value: new V3() },
  uCmOn: { value: 0 },
};

/** for the clouds' shader */
export const GLSL = `
uniform sampler2D tCm, tCk;
uniform vec4 uCmA;
uniform vec3 uCmX, uCmY;
uniform float uCmOn;
float gCx; // which direction this ray goes in
float cmU(float a){ return sqrt(clamp((a-uCmA.z)/(uCmA.w-uCmA.z),0.0,1.0)); }
`;

const HEAD = `
precision highp float; precision highp sampler3D;
varying vec2 vUv;
uniform vec3 uCmE;
`;

const COVER = `${HEAD}${WEATHER_GLSL}
uniform vec4 uCmA;
uniform vec3 uCmX, uCmY;
void main(){
  float z=(vUv.x-0.5)*uCmA.y, a=uCmA.z+(uCmA.w-uCmA.z)*vUv.y*vUv.y;
  vec3 n=normalize(uCmE*cos(a)+(uCmX*cos(z)+uCmY*sin(z))*sin(a));
  Wx w=wxAt(n);
  gl_FragColor=vec4(cloudQuick(n,wind(n),w,cloudPre(n,w)),0.0,0.0,1.0);
}`;

// 4 by 4 places of the first lie in one of these, with a border of one. Given as u (see cmU), made wider by what the
// border holds
const SKIP = `${HEAD}uniform sampler2D tCm;
void main(){
  vec2 px=vec2(1.0/${AZ}.0,1.0/${AW}.0);
  float j0=floor(vUv.y*${CW}.0), x=(floor(vUv.x*${CZ}.0)+0.5)/${CZ}.0, a=2.0, b=-1.0;
  for(int j=0;j<${CW};j++){
    if(float(j)<j0) continue;
    float y=(float(j)+0.5)/${CW}.0, m=0.0;
    for(int p=-1;p<=1;p++) for(int q=-1;q<=1;q++) m=max(m,texture2D(tCm,vec2(x,y)+vec2(float(p),float(q))*2.0*px).r);
    // (each look is between two places, so it may hold half of the higher one)
    if(m>0.045){ a=min(a,y-0.5/${CW}.0); b=y+0.5/${CW}.0; }
  }
  gl_FragColor=vec4(a,b,0.0,1.0);
}`;

let rts = null,
  mats = null;

const _f = new V3(),
  _u = new V3(),
  _r = new V3(),
  _n = new V3();

/** before the clouds are drawn. A: the air's uniforms, set for this frame; mat, pass: post.js */
export function make(A, mat, pass) {
  U.uCmOn.value = 0;
  if (SKIES_ALL || W.uWmax.value > 1) return;
  if (!rts) {
    const t = (w, h, f) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: f, magFilter: f, depthBuffer: false });
    rts = [t(AZ, AW, THREE.LinearFilter), t(CZ, CW, THREE.NearestFilter)];
    const E = (U.uCmE = { value: new V3() });
    mats = [
      mat(COVER, { ...W, tCloudMap: A.tCloudMap, uCmE: E, uCmA: U.uCmA, uCmX: U.uCmX, uCmY: U.uCmY }),
      mat(SKIP, { uCmE: E, tCm: U.tCm }),
    ];
  }
  const eye = A.uEye.value,
    r = eye.length(),
    X = A.uCamX.value,
    Y = A.uCamY.value,
    Z = A.uCamZ.value;
  _u.copy(eye).divideScalar(r);
  U.uCmE.value.copy(_u);
  const flat = U.uCmX.value.copy(Z).addScaledVector(_u, -Z.dot(_u));
  if (flat.lengthSq() < 1e-6 * Z.lengthSq()) flat.copy(Y).addScaledVector(_u, -Y.dot(_u));
  flat.normalize();
  const side = U.uCmY.value.crossVectors(_u, flat);
  // round the edge of the picture: how far to the side, how far out
  let wide = 0,
    near = 9,
    far = 0;
  const end = Math.acos(Math.min(1, LOW / r)) + Math.acos(LOW / TOP), // the last of the layer that can be seen at all
    inside = r < TOP + 0.5;
  for (let k = 0; k < 32; k++) {
    const s = (k & 7) / 4 - 1,
      e = k >> 3,
      x = e === 0 ? s : e === 1 ? 1 : e === 2 ? -s : -1,
      y = e === 0 ? -1 : e === 1 ? s : e === 2 ? 1 : -s;
    _r.copy(Z).addScaledVector(X, x).addScaledVector(Y, y).normalize();
    wide = Math.max(wide, Math.abs(Math.atan2(_r.dot(side), _r.dot(flat))));
    const b = r * _r.dot(_u),
      q = b * b - r * r + LOW * LOW,
      q2 = b * b - r * r + TOP * TOP,
      arc = t => Math.acos(Math.min(1, _n.copy(eye).addScaledVector(_r, t).normalize().dot(_u)));
    far = Math.max(far, b < 0 && q > 0 && r > LOW ? arc(-b - Math.sqrt(q)) : end);
    near = Math.min(near, inside ? 0 : b < 0 && q2 > 0 ? arc(-b - Math.sqrt(q2)) : end);
  }
  // straight up or down in the picture: all the way round
  for (const s of [1, -1]) {
    const d = s * _u.dot(Z);
    if (
      d > 0 &&
      Math.abs(((s * _u.dot(X)) / (d * X.lengthSq())) * Z.lengthSq()) < 1.05 &&
      Math.abs(((s * _u.dot(Y)) / (d * Y.lengthSq())) * Z.lengthSq()) < 1.05
    ) {
      wide = Math.PI;
      near = 0;
    }
  }
  U.uCmA.value.set(0, Math.min(2 * wide * 1.06, 2 * Math.PI * 1.04), near * 0.94, Math.min(far * 1.03, end * 1.002));
  U.tCm.value = null;
  pass(mats[0], rts[0]);
  U.tCm.value = rts[0].texture;
  U.tCk.value = null;
  pass(mats[1], rts[1]);
  U.tCk.value = rts[1].texture;
  U.uCmOn.value = 1;
  return mats;
}
