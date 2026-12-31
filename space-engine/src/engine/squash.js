/* Big pictures, kept compressed on the graphics card. A picture arrives as a small file but is unpacked to 4 bytes a
   pixel in graphics memory; the formats made for graphics chips hold it in 1 byte a pixel and are quicker to read.
   Files in those formats are several times bigger to download, so the picture is packed here instead, by the graphics
   chip itself, once, while the game loads: ASTC 4 x 4 on phones, BC7 on computers.
   Every result is compared with the original on the spot, and reading the first one is timed. If this device has
   neither format, or the copy is not close enough, or reading it is slower (a browser without a graphics chip unpacks
   it in software), the originals stay. */
import { asked, measured, keep } from './settings.js';
import * as THREE from 'three';

const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;

// The 16 pixels of a block lie roughly along a line through colour space: find it, keep its two ends, and for each
// pixel how far along it sits.
const FIT = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D t; uniform int L; out uvec4 o; vec3 px[16]; int w[16];
uvec4 put(uvec4 b, int at, int n, uint v){ int i=at>>5, s=at&31; b[i]|=v<<s; if(s+n>32) b[i+1]|=v>>(32-s); return b; }
void line(out vec3 a, out vec3 b){
  vec3 m=vec3(0.0);
  for(int i=0;i<16;i++) m+=px[i];
  m/=16.0;
  vec3 c0=vec3(0.0), c1=vec3(0.0); // covariance: xx yy zz, xy yz zx
  for(int i=0;i<16;i++){
    vec3 d=px[i]-m;
    c0+=d*d;
    c1+=d*d.yzx;
  }
  vec3 v=c0.x>=c0.y && c0.x>=c0.z ? vec3(c0.x,c1.x,c1.z) : c0.y>=c0.z ? vec3(c1.x,c0.y,c1.y) : vec3(c1.z,c1.y,c0.z);
  for(int k=0;k<5;k++){
    float g=max(abs(v.x),max(abs(v.y),abs(v.z)));
    if(g<1e-9){
      v=vec3(1.0);
      break;
    }
    v/=g;
    v=vec3(dot(vec3(c0.x,c1.x,c1.z),v),dot(vec3(c1.x,c0.y,c1.y),v),dot(vec3(c1.z,c1.y,c0.z),v));
  }
  v=dot(v,v)>1e-18 ? normalize(v) : vec3(0.57735);
  float lo=1e9, hi=-1e9;
  for(int i=0;i<16;i++){
    float d=dot(px[i]-m,v);
    lo=min(lo,d);
    hi=max(hi,d);
  }
  a=clamp(m+v*lo,0.0,1.0);
  b=clamp(m+v*hi,0.0,1.0);
  }
// with the places along the line settled, the ends that suit them best
void refine(inout vec3 a, inout vec3 b, float top){
  float aa=0.0, bb=0.0, ab=0.0;
  vec3 x=vec3(0.0), y=vec3(0.0);
  for(int i=0;i<16;i++){
    float f=float(w[i])/top, g=1.0-f;
    aa+=g*g;
    bb+=f*f;
    ab+=f*g;
    x+=px[i]*g;
    y+=px[i]*f;
  }
  float d=aa*bb-ab*ab; if(abs(d)<1e-4) return; a=clamp((x*bb-y*ab)/d,0.0,1.0); b=clamp((y*aa-x*ab)/d,0.0,1.0); }
void along(vec3 a, vec3 b, float top){
  vec3 d=b-a;
  float l=dot(d,d);
  for(int i=0;i<16;i++) w[i]=l<1e-9 ? 0 : int(clamp(dot(px[i]-a,d)/l,0.0,1.0)*top+0.5);
}
void load(){
  ivec2 s=textureSize(t,L), p=ivec2(gl_FragCoord.xy)*4;
  for(int i=0;i<16;i++) px[i]=texelFetch(t,min(p+ivec2(i&3,i>>2),s-1),L).rgb;
}
`;

const BC7 =
  FIT +
  `
