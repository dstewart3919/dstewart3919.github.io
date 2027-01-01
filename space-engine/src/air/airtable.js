/* Two savings in the air (v85), neither of which can be seen.
     1. How much air the sunlight has come through to reach a point depends only on how high the point is and how high
        the sun stands there. It used to be added up again, three or four steps towards the sun, at every step of every
        pixel's way through the air. Now it is added up once per world into a small picture (the same sum, the same
        steps) and looked up, on devices where that is quicker.
        It holds amounts of air only: the air's colour, dust, a storm, air that has been burnt off or let back in are
        all applied afterwards, so none of them needs it done again.
        The one thing that does change the sum is air thrown upwards by a hit: just there, and just while it lasts, the
        shader still adds it up on the spot.
     2. Where no air is in view (at the sun, the black hole, most of space) the pass that draws it is a plain copy;
        where the air takes up part of the screen, only that part is worked out.
   localStorage space-engine-air = sum: as it was up to v84. */
import { AIR_SUM, asked, measured } from '../engine/settings.js';
import * as THREE from 'three';
import { R, ATMO_TOP, V3 } from '../engine/world.js';

export const OLD = AIR_SUM;

const W = 256,
  H = 128,
  made = new Map(),
  TOP = ATMO_TOP;

/** the picture for one world's air: across: the sun's height (finest at the horizon), up: the point's height (finest
    low down). Kept as log2(1 + amount), which is smooth */
export function table(q, NL) {
  const key = q.H[0] + ',' + q.H[1] + ',' + q.base;
  let t = made.get(key);
  if (t) return t;
  const D = new Uint16Array(W * H * 4),
    half = THREE.DataUtils.toHalfFloat,
    RA = R + TOP,
    lo = q.base - 0.5;
  for (let j = 0; j < H; j++) {
    const y = (j + 0.5) / H,
      r = R + lo + (TOP - lo) * y * y;
    for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W) * 2 - 1,
        mu = Math.sign(x) * x * x,
        b = r * mu,
        h2 = b * b - (r * r - RA * RA),
        d = (-b + Math.sqrt(Math.max(h2, 0))) / NL;
      let lR = 0,
        lM = 0,
        lO = 0;
      for (let k = 0; k < NL; k++) {
        const s = (k + 0.5) * d,
          h = Math.max(Math.sqrt(Math.max(r * r + 2 * b * s + s * s, 0)) - R, -30);
        lR += Math.exp(-h / q.H[0]) * d;
        lM += Math.exp(-h / q.H[1]) * d;
        lO += Math.max(0, 1 - Math.abs(h - 25) / 15) * d;
      }
      const o = (j * W + i) * 4;
      D[o] = half(Math.log2(1 + lR));
      D[o + 1] = half(Math.log2(1 + lM));
      D[o + 2] = half(Math.log2(1 + lO));
    }
  }
  t = new THREE.DataTexture(D, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  made.set(key, t);
  return t;
}

/** how much gas, mist and ozone lies between p and the sun */
export const GLSL = `
uniform sampler2D tAirSun;
vec3 airToSun(vec3 p){
  float r=length(p), mu=dot(p,uSun)/r, lo=uBase-0.5;
  return exp2(texture(tAirSun,vec2(0.5+0.5*sign(mu)*sqrt(abs(mu)),sqrt(clamp((r-R-lo)/(${TOP}.0-lo),0.0,1.0)))).rgb)-1.0;
}`;

/* which is quicker depends on the graphics chip, and the pictures are the same: each device times both while loading,
   as it does for the noise (noise.js). ?air=table or ?air=sum forces one */
