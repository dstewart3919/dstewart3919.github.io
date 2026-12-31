/* Smooth random patterns, looked up instead of worked out. A small 3D texture holds random numbers; reading it between
   its cells with a rounded step gives the same kind of noise the shaders used to compute from scratch, eight random
   numbers at a time, for every pixel.
   Each texel holds four separate patterns, so three or four that are wanted at one place cost one lookup.

   Which way is quicker depends on the graphics chip, and the two look alike, so both are here: while the page loads,
   each is timed on a scrap of canvas and the quicker one is built into every shader. `?noise=texture` or `?noise=math`
   in the address picks one by hand. */
import { asked, measured } from './settings.js';
import * as THREE from 'three';

const S = 96; // it repeats after this many cells

const fill = () => {
  const w = new Uint32Array(S * S * S);
  let x = 0x9e3779b9;
  for (let i = 0; i < w.length; i++) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    w[i] = x;
  }
  return new Uint8Array(w.buffer);
};

const t = new THREE.Data3DTexture(fill(), S, S, S);
t.format = THREE.RGBAFormat;
t.type = THREE.UnsignedByteType;
t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
t.minFilter = t.magFilter = THREE.LinearFilter;
t.generateMipmaps = false;
t.unpackAlignment = 4;
t.needsUpdate = true;
/** share this very object between materials (never a clone of it, or each would upload its own copy) */
export const tNz = { value: t };

const LOOKUP = `uniform mediump sampler3D tNz;
vec4 vno4(vec3 p){ vec3 i=floor(p), f=p-i; return textureLod(tNz,(i+f*f*(3.0-2.0*f)+0.5)/${S}.0,0.0); }
float vno(vec3 p){ vec3 i=floor(p), f=p-i; return textureLod(tNz,(i+f*f*(3.0-2.0*f)+0.5)/${S}.0,0.0).r; }
vec3 rnd3(vec3 i){ ivec3 q=ivec3(i-${S}.0*floor(i/${S}.0)); return texelFetch(tNz,q,0).gba; }
`;

const MATH = `
vec4 nzH(vec3 i){
  vec3 p=fract(i*vec3(0.1031,0.1030,0.0973)), q=fract((i+1.0)*vec3(0.1031,0.1030,0.0973));
  vec4 x=vec4(p.x,q.x,p.x,q.x), y=vec4(p.y,p.y,q.y,q.y), z=vec4(p.z);
  vec4 d=x*(y+33.33)+y*(z+33.33)+z*(x+33.33);
  x+=d;
  y+=d;
  z+=d;
  return fract((x+y)*z);
}
float vno(vec3 p){
  vec3 i=floor(p), f=p-i;
  f=f*f*(3.0-2.0*f);
  vec4 m=mix(nzH(i),nzH(i+vec3(0.0,0.0,1.0)),f.z);
  vec2 q=mix(m.xy,m.zw,f.y);
  return mix(q.x,q.y,f.x);
}
vec4 vno4(vec3 p){ return vec4(vno(p),vno(p+7.0),vno(p+13.0),0.5); }
vec3 rnd3(vec3 p){
  return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);
}
`;

/** ms for the same work done each way, or null if it cannot be timed here */
function race() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const gl = cv.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const tx = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, tx);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, S, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.image.data);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  // like the ground: a few single patterns and one triple at every step, some with cells bigger than a pixel, some
  // smaller
  const make = lib => {
    const p = gl.createProgram();
    for (const [k, src] of [
      [gl.VERTEX_SHADER, `#version 300 es\nin vec2 a; void main(){ gl_Position=vec4(a,0.0,1.0); }`],
      [
        gl.FRAGMENT_SHADER,
        `#version 300 es\nprecision highp float; precision highp sampler3D; uniform float s; out vec4 o; ${lib}
void main(){
  vec3 p=vec3(gl_FragCoord.xy*0.02+s,s*3.1);
  float a=0.0;
  for(int i=0;i<8;i++){
    a+=vno(p)+vno(p*2.6+a)+vno(p*8.5+a)+dot(vno4(p*31.0).xyz,vec3(0.3));
    p=p.yzx*1.31+0.7;
  }
  o=vec4(fract(a));
}`,
      ],
    ]) {
      const h = gl.createShader(k);
      gl.shaderSource(h, src);
      gl.compileShader(h);
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const both = [make(LOOKUP), make(MATH)];
  if (!both[0] || !both[1]) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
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
  while (go(both[1], size, n) < 8 && n < 64) {
    if (size < 256) size *= 2;
    else n *= 2;
  } // enough work to time, whatever the chip
  const best = [1e9, 1e9];
  for (let k = 0; k < 3; k++)
    both.forEach((p, i) => {
      best[i] = Math.min(best[i], go(p, size, n));
    });
  const e = gl.getExtension('WEBGL_lose_context');
  if (e) e.loseContext();
  return best;
}

const ask = asked('noise');
let ms = null;

if (ask !== 'texture' && ask !== 'math') {
  try {
    ms = measured('noise', race);
  } catch (e) {
    ms = null;
  }
}

export const noiseInfo = {
  way: ask === 'texture' || ask === 'math' ? ask : ms && ms[0] < ms[1] * 0.95 ? 'texture' : 'math',
  texture: ms && ms[0],
  math: ms && ms[1],
};

export const NOISE_GLSL = noiseInfo.way === 'texture' ? LOOKUP : MATH;