void main(){
  load();
  vec3 a, b;
  line(a,b);
  along(a,b,15.0);
  refine(a,b,15.0); // mode 6: 7 bits and a shared last bit for each end, 16 steps between
  ivec3 A=ivec3(clamp(floor(a*127.5),0.0,127.0)), B=ivec3(clamp(floor(b*127.5),0.0,127.0));
  along((vec3(A)*2.0+1.0)/255.0,(vec3(B)*2.0+1.0)/255.0,15.0);
  if(w[0]>7){ ivec3 q=A; A=B; B=q; for(int i=0;i<16;i++) w[i]=15-w[i]; } uvec4 k=uvec4(64u,0u,0u,0u);
  for(int c=0;c<3;c++){
    k=put(k,7+c*14,7,uint(A[c]));
    k=put(k,14+c*14,7,uint(B[c]));
  }
  k=put(k,49,7,127u);
  k=put(k,56,7,127u);
  k=put(k,63,1,1u);
  k=put(k,64,1,1u);
  k=put(k,65,3,uint(w[0]));
  for(int i=1;i<16;i++) k=put(k,64+i*4,4,uint(w[i]));
  o=k;
  }`;

const ASTC =
  FIT +
  `void main(){ load(); vec3 a, b; line(a,b); along(a,b,7.0); refine(a,b,7.0); // 8 bits a channel for each end, 8 steps between
  ivec3 A=ivec3(a*255.0+0.5), B=ivec3(b*255.0+0.5);
  if(A.x+A.y+A.z>B.x+B.y+B.z){
    ivec3 q=A;
    A=B;
    B=q;
  }
  // the brighter end must come second: the other way round means something else
  along(vec3(A)/255.0,vec3(B)/255.0,7.0); uvec4 k=uvec4(0x10053u,0u,0u,0u); // 4 x 4 steps of 3 bits, one line, two plain RGB ends
  for(int c=0;c<3;c++){ k=put(k,17+c*16,8,uint(A[c])); k=put(k,25+c*16,8,uint(B[c])); }
  for(int i=0;i<16;i++) for(int j=0;j<3;j++) if((w[i]>>j&1)==1){ int at=127-(i*3+j); k[at>>5]|=1u<<(at&31); } o=k; }`;

const SAME = `#version 300 es
precision highp float;
uniform highp sampler2D t, u;
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy/32.0;
  float s=0.0;
  for(int i=0;i<16;i++){
    vec2 q=p+(vec2(i&3,i>>2)*0.25+0.1)/32.0;
    vec3 d=textureLod(t,q,0.0).rgb-textureLod(u,q,0.0).rgb;
    s+=dot(d,d)/3.0;
  }
  o=vec4(min(1.0,sqrt(s/16.0)*8.0));
}`;

const READ = `#version 300 es
precision highp float;
uniform sampler2D t;
uniform float s;
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy*0.0017+s;
  vec3 c=vec3(0.0);
  for(int i=0;i<16;i++){
    c+=texture(t,p).rgb;
    p=p.yx*1.13+0.171;
  }
  o=vec4(fract(c),1.0);
}`;

/** ms to read each of two pictures the same way */
function race(gl, read, a, b) {
  const rt = gl.createTexture(),
    S = 256,
    px = new Uint8Array(4);
  gl.bindTexture(gl.TEXTURE_2D, rt);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, S, S);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0);
  gl.useProgram(read);
  gl.uniform1i(gl.getUniformLocation(read, 't'), 0);
  const u = gl.getUniformLocation(read, 's');
  const go = (t, size, n) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.viewport(0, 0, size, size);
    const t0 = performance.now();
    for (let k = 0; k < n; k++) {
      gl.uniform1f(u, k * 0.37);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return performance.now() - t0;
  };
  go(a, 16, 1);
  go(b, 16, 1);
  let size = 32,
    n = 1;
  while (go(a, size, n) < 6 && n < 64) {
    if (size < S) size *= 2;
    else n *= 2;
  }
  const best = [1e9, 1e9];
  for (let k = 0; k < 3; k++) {
    best[0] = Math.min(best[0], go(a, size, n));
    best[1] = Math.min(best[1], go(b, size, n));
    if (best[1] > best[0] * 4) break;
  }
  gl.deleteTexture(rt);
  return best;
}

// what this device uses, ms to read the first picture plain and packed, and how each picture came out: [name, average
// error out of 255, kept?]
export const squashInfo = { way: 'none', speed: null, done: [] };
const force = asked('squash') === 'on'; // ?squash=on: use it whatever the timing says
let kit = null;

const tell = v =>
  keep(
    'took-squash' + (squashInfo.way.startsWith('ASTC') ? 'ASTC' : 'BC7'),
    JSON.stringify({ id: navigator.userAgent, at: Date.now(), v }),
  );

function setup(gl) {
  if (kit) return kit;
  const bc = gl.getExtension('EXT_texture_compression_bptc'),
    as = gl.getExtension('WEBGL_compressed_texture_astc');
  kit = { ok: false };
  if (!bc && !as) return kit;
  const make = fs => {
    const p = gl.createProgram();
    for (const [k, s] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const h = gl.createShader(k);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      gl.attachShader(p, h);
      gl.deleteShader(h);
    }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : (console.warn('squash:', gl.getProgramInfoLog(p)), null);
  };
  const pack = make(as ? ASTC : BC7),
    same = make(SAME),
    read = make(READ);
  if (!pack || !same || !read) return kit;
  squashInfo.way = as ? 'ASTC' : 'BC7';
  // found out at an earlier start: 1 it works and is quicker, 2 it is slower here
  const known = force ? 0 : measured('squash' + squashInfo.way, () => 0);
  if (known === 2) {
    squashInfo.way += ', but slower here: not used';
    return kit;
  }
  return (kit = { ok: true, trust: known === 1 ? 4 : 0, pack, same, read, format: as ? 0x93b0 : 0x8e8c, make });
}

/** tex: a loaded picture, RGB only (what is in its alpha is lost). Gives back a compressed copy, already on the card,
    and frees the original; or tex itself */
export function squash(r, tex, name = '') {
  const g = packing(r, tex, name);
  for (;;) {
    const q = g.next();
    if (q.done) return q.value;
  }
}

/** the same a little at a time: wait() is called between the parts, for pictures that come in while you are playing */
export async function squashSoon(r, tex, name, wait) {
  const g = packing(r, tex, name);
  for (;;) {
    const q = g.next();
    if (q.done) return q.value;
    await wait();
  }
}

function* packing(r, tex, name) {
  const gl = r.getContext(),
    im = tex.image,
    W = im && (im.naturalWidth || im.width),
    H = im && (im.naturalHeight || im.height);
  if (!W || W % 4 || H % 4) return tex;
  const K = setup(gl);
  if (!K.ok || r.getContext().isContextLost()) return tex;
  r.initTexture(tex);
  const src = r.properties.get(tex).__webglTexture;
  if (!src) return tex;
  const levels = tex.generateMipmaps ? Math.floor(Math.log2(Math.max(W, H))) + 1 : 1,
    bw = W / 4,
    bh = H / 4;
  let out = null,
    good = false,
    off = 0;
  const rt = gl.createTexture(),
    fb = gl.createFramebuffer(),
    buf = gl.createBuffer(),
    va = gl.createVertexArray();
  const sure = kit.trust >= 4 && !force;
  if (!sure)
    while (gl.getError()) {
      /* not ours */
    } // asking the chip anything makes the page wait for everything it still has to do, so once it has proved itself it is no longer asked
  try {
    gl.bindVertexArray(va);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.STENCIL_TEST);
    gl.colorMask(true, true, true, true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rt);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, bw, bh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0);
    out = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, out);
    gl.texStorage2D(gl.TEXTURE_2D, levels, K.format, W, H);
    const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v),
      wrap = w => (w === THREE.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    P(gl.TEXTURE_WRAP_S, wrap(tex.wrapS));
    P(gl.TEXTURE_WRAP_T, wrap(tex.wrapT));
    P(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    P(gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an && tex.anisotropy > 1)
      gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(tex.anisotropy, r.capabilities.getMaxAnisotropy()));
    const enter = () => {
      gl.bindVertexArray(va);
      for (const k of [gl.BLEND, gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.CULL_FACE, gl.STENCIL_TEST]) gl.disable(k);
      gl.colorMask(true, true, true, true);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.useProgram(K.pack);
    };
    gl.useProgram(K.pack);
    gl.uniform1i(gl.getUniformLocation(K.pack, 't'), 0);
    const uL = gl.getUniformLocation(K.pack, 'L');
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, bw * bh * 16, gl.STREAM_COPY);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    for (let l = 0; l < levels; l++) {
      const w = Math.max(1, W >> l),
        h = Math.max(1, H >> l),
        cw = Math.ceil(w / 4),
        ch = Math.ceil(h / 4); // straight from the drawing to the picture, without passing through the page
      const bands = Math.max(1, Math.round((cw * ch) / 65536)); // a big one is packed in bands, with a pause after each
      for (let b = 0; b < bands; b++) {
        const y0 = Math.floor((ch * b) / bands),
          y1 = Math.floor((ch * (b + 1)) / bands);
        gl.bindTexture(gl.TEXTURE_2D, src);
        gl.viewport(0, 0, cw, ch);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, y0, cw, y1 - y0);
        gl.uniform1i(uL, l);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
        if (bands > 1) {
          r.resetState();
          yield;
          enter();
        }
      }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
      gl.readPixels(0, 0, cw, ch, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, out);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buf);
      gl.compressedTexSubImage2D(gl.TEXTURE_2D, l, 0, 0, w, h, K.format, cw * ch * 16, 0);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    }
    if (sure) good = true;
    else {
      // is it the same picture?
      const chk = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, chk);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 32, 32);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, chk, 0);
      gl.useProgram(K.same);
      gl.uniform1i(gl.getUniformLocation(K.same, 't'), 0);
      gl.uniform1i(gl.getUniformLocation(K.same, 'u'), 1);
      gl.bindTexture(gl.TEXTURE_2D, src);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, out);
      gl.viewport(0, 0, 32, 32);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint8Array(4096);
      gl.readPixels(0, 0, 32, 32, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.activeTexture(gl.TEXTURE0);
      gl.deleteTexture(chk);
      let sum = 0;
      for (let i = 0; i < 4096; i += 4) sum += px[i];
      off = sum / 1024 / 8;
      good = off < 6 && !gl.getError();
      if (good && !squashInfo.speed && !force) {
        const [a, b] = (squashInfo.speed = race(gl, K.read, src, out));
        if (b > a * 1.25 + 0.5) {
          good = K.ok = false;
          tell(2);
          squashInfo.way += ', but slower here: not used';
        }
      }
      if (good && ++kit.trust === 4) tell(1);
    }
  } catch (e) {
    good = false;
  }
  gl.deleteFramebuffer(fb);
  gl.deleteTexture(rt);
  gl.deleteBuffer(buf);
  gl.deleteVertexArray(va);
  r.resetState();
  squashInfo.done.push([name, +off.toFixed(2), good]);
  if (!good) {
    if (out) gl.deleteTexture(out);
    return tex;
  }
  const t = new THREE.Texture();
  t.wrapS = tex.wrapS;
  t.wrapT = tex.wrapT;
  t.name = name;
  Object.assign(r.properties.get(t), { __webglTexture: out, __webglInit: true }); // three.js finds it on the card already and only binds it
  tex.dispose();
  if (im.close) im.close();
  tex.image = null;
  return t;
}

export const _test = { ASTC, setup };