function race(NL) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const gl = cv.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return null;
  const make = body => {
    const p = gl.createProgram();
    for (const [k, src] of [
      [gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position=vec4(a,0.0,1.0); }'],
      [
        gl.FRAGMENT_SHADER,
        `#version 300 es
precision highp float;
precision highp sampler2D;
uniform float s;
const vec3 uSun=vec3(0.6,0.0,0.8);
const float uBase=-1.5;
const float R=${R}.0;
const vec2 uHs=vec2(8.0,1.2);
out vec4 o;
${GLSL}
void main(){
  vec3 a=vec3(0.0);
  for(int i=0;i<8;i++){
    vec3 p=vec3(gl_FragCoord.xy*0.2+s,R+1.0+float(i)*8.0+s), l;
    ${body} a+=exp(-l*0.01);
  }
  o=vec4(fract(a),1.0);
}`,
      ],
    ]) {
      const h = gl.createShader(k);
      gl.shaderSource(h, src);
      gl.compileShader(h);
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p;
    info.why = gl.getShaderInfoLog(gl.getAttachedShaders(p)[1]);
    return null;
  };
  const both = [
    make('l=airToSun(p);'),
    make(
      `
float b=dot(p,uSun), ld=(-b+sqrt(b*b-dot(p,p)+${R + TOP}.0*${R + TOP}.0))/float(${NL});
l=vec3(0.0);
for(int j=0;j<${NL};j++){
  vec3 q=p+uSun*(float(j)+0.5)*ld;
  float h=max(length(q)-R,-30.0);
  l+=vec3(exp(-h/uHs.x),exp(-h/uHs.y),max(0.0,1.0-abs(h-25.0)/15.0))*ld;
}`,
    ),
  ];
  if (!both[0] || !both[1]) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const px = new Uint8Array(4),
    go = (p, size, n) => {
      gl.useProgram(p);
      gl.viewport(0, 0, size, size);
      const t0 = performance.now();
      for (let k = 0; k < n; k++) {
        gl.uniform1f(gl.getUniformLocation(p, 's'), k * 0.37);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return performance.now() - t0;
    };
  both.forEach(p => go(p, 16, 1));
  let size = 32,
    n = 1;
  while (go(both[1], size, n) < 6 && n < 64) {
    if (size < 256) size *= 2;
    else n *= 2;
  }
  const best = [1e9, 1e9];
  for (let k = 0; k < 3; k++)
    both.forEach((p, i) => {
      best[i] = Math.min(best[i], go(p, size, n));
    });
  const e = gl.getExtension('WEBGL_lose_context');
  if (e) e.loseContext();
  return best;
}

export const info = { way: 'sum', table: null, sum: null };

/** settle it, once, before the air's shader is written. NL: how many steps the sum takes */
export function choose(NL) {
  const ask = asked('air');
  if (OLD || ask === 'sum') return false;
  if (ask === 'table') {
    info.way = 'table';
    return true;
  }
  try {
    const b = measured('air', () => race(NL));
    if (b) {
      [info.table, info.sum] = b;
      info.way = b[0] < b[1] * 0.95 ? 'table' : 'sum';
    }
  } catch (e) {
    info.why = String(e);
  }
  return info.way === 'table';
}

export const COPY = `
precision highp float;
uniform sampler2D tColor, tDepth;
uniform vec3 uEye, uSun, uCamX, uCamY, uCamZ;
uniform float uLogFar, uWs;
varying vec2 vUv;
void main(){
  vec4 src=texture(tColor,vUv);
  float em=max(src.a-1.0,0.0);
  if(em>0.0){
    float dz=texture(tDepth,vUv).r;
    vec3 rd=normalize(uCamZ+(vUv.x*2.0-1.0)*uCamX+(vUv.y*2.0-1.0)*uCamY);
    if(dz>=0.99999 || (pow(uLogFar+1.0,dz)-1.0)/dot(rd,normalize(uCamZ))/uWs>4e5) em*=smoothstep(0.12,0.3,acos(clamp(dot(rd,uSun),-1.0,1.0)));
  }
  // how far the last pass may lift what is dark here (local.js): not the sky, nor a globe from orbit
  gl_FragColor=vec4(src.rgb,(em>0.001 ? 1.0 : texture(tDepth,vUv).r>=0.99999 ? 0.5 : 1.0-0.5*smoothstep(150.0,600.0,length(uEye)-${R}.0))+em);
  }`;

const c = new V3(),
  box = { x0: 0, y0: 0, x1: 1, y1: 1 };

const span = (p, z, r, k) => {
  // what a ball spans along one axis of the picture, -1 to 1. k: half the view there
  const t2 = p * p + z * z - r * r,
    t = Math.sqrt(t2),
    d = p * p + z * z,
    f = s => {
      const x = ((p * t + s * z * r) / d) * t,
        y = ((z * t - s * p * r) / d) * t;
      return x / (y * k);
    };
  const a = f(1),
    b = f(-1);
  return [Math.min(a, b), Math.max(a, b)];
};

/** which part of the screen a world's air can be in. eye: from its middle, in its own units, turned as the world is;
    X, Y, Z: the camera's axes, so turned too. Returns null (nowhere), true (all of it) or a box, 0..1 */
export function where(eye, X, Y, Z, high, px) {
  const r = high;
  c.copy(eye).negate();
  const kx = X.length(),
    ky = Y.length(),
    x = c.dot(X) / kx,
    y = c.dot(Y) / ky,
    z = c.dot(Z),
    d = c.length();
  // from close up the night sky's faint glow is everywhere
  if (d < r + 600) return true;
  // under a third of a pixel
  if ((r / Math.sqrt(d * d - r * r) / ky) * px < 0.3) return null;
  if (z + r < 0) return null;
  if (z - r < d * 0.02) return true;
  const [ax, bx] = span(x, z, r, kx),
    [ay, by] = span(y, z, r, ky);
  if (bx < -1 || ax > 1 || by < -1 || ay > 1) return null;
  box.x0 = Math.max(0, ax * 0.5 + 0.5 - 0.004);
  box.x1 = Math.min(1, bx * 0.5 + 0.5 + 0.004);
  box.y0 = Math.max(0, ay * 0.5 + 0.5 - 0.004);
  box.y1 = Math.min(1, by * 0.5 + 0.5 + 0.004);
  return (box.x1 - box.x0) * (box.y1 - box.y0) > 0.7 ? true : box;
}
