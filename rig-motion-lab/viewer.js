'use strict';
/* Specimen WebGL Viewer: a small WebGL2 renderer with a glTF 2.0 loader, skinned animation
   with cross-fades, PBR + tri-planar procedural detail, shadow map and shader "skins". */
const $ = id => document.getElementById(id);
const canvas = $('gl');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
function toast(msg, ms) { const t = $('toast'); t.textContent = msg; t.style.display = msg ? 'block' : 'none'; if (ms) setTimeout(() => { if (t.textContent === msg) t.style.display = 'none'; }, ms); }
if (!gl) { toast('This browser does not support WebGL 2, which the viewer needs.'); throw new Error('no webgl2'); }

// ------------------------------------------------------------------ math
const m4 = {
  create() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(o, a, b) {
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++)
      r[c * 4 + rr] = a[rr] * b[c * 4] + a[4 + rr] * b[c * 4 + 1] + a[8 + rr] * b[c * 4 + 2] + a[12 + rr] * b[c * 4 + 3];
    o.set(r); return o;
  },
  invert(o, a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7], a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12,
      b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return o; det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  },
  perspective(o, fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(o, l, r, b, t, n, f) { o.fill(0); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  lookAt(o, e, c, u) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0; o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0; o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); o[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); o[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); o[15] = 1; return o;
  },
  fromTRS(o, t, to, r, ro, s, so) {
    const x = r[ro], y = r[ro + 1], z = r[ro + 2], w = r[ro + 3], sx = s[so], sy = s[so + 1], sz = s[so + 2];
    const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    o[0] = (1 - yy - zz) * sx; o[1] = (xy + wz) * sx; o[2] = (xz - wy) * sx; o[3] = 0;
    o[4] = (xy - wz) * sy; o[5] = (1 - xx - zz) * sy; o[6] = (yz + wx) * sy; o[7] = 0;
    o[8] = (xz + wy) * sz; o[9] = (yz - wx) * sz; o[10] = (1 - xx - yy) * sz; o[11] = 0;
    o[12] = t[to]; o[13] = t[to + 1]; o[14] = t[to + 2]; o[15] = 1; return o;
  },
  decompose(m) {
    const t = [m[12], m[13], m[14]];
    const sx = Math.hypot(m[0], m[1], m[2]), sy = Math.hypot(m[4], m[5], m[6]), sz = Math.hypot(m[8], m[9], m[10]);
    const r00 = m[0] / sx, r10 = m[1] / sx, r20 = m[2] / sx, r01 = m[4] / sy, r11 = m[5] / sy, r21 = m[6] / sy, r02 = m[8] / sz, r12 = m[9] / sz, r22 = m[10] / sz;
    const tr = r00 + r11 + r22; let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(r21 - r12) / s, (r02 - r20) / s, (r10 - r01) / s, s / 4]; }
    else if (r00 > r11 && r00 > r22) { const s = Math.sqrt(1 + r00 - r11 - r22) * 2; q = [s / 4, (r01 + r10) / s, (r02 + r20) / s, (r21 - r12) / s]; }
    else if (r11 > r22) { const s = Math.sqrt(1 + r11 - r00 - r22) * 2; q = [(r01 + r10) / s, s / 4, (r12 + r21) / s, (r02 - r20) / s]; }
    else { const s = Math.sqrt(1 + r22 - r00 - r11) * 2; q = [(r02 + r20) / s, (r12 + r21) / s, s / 4, (r10 - r01) / s]; }
    return { t, r: q, s: [sx, sy, sz] };
  },
};
function slerp(o, oo, a, ao, b, bo, t) {
  let ax = a[ao], ay = a[ao + 1], az = a[ao + 2], aw = a[ao + 3], bx = b[bo], by = b[bo + 1], bz = b[bo + 2], bw = b[bo + 3];
  let c = ax * bx + ay * by + az * bz + aw * bw; if (c < 0) { c = -c; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let s0, s1; if (1 - c > 1e-5) { const om = Math.acos(c), sn = Math.sin(om); s0 = Math.sin((1 - t) * om) / sn; s1 = Math.sin(t * om) / sn; } else { s0 = 1 - t; s1 = t; }
  o[oo] = s0 * ax + s1 * bx; o[oo + 1] = s0 * ay + s1 * by; o[oo + 2] = s0 * az + s1 * bz; o[oo + 3] = s0 * aw + s1 * bw;
}

// ------------------------------------------------------------------ GL helpers
function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src.trim()); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); throw new Error('shader: ' + gl.getShaderInfoLog(s)); } return s; }
function program(vs, fs) {
  const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  const cache = {}; const U = n => (n in cache) ? cache[n] : (cache[n] = gl.getUniformLocation(p, n));
  return {
    p, U, use() { gl.useProgram(p); },
    f(n, v) { gl.uniform1f(U(n), v); }, i(n, v) { gl.uniform1i(U(n), v); }, v2(n, v) { gl.uniform2f(U(n), v[0], v[1]); }, v3(n, v) { gl.uniform3f(U(n), v[0], v[1], v[2]); }, v4(n, v) { gl.uniform4f(U(n), v[0], v[1], v[2], v[3]); }, m(n, v) { gl.uniformMatrix4fv(U(n), false, v); },
  };
}
const src = id => $(id).textContent;
const VS_LINE = `#version 300 es
layout(location=0) in vec3 a_pos; uniform mat4 u_viewProj; uniform float u_ps; void main(){ gl_Position=u_viewProj*vec4(a_pos,1.0); gl_PointSize=u_ps; }`;
const P = {
  main: program(src('vs-main'), src('fs-main')),
  depth: program(src('vs-main'), src('fs-depth')),
  flat: program(src('vs-main'), src('fs-flat')),
  line: program(VS_LINE, src('fs-flat')),
  sky: program(src('vs-quad'), src('fs-sky')),
  ground: program(src('vs-ground'), src('fs-ground')),
  sgen: program(src('vs-quad'), src('fs-scalegen')),
  snrm: program(src('vs-quad'), src('fs-scalenrm')),
  cap: program(src('vs-main'), src('fs-capture')),
};
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
function tex2D(w, h, data, opt = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, opt.internal || gl.RGBA8, w, h, 0, opt.format || gl.RGBA, opt.type || gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, opt.min || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, opt.mag || gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, opt.wrap || gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, opt.wrap || gl.REPEAT);
  return t;
}
function texFromImage(img, srgb, samp) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  const s = samp || {};
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, s.minFilter && s.minFilter !== 9728 && s.minFilter !== 9729 ? s.minFilter : gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, s.magFilter || gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, s.wrapS || gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, s.wrapT || gl.REPEAT);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
const WHITE = tex2D(1, 1, new Uint8Array([255, 255, 255, 255]));
const DUMMY_ARR = (() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 255, 255])); return t; })();
// split a grid atlas (grid x grid tiles) into a mip-mapped, repeating 2D texture array
function texArrayFromAtlas(img, grid, srgb) {
  const tw = img.width / grid, th = img.height / grid, n = grid * grid;
  const cv = document.createElement('canvas'); cv.width = tw; cv.height = th; const cx = cv.getContext('2d', { willReadFrequently: true });
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  const levels = Math.floor(Math.log2(Math.max(tw, th))) + 1;
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, tw, th, n);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  for (let i = 0; i < n; i++) {
    cx.clearRect(0, 0, tw, th); cx.drawImage(img, (i % grid) * tw, Math.floor(i / grid) * th, tw, th, 0, 0, tw, th);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, tw, th, 1, gl.RGBA, gl.UNSIGNED_BYTE, cx.getImageData(0, 0, tw, th));
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
const DUMMY_BONES = tex2D(4, 1, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), { internal: gl.RGBA32F, type: gl.FLOAT, min: gl.NEAREST, mag: gl.NEAREST, wrap: gl.CLAMP_TO_EDGE });

// shadow map
const SH = 2048;
const shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH, SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
const shadowFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFB);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);

// procedural scale texture (rg normal, b height, a per-scale random), generated on the GPU
const emptyVAO = gl.createVertexArray();
const scaleTex = (() => {
  const S = 1024; const a = tex2D(S, S, null), b = tex2D(S, S, null);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, S, S); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(emptyVAO);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0);
  P.sgen.use(); P.sgen.f('u_cells', 30); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b, 0);
  P.snrm.use(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); P.snrm.i('u_src', 0); P.snrm.f('u_px', 1 / S); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(a);
  gl.bindTexture(gl.TEXTURE_2D, b); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return b;
})();
// constant values for attributes a primitive does not supply
gl.vertexAttrib3f(1, 0, 1, 0); gl.vertexAttrib2f(2, 0, 0); gl.vertexAttrib4f(3, 1, 1, 1, 1); gl.vertexAttrib4f(4, 0, 0, 0, 0); gl.vertexAttrib4f(5, 1, 0, 0, 0); gl.vertexAttrib4f(6, 0, 0, 0, 0); gl.vertexAttrib1f(7, 0); gl.vertexAttrib4f(8, 1, 0, 0, 0);

// ------------------------------------------------------------------ glTF loader
const NATIVE = new Set(['rex-sdf-builder', 'meg-sdf-builder', 'stego-sdf-builder', 'mech-builder', 'fighter-builder', 'trooper-builder', 'walker-builder', 'hovercar-builder', 'hypercar-builder', 'supercar-builder', 'tank-builder', 'prop-builder', 'hawk-builder', 'boat-builder', 'gunboat-builder', 'raider-builder', 'pistol-builder', 'cannon-builder', 'spine-builder', 'claw-builder', 'rock-smasher-pack']); // built here, in metres, with procedural detail
const NUMC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const TYPED = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
function b64(uri) { const s = atob(uri.slice(uri.indexOf(',') + 1)); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
const base = n => decodeURIComponent(n).split(/[\\/]/).pop().toLowerCase();
const TEXSRC = new WeakMap(); // GL texture -> source ImageBitmap (for re-export)

const TILE = new Map();
/** a shared tile's textures: { d colour (neutral), n normal, r occlusion/roughness/metal, h height, dm, rm: their averages } */
function surfaceTile(id) {
  if (!/^[a-z0-9_]+$/.test(id)) return Promise.reject(new Error('bad tile name'));
  if (!TILE.has(id)) TILE.set(id, (async () => { if (!(window.LAB_TILES || {})[id]) await loadScript('tile_' + id + '.js'); const q = window.LAB_TILES[id], o = { dm: q.dm, rm: q.rm }; for (const k of ['d', 'n', 'r', 'h']) { const b = Uint8Array.from(atob(q[k]), c => c.charCodeAt(0)), im = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = texFromImage(im, k === 'd'); t.shared = true; TEXSRC.set(t, im); o[k] = t; q[k] = null; } return o; })().catch(e => { TILE.delete(id); throw e; }));
  return TILE.get(id);
}
async function loadGLTF(buf, name, ext = new Map()) {
  const u8 = new Uint8Array(buf); const dv = new DataView(buf); let json, bin = null;
  if (dv.getUint32(0, true) === 0x46546C67) {
    let off = 12;
    while (off < u8.length) { const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true); const chunk = u8.subarray(off + 8, off + 8 + len); if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(chunk)); else if (type === 0x004E4942) bin = chunk; off += 8 + len; }
  } else json = JSON.parse(new TextDecoder().decode(u8));
  if (!json || !json.asset) throw new Error('This file is not glTF 2.0.');
  // packed files (meshopt, Draco, moved texture coordinates): unpacked first, by the slimmer's reader (lab-gltf.js)
  if (bin && !buf._plain && (json.extensionsUsed || json.extensionsRequired) && /EXT_meshopt_compression|KHR_meshopt_compression|KHR_draco_mesh_compression|KHR_texture_transform/.test(JSON.stringify([json.extensionsUsed, json.extensionsRequired]))) { if (!window.LabGltf) await loadScript('lab-gltf.js'); const q = await window.LabGltf.plain(buf); q._plain = true; return loadGLTF(q, name, ext); }
  const buffers = [];
  for (const b of json.buffers || []) {
    if (!b.uri) buffers.push(bin);
    else if (b.uri.startsWith('data:')) buffers.push(b64(b.uri));
    else { const f = ext.get(base(b.uri)); if (!f) throw new Error('Missing buffer file "' + b.uri + '". Select it together with the .gltf.'); buffers.push(new Uint8Array(await f.arrayBuffer())); }
  }
  function acc(i) {
    const a = json.accessors[i], n = NUMC[a.type], T = TYPED[a.componentType], bs = T.BYTES_PER_ELEMENT;
    const out = new T(a.count * n);
    if (a.bufferView !== undefined) {
      const bv = json.bufferViews[a.bufferView], bufr = buffers[bv.buffer], stride = bv.byteStride || n * bs, off = bufr.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
      const d = new DataView(bufr.buffer); const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
      if (stride === n * bs && off % bs === 0) out.set(new T(bufr.buffer, off, a.count * n));
      else for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = d[get](off + k * stride + c * bs, true);
    }
    return { data: out, n, count: a.count, ctype: a.componentType, norm: !!a.normalized, min: a.min, max: a.max };
  }
  function accF(i) {
    const a = acc(i); if (a.ctype === 5126) return a;
    const f = new Float32Array(a.data.length); const k = a.norm ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.ctype] : 1;
    for (let j = 0; j < f.length; j++) f[j] = Math.max(a.data[j] / k, -1);
    a.data = f; return a;
  }
  // images -> textures (created lazily with the right colour space)
  const bitmaps = await Promise.all((json.images || []).map(async im => {
    try {
      let blob;
      if (im.bufferView !== undefined) { const bv = json.bufferViews[im.bufferView], b = buffers[bv.buffer]; blob = new Blob([b.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)], { type: im.mimeType }); }
      else if (im.uri.startsWith('data:')) blob = new Blob([b64(im.uri)], { type: im.uri.slice(5, im.uri.indexOf(';')) });
      else { blob = ext.get(base(im.uri)); if (!blob) return null; }
      return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    } catch (e) { console.warn('image failed', e); return null; }
  }));
  const texCache = new Map();
  function getTex(info, srgb) {
    if (!info) return null; const t = json.textures[info.index]; if (!t) return null;
    const srcI = t.source !== undefined ? t.source : (t.extensions && Object.values(t.extensions)[0] && Object.values(t.extensions)[0].source);
    const bmp = bitmaps[srcI]; if (!bmp) return null; const key = info.index + (srgb ? 's' : 'l');
    if (!texCache.has(key)) { const tx = texFromImage(bmp, srgb, json.samplers && json.samplers[t.sampler]); TEXSRC.set(tx, bmp); texCache.set(key, tx); }
    return texCache.get(key);
  }
  // shared surface tiles (tile_<name>.js, src/tiles/make_tiles.py): fetched once, used by every model that names them
  const tiles = {}; for (const m of json.materials || []) { for (const t of [(m.extras || {}).tile, (m.extras || {}).detail]) if (t && t.id && !tiles[t.id]) tiles[t.id] = await surfaceTile(t.id).catch(e => { console.warn('no tile', t.id, e); return null; }); }
  const materials = (json.materials || []).map(m => {
    const pbr = m.pbrMetallicRoughness || {}, e = m.extensions || {}, sg = e.KHR_materials_pbrSpecularGlossiness, ks = e.KHR_materials_specular;
    const mat = {
      name: m.name || '', base: pbr.baseColorFactor || [1, 1, 1, 1], metal: pbr.metallicFactor ?? 1, rough: pbr.roughnessFactor ?? 1,
      tBase: getTex(pbr.baseColorTexture, true), tMR: getTex(pbr.metallicRoughnessTexture, false), tNormal: getTex(m.normalTexture, false), normalScale: (m.normalTexture && m.normalTexture.scale) ?? 1,
      tOcc: getTex(m.occlusionTexture, false), occStrength: (m.occlusionTexture && m.occlusionTexture.strength) ?? 1, tEmis: getTex(m.emissiveTexture, true),
      emissive: (m.emissiveFactor || [0, 0, 0]).map(v => v * ((e.KHR_materials_emissive_strength && e.KHR_materials_emissive_strength.emissiveStrength) || 1)),
      alphaMode: m.alphaMode || 'OPAQUE', alphaCut: m.alphaCutoff ?? 0.5, doubleSided: !!m.doubleSided, tSpec: null, specGloss: 0, specColor: [0.04, 0.04, 0.04],
      proc: { scales: 1, bone: 2, eye: 3, shark: 4, mech: 5, hull: 6 }[(m.extras || {}).procedural] || 0,
      extras: m.extras || {},
    };
    const gx = (m.extras || {}).glass, tr = e.KHR_materials_transmission;   // glass: extras.glass {tint} or the standard transmission extension
    if (gx || tr) { mat.glass = { tint: [1, 1, 1], ior: 1.5, solid: 0, depth: 1, coat: [0, 0, 0], ...(gx || {}) }; mat.alphaMode = 'BLEND'; mat.doubleSided = mat.glass.solid < 0.5; if (tr && !gx && mat.base[3] >= 1) mat.base = [...mat.base.slice(0, 3), 1 - (tr.transmissionFactor ?? 0.9)]; }
    mat.light = (m.extras || {}).light || null;   // a moving light: extras.light { mode: pulse | breathe | blink | flicker | strobe, rate (per second), amt 0..1, phase }
    mat.matScale = (m.extras || {}).matScale || 1; mat.texTile = (m.extras || {}).texTile || 1;   // texture repeats only; matScale also drives the procedural detail
    const px = (m.extras || {}).parallax;   // height map for parallax occlusion (made with the Parallax Texture Generator)
    if (px && json.textures[px.texture]) { mat.tHeight = getTex({ index: px.texture }, false); mat.pxDepth = px.depth || [0.002, 0.002]; }
    const pt = (m.extras || {}).paint; if (pt && json.textures[pt.texture]) mat.tPaint = getTex({ index: pt.texture }, true), mat.paint1 = pt.uv === 1;   // painted colour kept in a picture (src/reduce/paint.py): replaces the corner colours, nothing else
    const bp = (m.extras || {}).bump; if (bp && json.textures[bp.texture]) mat.tBump = getTex({ index: bp.texture }, false), mat.bumpAO = !!bp.ao;   // shading of the full-detail shape, with a layout of its own (TEXCOORD_1): src/reduce/bump.py
    const pm = (m.extras || {}).photoMaps;
    if (pm) {
      const img = k => { const t = json.textures[pm[k]]; const si = t && (t.source !== undefined ? t.source : Object.values(t.extensions || {})[0].source); return bitmaps[si]; };
      const A = img('albedo'), Nn = img('normal'), Sp = img('spec');
      if (A && Nn && Sp) mat.photo = { a: texArrayFromAtlas(A, pm.grid || 2, true), n: texArrayFromAtlas(Nn, pm.grid || 2, false), s: texArrayFromAtlas(Sp, pm.grid || 2, false), tile: pm.tileMeters || 5, bitmaps: [A, Nn, Sp], layers: pm.layers || [] };
    }
    if (sg) { mat.base = sg.diffuseFactor || [1, 1, 1, 1]; mat.tBase = getTex(sg.diffuseTexture, true); mat.metal = 0; mat.rough = 1 - (sg.glossinessFactor ?? 1); mat.tSpec = getTex(sg.specularGlossinessTexture, true); mat.specGloss = mat.tSpec ? 1 : 0; mat.specColor = sg.specularFactor || [1, 1, 1]; if (mat.tSpec) mat.rough = 1; }
    const dt = mat.extras.detail, D = dt && tiles[dt.id]; if (D) { mat.tPaint = D.n; mat.tBump = D.r; mat.grain = [1 / (dt.m || 1), dt.n ?? 1, D.rm]; }      // fine grain over a painted picture; uses the places of the paint and bump pictures
    const tl = mat.extras.tile, T = tl && tiles[tl.id];
    if (T) { mat.tileUV = false; if (!mat.tBase) { mat.tBase = T.d; mat.base = [...mat.base.slice(0, 3).map(v => v / T.dm), mat.base[3]]; } if (!mat.tMR) { mat.tMR = T.r; mat.rough /= T.rm; if (!mat.tOcc) { mat.tOcc = T.r; mat.occStrength = .8; } } if (!mat.tNormal) { mat.tNormal = T.n; mat.normalScale = tl.n ?? 1; } mat.texTile = 2 / (tl.m || 1); mat.isTile = true; if (tl.d) { mat.tHeight = T.h; mat.pxDepth = [tl.d, tl.d]; } }
    if (ks) { const f = ks.specularFactor ?? 1, c = ks.specularColorFactor || [1, 1, 1]; mat.specColor = c.map(v => v * 0.04 * f); mat.tSpec = getTex(ks.specularColorTexture || ks.specularTexture, true); }
    return mat;
  });
  const DEFMAT = { name: 'default', base: [0.8, 0.8, 0.8, 1], metal: 0, rough: 0.6, normalScale: 1, occStrength: 1, emissive: [0, 0, 0], alphaMode: 'OPAQUE', alphaCut: 0.5, doubleSided: false, specGloss: 0, specColor: [0.04, 0.04, 0.04], proc: 0 };
  let tris = 0, verts = 0; const vshare = new Map();
  const meshes = (json.meshes || []).map(mesh => mesh.primitives.filter(p => (p.mode ?? 4) === 4 && p.attributes.POSITION !== undefined).map(p => {
    const A = p.attributes, pos = accF(A.POSITION);
    let idx = p.indices !== undefined ? acc(p.indices).data : null;
    if (!idx) { idx = new Uint32Array(pos.count); for (let i = 0; i < idx.length; i++) idx[i] = i; }
    if (!(idx instanceof Uint32Array)) idx = Uint32Array.from(idx);
    let nrm = A.NORMAL !== undefined ? accF(A.NORMAL).data : null;
    if (!nrm) { // area-weighted vertex normals
      nrm = new Float32Array(pos.count * 3); const d = pos.data;
      for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3; const ux = d[b] - d[a], uy = d[b + 1] - d[a + 1], uz = d[b + 2] - d[a + 2], vx = d[c] - d[a], vy = d[c + 1] - d[a + 1], vz = d[c + 2] - d[a + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const k of [a, b, c]) { nrm[k] += nx; nrm[k + 1] += ny; nrm[k + 2] += nz; } }
      for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const bufs = {}, cpu = { pos: pos.data, nrm, attrs: {} };
    // lighter meshes for distance use the same corners as the full one: their buffers are the same buffers
    const sk = JSON.stringify(A), old = vshare.get(sk); if (old) { for (const [loc, n] of old.locs) { gl.bindBuffer(gl.ARRAY_BUFFER, old.bufs[loc]); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); } }
    const locs = []; const put = (loc, data, n) => { locs.push([loc, n]); if (old) { bufs[loc] = old.bufs[loc]; return data; } const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); bufs[loc] = b; return data; };
    put(0, pos.data, 3); put(1, nrm, 3);
    if (A.TEXCOORD_0 !== undefined) cpu.uv = put(2, accF(A.TEXCOORD_0).data, 2);
    if (A.COLOR_0 !== undefined) { const c = accF(A.COLOR_0); let d = c.data; if (c.n === 3) { d = new Float32Array(c.count * 4); for (let i = 0; i < c.count; i++) { d[i * 4] = c.data[i * 3]; d[i * 4 + 1] = c.data[i * 3 + 1]; d[i * 4 + 2] = c.data[i * 3 + 2]; d[i * 4 + 3] = 1; } } cpu.col = put(3, d, 4); }
    const skinned = A.JOINTS_0 !== undefined && A.WEIGHTS_0 !== undefined;
    if (skinned) { cpu.joints = put(4, Float32Array.from(acc(A.JOINTS_0).data), 4); cpu.weights = put(5, accF(A.WEIGHTS_0).data, 4); }
    if (A._DETAIL !== undefined) cpu.attrs._DETAIL = { data: put(6, accF(A._DETAIL).data, 4), n: 4 };
    if (A._FOLD !== undefined) cpu.attrs._FOLD = { data: put(7, accF(A._FOLD).data, 1), n: 1 };
    if (A.TEXCOORD_1 !== undefined && materials[p.material] && materials[p.material].tBump) put(9, accF(A.TEXCOORD_1).data, 2);
    if (A._REGION !== undefined) cpu.attrs._REGION = { data: put(8, accF(A._REGION).data, 4), n: 4 };
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); bufs.ib = ib;
    gl.bindVertexArray(null); if (old) Object.assign(cpu, old.cpu); else vshare.set(sk, { bufs, locs, cpu });
    let mn = pos.min, mx = pos.max;
    if (!mn || !mx) { mn = [1e9, 1e9, 1e9]; mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.data.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos.data[i + k]); mx[k] = Math.max(mx[k], pos.data[i + k]); } }
    tris += idx.length / 3; verts += pos.count;
    return { vao, count: idx.length, idx, mat: p.material !== undefined ? materials[p.material] : DEFMAT, hasUV: A.TEXCOORD_0 !== undefined && !(p.material !== undefined && (materials[p.material].tPaint && !materials[p.material].paint1 && !materials[p.material].grain || materials[p.material].isTile)), skinned, min: mn, max: mx, wire: null, cpu, bufs };
  }));
  const nodes = (json.nodes || []).map((n, i) => {
    let t = n.translation || [0, 0, 0], r = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
    if (n.matrix) { const d = m4.decompose(n.matrix); t = d.t; r = d.r; s = d.s; }
    return { name: n.name || 'node' + i, children: n.children || [], parent: -1, mesh: n.mesh, skin: n.skin, extras: n.extras, t, r, s, world: m4.create(), local: m4.create() };
  });
  nodes.forEach((n, i) => n.children.forEach(c => nodes[c].parent = i));
  const scene = (json.scenes || [])[json.scene || 0]; const roots = scene ? scene.nodes : nodes.map((n, i) => i).filter(i => nodes[i].parent < 0);
  const order = []; (function walk(list) { for (const i of list) { order.push(i); walk(nodes[i].children); } })(roots);
  const skins = (json.skins || []).map(s => {
    const n = s.joints.length; const ibm = s.inverseBindMatrices !== undefined ? acc(s.inverseBindMatrices).data : (() => { const f = new Float32Array(n * 16); for (let i = 0; i < n; i++) f.set(m4.create(), i * 16); return f; })();
    const data = new Float32Array(n * 16);
    const soft = (s.extras && s.extras.soft) || 0, wide = soft ? 6 : 4, tdata = soft ? new Float32Array(n * 24) : data;      // soft: bends with dual quaternions (two more texels per bone)
    const tex = tex2D(wide, n, tdata, { internal: gl.RGBA32F, type: gl.FLOAT, min: gl.NEAREST, mag: gl.NEAREST, wrap: gl.CLAMP_TO_EDGE });
    return { joints: s.joints, ibm, data, tdata, soft, tex, alive: (s.extras && s.extras.alive) || null };
  });
  const anims = (json.animations || []).map((a, ai) => {
    let dur = 0;
    const channels = a.channels.filter(c => c.target.node !== undefined && ['translation', 'rotation', 'scale'].includes(c.target.path)).map(c => {
      const s = a.samplers[c.sampler], times = accF(s.input).data, values = accF(s.output).data; dur = Math.max(dur, times[times.length - 1]);
      return { node: c.target.node, path: c.target.path, times, values, interp: s.interpolation || 'LINEAR', n: c.target.path === 'rotation' ? 4 : 3 };
    });
    const ex = a.extras || {};
    return { name: a.name || 'Clip ' + (ai + 1), dur: dur || 1e-3, channels, loop: ex.loop !== undefined ? !!ex.loop : true, speed: ex.speed || 0, run: ex.run, side: ex.side, sounds: ex.sounds, hits: ex.hits, grab: ex.grab, block: ex.block, past: ex.past, fight: ex.fight, sound: ex.sound, soundAt: ex.soundAt || 0, power: ex.power, glow: ex.glow };
  });
  const N = nodes.length;
  const rest = { t: new Float32Array(N * 3), r: new Float32Array(N * 4), s: new Float32Array(N * 3) };
  nodes.forEach((n, i) => { rest.t.set(n.t, i * 3); rest.r.set(n.r, i * 4); rest.s.set(n.s, i * 3); });
  const mk = () => ({ t: new Float32Array(N * 3), r: new Float32Array(N * 4), s: new Float32Array(N * 3) });
  const model = { name, nodes, order, meshes, skins, anims, rest, poseA: mk(), poseB: mk(), tris, verts, native: NATIVE.has(json.asset.generator || ''), generator: json.asset.generator || '', extras: json.extras || {}, skinExtras: (json.skins && json.skins[0] && json.skins[0].extras) || null };
  // LOD: a mesh's extras.lod lists lighter meshes to draw when the model is small on screen (src/tripo makes them)
  model.lods = (json.meshes || []).map(me => (me.extras && me.extras.lod) || null);
  if (model.lods.some(Boolean)) { const sub = new Set(model.lods.flatMap(l => l ? l.map(x => x.mesh) : [])); model.tris = meshes.reduce((a, ps, k) => sub.has(k) ? a : a + ps.reduce((b, p) => b + p.count / 3, 0), 0); }
  model.bitmaps = bitmaps; applyPose(model, rest); updateWorld(model);
  computeBounds(model);
  model.objScale = model.native ? 1 : 6.5 / model.radius;
  model.bones = skins.reduce((a, s) => a + s.joints.length, 0);
  return model;
}
function computeBounds(model) {
  const { nodes, meshes } = model;
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  nodes.forEach(n => {
    if (n.mesh === undefined) return;
    for (const p of meshes[n.mesh]) for (let c = 0; c < 8; c++) {
      const x = c & 1 ? p.max[0] : p.min[0], y = c & 2 ? p.max[1] : p.min[1], z = c & 4 ? p.max[2] : p.min[2], w = (p.skinned && n.skin !== undefined) ? null : n.world;
      const q = w ? [w[0] * x + w[4] * y + w[8] * z + w[12], w[1] * x + w[5] * y + w[9] * z + w[13], w[2] * x + w[6] * y + w[10] * z + w[14]] : [x, y, z];
      for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); }
    }
  });
  if (mn[0] > mx[0]) throw new Error('The file has no triangle meshes to show.');
  model.min = mn; model.max = mx; model.center = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  model.radius = Math.max(0.5 * Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), 1e-4);
}
function applyPose(model, pose) { model.cur = pose; }
function updateWorld(model) {
  const { nodes, order, cur } = model;
  for (const i of order) {
    const n = nodes[i]; m4.fromTRS(n.local, cur.t, i * 3, cur.r, i * 4, cur.s, i * 3);
    if (n.parent >= 0) m4.mul(n.world, nodes[n.parent].world, n.local); else if (model.base) m4.mul(n.world, model.base, n.local); else n.world.set(n.local);      // base: a weapon in somebody's hand
  }
  if (model.att) LabArms.place(model);
  const tmp = new Float32Array(16);
  for (const s of model.skins) {
    for (let j = 0; j < s.joints.length; j++) { m4.mul(tmp, nodes[s.joints[j]].world, s.ibm.subarray(j * 16, j * 16 + 16)); s.data.set(tmp, j * 16); if (s.soft) { s.tdata.set(tmp, j * 24); dualQuat(tmp, s.tdata, j * 24 + 16); } }
    gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.soft ? 6 : 4, s.joints.length, gl.RGBA, gl.FLOAT, s.tdata);
  }
}
function dualQuat(m, o, k) {      // a rigid bone matrix as a dual quaternion
  const l = Math.hypot(m[0], m[1], m[2]) || 1, a = m[0] / l, b = m[1] / l, c = m[2] / l, d = m[4] / l, e = m[5] / l, f = m[6] / l, g = m[8] / l, h = m[9] / l, i = m[10] / l, t = a + e + i; let x, y, z, w;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (f - h) / s; y = (g - c) / s; z = (b - d) / s; }
  else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; w = (f - h) / s; x = s / 4; y = (d + b) / s; z = (g + c) / s; }
  else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; w = (g - c) / s; x = (d + b) / s; y = s / 4; z = (h + f) / s; }
  else { const s = Math.sqrt(1 + i - a - e) * 2; w = (b - d) / s; x = (g + c) / s; y = (h + f) / s; z = s / 4; }
  const X = m[12], Y = m[13], Z = m[14]; o[k] = x; o[k + 1] = y; o[k + 2] = z; o[k + 3] = w;
  o[k + 4] = 0.5 * (X * w + Y * z - Z * y); o[k + 5] = 0.5 * (-X * z + Y * w + Z * x); o[k + 6] = 0.5 * (X * y - Y * x + Z * w); o[k + 7] = -0.5 * (X * x + Y * y + Z * z);
}
function sampleClip(model, clip, t, pose) {
  pose.t.set(model.rest.t); pose.r.set(model.rest.r); pose.s.set(model.rest.s);
  for (const c of clip.channels) {
    const T = c.times, n = c.n, V = c.values, out = c.path === 'rotation' ? pose.r : c.path === 'translation' ? pose.t : pose.s, o = c.node * n;
    let hi = T.length - 1;
    if (t <= T[0] || hi === 0) { const b = c.interp === 'CUBICSPLINE' ? n : 0; for (let k = 0; k < n; k++) out[o + k] = V[b + k]; continue; }
    if (t >= T[hi]) { const b = c.interp === 'CUBICSPLINE' ? hi * 3 * n + n : hi * n; for (let k = 0; k < n; k++) out[o + k] = V[b + k]; continue; }
    let lo = 0; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
    const dt = T[hi] - T[lo], u = (t - T[lo]) / dt;
    if (c.interp === 'STEP') { for (let k = 0; k < n; k++) out[o + k] = V[lo * n + k]; }
    else if (c.interp === 'CUBICSPLINE') {
      const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
      for (let k = 0; k < n; k++) out[o + k] = h00 * V[lo * 3 * n + n + k] + h10 * dt * V[lo * 3 * n + 2 * n + k] + h01 * V[hi * 3 * n + n + k] + h11 * dt * V[hi * 3 * n + k];
      if (n === 4) { const l = Math.hypot(out[o], out[o + 1], out[o + 2], out[o + 3]) || 1; for (let k = 0; k < 4; k++) out[o + k] /= l; }
    } else if (n === 4) slerp(out, o, V, lo * 4, V, hi * 4, u);
    else for (let k = 0; k < n; k++) out[o + k] = V[lo * n + k] + (V[hi * n + k] - V[lo * n + k]) * u;
  }
}
function blendPose(a, b, w) {
  for (let i = 0; i < a.t.length; i++) { a.t[i] += (b.t[i] - a.t[i]) * w; a.s[i] += (b.s[i] - a.s[i]) * w; }
  for (let i = 0; i < a.r.length; i += 4) slerp(a.r, i, a.r, i, b.r, i, w);
}

// ------------------------------------------------------------------ state
const S = {
  model: null, rexBuf: null,
  cam: { yaw: 0.62, pitch: 0.14, dist: 10, target: [0, 0, 0], fov: 38 * Math.PI / 180, vyaw: 0 },
  anim: { cur: -1, t: 0, prev: -1, pt: 0, fade: 1, base: -1, playing: true, speed: 1, loop: false, fired: false },
  skin: 0, maps: { albedo: 1, normal: 1, spec: 1, rough: 1, ao: 1, emis: 1 }, ov: {},
  nstr: 1, spec: 1, rough: 1, tscale: 1, expo: 1, az: 40, el: 48, shadows: true, ground: true, refl: true, wire: false, bones: false, spin: false, sound: false,
  env: 'forest', scroll: 0, time: 0, photo: true, mi: 0, cycle: false, cycleT: 0, cache: new Map(),
  props: [], rocks: true, selJoint: -1, baseRest: false, hideGround: false, mode: 'view',
};
const ENVS = {
  forest: { label: 'Misty forest', sky: [0.42, 0.46, 0.48], fog: [0.25, 0.29, 0.28], gnd: [0.05, 0.05, 0.035], sun: [3.4, 3.15, 2.8], amb: 0.48, fogD: 0.0045, trees: 1, tree: [0.008, 0.02, 0.012], grid: 0, rocks: 1, az: 40, el: 48 },
  golden: { label: 'Golden hour', sky: [0.36, 0.46, 0.70], fog: [0.95, 0.60, 0.36], gnd: [0.14, 0.09, 0.05], sun: [4.6, 2.7, 1.2], amb: 0.6, fogD: 0.010, trees: 1, tree: [0.05, 0.035, 0.03], grid: 0, rocks: 1, az: 118, el: 14 },
  sea: { label: 'Open sea', sky: [0.40, 0.60, 0.85], fog: [0.62, 0.72, 0.82], gnd: [0.04, 0.10, 0.13], sun: [3.4, 3.2, 2.9], amb: 0.85, fogD: 0.006, trees: 0, tree: [0, 0, 0], grid: 4, az: 40, el: 32 },
  studio: { label: 'Studio', sky: [0.34, 0.35, 0.37], fog: [0.055, 0.06, 0.065], gnd: [0.07, 0.07, 0.075], sun: [3.1, 3.0, 2.85], amb: 1.0, fogD: 0.002, trees: 0, tree: [0, 0, 0], grid: 1, az: 35, el: 52 },
  ocean: { label: 'Open ocean', sky: [0.30, 0.62, 0.70], fog: [0.035, 0.16, 0.21], gnd: [0.05, 0.09, 0.09], sun: [2.3, 2.6, 2.5], amb: 0.95, fogD: 0.021, trees: 0, tree: [0, 0, 0], grid: 0, water: 1, az: 25, el: 72 },
  hangar: { label: 'Hangar', sky: [0.50, 0.56, 0.60], fog: [0.105, 0.10, 0.092], gnd: [0.07, 0.065, 0.055], sun: [3.3, 3.1, 2.8], amb: 0.62, fogD: 0.0035, trees: 2, tree: [0, 0, 0], grid: 2, az: 28, el: 58 },
  deck: { label: 'Flight deck', sky: [0.50, 0.56, 0.60], fog: [0.085, 0.09, 0.10], gnd: [0.06, 0.065, 0.07], sun: [3.4, 3.3, 3.1], amb: 0.62, fogD: 0.0035, trees: 2, tree: [0, 0, 0], grid: 3, az: 28, el: 52 },
  night: { label: 'Moonlight', sky: [0.035, 0.06, 0.12], fog: [0.012, 0.022, 0.045], gnd: [0.01, 0.015, 0.02], sun: [0.75, 1.0, 1.5], amb: 1.0, fogD: 0.016, trees: 1, tree: [0.0, 0.004, 0.008], grid: 0, rocks: 1, az: -60, el: 38 },
};
const MODELS = [
  { id: 'rex', name: 'Tyrannosaurus rex', src: 'rex.js', key: 'REX_GLB_DEFLATE_B64', deflate: true, env: 'forest', headZ: 0.8, lift: 0, view: 'hero',
    about: 'The Rex is modelled from the three reference renders as a signed-distance sculpture, meshed, rigged and exported as glTF. Photo-derived skin maps from the reference renders combine with scales, folds and wet-mouth detail generated in the shader.' },
  { id: 'stego', name: 'Stegosaurus', src: 'stego.js', key: 'STEGO_GLB_DEFLATE_B64', deflate: true, env: 'forest', headZ: 0.3, lift: 0,
    about: 'Stegosaurus stenops at 9 m, from the two reference images and revised after the Sophie specimen (Maidment et al. 2015): a longer neck and lower back than older restorations, 17 alternating plates largest over the hips with vascular grooves, a cuirass of bony ossicles under the throat, a toothless beak, and a tail carried high with its four spikes held near-horizontal. Legs are posed with two-bone IK; scales, folds and the keratin grain are generated in the shader.' },
  { id: 'meg', name: 'Megalodon', src: 'meg.js', key: 'MEG_GLB_DEFLATE_B64', deflate: true, env: 'ocean', headZ: 1.7, lift: 1.1,
    about: 'Otodus megalodon at about 16.5 m, now built to the slender, lemon-shark-like body suggested by Shimada et al. (2025) rather than as a scaled-up great white: a slimmer trunk, an asymmetric tail with a long upper lobe, a larger second dorsal and anal fin, a hinged jaw and 96 serrated teeth in two rows. The real animal is known almost only from teeth and vertebrae, so fin shapes are a best guess.' },
  { id: 'mech', name: 'Hangar mech', src: 'mech.js', key: 'MECH_GLB_DEFLATE_B64', deflate: true, env: 'hangar', headZ: 0.6, lift: 0, view: '34',
    about: 'A 10.5 m industrial walker built from the hangar photo and its cut-out: about 390 bevelled steel and armour parts on a 20-bone rigid skeleton, in the yellow and gunmetal sampled from the image. Hazard stripes, chipped paint at the edges, grime streaks, rust and the glowing lamps are generated in the shader; legs are posed with two-bone IK. The back, which the photo does not show, is invented: a reactor pack, exhaust stacks and hoses. Rests in a T-pose; the sculpted stance is the clip Style Pose. Carries the library\'s Anvil Cannon and a sword. Hands with fourteen joints each that close round any hilt, toe and collarbone joints. Clips: Idle, Walk, Walk Back, Run, Side Step, Turn Left, Turn Right, Look Around, Air Strike, Draw Sword, Sword Ready, Quick Combo, Rush Combo, Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword, Fists Ready, Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw, Fire Rifle, Full Burst, Strike, Guard, Evade, Hit, Jump, Stalk, Kneel, Shut Down, Victory, Nod, Hip-Hop, March, Punch, Hammer Smash, Stomp, Overload, Scan, Power Cycle, Style Pose. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). The pistons at waist and heels slide and turn by themselves with every move.' },
  { id: 'fighter', fx: [{ type: 'thruster', node: 'nozzle.L', dir: [0, 0, -1], color: [0.45, 0.7, 1] }, { type: 'thruster', node: 'nozzle.R', dir: [0, 0, -1], color: [0.45, 0.7, 1] }], name: 'Starfighter', src: 'fighter.js', key: 'FIGHTER_GLB_DEFLATE_B64', deflate: true, env: 'deck', headZ: 0.6, lift: 0, view: '34',
    about: 'An 18 m fighter modelled by hand from about 330 hard-surface parts: a faceted fuselage with chines, raked intakes, wedge wings with elevons, canted fins, stabilators, vectoring nozzles, missiles and cannon. The four reference pictures and their Image to Statue impressions were used to measure proportions, not to generate the mesh. Panel seams, paint wear and lights are drawn by the hull shader; the canopy, control surfaces and nozzles are rigged and move in the clips.' },
  { id: 'trooper', name: 'Armoured trooper', src: 'trooper.js', key: 'TROOPER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0.05, lift: 0, view: '34',
    about: 'An original armoured trooper, 1.84 m tall, modelled by hand: a cloth body lofted limb by limb with blended skin weights, and about 145 rigid kit parts (helmet with goggles and respirator, plate carrier, pouches, pack, shoulder, elbow, knee and shin armour, holster, boots, gloves). The reference pictures were used for stance, proportions, kit layout and palette. The cloth weave comes from the Parallax Texture Generator. 21 bones, legs posed with two-bone IK. Rests in a T-pose; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, March, Run, Crouch Walk, Sneak Pose, Jump, Dodge, Nod, Shake Head, Victory, Hip-Hop, Sprint Start, Sprint, Brake, Walk, Hard Stop, Cut and Return, Turn Around, Take a Knee, Duck Walk, Jump Up, Stumble, Hurdle, Roll, Get Up, Front, Get Up, Back, Throw, Take Cover, Hand Signal, Scan, Salute, Style Pose. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Its walk in character is from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body.' },
  { id: 'walker', name: 'Walker', src: 'walker.js', key: 'WALKER_GLB_DEFLATE_B64', deflate: true, env: 'night', headZ: 0.05, lift: 0, view: '34',
    about: 'A shambling walker, 1.86 m tall, rebuilt against its two reference pictures. Their Image to Statue impressions give the cut-out, which is measured limb by limb to drive hand-set lofts for the torso, head, arms with hands and legs with boots. The front picture is projected onto front-facing surfaces and the back picture onto the rest, with a parallax height map made by the Parallax Texture Generator. Rests in a T-pose; the sculpted stance is the clip Style Pose. Clips: Idle, Shamble, Grasping Walk, Hungry Run, Prowl, Dead Dance, Stumble, Stagger Back, Get Up, Front, Get Up, Back, Lunge, Swipe, Howl, Stagger, Collapse, Style Pose. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Its walk in character is from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body.' },
  { id: 'hovercar', fx: ['FL', 'FR', 'RL', 'RR'].map(k => ({ type: 'thruster', node: 'flame.' + k, dir: [0, -1, 0], color: [0.4, 0.75, 1], gain: 0.7 })), name: 'Hover car', src: 'hovercar.js', key: 'HOVERCAR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0.3, lift: 0, view: '34',
    about: 'A 4.7 m hover car modelled by hand with the smooth-loft tools: a body shell lofted through measured width, roof and belly profiles with fender crowns, a glass canopy, and trim, shut lines, blades, vents and lamps placed on the surface. Covered wheel arches sit over four vectoring thrusters whose flames grow and shrink with throttle. Clear-coat paint, glass and hardware are separate materials. Clips: Hover, Cruise, Launch, Drift Turn, Park.' },
  { id: 'hypercar', name: 'Prototype hypercar', src: 'hypercar.js', key: 'HYPERCAR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0.3, lift: 0, view: '34',
    about: 'A 4.75 m prototype-class hypercar modelled by hand against four reference pictures. Their Image to Statue imprints were measured for the plan outline, roof line and wheel positions; the hull is then built from designed surfaces: nose and cockpit tub, engine cover, four fender pontoons, channels, wheel wells and a diffuser ramp, with carved vents. Canopy, wing, flap and tyres are smooth lofts, and the light blades and accent lines lie exactly on the surface. The carbon weave is a twill material from the Parallax Texture Generator, with parallax. Real-size wheels from the Wheel Gen System (Opus): 305/35 R20 front, 345/30 R20 rear, centre-lock blade rims with a lit blue ring, drilled ceramic discs, blue calipers that steer but do not turn. Clips: Idle, Drive, Launch, Corner, Brake, Systems Check.' },
  { id: 'supercar', name: 'Silver supercar', src: 'supercar.js', key: 'SUPERCAR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0.3, lift: 0, view: '34',
    about: 'A 4.66 m mid-engine supercar in silver with a carbon lower body and lime accents, modelled by hand against four reference pictures (top, side, front, back). It uses the same surface method as the prototype hypercar: plan outline, hood and decks, centre body, fender crowns and cabin are set as tables, vents are carved in, and the paint-to-carbon line on the body side is a clean edge in the mesh. Glass cabin with a carbon T-bar roof, top-exit exhausts, rear wing on two pylons with a lime flap, lime calipers. The carbon is the twill weave from the Parallax Texture Generator, with parallax. Real-size wheels from the Wheel Gen System (Fable): 275/35 R19 front, 335/30 R20 rear, split five-spoke rims with a machined face, drilled and slotted discs, lime calipers. New rear end (src/vehicle/supercar_ends.py): curved painted bumper with corner outlets, ducktail, carbon valance and pods, finned diffuser, and blade tail lamps behind one band of red glass. New headlamps: three projectors and a light blade under a clear cover. The fender vents are framed openings with five blades that follow the fender and a lime light inside. Three slim gills with green blades sit behind each vent. Smooth side mirrors on swept arms, with true mirror glass that shows the car and the road. The cabin is built to fit by the VIG system: harness seats in suede and hex leather, carbon trim, lit displays, pedals and a steering wheel that turns with the front wheels. Clips: Idle, Drive, Launch, Corner, Brake, Systems Check.' },
  { id: 'tank', name: 'Battle tank', src: 'tank.js', key: 'TANK_GLB_DEFLATE_B64', deflate: true, env: 'forest', headZ: 0.3, lift: 0, view: '34',
    about: 'A main battle tank, 7.4 m hull and 9.2 m over the gun, modelled by hand against four reference pictures (top, side, back, front). Hull tub and sloped glacis with bolted add-on plates, eight skirt modules a side, engine deck grilles and rear louvres; a faceted wedge turret with armour modules, cupola, hatches, sights, smoke launchers, a remote weapon station, antennas and a rear basket. Each track is 90 separate links laid along the real path over 7 road wheels, idler and a 13-tooth sprocket, and the tracks run: the links move one link-length and snap back, which reads as continuous. Riveted steel from the Parallax Texture Generator, with parallax, under painted and chipped armour. Crew compartment by the VIG system, built to the space inside this hull: driver\'s seat with levers and pedals, a turret basket that turns with the turret, seats for the crew, gun breech, ammunition rack, radios and periscopes. Crew Compartment lifts the turret and opens the hull roof to show it. Clips: Idle, Drive, Reverse, Traverse and Aim, Fire, Crew Compartment.' },
  { id: 'sword', name: 'Arming sword', src: 'sword.js', key: 'SWORD_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 0.97 m arming sword modelled by hand from the reference photo: a lens-section blade with crisp edges and a fuller for three quarters of its length, a cross guard whose arms sweep toward the blade and flare at the ends, a leather grip bound with nine turns of wire, and a wheel pommel with a gold rosette on the front. The leather is the Parallax Texture Generator\'s Leather, with parallax. Clips: Display, Slash, Thrust, Flourish.' },
  { id: 'runesword', name: 'Winged rune sword', src: 'runesword.js', key: 'RUNESWORD_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 1.10 m fantasy sword modelled by hand from the reference drawing: flared blade with glowing runes in the fuller on both faces, gold curls at the base, a shield guard with a gem, gold horns and feathered silver wings, a leather grip under crossed gold cord, and a ring pommel holding a glowing orb. Leather from the Parallax Texture Generator, with parallax. Clips: Display, Slash, Thrust, Flourish.' },
  { id: 'crystalstaff', name: 'Crystal staff', src: 'crystalstaff.js', key: 'CRYSTALSTAFF_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 1.6 m staff modelled by hand from the reference drawing: a glowing crystal held by four silver tendrils above a winged, gold-horned head; a wooden shaft with two winding silver bands and a column of glowing runes front and back; a silver ferrule, a leather grip under crossed gold cord and a ring pommel with an orb. Tree bark and Leather from the Parallax Texture Generator, with parallax. Clips: Display, Raise, Strike the Ground, Twirl.' },
  { id: 'druidstaff', name: 'Druid staff', src: 'druidstaff.js', key: 'DRUIDSTAFF_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 1.7 m gnarled staff modelled by hand from the reference drawing: a lumpy, wandering shaft with a root foot; six riveted iron bands; a leather wrap with crossing straps; and a top that splits into two strands twisting round each other, one curling into a crook, the other branching into antlers. A glowing vein and runes run down the front. Tree bark and Leather from the Parallax Texture Generator, with parallax. Clips: Display, Raise, Strike the Ground, Twirl.' },
  { id: 'rifle', name: 'Energy rifle', src: 'rifle.js', key: 'RIFLE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 1.05 m energy rifle modelled by hand from the reference drawing, rebuilt with smooth lofted surfaces measured off it: a forked muzzle, claw prongs that open, a barrel shroud with a lit channel and chevrons, crossing bone ribs and a ribbed bone handguard, a receiver with a glowing core and runes on both sides, magazine, double trigger guard, a ribbed leather grip, a skeleton stock with cheek pad and butt pad, and a scope with a crystal objective under a bone cap. Sci-fi panels and Leather from the Parallax Texture Generator, with parallax. Clips: Display, Fire, Charge, Reload.' },
  { id: 'energysword', name: 'Energy sword', src: 'energysword.js', key: 'ENERGYSWORD_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 1.05 m energy sword in the same style as the rifle, modelled by hand from the reference drawing: a lit wedge of a blade with bright veins, a tech spine along its back with bone-coloured fins and lit vents, a receiver with a glowing core window and runes, claws for a guard, a strapped leather grip and a claw pommel with a gem. Sci-fi panels and Leather from the Parallax Texture Generator, with parallax. Clips: Display, Slash, Thrust, Flourish.' },
  { id: 'rocks', name: 'Rock set', src: 'rocks.js', key: 'ROCKS_GLB_DEFLATE_B64', deflate: true, env: 'forest', headZ: 0, lift: 0, view: '34',
    about: 'Thirty rock pieces for dressing scenes, made with two tools together. Rock Smasher gives the shapes: 22 rocks in seven kinds (boulders, smooth stones, slabs, spires, hoodoos, lava rocks, arches), each poly-reduced here to between 400 and 1,200 triangles from the 23,232 the tool exports. The Parallax Texture Generator gives the surfaces: its rock face, cliff strata, mossy cliff and lava materials, laid on tri-planar with their height maps for parallax. Small versions are also combined into piles, pebble patches and cairns. Outdoor scenes scatter about thirty of these round the model: landmarks behind it, boulders and slabs around it, small stones close in (Rocks switch under Light).' },
  { id: 'hawk', name: 'Hawk', src: 'hawk.js', key: 'HAWK_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0.3, lift: 1.0, view: '34',
    about: 'A hawk with a 1.2 m wingspan, modelled by hand against two drawn views made for it (top and underside, wings out). Every flight feather, covert, alula, scapular and tail feather is a thin cambered plate laid out and stacked as in the drawings; the wing\'s leading band is a lofted airfoil, and the body, head, hooked beak and tucked feet are lofts. The top drawing is projected onto upward-facing surfaces and the underside drawing onto the rest; the Parallax Texture Generator turns them into normal and height maps, used with parallax. Wings are rigged at shoulder, elbow and wrist. Clips: Soar, Flap, Bank Turn, Stoop.' },
  { id: 'boat', name: 'Patrol boat', src: 'boat.js', key: 'BOAT_GLB_DEFLATE_B64', deflate: true, env: 'sea', headZ: 3.0, lift: -0.30, view: '34',
    about: 'A 9 m uncrewed patrol boat, modelled by hand against a top-view picture: a deep-V planing hull with a flared forward chine and spray strakes, rubber fender round the deck, tinted-glass cabin with seats, console and a lit screen inside, a glass-covered sensor bay, solar panels, deck domes, chrome cleats, and twin water-jets in a stern bay with steering nozzles. The picture is projected onto the deck and the tops of the raised parts; the Parallax Texture Generator turns it into normal and height maps, used with parallax. Clips: Idle, Cruise, Hard Turn.' },
  { id: 'gunboat', name: 'Armoured patrol boat', src: 'gunboat.js', key: 'GUNBOAT_GLB_DEFLATE_B64', deflate: true, env: 'sea', headZ: 3.5, lift: -0.9, view: '34',
    about: 'An 11 m armoured patrol boat, modelled by hand against a top and a side picture, with its plan width and keel line traced from the pictures\' outlines: deep-V hull with spray strakes, an armoured overhang band and a sloping bevel up to a crowned foredeck, a faceted cabin with a roof hump, a mast whose sensor head turns, roof domes, chrome rails, side pods, twin water-jets with glowing rings and steering nozzles in a stern well, and a propeller and rudder below. The top picture is projected onto upward-facing surfaces and the side picture onto the rest, toned down to read as matt armour; its cyan strips become a glow map, and the Parallax Texture Generator turns both into normal and height maps. Under the cabin sits a full-height wheelhouse by the VIG system: helm with a wide display and two seats; Wheelhouse Tour lifts the cabin top off. Clips: Idle (sensor sweep), Cruise (propeller turning), Hard Turn, Wheelhouse Tour.' },
  { id: 'raider', fx: [{ type: 'thruster', node: 'hull', at: [1.02, 0.02, -3.12], dir: [0, 0, -1], r: 0.26, len: 1.8, color: [1, 0.45, 0.1] }, { type: 'thruster', node: 'hull', at: [-1.02, 0.02, -3.12], dir: [0, 0, -1], r: 0.26, len: 1.8, color: [1, 0.45, 0.1] }, { type: 'thruster', node: 'hull', at: [1.58, -0.4, -2.95], dir: [0, 0, -1], r: 0.18, len: 1.3, color: [1, 0.45, 0.1] }, { type: 'thruster', node: 'hull', at: [-1.58, -0.4, -2.95], dir: [0, 0, -1], r: 0.18, len: 1.3, color: [1, 0.45, 0.1] }, { type: 'thruster', node: 'wing.L', at: [3.150, -0.900, 0.440], dir: [0, 0, -1], r: 0.2, len: 1.4, color: [1, 0.45, 0.1] }, { type: 'thruster', node: 'wing.R', at: [-3.150, -0.900, 0.440], dir: [0, 0, -1], r: 0.2, len: 1.4, color: [1, 0.45, 0.1] }], name: 'Carapace raider', src: 'raider.js', key: 'RAIDER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 2.0, lift: 1.2, view: '34',
    about: 'A biomechanical crescent-wing ship, modelled by hand against five pictures (top, bottom, side, front, rear): a carapace body with a spine trough and segmented vertebrae, two wavy tusk ridges that rise into horns at the head and blades at the tail, six glass eyes, mandible prongs, forward-swept gull wings ending in pods with muzzles and glowing nozzles, shoulder intakes front and back, four rear engines, ventral blades and twin-gun turrets under the wings. Fine detail: rimmed eyes, a row of spine fins, slatted intakes, nozzles with rims and vanes, finned pods with tip lights, cooled gun barrels. Each picture is projected onto the faces that look its way, the orange lights become a glow map, and the Parallax Texture Generator (fine-detail bands, large shapes off) turns the five-view atlas into normal and height maps. The wings are fixed structure, one mesh with the hull. Clips: Idle (hover with a slow side-to-side tilt, turrets sweeping), Cruise, Banking Turn.' },
  { id: 'pistol', fxColor: [0.35, 1, 0.5], name: 'Bio pistol', src: 'pistol.js', key: 'PISTOL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 0.30 m green-lit bio pistol: twin muzzles with a spinning emitter ring, glass glow tubes over the drum, dorsal fins, ribbed grip and trigger guard. Modelled by hand against a four-view sheet (top, side, muzzle end, butt end): a receiver lofted along the bore from the side and top outlines, flat parts (grip, guard, stock, fins, claws) traced from the side outline with rounded edges, real openings kept. Each view is projected onto the faces that look its way, the lights become a glow map, and the Parallax Texture Generator (fine-detail bands) gives normal and height maps. Clips: Display, Fire (recoil, trigger, muzzle flash), Charge.' },
  { id: 'cannon', fxColor: [0.9, 0.35, 1], name: 'Magenta cannon', src: 'cannon.js', key: 'CANNON_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 1.15 m heavy cannon with magenta lights: a vented, armoured body, side dials that spin up in Charge, a ringed bore, pistol grip and guard. Modelled by hand against a four-view sheet (top, side, muzzle end, butt end): a receiver lofted along the bore from the side and top outlines, flat parts (grip, guard, stock, fins, claws) traced from the side outline with rounded edges, real openings kept. Each view is projected onto the faces that look its way, the lights become a glow map, and the Parallax Texture Generator (fine-detail bands) gives normal and height maps. Clips: Display, Fire (recoil, trigger, muzzle flash), Charge.' },
  { id: 'spine', fxColor: [1, 0.55, 0.15], name: 'Spine rifle', src: 'spine.js', key: 'SPINE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 1.1 m rifle in purple armour with orange lights: four rows of plate fins round the barrel that flare in Charge, a lit barrel core, sight block, pistol grip and skeleton stock. Modelled by hand against a four-view sheet (top, side, muzzle end, butt end): a receiver lofted along the bore from the side and top outlines, flat parts (grip, guard, stock, fins, claws) traced from the side outline with rounded edges, real openings kept. Each view is projected onto the faces that look its way, the lights become a glow map, and the Parallax Texture Generator (fine-detail bands) gives normal and height maps. Clips: Display, Fire (recoil, trigger, muzzle flash), Charge.' },
  { id: 'claw', fxColor: [0.3, 0.95, 1], name: 'Claw rifle', src: 'claw.js', key: 'CLAW_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: 'A 1.15 m biomechanical rifle with cyan lights: four claws round the muzzle that open in Charge and Fire, a glowing core, glass glow tubes, dorsal spikes and a skeleton stock with a thumbhole. Modelled by hand against a four-view sheet (top, side, muzzle end, butt end): a receiver lofted along the bore from the side and top outlines, flat parts (grip, guard, stock, fins, claws) traced from the side outline with rounded edges, real openings kept. Each view is projected onto the faces that look its way, the lights become a glow map, and the Parallax Texture Generator (fine-detail bands) gives normal and height maps. Clips: Display, Fire (recoil, trigger, muzzle flash), Charge.' },
  { id: 'xbot', name: 'Test figure (X Bot)', src: 'xbot.js', key: 'XBOT_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0.3, lift: 0, view: '34',
    about: 'A test figure pulled from FX Lab\'s Cocoon effect: the X Bot character (a 67-bone Mixamo rig) with its 7 built-in clips (Agree, Head shake, Idle, Run, Sad pose, Sneak pose, Walk) and the 8 dance clips FX Lab ships for the Cocoon (Samba, Salsa, Swing, Hip-hop, House, Belly dance, Capoeira, Wave), converted from FX Lab\'s raw bone data into clips on the same skeleton. Added here: a hand-keyed Jump (crouch, take-off, tuck, landing), Crouch Walk, Duck and Weave and Victory. Its clips are the motion source for every other upright figure here (src/motion). Fixed here: Sad pose and Sneak pose are held poses instead of two keys flicking between, and each dance blends its last 0.8 s back into its first frame, with its drift taken out, so it loops without a snap. Not built here: X Bot and the clips are Mixamo (Adobe) assets that reached FX Lab via the three.js examples.' },
  { id: 'w01_voidlancer', name: 'Void Lancer', src: 'w01_voidlancer.js', key: 'W01_VOIDLANCER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m alien rifle (glossy black carapace, cyan glow). Resculpted from its earlier model and its reference sheet 01 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w02_hivespitter', name: 'Hive Spitter', src: 'w02_hivespitter.js', key: 'W02_HIVESPITTER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m alien shotgun (olive-green chitin, toxic green glow). Resculpted from its earlier model and its reference sheet 02 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w03_crimsonthorn', name: 'Crimson Thorn', src: 'w03_crimsonthorn.js', key: 'W03_CRIMSONTHORN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.30 m alien sniper (deep maroon plating, red glow). Resculpted from its earlier model and its reference sheet 03 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w04_pearlweaver', name: 'Pearl Weaver', src: 'w04_pearlweaver.js', key: 'W04_PEARLWEAVER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.62 m alien SMG (pearlescent white shell, amber glow). Resculpted from its earlier model and its reference sheet 04 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w05_abyssmaw', name: 'Abyss Maw', src: 'w05_abyssmaw.js', key: 'W05_ABYSSMAW_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.35 m alien heavy cannon (dark teal skin, white glow). Resculpted from its earlier model and its reference sheet 05 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w06_sporelauncher', name: 'Spore Launcher', src: 'w06_sporelauncher.js', key: 'W06_SPORELAUNCHER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.15 m alien launcher (fungal violet and bone, magenta glow). Resculpted from its earlier model and its reference sheet 06 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w07_emberfang', name: 'Ember Fang', src: 'w07_emberfang.js', key: 'W07_EMBERFANG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.27 m alien pistol (charred black and orange, amber glow). Resculpted from its earlier model and its reference sheet 07 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w08_gloamscythe', name: 'Gloam Scythe', src: 'w08_gloamscythe.js', key: 'W08_GLOAMSCYTHE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m alien rifle (bruised purple-bronze scales, amber lines). Resculpted from its earlier model and its reference sheet 08 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w09_frostsiren', name: 'Frost Siren', src: 'w09_frostsiren.js', key: 'W09_FROSTSIREN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.30 m alien sniper (icy blue-white translucent shell, cyan glow). Resculpted from its earlier model and its reference sheet 09 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w10_marrowburst', name: 'Marrow Burst', src: 'w10_marrowburst.js', key: 'W10_MARROWBURST_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m alien shotgun (ivory and rust, green glow). Resculpted from its earlier model and its reference sheet 10 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w11_nestwarden', name: 'Nest Warden', src: 'w11_nestwarden.js', key: 'W11_NESTWARDEN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.35 m alien heavy cannon (glossy bronze carapace, red glow). Resculpted from its earlier model and its reference sheet 11 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w12_silkneedle', name: 'Silk Needle', src: 'w12_silkneedle.js', key: 'W12_SILKNEEDLE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.62 m alien SMG (matte charcoal with silver webbing, white glow). Resculpted from its earlier model and its reference sheet 12 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w13_tidecaller', name: 'Tidecaller', src: 'w13_tidecaller.js', key: 'W13_TIDECALLER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.15 m alien launcher (sea-green and mother-of-pearl, cyan glow). Resculpted from its earlier model and its reference sheet 13 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w15_breacher12', name: 'Breacher 12', src: 'w15_breacher12.js', key: 'W15_BREACHER12_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human shotgun (matte black and tan polymer, no glow). Resculpted from its earlier model and its reference sheet 15 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w14_rangerar9', name: 'Ranger AR-9', src: 'w14_rangerar9.js', key: 'W14_RANGERAR9_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human assault rifle (olive drab polymer and gunmetal, no glow). Resculpted from its earlier model and its reference sheet 14 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w16_longwatch', name: 'Longwatch', src: 'w16_longwatch.js', key: 'W16_LONGWATCH_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human sniper (desert tan and dark steel, no glow). Resculpted from its earlier model and its reference sheet 16 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w17_hornetsmg', name: 'Hornet SMG', src: 'w17_hornetsmg.js', key: 'W17_HORNETSMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human SMG (charcoal polymer with orange accents, no glow). Resculpted from its earlier model and its reference sheet 17 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w18_anvilcannon', name: 'Anvil Cannon', src: 'w18_anvilcannon.js', key: 'W18_ANVILCANNON_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human heavy cannon (industrial yellow and worn steel, no glow). Resculpted from its earlier model and its reference sheet 18 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w19_hammerfall', name: 'Hammerfall', src: 'w19_hammerfall.js', key: 'W19_HAMMERFALL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human launcher (olive and black, no glow). Resculpted from its earlier model and its reference sheet 19 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w20_sentry45', name: 'Sentry .45', src: 'w20_sentry45.js', key: 'W20_SENTRY45_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human pistol (dark gunmetal, white sight dots). Resculpted from its earlier model and its reference sheet 20 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w21_marauderdmr', name: 'Marauder DMR', src: 'w21_marauderdmr.js', key: 'W21_MARAUDERDMR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human rifle (arctic white and gray camo, no glow). Resculpted from its earlier model and its reference sheet 21 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w22_rivetgun', name: 'Rivet Gun', src: 'w22_rivetgun.js', key: 'W22_RIVETGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human rifle (rust-brown and steel, amber indicator). Resculpted from its earlier model and its reference sheet 22 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w23_grenadiergl', name: 'Grenadier GL', src: 'w23_grenadiergl.js', key: 'W23_GRENADIERGL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human launcher (black and dark green, no glow). Resculpted from its earlier model and its reference sheet 23 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w24_vanguardcarbine', name: 'Vanguard Carbine', src: 'w24_vanguardcarbine.js', key: 'W24_VANGUARDCARBINE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human carbine (navy blue and graphite, no glow). Resculpted from its earlier model and its reference sheet 24 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w25_ironcladautoshotgun', name: 'Ironclad Auto-Shotgun', src: 'w25_ironcladautoshotgun.js', key: 'W25_IRONCLADAUTOSHOTGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human shotgun (dark gunmetal and brass, no glow). Resculpted from its earlier model and its reference sheet 25 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w26_wardenrevolver', name: 'Warden Revolver', src: 'w26_wardenrevolver.js', key: 'W26_WARDENREVOLVER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.27 m human pistol (blued steel and walnut, no glow). Resculpted from its earlier model and its reference sheet 26 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w27_plasmariflepx', name: 'Plasma Rifle PX', src: 'w27_plasmariflepx.js', key: 'W27_PLASMARIFLEPX_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m tech rifle (weathered gunmetal, magenta glow). Resculpted from its earlier model and its reference sheet 27 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w28_railspear', name: 'Rail Spear', src: 'w28_railspear.js', key: 'W28_RAILSPEAR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.30 m tech sniper (white ceramic and graphite, cyan glow). Resculpted from its earlier model and its reference sheet 28 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w29_arcpulse', name: 'Arc Pulse', src: 'w29_arcpulse.js', key: 'W29_ARCPULSE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A tech SMG (matte black and chrome, white glow). Resculpted from its earlier model and its reference sheet 29 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w30_solarlance', name: 'Solar Lance', src: 'w30_solarlance.js', key: 'W30_SOLARLANCE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m tech rifle (brushed titanium and gold, amber glow). Resculpted from its earlier model and its reference sheet 30 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w31_gaussbreaker', name: 'Gauss Breaker', src: 'w31_gaussbreaker.js', key: 'W31_GAUSSBREAKER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.35 m tech heavy cannon (dark blue steel, electric blue glow). Resculpted from its earlier model and its reference sheet 31 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w32_photonpistol', name: 'Photon Pistol', src: 'w32_photonpistol.js', key: 'W32_PHOTONPISTOL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A tech pistol (pearl white and silver, green glow). Resculpted from its earlier model and its reference sheet 32 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w33_ioncutter', name: 'Ion Cutter', src: 'w33_ioncutter.js', key: 'W33_IONCUTTER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m tech shotgun (orange-and-graphite panels, red glow). Resculpted from its earlier model and its reference sheet 33 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w34_novalauncher', name: 'Nova Launcher', src: 'w34_novalauncher.js', key: 'W34_NOVALAUNCHER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.15 m tech launcher (gunmetal and teal, cyan glow). Resculpted from its earlier model and its reference sheet 34 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w35_singularityrail', name: 'Singularity Rail', src: 'w35_singularityrail.js', key: 'W35_SINGULARITYRAIL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.30 m tech sniper (jet black with violet, magenta glow). Resculpted from its earlier model and its reference sheet 35 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w36_teslaarc', name: 'Tesla Arc', src: 'w36_teslaarc.js', key: 'W36_TESLAARC_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m tech rifle (copper and steel, electric white-blue glow). Resculpted from its earlier model and its reference sheet 36 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w37_cryoprojector', name: 'Cryo Projector', src: 'w37_cryoprojector.js', key: 'W37_CRYOPROJECTOR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.35 m tech heavy cannon (frosted silver and blue, ice blue glow). Resculpted from its earlier model and its reference sheet 37 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w38_prismblaster', name: 'Prism Blaster', src: 'w38_prismblaster.js', key: 'W38_PRISMBLASTER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.27 m tech pistol (glossy white and gray, no glow). Resculpted from its earlier model and its reference sheet 38 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w39_boneripper', name: 'Boneripper', src: 'w39_boneripper.js', key: 'W39_BONERIPPER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m monster rifle (bone white and dried blood, red glow). Resculpted from its earlier model and its reference sheet 39 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w40_hornspike', name: 'Hornspike', src: 'w40_hornspike.js', key: 'W40_HORNSPIKE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.30 m monster sniper (horn brown and black, no glow). Resculpted from its earlier model and its reference sheet 40 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w41_mawshotgun', name: 'Maw Shotgun', src: 'w41_mawshotgun.js', key: 'W41_MAWSHOTGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m monster shotgun (fleshy pink and gray hide, no glow). Resculpted from its earlier model and its reference sheet 41 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w42_chitinsting', name: 'Chitin Sting', src: 'w42_chitinsting.js', key: 'W42_CHITINSTING_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.62 m monster SMG (glossy brown chitin, green glow). Resculpted from its earlier model and its reference sheet 42 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w43_demoncannon', name: 'Demon Cannon', src: 'w43_demoncannon.js', key: 'W43_DEMONCANNON_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.35 m monster heavy cannon (charcoal and molten orange, amber glow). Resculpted from its earlier model and its reference sheet 43 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w44_tusklauncher', name: 'Tusk Launcher', src: 'w44_tusklauncher.js', key: 'W44_TUSKLAUNCHER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.15 m monster launcher (ivory tusks and leather, no glow). Resculpted from its earlier model and its reference sheet 44 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w45_wraithfang', name: 'Wraith Fang', src: 'w45_wraithfang.js', key: 'W45_WRAITHFANG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.27 m monster pistol (pale gray bone, white glow). Resculpted from its earlier model and its reference sheet 45 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w46_gutterhound', name: 'Gutter Hound', src: 'w46_gutterhound.js', key: 'W46_GUTTERHOUND_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m monster rifle (scarred olive hide and rusted iron, red glow). Resculpted from its earlier model and its reference sheet 46 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w47_widowkiss', name: 'Widow Kiss', src: 'w47_widowkiss.js', key: 'W47_WIDOWKISS_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m monster rifle (glossy black and crimson, red glow). Resculpted from its earlier model and its reference sheet 47 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w48_ribcageauto', name: 'Rib Cage Auto', src: 'w48_ribcageauto.js', key: 'W48_RIBCAGEAUTO_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.62 m monster SMG (yellowed bone and gray sinew, no glow). Resculpted from its earlier model and its reference sheet 48 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w49_krakenspitter', name: 'Kraken Spitter', src: 'w49_krakenspitter.js', key: 'W49_KRAKENSPITTER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.15 m monster launcher (slick purple-green flesh, green glow). Resculpted from its earlier model and its reference sheet 49 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w50_titanskullcannon', name: 'Titan Skull Cannon', src: 'w50_titanskullcannon.js', key: 'W50_TITANSKULLCANNON_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.35 m monster heavy cannon (cracked bone and bronze, amber glow). Resculpted from its earlier model and its reference sheet 50 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w51_constableauto', name: 'Constable Auto', src: 'w51_constableauto.js', key: 'W51_CONSTABLEAUTO_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.27 m human pistol (gunmetal and black polymer, no glow). Resculpted from its earlier model and its reference sheet 51 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w52_magnumjudge', name: 'Magnum Judge', src: 'w52_magnumjudge.js', key: 'W52_MAGNUMJUDGE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.38 m human pistol (chrome and walnut, no glow). Resculpted from its earlier model and its reference sheet 52 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w53_dustdevilrevolver', name: 'Dust Devil Revolver', src: 'w53_dustdevilrevolver.js', key: 'W53_DUSTDEVILREVOLVER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.32 m human pistol (worn rusty steel and taped leather, no glow). Resculpted from its earlier model and its reference sheet 53 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w54_compactcarry', name: 'Compact Carry', src: 'w54_compactcarry.js', key: 'W54_COMPACTCARRY_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.27 m human pistol (urban gray polymer, no glow). Resculpted from its earlier model and its reference sheet 54 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w55_burstmachinepistol', name: 'Burst Machine Pistol', src: 'w55_burstmachinepistol.js', key: 'W55_BURSTMACHINEPISTOL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.34 m human machine pistol (tan and black, no glow). Resculpted from its earlier model and its reference sheet 55 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w56_duelistlongslide', name: 'Duelist Longslide', src: 'w56_duelistlongslide.js', key: 'W56_DUELISTLONGSLIDE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.34 m human pistol (blued steel and ivory-white grip, no glow). Resculpted from its earlier model and its reference sheet 56 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w57_marshalsingleaction', name: 'Marshal Single-Action', src: 'w57_marshalsingleaction.js', key: 'W57_MARSHALSINGLEACTION_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.36 m human pistol (case-hardened steel and wood, no glow). Resculpted from its earlier model and its reference sheet 57 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w58_tigerstripeauto', name: 'Tiger Stripe Auto', src: 'w58_tigerstripeauto.js', key: 'W58_TIGERSTRIPEAUTO_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.30 m human pistol (tiger stripe camo paint on dark steel, no glow). Resculpted from its earlier model and its reference sheet 58 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w59_handcannon600', name: 'Hand Cannon .600', src: 'w59_handcannon600.js', key: 'W59_HANDCANNON600_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.34 m human pistol (matte black and tan, no glow). Resculpted from its earlier model and its reference sheet 59 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w60_patrolrevolver', name: 'Patrol Revolver', src: 'w60_patrolrevolver.js', key: 'W60_PATROLREVOLVER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.27 m human pistol (nickel and rubber grip, no glow). Resculpted from its earlier model and its reference sheet 60 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w61_wastelandzippistol', name: 'Wasteland Zip Pistol', src: 'w61_wastelandzippistol.js', key: 'W61_WASTELANDZIPPISTOL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.30 m human pistol (rust and scrap wood, no glow). Resculpted from its earlier model and its reference sheet 61 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w62_skirmisherdualstack', name: 'Skirmisher Dual-Stack', src: 'w62_skirmisherdualstack.js', key: 'W62_SKIRMISHERDUALSTACK_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.28 m human pistol (olive drab and gunmetal, no glow). Resculpted from its earlier model and its reference sheet 62 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w63_riotpump', name: 'Riot Pump', src: 'w63_riotpump.js', key: 'W63_RIOTPUMP_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human shotgun (matte black and OD green, no glow). Resculpted from its earlier model and its reference sheet 63 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w64_coachgun', name: 'Coach Gun', src: 'w64_coachgun.js', key: 'W64_COACHGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m human shotgun (walnut and blued steel, no glow). Resculpted from its earlier model and its reference sheet 64 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w66_drumsweeper', name: 'Drum Sweeper', src: 'w66_drumsweeper.js', key: 'W66_DRUMSWEEPER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human shotgun (gunmetal and tan, no glow). Resculpted from its earlier model and its reference sheet 66 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w67_bullpupbreacher', name: 'Bullpup Breacher', src: 'w67_bullpupbreacher.js', key: 'W67_BULLPUPBREACHER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.85 m human shotgun (urban gray and black, no glow). Resculpted from its earlier model and its reference sheet 67 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w68_swatauto12', name: 'SWAT Auto 12', src: 'w68_swatauto12.js', key: 'W68_SWATAUTO12_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m human shotgun (black polymer with orange safety tip, no glow). Resculpted from its earlier model and its reference sheet 68 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w69_leverhunter', name: 'Lever Hunter', src: 'w69_leverhunter.js', key: 'W69_LEVERHUNTER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human shotgun (walnut and brass, no glow). Resculpted from its earlier model and its reference sheet 69 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w70_salvagescattergun', name: 'Salvage Scattergun', src: 'w70_salvagescattergun.js', key: 'W70_SALVAGESCATTERGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human shotgun (rust brown and mismatched plates, no glow). Resculpted from its earlier model and its reference sheet 70 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w71_tigerpump', name: 'Tiger Pump', src: 'w71_tigerpump.js', key: 'W71_TIGERPUMP_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m human shotgun (tiger stripe camo, no glow). Resculpted from its earlier model and its reference sheet 71 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w72_quadbarrelhammer', name: 'Quad Barrel Hammer', src: 'w72_quadbarrelhammer.js', key: 'W72_QUADBARRELHAMMER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.95 m human shotgun (chrome and black, no glow). Resculpted from its earlier model and its reference sheet 72 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w73_rotaryshellslinger', name: 'Rotary Shell Slinger', src: 'w73_rotaryshellslinger.js', key: 'W73_ROTARYSHELLSLINGER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m human shotgun (dark gunmetal and chrome, no glow). Resculpted from its earlier model and its reference sheet 73 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w74_trenchsweeper', name: 'Trench Sweeper', src: 'w74_trenchsweeper.js', key: 'W74_TRENCHSWEEPER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.00 m human shotgun (aged brass and dark wood, no glow). Resculpted from its earlier model and its reference sheet 74 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w75_whirlwindminigun', name: 'Whirlwind Minigun', src: 'w75_whirlwindminigun.js', key: 'W75_WHIRLWINDMINIGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 1.20 m human minigun (dark steel and yellow stripes, no glow). Resculpted from its earlier model and its reference sheet 75 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w76_vulcancompact', name: 'Vulcan Compact', src: 'w76_vulcancompact.js', key: 'W76_VULCANCOMPACT_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human minigun (olive drab and black, no glow). Resculpted from its earlier model and its reference sheet 76 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w77_pintleheavymg', name: 'Pintle Heavy MG', src: 'w77_pintleheavymg.js', key: 'W77_PINTLEHEAVYMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human heavy machine gun (urban gray and steel, no glow). Resculpted from its earlier model and its reference sheet 77 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w78_tripodgatling', name: 'Tripod Gatling', src: 'w78_tripodgatling.js', key: 'W78_TRIPODGATLING_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human minigun (aged brass and black iron, no glow). Resculpted from its earlier model and its reference sheet 78 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w79_scrapchaingun', name: 'Scrap Chain Gun', src: 'w79_scrapchaingun.js', key: 'W79_SCRAPCHAINGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human minigun (rusty and mismatched metal, no glow). Resculpted from its earlier model and its reference sheet 79 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w80_supportsquadgun', name: 'Support Squad Gun', src: 'w80_supportsquadgun.js', key: 'W80_SUPPORTSQUADGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human light machine gun (tan and black, no glow). Resculpted from its earlier model and its reference sheet 80 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w81_bunkerbusterhmg', name: 'Bunker Buster HMG', src: 'w81_bunkerbusterhmg.js', key: 'W81_BUNKERBUSTERHMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human heavy machine gun (dark green and gunmetal, no glow). Resculpted from its earlier model and its reference sheet 81 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w82_riotrotary', name: 'Riot Rotary', src: 'w82_riotrotary.js', key: 'W82_RIOTROTARY_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human minigun (matte black, no glow). Resculpted from its earlier model and its reference sheet 82 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w83_alleysmg', name: 'Alley SMG', src: 'w83_alleysmg.js', key: 'W83_ALLEYSMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.62 m human SMG (black and gunmetal, no glow). Resculpted from its earlier model and its reference sheet 83 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w84_courierpdw', name: 'Courier PDW', src: 'w84_courierpdw.js', key: 'W84_COURIERPDW_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human PDW (tan and gray, no glow). Resculpted from its earlier model and its reference sheet 84 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w85_mobdrumsmg', name: 'Mob Drum SMG', src: 'w85_mobdrumsmg.js', key: 'W85_MOBDRUMSMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human SMG (blued steel and wood, no glow). Resculpted from its earlier model and its reference sheet 85 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w86_ravensuppressedsmg', name: 'Raven Suppressed SMG', src: 'w86_ravensuppressedsmg.js', key: 'W86_RAVENSUPPRESSEDSMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human SMG (matte black, no glow). Resculpted from its earlier model and its reference sheet 86 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w87_dustersmg', name: 'Duster SMG', src: 'w87_dustersmg.js', key: 'W87_DUSTERSMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human SMG (rusty gray and brown, no glow). Resculpted from its earlier model and its reference sheet 87 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w88_hawkeyemicrosmg', name: 'Hawkeye Micro SMG', src: 'w88_hawkeyemicrosmg.js', key: 'W88_HAWKEYEMICROSMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human SMG (orange and black, no glow). Resculpted from its earlier model and its reference sheet 88 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w89_urbancobrapdw', name: 'Urban Cobra PDW', src: 'w89_urbancobrapdw.js', key: 'W89_URBANCOBRAPDW_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human PDW (urban gray and graphite, no glow). Resculpted from its earlier model and its reference sheet 89 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w90_fieldmastertrenchsmg', name: 'Fieldmaster Trench SMG', src: 'w90_fieldmastertrenchsmg.js', key: 'W90_FIELDMASTERTRENCHSMG_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human SMG (OD green and walnut, no glow). Resculpted from its earlier model and its reference sheet 90 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w91_sentinelbattlerifle', name: 'Sentinel Battle Rifle', src: 'w91_sentinelbattlerifle.js', key: 'W91_SENTINELBATTLERIFLE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human battle rifle (tan and graphite, no glow). Resculpted from its earlier model and its reference sheet 91 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w92_skyfallcarbine', name: 'Skyfall Carbine', src: 'w92_skyfallcarbine.js', key: 'W92_SKYFALLCARBINE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.85 m human carbine (urban gray and black, no glow). Resculpted from its earlier model and its reference sheet 92 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w93_tankhunteratlauncher', name: 'Tank Hunter AT Launcher', src: 'w93_tankhunteratlauncher.js', key: 'W93_TANKHUNTERATLAUNCHER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human launcher (OD green and black, no glow). Resculpted from its earlier model and its reference sheet 93 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w94_pyreflamethrower', name: 'Pyre Flamethrower', src: 'w94_pyreflamethrower.js', key: 'W94_PYREFLAMETHROWER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human flamethrower (red and dark steel, orange pilot light). Resculpted from its earlier model and its reference sheet 94 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w96_thumpergrenadelauncher', name: 'Thumper Grenade Launcher', src: 'w96_thumpergrenadelauncher.js', key: 'W96_THUMPERGRENADELAUNCHER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A 0.80 m human grenade launcher (gunmetal and tan, no glow). Resculpted from its earlier model and its reference sheet 96 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w97_boomstickdmr', name: 'Boomstick DMR', src: 'w97_boomstickdmr.js', key: 'W97_BOOMSTICKDMR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human DMR (wood and dark steel, no glow). Resculpted from its earlier model and its reference sheet 97 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w98_hexpumplauncher', name: 'Hex Pump Launcher', src: 'w98_hexpumplauncher.js', key: 'W98_HEXPUMPLAUNCHER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human grenade launcher (black and yellow, no glow). Resculpted from its earlier model and its reference sheet 98 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w99_hunterlongshot', name: 'Hunter Longshot', src: 'w99_hunterlongshot.js', key: 'W99_HUNTERLONGSHOT_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human rifle (tiger stripe camo and black, no glow). Resculpted from its earlier model and its reference sheet 99 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'w100_pioneerlonggun', name: 'Pioneer Longgun', src: 'w100_pioneerlonggun.js', key: 'W100_PIONEERLONGGUN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "A human rifle (aged wood and chrome, no glow). Resculpted from its earlier model and its reference sheet 100 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Fire, Inspect." },
  { id: 'v001_ironwarden', name: 'Iron Warden', src: 'v001_ironwarden.js', key: 'V001_IRONWARDEN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Iron Warden (tanks). Resculpted from its earlier model and its reference sheet 001 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. The hull and turret wear clean armour paint with plate seams and bolts, and modelled armour blocks on the slopes; the hatches open onto the compartment. Crew compartment by the VIG system, built to the space inside this hull: driver's seat with levers and pedals, a turret basket that turns with the turret, seats for the crew, gun breech, ammunition rack, radios and periscopes. Crew Compartment lifts the turret and opens the hull roof to show it. Clips: Display, Idle, Crew Compartment." },
  { id: 'v002_ridgeback', name: 'Ridgeback', src: 'v002_ridgeback.js', key: 'V002_RIDGEBACK_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Ridgeback (tanks). Resculpted from its earlier model and its reference sheet 002 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. The hull and turret wear clean armour paint with plate seams and bolts, and modelled armour blocks on the slopes; the hatches open onto the compartment. Crew compartment by the VIG system, built to the space inside this hull: driver's seat with levers and pedals, a turret basket that turns with the turret, seats for the crew, gun breech, ammunition rack, radios and periscopes. Crew Compartment lifts the turret and opens the hull roof to show it. Clips: Display, Idle, Crew Compartment." },
  { id: 'v003_steelhound', name: 'Steelhound', src: 'v003_steelhound.js', key: 'V003_STEELHOUND_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Steelhound (tanks). Resculpted from its earlier model and its reference sheet 003 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. The hull and turret wear clean armour paint with plate seams and bolts, and modelled armour blocks on the slopes; the hatches open onto the compartment. Crew compartment by the VIG system, built to the space inside this hull: driver's seat with levers and pedals, a turret basket that turns with the turret, seats for the crew, gun breech, ammunition rack, radios and periscopes. Crew Compartment lifts the turret and opens the hull roof to show it. Clips: Display, Idle, Crew Compartment." },
  { id: 'v032_razorstrike', name: 'Razor Strike', src: 'v032_razorstrike.js', key: 'V032_RAZORSTRIKE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Razor Strike (jets). Resculpted from its earlier model and its reference sheet 032 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v038_mirageinterceptor', name: 'Mirage Interceptor', src: 'v038_mirageinterceptor.js', key: 'V038_MIRAGEINTERCEPTOR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Mirage Interceptor (jets). Resculpted from its earlier model and its reference sheet 038 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v017_thunderhawk', name: 'Thunderhawk', src: 'v017_thunderhawk.js', key: 'V017_THUNDERHAWK_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Thunderhawk (cars). Resculpted from its earlier model and its reference sheet 017 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Real-size wheels from the Wheel Gen System (Opus): 265/55 R20 with raised white letters, five-spoke muscle rims, slotted discs, red calipers. Clips: Display, Idle." },
  { id: 'v070_tugmaster', name: 'Tugmaster', src: 'v070_tugmaster.js', key: 'V070_TUGMASTER_GLB_DEFLATE_B64', deflate: true, env: 'sea', headZ: 0, lift: -1.85, view: '34',
    about: "Tugmaster (boats). Resculpted from its earlier model and its reference sheet 070 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v062_harborguard', name: 'Harbor Guard', src: 'v062_harborguard.js', key: 'V062_HARBORGUARD_GLB_DEFLATE_B64', deflate: true, env: 'sea', headZ: 0, lift: -1.35, view: '34',
    about: "Harbor Guard (boats). Resculpted from its earlier model and its reference sheet 062 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Repainted in clean marine paint. The wheelhouse is built by the VIG system: helm with lit displays, two seats, galley, table and sofa; the side doors open into it, and Wheelhouse Tour lifts the roof off. Clips: Display, Idle, Wheelhouse Tour." },
  { id: 'v068_riverraider', name: 'River Raider', src: 'v068_riverraider.js', key: 'V068_RIVERRAIDER_GLB_DEFLATE_B64', deflate: true, env: 'sea', headZ: 0, lift: -1.05, view: '34',
    about: "River Raider (boats). Resculpted from its earlier model and its reference sheet 068 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Repainted in clean river camouflage. The wheelhouse is built by the VIG system: helm with lit displays, two crew seats, steel floor; Wheelhouse Tour lifts the roof off. Clips: Display, Idle, Wheelhouse Tour." },
  { id: 'v031_falconfline', name: 'Falcon F-line', src: 'v031_falconfline.js', key: 'V031_FALCONFLINE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Falcon F-line (jets). Resculpted from its earlier model and its reference sheet 031 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v045_wasplightstrike', name: 'Wasp Light Strike', src: 'v045_wasplightstrike.js', key: 'V045_WASPLIGHTSTRIKE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Wasp Light Strike (jets). Resculpted from its earlier model and its reference sheet 045 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v047_voidneedle', name: 'Void Needle', src: 'v047_voidneedle.js', key: 'V047_VOIDNEEDLE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Void Needle (space-fighters). Resculpted from its earlier model and its reference sheet 047 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v053_bomberhammer', name: 'Bomber Hammer', src: 'v053_bomberhammer.js', key: 'V053_BOMBERHAMMER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Bomber Hammer (space-fighters). Resculpted from its earlier model and its reference sheet 053 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v055_deltashrike', name: 'Delta Shrike', src: 'v055_deltashrike.js', key: 'V055_DELTASHRIKE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Delta Shrike (space-fighters). Resculpted from its earlier model and its reference sheet 055 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v054_scoutpebble', name: 'Scout Pebble', src: 'v054_scoutpebble.js', key: 'V054_SCOUTPEBBLE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Scout Pebble (space-fighters). Resculpted from its earlier model and its reference sheet 054 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v057_gravitylancer', name: 'Gravity Lancer', src: 'v057_gravitylancer.js', key: 'V057_GRAVITYLANCER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Gravity Lancer (space-fighters). Resculpted from its earlier model and its reference sheet 057 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v044_aurorahypersonic', name: 'Aurora Hypersonic', src: 'v044_aurorahypersonic.js', key: 'V044_AURORAHYPERSONIC_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Aurora Hypersonic (jets). Resculpted from its earlier model and its reference sheet 044 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v037_phantomwraith', name: 'Phantom Wraith', src: 'v037_phantomwraith.js', key: 'V037_PHANTOMWRAITH_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Phantom Wraith (jets). Resculpted from its earlier model and its reference sheet 037 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v039_stormcrownaval', name: 'Stormcrow Naval', src: 'v039_stormcrownaval.js', key: 'V039_STORMCROWNAVAL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Stormcrow Naval (jets). Resculpted from its earlier model and its reference sheet 039 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v058_ghostraptor', name: 'Ghost Raptor', src: 'v058_ghostraptor.js', key: 'V058_GHOSTRAPTOR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Ghost Raptor (space-fighters). Resculpted from its earlier model and its reference sheet 058 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v033_nightglidebomber', name: 'Nightglide Bomber', src: 'v033_nightglidebomber.js', key: 'V033_NIGHTGLIDEBOMBER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Nightglide Bomber (jets). Resculpted from its earlier model and its reference sheet 033 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v034_titanheavybomber', name: 'Titan Heavy Bomber', src: 'v034_titanheavybomber.js', key: 'V034_TITANHEAVYBOMBER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Titan Heavy Bomber (jets). Resculpted from its earlier model and its reference sheet 034 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v046_starling', name: 'Starling', src: 'v046_starling.js', key: 'V046_STARLING_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Starling (space-fighters). Resculpted from its earlier model and its reference sheet 046 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v052_crystaldart', name: 'Crystal Dart', src: 'v052_crystaldart.js', key: 'V052_CRYSTALDART_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Crystal Dart (space-fighters). Resculpted from its earlier model and its reference sheet 052 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v041_silverarrow', name: 'Silver Arrow', src: 'v041_silverarrow.js', key: 'V041_SILVERARROW_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Silver Arrow (jets). Resculpted from its earlier model and its reference sheet 041 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v040_warhawktwinboom', name: 'Warhawk Twin-Boom', src: 'v040_warhawktwinboom.js', key: 'V040_WARHAWKTWINBOOM_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Warhawk Twin-Boom (jets). Resculpted from its earlier model and its reference sheet 040 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v042_vanguardtiltrotor', name: 'Vanguard Tilt-Rotor', src: 'v042_vanguardtiltrotor.js', key: 'V042_VANGUARDTILTROTOR_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Vanguard Tilt-Rotor (jets). Resculpted from its earlier model and its reference sheet 042 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v085_dominionbattlecruiser', name: 'Dominion Battlecruiser', src: 'v085_dominionbattlecruiser.js', key: 'V085_DOMINIONBATTLECRUISER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Dominion Battlecruiser (capital-ships). Resculpted from its earlier model and its reference sheet 085 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v090_spearoforion', name: 'Spear of Orion', src: 'v090_spearoforion.js', key: 'V090_SPEAROFORION_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.35, 0.65, 1],
    about: "Spear of Orion (capital-ships). Resculpted from its earlier model and its reference sheet 090 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v087_hammerheaddreadnought', name: 'Hammerhead Dreadnought', src: 'v087_hammerheaddreadnought.js', key: 'V087_HAMMERHEADDREADNOUGHT_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Hammerhead Dreadnought (capital-ships). Resculpted from its earlier model and its reference sheet 087 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v086_arkofhelios', name: 'Ark of Helios', src: 'v086_arkofhelios.js', key: 'V086_ARKOFHELIOS_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Ark of Helios (capital-ships). Resculpted from its earlier model and its reference sheet 086 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v088_shardcarrier', name: 'Shard Carrier', src: 'v088_shardcarrier.js', key: 'V088_SHARDCARRIER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.35, 0.65, 1],
    about: "Shard Carrier (capital-ships). Resculpted from its earlier model and its reference sheet 088 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v091_titanfortressship', name: 'Titan Fortress Ship', src: 'v091_titanfortressship.js', key: 'V091_TITANFORTRESSSHIP_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Titan Fortress Ship. Resculpted from its earlier model and its reference sheet 091 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Cruise, Lift Off, Broadside." },
  { id: 'v093_aegiscommandship', name: 'Aegis Command Ship', src: 'v093_aegiscommandship.js', key: 'V093_AEGISCOMMANDSHIP_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.3, 1, 0.85],
    about: "Aegis Command Ship (capital-ships). Resculpted from its earlier model and its reference sheet 093 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v095_leviathanfreighter', name: 'Leviathan Freighter', src: 'v095_leviathanfreighter.js', key: 'V095_LEVIATHANFREIGHTER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Leviathan Freighter. Resculpted from its earlier model and its reference sheet 095 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Cruise, Lift Off, Hover (nacelles down)." },
  { id: 'v096_crystalcathedral', name: 'Crystal Cathedral', src: 'v096_crystalcathedral.js', key: 'V096_CRYSTALCATHEDRAL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Crystal Cathedral (capital-ships). Resculpted from its earlier model and its reference sheet 096 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v097_ironcladharbinger', name: 'Ironclad Harbinger', src: 'v097_ironcladharbinger.js', key: 'V097_IRONCLADHARBINGER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Ironclad Harbinger. Resculpted from its earlier model and its reference sheet 097 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Cruise, Lift Off, Landing." },
  { id: 'v099_gargantuasiegeship', name: 'Gargantua Siege Ship', src: 'v099_gargantuasiegeship.js', key: 'V099_GARGANTUASIEGESHIP_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Gargantua Siege Ship (capital-ships). Resculpted from its earlier model and its reference sheet 099 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v100_wraithship', name: 'Wraithship', src: 'v100_wraithship.js', key: 'V100_WRAITHSHIP_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Wraithship (capital-ships). Resculpted from its earlier model and its reference sheet 100 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v035_hogbackattack', name: 'Hogback Attack', src: 'v035_hogbackattack.js', key: 'V035_HOGBACKATTACK_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Hogback Attack (jets). Resculpted from its earlier model and its reference sheet 035 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v036_skylancevtol', name: 'Skylance VTOL', src: 'v036_skylancevtol.js', key: 'V036_SKYLANCEVTOL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Skylance VTOL (jets). Resculpted from its earlier model and its reference sheet 036 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v043_cobragunshipjet', name: 'Cobra Gunship Jet', src: 'v043_cobragunshipjet.js', key: 'V043_COBRAGUNSHIPJET_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Cobra Gunship Jet (jets). Resculpted from its earlier model and its reference sheet 043 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v059_saberwing', name: 'Saber Wing', src: 'v059_saberwing.js', key: 'V059_SABERWING_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Saber Wing (space-fighters). Resculpted from its earlier model and its reference sheet 059 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v050_marauderbrute', name: 'Marauder Brute', src: 'v050_marauderbrute.js', key: 'V050_MARAUDERBRUTE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Marauder Brute (space-fighters). Resculpted from its earlier model and its reference sheet 050 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v098_solarlancecruiser', name: 'Solar Lance Cruiser', src: 'v098_solarlancecruiser.js', key: 'V098_SOLARLANCECRUISER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Solar Lance Cruiser (capital-ships). Resculpted from its earlier model and its reference sheet 098 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v056_twinhullcobra', name: 'Twin-Hull Cobra', src: 'v056_twinhullcobra.js', key: 'V056_TWINHULLCOBRA_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Twin-Hull Cobra (space-fighters). Resculpted from its earlier model and its reference sheet 056 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle." },
  { id: 'v094_obsidiandagger', name: 'Obsidian Dagger', src: 'v094_obsidiandagger.js', key: 'V094_OBSIDIANDAGGER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    fx: [[9.0, -0.2, 3.3], [-9.0, -0.2, 3.3], [0.0, 1.6, 2.7]].map(([x, y, r]) => ({ type: 'thruster', node: 'body', at: [x, y, -39.6], dir: [0, 0, -1], r: r * 0.85, len: r * 7, color: [0.62, 0.32, 1.0] })),
    about: "Obsidian Dagger (capital ship). Resculpted from its earlier model and its reference sheet 094 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Cruise, Bank Turn (rudders), Boost, Barrel Roll." },
  { id: 'v089_biomechhiveship', name: 'Biomech Hive Ship', src: 'v089_biomechhiveship.js', key: 'V089_BIOMECHHIVESHIP_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', muzzle: false,
    fx: [],
    about: "Biomech Hive Ship (capital ship). Resculpted from its earlier model and its reference sheet 089 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Cruise, Feed (mandibles open and snap), Bank Turn." },
  { id: 'v049_pylonwasp', name: 'Pylon Wasp', src: 'v049_pylonwasp.js', key: 'V049_PYLONWASP_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', muzzle: false,
    fx: [{"type": "thruster", "node": "body", "at": [0.58, 3.147, -6.651], "dir": [0, 0, -1], "r": 0.36, "len": 2.6, "color": [1, 0.5, 0.14]}, {"type": "thruster", "node": "body", "at": [-0.58, 3.147, -6.651], "dir": [0, 0, -1], "r": 0.36, "len": 2.6, "color": [1, 0.5, 0.14]}, {"type": "thruster", "node": "body", "at": [0.58, 2.147, -6.651], "dir": [0, 0, -1], "r": 0.36, "len": 2.6, "color": [1, 0.5, 0.14]}, {"type": "thruster", "node": "body", "at": [-0.58, 2.147, -6.651], "dir": [0, 0, -1], "r": 0.36, "len": 2.6, "color": [1, 0.5, 0.14]}],
    about: "Pylon Wasp (space fighter). Resculpted from its earlier model and its reference sheet 049 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Cruise (foils closed), Attack Position (foils open), Barrel Roll, Land." },
  { id: 'v060_hivedronefighter', name: 'Hive Drone Fighter', src: 'v060_hivedronefighter.js', key: 'V060_HIVEDRONEFIGHTER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', muzzle: false,
    fx: [],
    about: "Hive Drone Fighter (space fighter). Resculpted from its earlier model and its reference sheet 060 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Walk (tripod gait), Fly (legs tucked), Scan, Take Off." },
  { id: 'v092_crimsoncorsaircruiser', name: 'Crimson Corsair Cruiser', src: 'v092_crimsoncorsaircruiser.js', key: 'V092_CRIMSONCORSAIRCRUISER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    fx: [{"type": "thruster", "node": "body", "at": [6.6, 13.2, -40.757], "dir": [0, 0, -1], "r": 2.2, "len": 13, "color": [1, 0.42, 0.1]}, {"type": "thruster", "node": "body", "at": [6.9, 6.4, -40.757], "dir": [0, 0, -1], "r": 2.2, "len": 13, "color": [1, 0.42, 0.1]}, {"type": "thruster", "node": "body", "at": [-6.6, 13.2, -40.757], "dir": [0, 0, -1], "r": 2.2, "len": 13, "color": [1, 0.42, 0.1]}, {"type": "thruster", "node": "body", "at": [-6.9, 6.4, -40.757], "dir": [0, 0, -1], "r": 2.2, "len": 13, "color": [1, 0.42, 0.1]}],
    about: "Crimson Corsair Cruiser (capital ship). Resculpted from its earlier model and its reference sheet 092 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Drive, Ram Charge, Lift Off." },
  { id: 'v048_crabskirmisher', name: 'Crab Skirmisher', src: 'v048_crabskirmisher.js', key: 'V048_CRABSKIRMISHER_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', muzzle: false,
    fx: [{"type": "thruster", "node": "body", "at": [1.05, 5.278, -7.325], "dir": [0, 0, -1], "r": 0.55, "len": 3.6, "color": [0.3, 1, 0.82]}, {"type": "thruster", "node": "body", "at": [-1.05, 5.278, -7.325], "dir": [0, 0, -1], "r": 0.55, "len": 3.6, "color": [0.3, 1, 0.82]}],
    about: "Crab Skirmisher (space fighter). Resculpted from its earlier model and its reference sheet 048 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Clips: Display, Idle, Cruise, Pincer Strike, Bank Turn." },
  { id: 'v026_mammothvan', name: 'Mammoth Van', src: 'v026_mammothvan.js', key: 'V026_MAMMOTHVAN_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Mammoth Van (cars). Resculpted from its earlier model and its reference sheet 026 after a 20-angle review (December 2026): shaped sections in place of a flat outline, seated hardware, and paint taken from the view that faces each surface, with height (parallax) and normal maps. An interpretation of the sheet, not an exact replica. Real-size wheels from the Wheel Gen System (Opus): 215/65 R16 all-terrain tyres on pressed steel rims, discs in front, drums behind. Clips: Display, Idle." },
  { id: 'v101_f22raptor_multi', name: 'F-22 Raptor (Tripo multi-view)', src: 'v101_f22raptor_multi.js', key: 'V101_F22RAPTOR_MULTI_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "F-22 Raptor (Tripo multi-view) (jets), generated with Tripo H3.5 from the multi-view (front, back, left, right) (project 63fc5f8e-a51e-4a77-941f-17d68ea5c52b), then decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline: 2K texture atlas with height (parallax), normal and emissive maps and material ID slots; notes in v101_f22raptor_multi.materials.json. Made to compare the multi-view and single-image Tripo methods. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 9 bones. Clips: Idle, Control Check, Take Off, Cruise, Barrel Roll, Display. 47,645 triangles, lighter copies for distance." },
  { id: 'v102_f22raptor_single', name: 'F-22 Raptor (Tripo single-image)', src: 'v102_f22raptor_single.js', key: 'V102_F22RAPTOR_SINGLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "F-22 Raptor (Tripo single-image) (jets), generated with Tripo H3.5 from the single hero image (project a5eaf2ae-87dc-4e0a-a738-00baddf67e36), then decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline: 2K texture atlas with height (parallax), normal and emissive maps and material ID slots; notes in v102_f22raptor_single.materials.json. Made to compare the multi-view and single-image Tripo methods. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 9 bones. Clips: Idle, Control Check, Take Off, Cruise, Barrel Roll, Display. 48,218 triangles, lighter copies for distance." },
  { id: 'v103_f35a_multi', name: 'F-35A Lightning II (Tripo multi-view)', src: 'v103_f35a_multi.js', key: 'V103_F35A_MULTI_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "F-35A Lightning II (Tripo multi-view) (jets), generated with Tripo H3.5 from the multi-view (front, back, left, right) (project acf794f1-4184-4c7c-a08d-5607499b0a2b), then decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline: 2K texture atlas with height (parallax), normal and emissive maps and material ID slots; notes in v103_f35a_multi.materials.json. Made to compare the multi-view and single-image Tripo methods. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 9 bones. Clips: Idle, Control Check, Take Off, Cruise, Barrel Roll, Display. 48,382 triangles, lighter copies for distance." },
  { id: 'v104_f35a_single', name: 'F-35A Lightning II (Tripo single-image)', src: 'v104_f35a_single.js', key: 'V104_F35A_SINGLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "F-35A Lightning II (Tripo single-image) (jets), generated with Tripo H3.5 from the single hero image (project ed5b1b2b-50f1-4f71-9959-0ca88e6c263a), then decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline: 2K texture atlas with height (parallax), normal and emissive maps and material ID slots; notes in v104_f35a_single.materials.json. Made to compare the multi-view and single-image Tripo methods. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 9 bones. Clips: Idle, Control Check, Take Off, Cruise, Barrel Roll, Display. 43,620 triangles, lighter copies for distance." },
  { id: 'v105_apache_multi', name: 'AH-64E Apache (Tripo multi-view)', src: 'v105_apache_multi.js', key: 'V105_APACHE_MULTI_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "AH-64E Apache (Tripo multi-view) (helicopters), generated with Tripo H3.5 from the multi-view (front, back, left, right) (project dfb9d0b9-a8fe-4649-b938-8cdbb1923cbb), then decimated in Blender from about 5 million to 100,715 triangles and processed with the pbr.py pipeline: 2K texture atlas with height (parallax), normal and emissive maps and material ID slots; notes in v105_apache_multi.materials.json. Made to compare the multi-view and single-image Tripo methods. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 4 bones. The canopy is real glass in a modelled frame with two doors (Cockpit Doors); under it sits a two-seat cockpit by the VIG system with lit displays, sticks, pedals and side consoles. Clips: Idle, Start Up, Hover, Fly, Take Off and Land, Display, Cockpit Doors. 100,715 triangles, lighter copies for distance." },
  { id: 'v106_apache_single', name: 'AH-64E Apache (Tripo single-image)', src: 'v106_apache_single.js', key: 'V106_APACHE_SINGLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "AH-64E Apache (Tripo single-image) (helicopters), generated with Tripo H3.5 from the single hero image (project efb4b8d4-f9c7-4ef6-bb53-fc4527498f36), then decimated in Blender from about 5 million to 97,595 triangles and processed with the pbr.py pipeline: 2K texture atlas with height (parallax), normal and emissive maps and material ID slots; notes in v106_apache_single.materials.json. Made to compare the multi-view and single-image Tripo methods. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 4 bones. The canopy is real glass in a modelled frame with two doors (Cockpit Doors); under it sits a two-seat cockpit by the VIG system with lit displays, sticks, pedals and side consoles. Clips: Idle, Start Up, Hover, Fly, Take Off and Land, Display, Cockpit Doors. 97,595 triangles, lighter copies for distance." },
  { id: 'v107_abrams_multi', name: 'M1A1 Abrams (Tripo multi-view)', src: 'v107_abrams_multi.js', key: 'V107_ABRAMS_MULTI_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "M1A1 Abrams (Tripo multi-view) (tanks), generated with Tripo H3.5 from the multi-view (front, back, left, right) (project 3c9f186d-44ad-4660-bbc5-e9654f4d01ad), then decimated in Blender from about 5 million to 115,546 triangles and processed with the pbr.py pipeline: 2K texture atlas with height (parallax), normal and emissive maps and material ID slots; notes in v107_abrams_multi.materials.json. Made to compare the multi-view and single-image Tripo methods. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 22 bones. Crew compartment by the VIG system, built to the space inside this hull: driver's seat with levers and pedals, a turret basket that turns with the turret, seats for the crew, gun breech, ammunition rack, radios and periscopes. Crew Compartment lifts the turret and opens the hull roof to show it. Clips: Idle, Drive, Aim and Fire, Turret Sweep, Brake, Display, Crew Compartment. 115,546 triangles, lighter copies for distance." },
  { id: 'v108_abrams_single', name: 'M1A1 Abrams (Tripo single-image)', src: 'v108_abrams_single.js', key: 'V108_ABRAMS_SINGLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "M1A1 Abrams (Tripo single-image) (tanks), generated with Tripo H3.5 from the single hero image (project aa1e0316-7a8a-4fac-94b3-83996a0ab484), then decimated in Blender from about 5 million to 113,056 triangles and processed with the pbr.py pipeline: 2K texture atlas with height (parallax), normal and emissive maps and material ID slots; notes in v108_abrams_single.materials.json. Made to compare the multi-view and single-image Tripo methods. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 20 bones. Crew compartment by the VIG system, built to the space inside this hull: driver's seat with levers and pedals, a turret basket that turns with the turret, seats for the crew, gun breech, ammunition rack, radios and periscopes. Crew Compartment lifts the turret and opens the hull roof to show it. Clips: Idle, Drive, Aim and Fire, Turret Sweep, Brake, Display, Crew Compartment. 113,056 triangles, lighter copies for distance." },
  { id: 'v109_f22_remodel', name: 'F-22 Raptor (remodel)', src: 'v109_f22_remodel.js', key: 'V109_F22_REMODEL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "F-22 Raptor, remodelled from scratch with our two earlier versions as templates (src/jets): the hull was measured off the template every centimetre, then laid new with true cut lines, so every door, flap and the canopy is a part of its own. 18.9 m long. Radar-grey satin paint with real reflections, worn panel lines and light edge tape from one 4K skin; gold-tinted clear glass over a furnished cockpit with pilot, lit screens and head-up glass. Two belly bays and two side bays hold display missiles on racks; the gear folds behind its own doors; the wing-root gun has a door and turning barrels; two flat nozzles vector. Rigged with 36 bones. Clips: Idle, Control Check, Canopy, Landing Gear, Weapons Bay, Fire Gun, Take Off, Cruise, Barrel Roll, Display. No markings, no glow on the gun flash. 37,261 triangles, lighter copies for distance." },
  { id: 'v110_f35_remodel', name: 'F-35A Lightning II (remodel)', src: 'v110_f35_remodel.js', key: 'V110_F35_REMODEL_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "F-35A Lightning II, remodelled from scratch with our two earlier versions as templates (src/jets): the hull was measured off the template every centimetre, then laid new with true cut lines, so every door, flap and the canopy is a part of its own. 15.3 m long. Dark satin paint with real reflections and the broad light tape bands from one 4K skin; smoked clear glass with an inner bow over a furnished cockpit with pilot and one wide lit screen. Two bays with saw-tooth doors hold display stores; the gear folds behind its own doors; the gun over the left intake has a door and turning barrels; one round toothed nozzle. Rigged with 31 bones. Clips: Idle, Control Check, Canopy, Landing Gear, Weapons Bay, Fire Gun, Take Off, Cruise, Barrel Roll, Display. No markings, no glow on the gun flash. 41,467 triangles, lighter copies for distance." },
  { id: 'tl001_wingedmech_dark', fxColor: [0.2, 0.85, 1], name: 'Winged Mech (dark)', src: 'tl001_wingedmech_dark.js', key: 'TL001_WINGEDMECH_DARK_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Winged Mech (dark): a dark gray, white and red winged bipedal mech from the Tripo library, generated with Tripo H3.5 (project 67c8f783-6f50-4928-aeb5-9b3f7705105c), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl001_wingedmech_dark.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 69 bones: each wing has a shoulder and 6 feathers on joints of their own, so it folds, fans out, sweeps back and beats. Rests in a T-pose; the sculpted stance is the clip Style Pose. Carries the library's Plasma Rifle and an energy sword. Hands with fourteen joints each that close round any hilt, toe and collarbone joints. Clips: Idle, Walk, Walk Back, Run, Side Step, Turn Left, Turn Right, Look Around, Take Off, Hover, Fly, Barrel Roll, Swoop, Air Strike, Land, Wing Check, Draw Sword, Sword Ready, Quick Combo, Rush Combo, Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword, Fists Ready, Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw, Fire Rifle, Full Burst, Strike, Guard, Evade, Hit, Jump, Stalk, Kneel, Shut Down, Power Up, Boost, Victory, Nod, Salsa, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). 83,175 triangles, lighter copies for distance." },
  { id: "t01_testbot", name: "Test Bot (pipeline test)", src: "t01_testbot.js", key: "T01_TESTBOT_GLB_DEFLATE_B64", deflate: true, env: "studio", headZ: 0, lift: 0, view: '34',
    about: "Test Bot: a white and orange humanoid robot on a ten-bone rigid skeleton, sculpted from the Tripo pipeline's test robot: jointed hands and feet, a visor, an open waist, chest and back detail. Rests in a T-pose; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, Robot Walk, Strut, Run, Crouch Walk, Jump, Evade, Victory, Nod, Samba, Wave, Look Around, Bow, Dance Step, Boot Up, Joint Test, Style Pose. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Robot Walk and Strut are from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body." },
  { id: 'tl002_hornedmech_white', name: 'Horned Mech (white)', src: 'tl002_hornedmech_white.js', key: 'TL002_HORNEDMECH_WHITE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Horned Mech (white): a white bipedal mech with horned armor from the Tripo library, generated with Tripo H3.5 (project 77f53fb5-fbc2-465a-98a5-b06f7660fd51), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl002_hornedmech_white.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 55 bones. Rests in a T-pose; the sculpted stance is the clip Style Pose. Carries the library's double-barrel Sci-Fi Rifle and a sword. Hands with fourteen joints each that close round any hilt, toe and collarbone joints. Clips: Idle, Walk, Walk Back, Run, Side Step, Turn Left, Turn Right, Look Around, Air Strike, Draw Sword, Sword Ready, Quick Combo, Rush Combo, Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword, Fists Ready, Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw, Fire Rifle, Full Burst, Strike, Guard, Evade, Hit, Jump, Stalk, Kneel, Shut Down, Power Up, Boost, Victory, Nod, Glide, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). 82,166 triangles, lighter copies for distance." },
  { id: 'tl003_wingedmech_black', fxColor: [0.35, 0.65, 1], name: 'Winged Mech (black)', src: 'tl003_wingedmech_black.js', key: 'TL003_WINGEDMECH_BLACK_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Winged Mech (black): a black bipedal mech with multiple wings from the Tripo library, generated with Tripo H3.5 (project 6e8f7fc2-87e3-43a7-a373-d100bf133ef4), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl003_wingedmech_black.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 40 bones: each wing has a shoulder and 5 feathers on joints of their own, so it folds, fans out, sweeps back and beats. Rests in a T-pose; the sculpted stance is the clip Style Pose. Armed with the two long guns on its arms, each with an energy blade. Clips: Idle, Walk, Walk Back, Run, Side Step, Turn Left, Turn Right, Look Around, Take Off, Hover, Fly, Barrel Roll, Swoop, Air Strike, Land, Wing Check, Draw Sword, Sword Ready, Quick Combo, Rush Combo, Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword, Front Kick, Roundhouse Kick, Leg Sweep, Twin Guns, Full Burst, Strike, Guard, Evade, Hit, Jump, Stalk, Kneel, Shut Down, Power Up, Boost, Victory, Nod, Samba, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). 82,063 triangles, lighter copies for distance." },
  { id: 'tl004_gundam_style_mech', name: 'Gundam-Style Mech', src: 'tl004_gundam_style_mech.js', key: 'TL004_GUNDAM_STYLE_MECH_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Gundam-Style Mech: a white, blue and red Gundam-style bipedal mech from the Tripo library, generated with Tripo H3.5 (project ad967cab-db48-419d-8075-26d9c27c5164), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl004_gundam_style_mech.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 55 bones. Rests in a T-pose; the sculpted stance is the clip Style Pose. Carries the library's gray and gold Sci-Fi Rifle and a sword. Hands with fourteen joints each that close round any hilt, toe and collarbone joints. Clips: Idle, Walk, Walk Back, Run, Side Step, Turn Left, Turn Right, Look Around, Air Strike, Draw Sword, Sword Ready, Quick Combo, Rush Combo, Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword, Fists Ready, Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw, Fire Rifle, Full Burst, Strike, Guard, Evade, Hit, Jump, Stalk, Kneel, Shut Down, Power Up, Boost, Victory, Nod, Hip-Hop, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). 79,859 triangles, lighter copies for distance." },
  { id: 'tl005_mech_purple_white', name: 'Mech (purple and white)', src: 'tl005_mech_purple_white.js', key: 'TL005_MECH_PURPLE_WHITE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Mech (purple and white): a purple and white bipedal mech from the Tripo library, generated with Tripo H3.5 (project 774bb01d-7922-4133-a358-a8d2315e79ad), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl005_mech_purple_white.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 55 bones. Rests in a T-pose; the sculpted stance is the clip Style Pose. Carries the library's Railspear and a sword. Hands with fourteen joints each that close round any hilt, toe and collarbone joints. Clips: Idle, Walk, Walk Back, Run, Side Step, Turn Left, Turn Right, Look Around, Air Strike, Draw Sword, Sword Ready, Quick Combo, Rush Combo, Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword, Fists Ready, Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw, Fire Rifle, Full Burst, Strike, Guard, Evade, Hit, Jump, Stalk, Kneel, Shut Down, Power Up, Boost, Victory, Nod, Wave Dance, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). 74,009 triangles, lighter copies for distance." },
  { id: 'tl006_wingedmech_black_orange', fxColor: [1, 0.55, 0.15], name: 'Winged Mech (black and orange)', src: 'tl006_wingedmech_black_orange.js', key: 'TL006_WINGEDMECH_BLACK_ORANGE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Winged Mech (black and orange): a black and orange winged bipedal mech from the Tripo library, generated with Tripo H3.5 (project d9ee95f3-506e-4979-bbb1-a379e5cd21b0), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl006_wingedmech_black_orange.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 74 bones: each wing has a shoulder and 6 feathers on joints of their own, so it folds, fans out, sweeps back and beats. Rests in a T-pose; the sculpted stance is the clip Style Pose. Armed with the gun on its left arm, two shoulder cannons that hinge forward and a sword. Hands with fourteen joints each that close round any hilt, toe and collarbone joints. Clips: Idle, Walk, Walk Back, Run, Side Step, Turn Left, Turn Right, Look Around, Take Off, Hover, Fly, Barrel Roll, Swoop, Air Strike, Land, Wing Check, Draw Sword, Sword Ready, Quick Combo, Rush Combo, Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword, Fists Ready, Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw, Arm Gun, Full Burst, Strike, Guard, Evade, Hit, Jump, Stalk, Kneel, Shut Down, Power Up, Boost, Victory, Nod, House Dance, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). 79,691 triangles, lighter copies for distance." },
  { id: 'tl007_wingedmech_white_gray', fxColor: [0.3, 1, 0.45], name: 'Winged Mech (white and gray)', src: 'tl007_wingedmech_white_gray.js', key: 'TL007_WINGEDMECH_WHITE_GRAY_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Winged Mech (white and gray): a white and dark gray winged bipedal mech from the Tripo library, generated with Tripo H3.5 (project 49173c99-0816-4829-ac9e-943f5a5f75b1), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl007_wingedmech_white_gray.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 81 bones: each wing has a shoulder and 9 feathers on joints of their own, so it folds, fans out, sweeps back and beats. Rests in a T-pose; the sculpted stance is the clip Style Pose. Carries the library's long Sci-Fi Rifle, two shoulder cannons that hinge forward and a sword. Hands with fourteen joints each that close round any hilt, toe and collarbone joints. Clips: Idle, Walk, Walk Back, Run, Side Step, Turn Left, Turn Right, Look Around, Take Off, Hover, Fly, Barrel Roll, Swoop, Air Strike, Land, Wing Check, Draw Sword, Sword Ready, Quick Combo, Rush Combo, Spin Combo, Dash Slash, Launcher Slam, Thrust Flurry, Parry Counter, Finisher, Sheathe Sword, Fists Ready, Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw, Fire Rifle, Full Burst, Strike, Guard, Evade, Hit, Jump, Stalk, Kneel, Shut Down, Power Up, Boost, Victory, Nod, Belly Dance, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). 77,783 triangles, lighter copies for distance." },
  { id: 'tl008_quadruped_white', name: 'Robotic Quadruped (white)', src: 'tl008_quadruped_white.js', key: 'TL008_QUADRUPED_WHITE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Robotic Quadruped (white): a white robotic quadruped with patterned markings from the Tripo library, generated with Tripo H3.5 (project 386d2353-1bcf-4286-8a4b-ea46cc87abe2), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl008_quadruped_white.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 22 bones. Rests standing square; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, Trot, Run, Stalk, Sniff, Shake Off, Roar, Bite, Swipe, Pounce, Sit, Style Pose, Display. Gaits worked out from footfalls and weight, paws planted on the ground (src/motion/beast.py). 76,489 triangles, lighter copies for distance." },
  { id: 'tl009_robotic_wolf_white_gold', name: 'Robotic Wolf (white and gold)', src: 'tl009_robotic_wolf_white_gold.js', key: 'TL009_ROBOTIC_WOLF_WHITE_GOLD_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Robotic Wolf (white and gold): white and gold robotic wolf, generated with Tripo H3.5 (project 8006259c-3acf-44de-9530-2f03225a9308), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl009_robotic_wolf_white_gold.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 22 bones. Rests standing square; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, Trot, Run, Stalk, Sniff, Shake Off, Roar, Howl, Bite, Swipe, Pounce, Sit, Fire, Style Pose, Display. Gaits worked out from footfalls and weight, paws planted on the ground (src/motion/beast.py). 74,050 triangles, lighter copies for distance." },
  { id: 'tl010_robotic_beast_blue', name: 'Robotic Beast (blue)', src: 'tl010_robotic_beast_blue.js', key: 'TL010_ROBOTIC_BEAST_BLUE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Robotic Beast (blue): blue quadruped robotic beast, generated with Tripo H3.5 (project c2ad65af-c547-442d-a273-10d1e3dd91d5), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl010_robotic_beast_blue.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 25 bones. Rests standing square; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, Trot, Run, Stalk, Sniff, Shake Off, Roar, Bite, Swipe, Pounce, Sit, Style Pose, Display. Gaits worked out from footfalls and weight, paws planted on the ground (src/motion/beast.py). 72,288 triangles, lighter copies for distance." },
  { id: 'tl011_robotic_lion_olive', name: 'Robotic Lion (olive green)', src: 'tl011_robotic_lion_olive.js', key: 'TL011_ROBOTIC_LION_OLIVE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Robotic Lion (olive green): olive green robotic lion with mounted guns, generated with Tripo H3.5 (project 94da8372-c852-4b0f-b1e8-edcde4b9dad5), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl011_robotic_lion_olive.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 24 bones. Rests standing square; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, Trot, Run, Stalk, Sniff, Shake Off, Roar, Bite, Swipe, Pounce, Sit, Fire, Style Pose, Display. Gaits worked out from footfalls and weight, paws planted on the ground (src/motion/beast.py). 79,773 triangles, lighter copies for distance." },
  { id: 'tl012_robotic_wolf_brown', name: 'Robotic Wolf (brown)', src: 'tl012_robotic_wolf_brown.js', key: 'TL012_ROBOTIC_WOLF_BROWN_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Robotic Wolf (brown): brown robotic wolf, generated with Tripo H3.5 (project 444a5b48-d422-43bb-a923-f5f2bd68af93), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl012_robotic_wolf_brown.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 22 bones. Rests standing square; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, Trot, Run, Stalk, Sniff, Shake Off, Roar, Howl, Bite, Swipe, Pounce, Sit, Fire, Style Pose, Display. Gaits worked out from footfalls and weight, paws planted on the ground (src/motion/beast.py). 80,947 triangles, lighter copies for distance." },
  { id: 'tl013_robotic_wolf_white_gray', name: 'Robotic Wolf (white and gray)', src: 'tl013_robotic_wolf_white_gray.js', key: 'TL013_ROBOTIC_WOLF_WHITE_GRAY_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Robotic Wolf (white and gray): white and gray four-legged robotic wolf with a long gun, generated with Tripo H3.5 (project f225fc98-ea6d-4096-8b48-bd49eb3bc74e), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl013_robotic_wolf_white_gray.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 23 bones. Rests standing square; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, Trot, Run, Stalk, Sniff, Shake Off, Roar, Howl, Bite, Swipe, Pounce, Sit, Fire, Style Pose, Display. Gaits worked out from footfalls and weight, paws planted on the ground (src/motion/beast.py). 82,732 triangles, lighter copies for distance." },
  { id: 'tl014_scifi_rifle_long_gray', name: 'Sci-Fi Rifle (long gray)', src: 'tl014_scifi_rifle_long_gray.js', key: 'TL014_SCIFI_RIFLE_LONG_GRAY_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Sci-Fi Rifle (long gray): long gray sci-fi rifle, generated with Tripo H3.5 (project ef005d29-cd02-46ef-80d6-7927908c87fd), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl014_scifi_rifle_long_gray.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 5 bones. Clips: Idle, Fire, Reload, Inspect, Display. 60,414 triangles, lighter copies for distance." },
  { id: 'tl015_scifi_rifle_gray_gold', name: 'Sci-Fi Rifle (gray and gold)', src: 'tl015_scifi_rifle_gray_gold.js', key: 'TL015_SCIFI_RIFLE_GRAY_GOLD_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Sci-Fi Rifle (gray and gold): gray and gold sci-fi rifle, generated with Tripo H3.5 (project caebba7b-c2cc-4597-8480-bf9e00b0328f), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl015_scifi_rifle_gray_gold.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 5 bones. Clips: Idle, Fire, Reload, Inspect, Display. 55,780 triangles, lighter copies for distance." },
  { id: 'tl016_scifi_rifle_double_barrel', name: 'Sci-Fi Rifle (double barrel, white and gold)', src: 'tl016_scifi_rifle_double_barrel.js', key: 'TL016_SCIFI_RIFLE_DOUBLE_BARREL_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Sci-Fi Rifle (double barrel, white and gold): double-barreled white and gold sci-fi rifle with green scope, generated with Tripo H3.5 (project 3f3dfc7e-dfa8-40e8-82c1-4a1df5c3be1c), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl016_scifi_rifle_double_barrel.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 5 bones. Clips: Idle, Fire, Reload, Inspect, Display. 53,036 triangles, lighter copies for distance." },
  { id: 'tl017_motorcycle_black_cyan', name: 'Futuristic Motorcycle (black, cyan glow)', src: 'tl017_motorcycle_black_cyan.js', key: 'TL017_MOTORCYCLE_BLACK_CYAN_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Futuristic Motorcycle (black, cyan glow): black futuristic motorcycle with glowing cyan accents, generated with Tripo H3.5 (project 890c6128-a810-4309-a2bb-38afcfd41531), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl017_motorcycle_black_cyan.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 6 bones. Hubless wheels rebuilt with the Wheel Gen System (Opus): 370/25 R17 tyres with a real V tread and a broken light ring, turning round a fixed inner race in Ride, Lean Turn and Launch. Clips: Idle, Ride, Lean Turn, Launch, Display. 52,556 triangles, lighter copies for distance." },
  { id: 'tl018_celestial_wolf_purple', name: 'Celestial Wolf (purple and white)', src: 'tl018_celestial_wolf_purple.js', key: 'TL018_CELESTIAL_WOLF_PURPLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Celestial Wolf (purple and white): purple and white furry celestial wolf, generated with Tripo H3.5 (project 46fd2817-0fd4-4758-9fee-712c315be21f), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl018_celestial_wolf_purple.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 18 bones. Rests in a T-pose. Clips: Idle, Drift, Howl, Spin, Display. 80,414 triangles, lighter copies for distance." },
  { id: 'tl019_werewolf_gray', name: 'Werewolf (dark gray)', src: 'tl019_werewolf_gray.js', key: 'TL019_WEREWOLF_GRAY_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Werewolf (dark gray): dark gray muscular werewolf, generated with Tripo H3.5 (project 1b217609-1462-437b-82fc-8513db2fccf6), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl019_werewolf_gray.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 52 bones. Rests in a T-pose; the sculpted stance is the clip Style Pose. Clips: Walk, Run, Prowl, Leap, Dodge, Sprint Start, Hard Stop, Cut and Return, Turn Around, Take a Knee, Hurdle, Roll, Get Up, Front, Idle, Howl, Swipe, Snarl, Style Pose, Display. 86,722 triangles, lighter copies for distance." },
  { id: 'tl020_werewolf_black_spiked', name: 'Werewolf Creature (black, spiked)', src: 'tl020_werewolf_black_spiked.js', key: 'TL020_WEREWOLF_BLACK_SPIKED_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Werewolf Creature (black, spiked): black spiked werewolf creature, generated with Tripo H3.5 (project 2ddb2bb5-0e67-4bb9-82a2-c6373ef5dafd), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl020_werewolf_black_spiked.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 42 bones. Rests standing square; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, Trot, Run, Stalk, Sniff, Shake Off, Roar, Howl, Bite, Swipe, Pounce, Sit, Style Pose, Display. Gaits worked out from footfalls and weight, paws planted on the ground (src/motion/beast.py). 88,378 triangles, lighter copies for distance." },
  { id: 'tl021_assault_rifle_black', name: 'Assault Rifle (black)', src: 'tl021_assault_rifle_black.js', key: 'TL021_ASSAULT_RIFLE_BLACK_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Assault Rifle (black): black assault rifle, generated with Tripo H3.5 (project 95abe261-1938-48d3-9c6d-6b0e53f71f9b), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl021_assault_rifle_black.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 5 bones. Clips: Idle, Fire, Reload, Inspect, Display. 38,423 triangles, lighter copies for distance." },
  { id: 'tl022_smg_black_blue', name: 'Submachine Gun (black and blue)', src: 'tl022_smg_black_blue.js', key: 'TL022_SMG_BLACK_BLUE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Submachine Gun (black and blue): black and blue submachine gun, generated with Tripo H3.5 (project b1087e1e-cf8d-44d3-81dd-cd17cd8632a9), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl022_smg_black_blue.materials.json. Repaired (src/tripo/repair.py): clean panels and edges, one skin with real paint, metal, glass, rubber and light. Rigged with 5 bones. Clips: Idle, Fire, Reload, Inspect, Display. 38,437 triangles, lighter copies for distance." },
  { id: 'tl023_assault_rifle_black_ak', name: 'Assault Rifle (black, curved magazine)', src: 'tl023_assault_rifle_black_ak.js', key: 'TL023_ASSAULT_RIFLE_BLACK_AK_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Assault Rifle (black, curved magazine): black assault rifle, generated with Tripo H3.5 (project e6b409b7-7496-49c8-8247-be8cb47aa403), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl023_assault_rifle_black_ak.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, phosphate gun finish, no glow, fine surface grain from the shared tiles. Rigged with 5 bones. Clips: Idle, Fire, Reload, Inspect, Display. 45,960 triangles, lighter copies for distance." },
  { id: 'tl024_handgun_black', name: 'Handgun (matte black)', src: 'tl024_handgun_black.js', key: 'TL024_HANDGUN_BLACK_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Handgun (matte black): matte black handgun, generated with Tripo H3.5 (project ad8c50ac-176a-45c0-94d2-8f9216b29537), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl024_handgun_black.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, phosphate gun finish, no glow, fine surface grain from the shared tiles. The slide is a part of its own and racks. Rigged with 5 bones. Clips: Idle, Fire, Rack Slide, Inspect, Display. 40,244 triangles, lighter copies for distance." },
  { id: 'tl025_angel_statue_marble', name: 'Angel Statue (white marble)', src: 'tl025_angel_statue_marble.js', key: 'TL025_ANGEL_STATUE_MARBLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Angel Statue (white marble): white marble angel statue, generated with Tripo H3.5 (project d9eb0ac8-38a4-4763-ac30-9effceac9f40), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl025_angel_statue_marble.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, laid with the Material Manager's veined, softly polished marble, fine surface grain from the shared tiles. A statue: Display clip only. 76,300 triangles, lighter copies for distance." },
  { id: 'tl026_thinker_statue_marble', name: 'Thinker Statue (white marble)', src: 'tl026_thinker_statue_marble.js', key: 'TL026_THINKER_STATUE_MARBLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Thinker Statue (white marble): white marble thinker statue, generated with Tripo H3.5 (project dfec3641-7624-48c7-9986-dc5f29642929), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl026_thinker_statue_marble.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, laid with the Material Manager's veined, softly polished marble, fine surface grain from the shared tiles. A statue: Display clip only. 66,988 triangles, lighter copies for distance." },
  { id: 'tl027_classical_bust_marble', name: 'Classical Bust (white marble)', src: 'tl027_classical_bust_marble.js', key: 'TL027_CLASSICAL_BUST_MARBLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Classical Bust (white marble): white marble classical bust, generated with Tripo H3.5 (project 0db26cbb-5c8e-4a47-a0ca-110cfe81c7d1), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl027_classical_bust_marble.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, laid with the Material Manager's veined, softly polished marble, fine surface grain from the shared tiles. A statue: Display clip only. 64,474 triangles, lighter copies for distance." },
  { id: 'tl028_roman_emperor_statue_marble', name: 'Roman Emperor Statue (white marble)', src: 'tl028_roman_emperor_statue_marble.js', key: 'TL028_ROMAN_EMPEROR_STATUE_MARBLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Roman Emperor Statue (white marble): white marble Roman emperor statue, generated with Tripo H3.5 (project 953a34e9-f462-4854-a338-3f5a43006f0a), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl028_roman_emperor_statue_marble.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, laid with the Material Manager's veined, softly polished marble, fine surface grain from the shared tiles. A statue: Display clip only. 76,340 triangles, lighter copies for distance." },
  { id: 'tl029_seated_lady_statue_marble', name: 'Seated Lady Statue (white marble)', src: 'tl029_seated_lady_statue_marble.js', key: 'TL029_SEATED_LADY_STATUE_MARBLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Seated Lady Statue (white marble): white marble seated classical lady statue, generated with Tripo H3.5 (project 4f6e1fb1-569c-41e6-b292-fb09cead94f3), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl029_seated_lady_statue_marble.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, laid with the Material Manager's veined, softly polished marble, fine surface grain from the shared tiles. A statue: Display clip only. 73,144 triangles, lighter copies for distance." },
  { id: 'tl030_zombie_gray_suit', name: 'Zombie (gray suit)', src: 'tl030_zombie_gray_suit.js', key: 'TL030_ZOMBIE_GRAY_SUIT_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Zombie (gray suit): zombie man in gray suit, generated with Tripo H3.5 (project ca8177a9-76a2-432a-a305-cf8de31daf1a), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl030_zombie_gray_suit.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, cloth weave, skin and wet wounds as separate finishes, fine surface grain from the shared tiles. The feet, a melted lump in the scan, are new boots taken from the T-pose zombie. Rigged with 51 bones. Clips: Idle, Shamble, Hungry Run, Prowl, Dead Dance, Stumble, Stagger Back, Get Up, Front, Get Up, Back, Lunge, Scream, Collapse, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Its walk in character is from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body. 86,604 triangles, lighter copies for distance." },
  { id: 'tl031_zombie_blue_carrying', name: 'Zombie (blue, carrying a figure)', src: 'tl031_zombie_blue_carrying.js', key: 'TL031_ZOMBIE_BLUE_CARRYING_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Zombie (blue, carrying a figure): blue-clad zombie carrying another figure, generated with Tripo H3.5 (project 89a1b436-629c-4553-a578-95bf826f12d4), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl031_zombie_blue_carrying.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, cloth weave, skin and wet wounds as separate finishes, fine surface grain from the shared tiles. Rigged with 51 bones. Rests in a T-pose; the sculpted stance is the clip Style Pose. Clips: Idle, Shamble, Hungry Run, Prowl, Dead Dance, Stumble, Stagger Back, Get Up, Front, Get Up, Back, Lunge, Scream, Collapse, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Its walk in character is from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body. 86,468 triangles, lighter copies for distance." },
  { id: 'tl032_zombie_exposed_torso', name: 'Zombie (exposed torso)', src: 'tl032_zombie_exposed_torso.js', key: 'TL032_ZOMBIE_EXPOSED_TORSO_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Zombie (exposed torso): zombie man with exposed torso, generated with Tripo H3.5 (project df1571da-a80a-4930-af79-6f8f7cbbc6e3), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl032_zombie_exposed_torso.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, cloth weave, skin and wet wounds as separate finishes, fine surface grain from the shared tiles. Rigged with 51 bones. Rests in a T-pose; the sculpted stance is the clip Style Pose. Clips: Idle, Shamble, Hungry Run, Prowl, Dead Dance, Stumble, Stagger Back, Get Up, Front, Get Up, Back, Lunge, Scream, Collapse, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Its walk in character is from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body. 80,660 triangles, lighter copies for distance." },
  { id: 'tl033_zombie_hoodie', name: 'Zombie (pale, hoodie)', src: 'tl033_zombie_hoodie.js', key: 'TL033_ZOMBIE_HOODIE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Zombie (pale, hoodie): pale zombie wearing hoodie, generated with Tripo H3.5 (project 57bcb904-d950-4d88-9789-16578a6a8c63), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl033_zombie_hoodie.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, cloth weave, skin and wet wounds as separate finishes, fine surface grain from the shared tiles. The feet, a melted lump in the scan, are new boots taken from the T-pose zombie. Rigged with 51 bones. Clips: Idle, Shamble, Hungry Run, Prowl, Dead Dance, Stumble, Stagger Back, Get Up, Front, Get Up, Back, Lunge, Scream, Collapse, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Its walk in character is from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body. 102,446 triangles, lighter copies for distance." },
  { id: 'tl034_spaceship_gray_winged', name: 'Spaceship (gray, winged)', src: 'tl034_spaceship_gray_winged.js', key: 'TL034_SPACESHIP_GRAY_WINGED_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [1, 0.3, 0.2],
    about: "Spaceship (gray, winged): gray winged spaceship, generated with Tripo H3.5 (project 8f97cfa4-41bd-49f9-bfa4-3ff7758ffa90), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl034_spaceship_gray_winged.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 6 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 47,363 triangles, lighter copies for distance." },
  { id: 'tl035_spaceship_dark_gray_multifin', name: 'Spaceship (dark gray, multi-finned)', src: 'tl035_spaceship_dark_gray_multifin.js', key: 'TL035_SPACESHIP_DARK_GRAY_MULTIFIN_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.45, 0.7, 1],
    about: "Spaceship (dark gray, multi-finned): dark gray multi-finned sci-fi spaceship, generated with Tripo H3.5 (project 10b65a19-8d4a-4ae5-9dd4-17cfcb17822f), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl035_spaceship_dark_gray_multifin.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 6 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 64,543 triangles, lighter copies for distance." },
  { id: 'tl036_spaceship_blue_gray_orange', name: 'Spaceship (blue-gray, orange engines)', src: 'tl036_spaceship_blue_gray_orange.js', key: 'TL036_SPACESHIP_BLUE_GRAY_ORANGE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [1, 0.62, 0.25],
    about: "Spaceship (blue-gray, orange engines): blue-gray spaceship with orange engines, generated with Tripo H3.5 (project 5bfad280-208d-444c-b64a-0b544cf5f3b9), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl036_spaceship_blue_gray_orange.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 3 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 48,483 triangles, lighter copies for distance." },
  { id: 'tl037_spaceship_dark_gray_flat', name: 'Spaceship (dark gray, flat)', src: 'tl037_spaceship_dark_gray_flat.js', key: 'TL037_SPACESHIP_DARK_GRAY_FLAT_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.45, 0.7, 1],
    about: "Spaceship (dark gray, flat): dark gray flat spaceship, generated with Tripo H3.5 (project 13c62d9c-8213-49e4-860b-fbd5c3ab2ccd), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl037_spaceship_dark_gray_flat.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 3 bones. Clips: Idle, Cruise, Evade, Boost, Take Off, Fire, Display. Engine flames follow the clip. 46,402 triangles, lighter copies for distance." },
  { id: 'tl038_spaceship_red_black', name: 'Spaceship (red and black)', src: 'tl038_spaceship_red_black.js', key: 'TL038_SPACESHIP_RED_BLACK_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [1, 0.3, 0.2],
    about: "Spaceship (red and black): red and black futuristic spaceship, generated with Tripo H3.5 (project 34161d8a-dc71-45f8-8931-be91de2bab8b), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl038_spaceship_red_black.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 6 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 43,268 triangles, lighter copies for distance." },
  { id: 'tl039_spaceship_bronze_blue_slender', name: 'Spaceship (bronze and blue, slender)', src: 'tl039_spaceship_bronze_blue_slender.js', key: 'TL039_SPACESHIP_BRONZE_BLUE_SLENDER_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.45, 0.7, 1],
    about: "Spaceship (bronze and blue, slender): bronze and blue slender sci-fi spaceship, generated with Tripo H3.5 (project 158b72a8-3bc7-4f17-8847-59fc625e7bcf), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl039_spaceship_bronze_blue_slender.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 8 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 60,570 triangles, lighter copies for distance." },
  { id: 'tl040_spaceship_black_cyan', name: 'Spaceship (black and cyan)', src: 'tl040_spaceship_black_cyan.js', key: 'TL040_SPACESHIP_BLACK_CYAN_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.3, 0.95, 1],
    about: "Spaceship (black and cyan): black and cyan sci-fi spaceship, generated with Tripo H3.5 (project 61030fbc-d5f7-4964-8d05-4556e530a7d1), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl040_spaceship_black_cyan.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 8 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 60,090 triangles, lighter copies for distance." },
  { id: 'tl041_spaceship_black_batwing', name: 'Spaceship (black, bat-wing)', src: 'tl041_spaceship_black_batwing.js', key: 'TL041_SPACESHIP_BLACK_BATWING_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.45, 0.7, 1],
    about: "Spaceship (black, bat-wing): black bat-wing spaceship, generated with Tripo H3.5 (project fbccbded-1dfd-4793-bc2e-dd60cf40918b), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl041_spaceship_black_batwing.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 6 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 50,445 triangles, lighter copies for distance." },
  { id: 'tl042_spaceship_large_white', name: 'Spaceship (large white)', src: 'tl042_spaceship_large_white.js', key: 'TL042_SPACESHIP_LARGE_WHITE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Spaceship (large white): large white spaceship, generated with Tripo H3.5 (project 29336e8b-c27b-473f-9adf-67bd0c489498), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl042_spaceship_large_white.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 2 bones. Clips: Idle, Cruise, Evade, Boost, Take Off, Display. Engine flames follow the clip. 51,050 triangles, lighter copies for distance." },
  { id: 'tl043_spaceship_blue_black', name: 'Spaceship (blue and black)', src: 'tl043_spaceship_blue_black.js', key: 'TL043_SPACESHIP_BLUE_BLACK_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.3, 0.95, 1],
    about: "Spaceship (blue and black): blue and black sci-fi spaceship, generated with Tripo H3.5 (project 3cbbf955-0482-4f13-893d-39f369fdc9ca), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl043_spaceship_blue_black.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 6 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 48,488 triangles, lighter copies for distance." },
  { id: 'tl044_spaceship_dark_gray_bulky', name: 'Spaceship (dark gray, bulky)', src: 'tl044_spaceship_dark_gray_bulky.js', key: 'TL044_SPACESHIP_DARK_GRAY_BULKY_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [1, 0.62, 0.25],
    about: "Spaceship (dark gray, bulky): dark gray bulky sci-fi spaceship, generated with Tripo H3.5 (project 6a7ccc80-6905-488f-b3cf-01aa65d3c46e), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl044_spaceship_dark_gray_bulky.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 6 bones. Clips: Idle, Cruise, Evade, Boost, Take Off, Fire, Display. Engine flames follow the clip. 73,578 triangles, lighter copies for distance." },
  { id: 'tl045_scifi_fighter_black_red', name: 'Sci-Fi Fighter (black, red accents)', src: 'tl045_scifi_fighter_black_red.js', key: 'TL045_SCIFI_FIGHTER_BLACK_RED_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [1, 0.3, 0.2],
    about: "Sci-Fi Fighter (black, red accents): black sci-fi fighter with red accents, generated with Tripo H3.5 (project 3a003321-adfb-4718-90e1-a0325a0832ca), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl045_scifi_fighter_black_red.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 10 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 59,122 triangles, lighter copies for distance." },
  { id: 'tl046_fighter_jet_orange_gray', name: 'Fighter Jet (orange and gray)', src: 'tl046_fighter_jet_orange_gray.js', key: 'TL046_FIGHTER_JET_ORANGE_GRAY_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [1, 0.55, 0.15],
    about: "Fighter Jet (orange and gray), remodelled from scratch in the outline of the Tripo import (src/jets/fighters.py): a new smooth hull, 14 m long, with true cut lines. Amber to orange paint over a graphite spine and grey wing fields, with an orange glow along the wing edges, intakes and fins. Clear gold glass over a furnished cockpit with pilot, lit screens and head-up glass; the canopy opens. Intakes with turning fans, two belly bays with display missiles, gear that folds behind its own doors, a wing-root gun with turning barrels, two round nozzles with petals and particle flames. Idle is still. Rigged with 34 bones. Clips: Idle, Control Check, Canopy, Landing Gear, Weapons Bay, Fire Gun, Take Off, Cruise, Barrel Roll, Display. 52,406 triangles, lighter copies for distance." },
  { id: 'tl047_fighter_jet_white', name: 'Fighter Jet (white)', src: 'tl047_fighter_jet_white.js', key: 'TL047_FIGHTER_JET_WHITE_GLB_DEFLATE_B64', deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.35, 0.75, 1],
    about: "Fighter Jet (white), remodelled from scratch in the outline of the Tripo import (src/jets/fighters.py): a new smooth hull, 15.2 m long, with true cut lines. Pearl white and silver with cobalt bands and graphite trenches, and a cyan glow along the wings, spine, fins and tips. Clear blue glass over a furnished cockpit with pilot, lit screens and head-up glass; the canopy opens. Moving canards, deep intakes with turning fans, shoulder scoops, two belly bays, gear that folds behind its own doors, a shoulder gun with turning barrels, wing pods and display missiles, two big nozzles with petals and particle flames. Idle is still. Rigged with 36 bones. Clips: Idle, Control Check, Canopy, Landing Gear, Weapons Bay, Fire Gun, Take Off, Cruise, Barrel Roll, Display. 68,847 triangles, lighter copies for distance." },
  { id: 'tl048_soldier_olive_green', name: 'Soldier (olive green)', src: 'tl048_soldier_olive_green.js', key: 'TL048_SOLDIER_OLIVE_GREEN_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Soldier (olive green): olive green futuristic soldier, generated with Tripo H3.5 (project 247a633d-cf9b-447c-821b-922405fa6414), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl048_soldier_olive_green.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, cloth weave, skin and wet wounds as separate finishes, fine surface grain from the shared tiles. Goggles are dark glass. Rigged with 51 bones. Rests in a T-pose; the sculpted stance is the clip Style Pose. Clips: Idle, Walk, March, Run, Crouch Walk, Sneak Pose, Jump, Dodge, Nod, Shake Head, Victory, House Dance, Sprint Start, Sprint, Brake, Walk, Hard Stop, Cut and Return, Turn Around, Take a Knee, Duck Walk, Jump Up, Stumble, Hurdle, Roll, Get Up, Front, Get Up, Back, Crouch, Salute, Point, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Its walk in character is from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body. 82,016 triangles, lighter copies for distance." },
  { id: 'tl049_zombie_ragged_tpose', name: 'Zombie (ragged, T-pose)', src: 'tl049_zombie_ragged_tpose.js', key: 'TL049_ZOMBIE_RAGGED_TPOSE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Zombie (ragged, T-pose): ragged zombie man in T-pose, generated with Tripo H3.5 (project 3f681206-22dc-458a-a67d-19a2f09274c8), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl049_zombie_ragged_tpose.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, cloth weave, skin and wet wounds as separate finishes, fine surface grain from the shared tiles. Rigged with 51 bones. Clips: Idle, Shamble, Hungry Run, Prowl, Dead Dance, Stumble, Stagger Back, Get Up, Front, Get Up, Back, Lunge, Scream, Collapse, Style Pose, Display. Walks, runs and dances are carried over from the test figure with feet that stay on the ground (src/motion). Its walk in character is from real motion capture: 100STYLE by Ian Mason, CC BY 4.0, carried over to this body. 84,390 triangles, lighter copies for distance." },
  { id: 'tl050_supercar_silver', name: 'Supercar (silver)', src: 'tl050_supercar_silver.js', key: 'TL050_SUPERCAR_SILVER_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Supercar (silver): silver futuristic supercar, generated with Tripo H3.5 (project be86c8da-b8f2-43ca-97de-f8819814ffbb), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl050_supercar_silver.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, clear coat paint, fine surface grain from the shared tiles. Wheels are cut free, steer and turn; clear-coated silver paint, dark glass, red light bar at the back. Rigged with 9 bones. Real-size wheels from the Wheel Gen System (Fable): 305/30 R21 front, 355/25 R21 rear, ten turned spokes with a machined face, drilled ceramic discs, red calipers that steer with the wheel, clean arch edges and dark wheel wells. Clips: Idle, Drive, Drift, Launch, Brake, Display. 97,721 triangles, lighter copies for distance." },
  { id: 'tl051_spaceship_blue_white', name: 'Spaceship (blue and white)', src: 'tl051_spaceship_blue_white.js', key: 'TL051_SPACESHIP_BLUE_WHITE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.45, 0.7, 1],
    about: "Spaceship (blue and white): blue and white spaceship, generated with Tripo H3.5 (project fdb5181c-8ef2-4c43-9cf7-43df7d88b3ea), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl051_spaceship_blue_white.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 6 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 50,053 triangles, lighter copies for distance." },
  { id: 'tl052_spaceship_purple', name: 'Spaceship (purple)', src: 'tl052_spaceship_purple.js', key: 'TL052_SPACESHIP_PURPLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34', fxColor: [0.75, 0.4, 1],
    about: "Spaceship (purple): purple sci-fi spaceship, generated with Tripo H3.5 (project 665d05c6-6635-414b-8749-a828681c4be8), kept at its source resolution of 18,904 triangles (already under the 90,000 target, so no decimation was needed) and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl052_spaceship_purple.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, painted hull with clear coat and bare metal frame, dark glass canopy where there is one, light only where the lamps are, fine surface grain from the shared tiles. Rigged with 6 bones. Clips: Idle, Cruise, Evade, Barrel Roll, Boost, Take Off, Fire, Display. Engine flames follow the clip. 17,472 triangles, lighter copies for distance." },
  { id: 'tl053_energy_swords_blue_pair', name: 'Energy Swords (blue, pair)', src: 'tl053_energy_swords_blue_pair.js', key: 'TL053_ENERGY_SWORDS_BLUE_PAIR_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Energy Swords (blue, pair): two glowing blue sci-fi energy swords, generated with Tripo H3.5 (project 7b27df5e-2bb1-4f59-8ae8-0ab8110e5eeb), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl053_energy_swords_blue_pair.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, phosphate metal finish and lit blades, fine surface grain from the shared tiles. The scan held several half copies of the pair; one whole sword was kept and made into a true matching pair with a clean grip. Blades with a blue glow. Rigged with 6 bones. Clips: Idle, Ignite, Slash, Spin, Inspect, Display. 29,916 triangles, lighter copies for distance." },
  { id: 'tl054_energy_swords_gold_pair', name: 'Energy Swords (gold, pair)', src: 'tl054_energy_swords_gold_pair.js', key: 'TL054_ENERGY_SWORDS_GOLD_PAIR_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Energy Swords (gold, pair): two gold sci-fi energy swords, generated with Tripo H3.5 (project f55aa024-df67-4bd0-8804-e73c218744b1), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl054_energy_swords_gold_pair.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, phosphate metal finish and lit blades, fine surface grain from the shared tiles. The scan held several half copies of the pair; one whole sword was kept and made into a true matching pair with a clean grip. Blades with a gold glow. Rigged with 6 bones. Clips: Idle, Ignite, Slash, Spin, Inspect, Display. 32,134 triangles, lighter copies for distance." },
  { id: 'tl055_plasma_rifle', name: 'Plasma Rifle', src: 'tl055_plasma_rifle.js', key: 'TL055_PLASMA_RIFLE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Plasma Rifle: sci-fi plasma rifle and separate component, generated with Tripo H3.5 (project 154f0684-7f4d-4814-8d29-82069cd8fa90), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl055_plasma_rifle.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, phosphate gun finish, fine surface grain from the shared tiles. The scan held several half copies; one whole rifle was kept, stood upright and given a clean bore. Lines with a cyan glow. Rigged with 4 bones. Clips: Idle, Fire, Inspect, Display. 23,404 triangles, lighter copies for distance." },
  { id: 'tl056_energy_sword_blue', name: 'Energy Sword (blue)', src: 'tl056_energy_sword_blue.js', key: 'TL056_ENERGY_SWORD_BLUE_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Energy Sword (blue): blue sci-fi energy sword and dagger-like component, generated with Tripo H3.5 (project d6c5b0c9-e8a3-4c26-afe6-5048abd80649), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl056_energy_sword_blue.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, phosphate metal finish and lit blades, fine surface grain from the shared tiles. The scan held several half copies; one whole sword was kept and stood upright. Blade with a blue glow. Rigged with 4 bones. Clips: Idle, Ignite, Slash, Spin, Inspect, Display. 14,926 triangles, lighter copies for distance." },
  { id: 'tl057_knife_blue_dark_gray', name: 'Knife (blue and dark gray)', src: 'tl057_knife_blue_dark_gray.js', key: 'TL057_KNIFE_BLUE_DARK_GRAY_GLB_DEFLATE_B64', deflate: true, sidecar: true, env: 'studio', headZ: 0, lift: 0, view: '34',
    about: "Knife (blue and dark gray): blue and dark gray sci-fi knife, generated with Tripo H3.5 (project 899e26eb-c64b-4d51-bef1-04e4b87ec092), decimated in Blender from about 5 million to 90,000 triangles and processed with the pbr.py pipeline (pbr.make): 2K texture atlas with height (parallax), normal, roughness and emissive maps and material IDs; notes in tl057_knife_blue_dark_gray.materials.json. Repaired (src/tripo/repair.py): patch rims gone, holes closed, normals and shading rebuilt, painted shadows cleaned, phosphate metal finish and lit blades, fine surface grain from the shared tiles. Stood upright, blade steel cleaned. Lines with a cyan glow. Rigged with 3 bones. Clips: Idle, Slash, Spin, Inspect, Display. 34,760 triangles, lighter copies for distance." },
];
const SKINS = [['Natural', 'PBR'], ['Albino', 'PBR'], ['Jungle', 'PBR'], ['Ember', 'emissive'], ['Bronze', 'metal'], ['Toon', 'cel'], ['Hologram', 'additive'], ['Thermal', 'unlit'], ['Clay', 'matte'], ['Normals', 'debug'], ['Weights', 'debug'], ['Bone heat', 'debug']];
const HOOKS = { pose: [], draw: [], pointer: [], tap: [], model: [], mode: [] };
const MAPS = [['albedo', 'Albedo', 'tBase'], ['normal', 'Normal', 'tNormal'], ['spec', 'Specular', 'tSpec'], ['rough', 'Roughness', 'tRough'], ['ao', 'Ambient occlusion', 'tOcc'], ['emis', 'Emissive', 'tEmis']];

// ------------------------------------------------------------------ animation control
function playClip(i, opts = {}) {
  const A = S.anim, m = S.model; if (!m || i < 0 || i >= m.anims.length) return;
  if (i === A.cur && !opts.restart && m.anims[i].loop) return;
  A.prev = A.cur; A.pt = A.t; A.cur = i; A.t = 0; A.fade = A.prev < 0 ? 1 : 0; A.fired = false; A.playing = true;
  if (m.anims[i].loop) A.base = i;
  if (window.LabAnim) LabAnim.onPlay(m, A);
  syncUI();
}
function tapClip(i) {      // a chip: the whole body, or on top of what is running
  const m = S.model, A = S.anim; if (LabAnim.P.onTop && m && A.cur >= 0 && m.anims[i]) { if (/^(idle|display)$/i.test(m.anims[i].name) || i === A.cur || m.anims[i].speed) { if (m.live && m.live.top) m.live.top.off = true; playClip(i, { restart: true }); } else if (!LabAnim.playTop(m, i)) toast('This clip moves the whole body: nothing to lay on top.', 2600); syncUI(); return; }
  playClip(i, { restart: true });
}
function tickAnim(dt) {
  const A = S.anim, m = S.model; if (!m) return; const real = dt; if (S.freeze > 0) { S.freeze -= dt; dt *= 0.05; }      // a blow that lands stops everything for a moment (lab-fight.js)
  S.real = real;
  if (!m.anims.length || S.anim.cur < 0 || S.baseRest) { copyPose(m.poseA, m.rest); applyPose(m, m.poseA); updateWorld(m); runPoseHooks(m, dt); return; }
  S.scroll += LabAnim.step(m, A, dt * A.speed, ANIMHOST); if (m.live && m.live.side && A.playing) S.scrollX = (S.scrollX || 0) + m.live.side * dt * A.speed;      // lab-anim.js: clips, changes between them, a clip on top, pace
  applyPose(m, m.poseA); if (S.mode !== 'motion') LabAnim.finish(m, m.poseA, A.playing ? dt * A.speed : 0, { eye: LabAnim.P.look ? camPos() : null });
  updateWorld(m); runPoseHooks(m, dt);
}
const ANIMHOST = { sound: k => playSound(k), ui: () => syncUI() }; LabAnim.sample = sampleClip;
function copyPose(dst, src) { dst.t.set(src.t); dst.r.set(src.r); dst.s.set(src.s); }
function runPoseHooks(m, dt) { for (const h of HOOKS.pose) { try { h(m, dt * S.anim.speed); } catch (e) { console.error(e); } } }

// ------------------------------------------------------------------ sound (synthesised, off by default)
let actx = null;
function playSound(kind) {
  if (!S.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const t0 = actx.currentTime, out = actx.createGain(); out.gain.value = 0.5; out.connect(actx.destination);
    const noise = (dur) => { const b = actx.createBuffer(1, actx.sampleRate * dur, actx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = actx.createBufferSource(); s.buffer = b; return s; };
    const env = (g, pts) => { g.gain.setValueAtTime(0.0001, t0); for (const [t, v] of pts) g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0001), t0 + t); };
    const tone = (type, f0, f1, dur, v, at = 0) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0 + at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + at + dur); g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(v, t0 + at + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur); o.connect(g); g.connect(out); o.start(t0 + at); o.stop(t0 + at + dur); };
    const hiss = (type, f0, f1, q, dur, v, at = 0) => { const n = noise(dur), b = actx.createBiquadFilter(), g = actx.createGain(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t0 + at); b.frequency.exponentialRampToValueAtTime(f1, t0 + at + dur); g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(v, t0 + at + Math.min(0.015, dur / 5)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur); n.connect(b); b.connect(g); g.connect(out); n.start(t0 + at); n.stop(t0 + at + dur); };
    const KINDS = { shot: () => { hiss('lowpass', 5200, 300, 0.7, 0.35, 1); tone('sine', 150, 45, 0.22, 0.8); }, boom: () => { hiss('lowpass', 1800, 90, 0.7, 1.1, 1); tone('sine', 90, 28, 0.8, 0.9); }, zap: () => { tone('sawtooth', 1900, 160, 0.28, 0.35); tone('square', 950, 90, 0.22, 0.15); hiss('bandpass', 4200, 900, 3, 0.25, 0.5); }, clack: () => { hiss('bandpass', 2600, 1700, 4, 0.05, 0.9); hiss('bandpass', 1500, 1100, 5, 0.07, 0.8, 0.09); }, servo: () => { tone('sawtooth', 170, 330, 0.7, 0.12); hiss('bandpass', 1200, 1900, 6, 0.7, 0.2); }, jet: () => { hiss('lowpass', 300, 1700, 0.8, 2.4, 0.8); tone('sawtooth', 60, 140, 2.2, 0.12); }, engine: () => { for (let i = 0; i < 14; i++) tone('sawtooth', 62 + i * 7, 48 + i * 6, 0.09, 0.4, i * 0.085); }, thud: () => { tone('sine', 85, 30, 0.35, 1); hiss('lowpass', 500, 120, 0.7, 0.25, 0.6); }, charge: () => { tone('sawtooth', 90, 900, 1.4, 0.16); tone('sine', 180, 1800, 1.4, 0.2); }, horn: () => { tone('sawtooth', 110, 108, 1.6, 0.3); tone('sawtooth', 139, 137, 1.6, 0.25); }, hiss: () => hiss('highpass', 2500, 5000, 0.7, 0.8, 0.5), clank: () => { tone('square', 420, 210, 0.16, 0.3); tone('triangle', 1130, 820, 0.35, 0.35); hiss('bandpass', 3100, 1200, 3, 0.12, 0.9); tone('sine', 90, 40, 0.3, 0.7); }, powerdown: () => { tone('sawtooth', 420, 38, 2.2, 0.16); tone('sine', 840, 60, 2.2, 0.2); hiss('lowpass', 900, 120, 0.7, 2, 0.25); } };
    if (KINDS[kind]) return KINDS[kind]();
    if (kind === 'roar') {
      const dur = 2.6, g = actx.createGain(); env(g, [[0.15, 1], [1.6, 0.8], [dur, 0.0001]]);
      const sh = actx.createWaveShaper(); const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 3.5); } sh.curve = c;
      const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t0); lp.frequency.linearRampToValueAtTime(1500, t0 + 0.5); lp.frequency.linearRampToValueAtTime(350, t0 + dur);
      const trem = actx.createGain(); const lfo = actx.createOscillator(); lfo.frequency.value = 23; const lg = actx.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(trem.gain); lfo.start(t0); lfo.stop(t0 + dur);
      for (const [f0, f1, type, v] of [[95, 52, 'sawtooth', 0.5], [143, 76, 'sawtooth', 0.3], [61, 38, 'square', 0.25]]) { const o = actx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0 * 0.8, t0); o.frequency.linearRampToValueAtTime(f0, t0 + 0.3); o.frequency.linearRampToValueAtTime(f1, t0 + dur); const og = actx.createGain(); og.gain.value = v; o.connect(og); og.connect(trem); o.start(t0); o.stop(t0 + dur); }
      const n = noise(dur), bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.setValueAtTime(300, t0); bp.frequency.linearRampToValueAtTime(900, t0 + 0.4); bp.frequency.linearRampToValueAtTime(250, t0 + dur); const ng = actx.createGain(); ng.gain.value = 0.9; n.connect(bp); bp.connect(ng); ng.connect(trem); n.start(t0);
      trem.connect(sh); sh.connect(lp); lp.connect(g); g.connect(out);
    } else {
      const cfg = { thud: [0.5, 70, 28, 0.9, 500], snap: [0.16, 160, 60, 0.7, 2600], whoosh: [0.55, 0, 0, 0, 0] }[kind] || [0.3, 80, 40, 0.5, 800];
      const [dur, f0, f1, ov, nf] = cfg;
      if (f0) { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur); env(g, [[0.01, ov], [dur, 0.0001]]); o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur); }
      const n = noise(dur), f = actx.createBiquadFilter(), g = actx.createGain();
      if (kind === 'whoosh') { f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(200, t0); f.frequency.exponentialRampToValueAtTime(1800, t0 + 0.22); f.frequency.exponentialRampToValueAtTime(300, t0 + dur); env(g, [[0.2, 0.7], [dur, 0.0001]]); }
      else { f.type = 'lowpass'; f.frequency.value = nf; env(g, [[0.008, 0.8], [dur * 0.6, 0.0001]]); }
      n.connect(f); f.connect(g); g.connect(out); n.start(t0);
    }
  } catch (e) { console.warn(e); }
}

// ------------------------------------------------------------------ camera + input
function camPos() { const c = S.cam, cp = Math.cos(c.pitch); return [c.target[0] + c.dist * Math.sin(c.yaw) * cp, c.target[1] + c.dist * Math.sin(c.pitch), c.target[2] + c.dist * Math.cos(c.yaw) * cp]; }
function fitDist(r) { const asp = canvas.width / Math.max(canvas.height, 1); const half = Math.atan(Math.tan(S.cam.fov / 2) * Math.min(1, asp)); return r / Math.sin(half) * 0.92; }
function setView(v) {
  const m = S.model, c = S.cam; if (!m) return;
  c.target = [m.center[0], m.center[1], m.center[2]]; c.dist = fitDist(m.radius);
  if (v === 'side') { c.yaw = Math.PI / 2; c.pitch = 0.04; }
  else if (v === 'face') {
    const h = m.nodes.find(n => /^head$/i.test(n.name)); const w = h ? h.world : null;
    // look along the head's own forward axis so the face is square to the camera
    const fz = w ? [w[8], w[9], w[10]] : [0, 0, 1]; const L = Math.hypot(fz[0], fz[2]) || 1, hz = (m.entry && m.entry.headZ) || 0;
    c.yaw = Math.atan2(fz[0] / L, fz[2] / L); c.pitch = 0.02;
    c.target = w ? [w[12] + fz[0] * hz, w[13] - m.radius * 0.04, w[14] + fz[2] * hz] : [m.center[0], m.max[1] * 0.85, m.max[2]];
    c.dist = fitDist(m.radius) * 0.32;
  }
  else if (v === 'hero') { const h = m.max[1] - m.min[1]; c.yaw = 0; c.pitch = -0.04; c.target = [m.center[0], m.min[1] + h * 0.5, m.center[2] + (m.max[2] - m.center[2]) * 0.18]; c.dist = h * 2.55 / Math.min(1, canvas.width / canvas.height * 0.75); }
  else if (v === 'front') { c.yaw = 0; c.pitch = 0.03; c.dist *= 0.62; c.target[2] = m.center[2] + (m.max[2] - m.center[2]) * 0.35; }
  else if (v === 'back') { c.yaw = Math.PI; c.pitch = 0.08; c.dist *= 0.62; }
  else if (v === 'head') {
    const h = m.nodes.find(n => /^head$/i.test(n.name)) || m.nodes.find(n => /head/i.test(n.name));
    if (h) { c.target = [h.world[12], h.world[13] - m.radius * 0.02, h.world[14] + ((m.entry && m.entry.headZ) || 0)]; c.dist = fitDist(m.radius) * 0.3; }
    else { c.target[1] = m.center[1] + (m.max[1] - m.center[1]) * 0.6; c.dist *= 0.4; }
    c.yaw = 0.75; c.pitch = 0.06;
  } else { c.yaw = 0.66; c.pitch = 0.13; c.dist *= 0.9; }
}
{
  const pts = new Map(); let lastD = 0, lastMid = null;
  const pan = (dx, dy) => { const c = S.cam, k = c.dist * Math.tan(c.fov / 2) * 2 / canvas.clientHeight; const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw); c.target[0] -= rx * dx * k; c.target[2] -= rz * dx * k; c.target[1] += dy * k; };
  let grab = null, tap = null;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    if (pts.size === 0) { tap = { x: e.clientX, y: e.clientY, t: performance.now() }; const ray = camRay(e.clientX, e.clientY); for (const h of HOOKS.pointer) if (h.down && h.down(ray, e)) { grab = h; break; } }
    else { if (grab && grab.up) grab.up(null, e); grab = null; tap = null; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); lastD = 0; lastMid = null; S.cam.vyaw = 0;
  });
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) tap = null;
    if (grab) { if (grab.move) grab.move(camRay(e.clientX, e.clientY), e); return; }
    if (pts.size === 1) {
      if (p.b === 2 || p.sh) pan(dx, dy);
      else { S.cam.yaw -= dx * 0.006; S.cam.pitch = Math.max(-0.35, Math.min(1.45, S.cam.pitch + dy * 0.005)); S.cam.vyaw = -dx * 0.006; }
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), mid = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      if (lastD) S.cam.dist *= lastD / d; if (lastMid) pan(mid[0] - lastMid[0], mid[1] - lastMid[1]); lastD = d; lastMid = mid;
    }
  });
  const up = e => {
    pts.delete(e.pointerId); lastD = 0; lastMid = null;
    if (grab) { if (grab.up) grab.up(camRay(e.clientX, e.clientY), e); grab = null; }
    if (tap && e.type === 'pointerup' && performance.now() - tap.t < 350) { const ray = camRay(e.clientX, e.clientY); for (const h of HOOKS.tap) if (h(ray, e)) break; }
    tap = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); S.cam.dist *= Math.exp(e.deltaY * 0.0012); }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('dblclick', () => { if (S.mode === 'view') setView('34'); });
  canvas.addEventListener('keydown', e => { const c = S.cam; if (e.key === 'ArrowLeft') c.yaw -= 0.1; else if (e.key === 'ArrowRight') c.yaw += 0.1; else if (e.key === 'ArrowUp') c.pitch = Math.min(1.45, c.pitch + 0.06); else if (e.key === 'ArrowDown') c.pitch = Math.max(-0.35, c.pitch - 0.06); else if (e.key === '+' || e.key === '=') c.dist *= 0.9; else if (e.key === '-') c.dist *= 1.1; else if (e.key === ' ') { S.anim.playing = !S.anim.playing; syncUI(); } else return; e.preventDefault(); });
}

// ------------------------------------------------------------------ rendering
const view = m4.create(), proj = m4.create(), vp = m4.create(), ivp = m4.create(), lview = m4.create(), lproj = m4.create(), lvp = m4.create(), IDENT = m4.create();
const lineVAO = gl.createVertexArray(), lineBuf = gl.createBuffer();
gl.bindVertexArray(lineVAO); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);

// floor material from the Parallax Texture Generator (deck.js), loaded the first time the Flight deck is shown
let DECK = null;
function deckMaps() {
  if (DECK && DECK.ready) return DECK;
  if (!DECK) {
    DECK = { ready: false };
    const s = document.createElement('script'); s.src = 'deck.js';
    s.onload = async () => { try { const mk = async (u) => { const im = new Image(); im.src = u; await im.decode(); return texFromImage(im, false); };
      DECK.a = await mk(window.DECK_MAPS.a); DECK.n = await mk(window.DECK_MAPS.n); DECK.h = await mk(window.DECK_MAPS.h); DECK.ready = true; } catch (e) { console.warn('deck maps', e); } };
    document.head.appendChild(s);
  }
  return null;
}
function bindTex(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t || WHITE); }
/** the mesh to draw for this mesh index: a lighter LOD when the model's radius covers less of the screen than its 'below' share */
function lodPick(m, mi, pass) {
  const L = m.lods && m.lods[mi]; if (!L || S.lod === false || pass === 'wire') return mi;
  const frac = (m.radius || 1) * (m.base ? m.viewK || 1 : 1) / Math.max(1e-6, S.cam.dist * Math.tan(S.cam.fov / 2)); const at = m._lod || (m._lod = {}), now = at[mi] ?? 0; let k = 0;
  L.forEach((l, i) => { if (frac < l.below * (now > i ? 1.12 : 1)) k = i + 1; });      // coming back needs 12 % more size than going away, so it never flips to and fro at the edge
  at[mi] = k; return k ? L[k - 1].mesh : mi;
}
/** brightness now (1 = full) of a moving light */
function lightK(l) {
  const t = S.time * (l.rate || 1) + (l.phase || 0), f = t - Math.floor(t), a = l.amt ?? 0.6; let k = 1;
  if (l.mode === 'pulse') k = Math.pow(0.5 + 0.5 * Math.cos(f * 6.2832), 2);
  else if (l.mode === 'breathe') k = 0.5 + 0.5 * Math.sin(f * 6.2832);
  else if (l.mode === 'blink') k = f < 0.5 ? 1 : 0;
  else if (l.mode === 'strobe') k = f < 0.05 || (f > 0.12 && f < 0.17) ? 1 : 0;
  else if (l.mode === 'flicker') { const h = Math.sin(Math.floor(t * 9) * 127.1) * 43758.5; k = 0.55 + 0.45 * (h - Math.floor(h)); }
  return 1 - a + a * k;
}
// curves a clip carries besides bones (extras.power: engine flames, extras.glow: brightness of the lights): [[time, value], ...] or a number
function clipCurve(key, none) {
  const a = S.model && S.model.anims[S.anim.cur], c = a && a[key]; if (c === undefined) return none; if (typeof c === 'number') return c;
  const t = S.anim.t; if (t <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (t <= c[i][0]) { const u = (t - c[i - 1][0]) / Math.max(1e-6, c[i][0] - c[i - 1][0]); return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * u * u * (3 - 2 * u); } return c[c.length - 1][1];
}
function drawModel(prog, pass, m = S.model) {
  const CK = m === S.model ? clipCurve('glow', 1) : 1;
  for (const i of m.order) {
    const n = m.nodes[i]; if (n.mesh === undefined) continue;
    const skin = n.skin !== undefined ? m.skins[n.skin] : null;
    for (const p of m.meshes[lodPick(m, n.mesh, pass)]) {
      const sk = skin && p.skinned;
      prog.m('u_model', sk ? IDENT : n.world); prog.f('u_skinned', sk ? 1 : 0); prog.f('u_dq', sk && S.softSkin !== false ? skin.soft : 0); bindTex(0, sk ? skin.tex : DUMMY_BONES);
      const mat = p.mat, blend = mat.alphaMode === 'BLEND';
      if (pass === 'shadow' && mat.glass && mat.glass.solid < 0.5 && mat.base[3] < 0.5) continue;      // sunlight goes through a clear pane
      if (pass === 'opaque' && blend) continue; if (pass === 'blend' && !blend) continue;
      if (pass === 'opaque' || pass === 'blend') {
        const ov = S.ov, tb = ov.albedo || mat.tBase, tn = ov.normal || mat.tNormal, ts = ov.spec || mat.tSpec, to = ov.ao || mat.tOcc, te = ov.emis || mat.tEmis;
        prog.v4('u_baseColor', mat.base); prog.f('u_metal', mat.metal); prog.f('u_rough', mat.rough); prog.v3('u_emissive', ov.emis && !mat.tEmis ? [1, 1, 1] : mat.light || CK !== 1 ? mat.emissive.map(v => v * CK * (mat.light ? lightK(mat.light) : 1)) : mat.emissive);
        prog.f('u_normalScale', mat.normalScale); prog.f('u_occStrength', mat.occStrength); prog.f('u_alphaCut', mat.alphaMode === 'MASK' ? mat.alphaCut : 0);
        prog.v3('u_specColor', mat.specColor); prog.f('u_specGloss', ov.spec ? 0 : mat.specGloss); prog.i('u_proc', mat.proc); prog.f('u_vcolAO', mat.proc === 1 || mat.proc === 4 || mat.proc >= 5 ? 1 : 0);
        prog.f('u_hasUV', p.hasUV ? 1 : 0); prog.f('u_hasBase', tb && S.maps.albedo ? 1 : 0); prog.f('u_hasNormal', tn ? 1 : 0); prog.f('u_hasMR', mat.tMR ? 1 : 0);
        prog.f('u_glass', mat.glass ? 1 : 0); { const G = mat.glass || {}; prog.v3('u_glassTint', G.tint || [1, 1, 1]); prog.v3('u_glassP', [G.ior || 1.5, G.solid || 0, G.depth || 1]); prog.v3('u_glassCoat', G.coat || [0, 0, 0]); } prog.f('u_hasOcc', to ? 1 : 0); prog.f('u_hasEmis', te ? 1 : 0); prog.f('u_hasSpec', ts ? 1 : 0); prog.f('u_hasRough', ov.rough ? 1 : 0);
        prog.f('u_matScale', mat.matScale || 1); prog.f('u_texTile', mat.texTile || 1);
        const pxOn = mat.tHeight && S.parallax !== false; prog.f('u_hasHeight', pxOn ? 1 : 0); if (pxOn) prog.v2('u_pxDepth', mat.pxDepth); bindTex(13, mat.tHeight);
        bindTex(1, tb); bindTex(2, tn); bindTex(3, mat.tMR); bindTex(4, to); bindTex(5, te); bindTex(6, ts); bindTex(7, ov.rough); prog.v3('u_grain', mat.grain || [0, 0, 1]); prog.f('u_hasPaint', mat.tPaint ? (mat.paint1 ? 2 : 1) : 0); bindTex(14, mat.tPaint); prog.f('u_hasBump', mat.tBump ? (mat.bumpAO ? 2 : 1) : 0); bindTex(15, mat.tBump);
        const ph = mat.photo && S.photo;
        prog.f('u_photo', ph ? 1 : 0); prog.f('u_tileM', ph ? mat.photo.tile : 5);
        for (const [u, k] of [[10, 'a'], [11, 'n'], [12, 's']]) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D_ARRAY, ph ? mat.photo[k] : DUMMY_ARR); }
      }
      if (pass === 'outline') gl.cullFace(gl.FRONT);
      else if (mat.doubleSided || pass === 'shadow') gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
      gl.bindVertexArray(p.vao);
      if (pass === 'wire') {
        if (!p.wire) { const w = new Uint32Array(p.count * 2); for (let k = 0; k < p.count; k += 3) { const a = p.idx[k], b = p.idx[k + 1], c = p.idx[k + 2]; w.set([a, b, b, c, c, a], k * 2); } p.wire = gl.createBuffer(); p.wireVAO = null; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.wire); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, w, gl.STATIC_DRAW); p.tri = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.tri); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.idx, gl.STATIC_DRAW); }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.wire); gl.drawElements(gl.LINES, p.count * 2, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.tri);
      } else if (blend && mat.doubleSided && pass === 'blend') {      // clear panes: the far side first, then the near side, so curved glass blends in order
        gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0); gl.cullFace(gl.BACK); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0);
      } else if (pass === 'opaque' && MIR.live && p.mir && mat.preset === 'mirror') {      // mirror glass: every pane with its own picture
        for (const q of p.mir) { const s = q.shot; prog.f('u_mir', s ? 1 : 0); if (s) { bindTex(7, s.tex); prog.v3('u_mirN', s.N); prog.v4('u_mirR', s.r); } gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, q.off * 4); }
        prog.f('u_mir', 0); bindTex(7, S.ov.rough || mat.tRough);
      } else gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0);
    }
  }
  gl.bindVertexArray(null);
  if (m.att) for (const sl of m.att) if (sl.on && sl.a) drawModel(prog, pass, sl.a);
  if (m.mates && S.mode === 'view') for (const q of m.mates) if (q.on) drawModel(prog, pass, q.a);      // who else stands there: the training post (lab-fight.js)
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 0;
// sky and ground, for the frame and for the reflection probe's faces (raw = 1: linear light, no tone mapping)
function drawSkyGround(m, env, sun, lvp, vp, ivp, eye, raw, dim) {
  const ctr = m.center;
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(emptyVAO);
  P.sky.use(); P.sky.m('u_invVP', ivp); P.sky.v3('u_cam', eye); P.sky.f('u_raw', raw); P.sky.v3('u_skyCol', dim(env.sky)); P.sky.v3('u_fogCol', dim(env.fog)); P.sky.v3('u_sunDir', sun); P.sky.v3('u_sunCol', dim(env.sun)); P.sky.v3('u_treeCol', env.tree); P.sky.f('u_trees', env.trees); P.sky.f('u_exposure', S.expo); P.sky.f('u_water', env.water ? 1 : 0); P.sky.f('u_time', S.time);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST);
  bindTex(8, scaleTex); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  // ground
  if (S.ground && !S.hideGround) {
    P.ground.use(); P.ground.m('u_viewProj', vp); P.ground.m('u_lightVP', lvp); P.ground.v3('u_center', [ctr[0], m.min[1] - ((m.entry && m.entry.lift) || 0), ctr[2]]); P.ground.f('u_size', m.radius * 14);
    P.ground.v3('u_cam', eye); P.ground.f('u_raw', raw); P.ground.v3('u_sunDir', sun); P.ground.v3('u_sunCol', dim(env.sun)); P.ground.v3('u_skyCol', dim(env.sky)); P.ground.v3('u_gndCol', dim(env.gnd)); P.ground.v3('u_fogCol', dim(env.fog));
    P.ground.f('u_fog', env.fogD * 6.5 / m.radius); P.ground.f('u_exposure', S.expo); P.ground.f('u_ambient', env.amb); P.ground.f('u_shadowOn', S.shadows && !(S.skin === 6) ? 1 : 0); P.ground.f('u_grid', env.grid); P.ground.f('u_scrollX', S.scrollX || 0); P.ground.f('u_scroll', S.scroll); P.ground.f('u_unit', m.native ? 1 : m.radius / 6.5); P.ground.f('u_fade', 13); P.ground.f('u_water', env.water ? 1 : 0); P.ground.f('u_time', S.time);
    P.ground.i('u_tShadow', 9); P.ground.i('u_tScale', 8);
    if (env.grid === 3) { const dk = deckMaps(); if (dk) { P.ground.i('u_tDkA', 14); P.ground.i('u_tDkN', 15); P.ground.i('u_tDkH', 16); bindTex(14, dk.a); bindTex(15, dk.n); bindTex(16, dk.h); } else P.ground.f('u_grid', 2); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
// ---------------------------------------------------------------- reflection probe: the scene round the model in a small cube map
// Sky, ground and scene rocks are drawn into six faces from the model's centre (the model itself is left out: from its centre it
// would only see its own inside). Mirrors, chrome, glass and paint look it up with a ground-plane and sphere correction (envR in
// the shader). It is captured again when the scene changes and every few frames while a clip plays.
const PROBE = { size: window.matchMedia && matchMedia('(pointer: coarse)').matches ? 256 : 512, tex: null, fb: null, rb: null, dummy: null, lod: 7, sig: '', n: 0 };
const PFACES = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
function probeInit() {
  const N = PROBE.size, lv = Math.log2(N) + 1, hdr = !!gl.getExtension('EXT_color_buffer_float'); PROBE.lod = lv - 1;
  PROBE.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, PROBE.tex); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lv, hdr ? gl.RGBA16F : gl.RGBA8, N, N);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  PROBE.fb = gl.createFramebuffer(); PROBE.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, PROBE.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, N, N);
  PROBE.dummy = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, PROBE.dummy);
  for (let i = 0; i < 6; i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([120, 130, 140, 255]));
}
// ---------------------------------------------------------------- true mirrors: a flat piece of mirror glass shows the scene and the model itself
// Each flat mirror that faces the camera gets its own picture, drawn from the camera's mirror image. The picture is cut to the
// mirror's outline on the screen, so all of its points go to the glass however small it is, and everything behind the glass is
// clipped away. Two mirrors a frame (nearest first); the others, and curved ones, use the probe.
const MIR = { max: 2, size: 1024, slots: [], live: false };
function mirrorParts(p) {
  if (p.mir !== undefined) return p.mir; p.mir = null;
  const V = p.cpu.pos, I = p.idx, T = I.length / 3; if (!T || T > 6000) return null;
  const id = new Map(), w = i => { const k = [0, 1, 2].map(c => Math.round(V[i * 3 + c] * 2e4)).join(); let j = id.get(k); if (j === undefined) id.set(k, j = id.size); return j; };
  const W = Array.from(I, w), up = Array.from({ length: id.size }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < T; t++) { const a = root(W[t * 3]); up[root(W[t * 3 + 1])] = a; up[root(W[t * 3 + 2])] = a; }
  const by = new Map(); for (let t = 0; t < T; t++) { const r = root(W[t * 3]); if (!by.has(r)) by.set(r, []); by.get(r).push(t); }
  const out = [], idx = new Uint32Array(I.length); let o = 0;
  for (const L of by.values()) {
    const part = { off: o, count: L.length * 3, flat: null }, tri = [];
    for (const t of L) {
      const q = [0, 1, 2].map(k => { const i = I[t * 3 + k]; idx[o++] = i; return [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]]; }), e = [0, 1, 2].map(k => q[1][k] - q[0][k]), f = [0, 1, 2].map(k => q[2][k] - q[0][k]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (l > 1e-14) tri.push({ q, a: l / 2, n: n.map(v => v / l), i: I[t * 3] });
    }
    const all = tri.reduce((s, t) => s + t.a, 0); let best = null, ba = 0;
    for (const t of tri) { if (best && best.n[0] * t.n[0] + best.n[1] * t.n[1] + best.n[2] * t.n[2] > 0.9999) continue; const a = tri.reduce((s, u) => s + (u.n[0] * t.n[0] + u.n[1] * t.n[1] + u.n[2] * t.n[2] > 0.995 ? u.a : 0), 0) * (t.n[2] < 0 ? 1.02 : 1); if (a > ba * 1.001) { ba = a; best = t; } }
    if (best && ba > all * 0.3) {
      const n = best.n, c = best.q[0], face = tri.filter(u => u.n[0] * n[0] + u.n[1] * n[1] + u.n[2] * n[2] > 0.995), pts = face.flatMap(u => u.q), h = pts.map(v => n[0] * (v[0] - c[0]) + n[1] * (v[1] - c[1]) + n[2] * (v[2] - c[2])), r = Math.sqrt(all);
      if (Math.max(...h) - Math.min(...h) < r * 0.05) { let j = 0; if (p.skinned) { let bw = -1; for (let k = 0; k < 4; k++) if (p.cpu.weights[best.i * 4 + k] > bw) { bw = p.cpu.weights[best.i * 4 + k]; j = p.cpu.joints[best.i * 4 + k]; } } part.flat = { n, c, pts, joint: Math.round(j) }; }
    }
    out.push(part);
  }
  gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.bufs.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); p.idx = idx; if (p.tri) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.tri); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); }
  return p.mir = out.some(q => q.flat) ? out : null;
}
function mirrorSlot(i) {
  if (MIR.slots[i]) return MIR.slots[i]; const N = MIR.size, hdr = !!gl.getExtension('EXT_color_buffer_float'), s = { tex: gl.createTexture(), fb: gl.createFramebuffer(), rb: gl.createRenderbuffer() };
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RGBA16F : gl.RGBA8, N, N); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindRenderbuffer(gl.RENDERBUFFER, s.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, N, N); gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, s.rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return MIR.slots[i] = s;
}
const xf = (M, v, w) => [0, 1, 2, 3].map(k => M[k] * v[0] + M[k + 4] * v[1] + M[k + 8] * v[2] + M[k + 12] * w);
/** draws the mirrors' pictures. The main program must already hold this frame's light; the caller puts its camera back afterwards. */
function drawMirrors(m, env, sun, lvp, eye) {
  const L = [];
  for (const i of m.order) {
    const n = m.nodes[i]; if (n.mesh === undefined) continue; const skin = n.skin !== undefined ? m.skins[n.skin] : null;
    for (const p of m.meshes[lodPick(m, n.mesh, 'opaque')]) {
      if (p.mat.preset !== 'mirror' || p.mat.alphaMode === 'BLEND') continue;
      for (const q of mirrorParts(p) || []) {
        q.shot = null; const f = q.flat; if (!f) continue; const B = skin && p.skinned ? skin.data.subarray(f.joint * 16, f.joint * 16 + 16) : n.world;
        const c = xf(B, f.c, 1), nn = xf(B, f.n, 0), l = Math.hypot(nn[0], nn[1], nn[2]) || 1, N = [nn[0] / l, nn[1] / l, nn[2] / l], d = N[0] * (eye[0] - c[0]) + N[1] * (eye[1] - c[1]) + N[2] * (eye[2] - c[2]); if (d <= 1e-4) continue;
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9, near = false; for (const v of f.pts) { const h = xf(vp, xf(B, v, 1), 1); if (h[3] <= 1e-4) { near = true; break; } const x = h[0] / h[3], y = h[1] / h[3]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        if (near) { x0 = y0 = -1; x1 = y1 = 1; } const ex = 4 / canvas.width, ey = 4 / canvas.height; x0 = Math.max(-1, x0 - ex); y0 = Math.max(-1, y0 - ey); x1 = Math.min(1, x1 + ex); y1 = Math.min(1, y1 + ey);
        const pw = (x1 - x0) / 2 * canvas.width, ph = (y1 - y0) / 2 * canvas.height; if (pw < 9 || ph < 9) continue;
        L.push({ q, N, c, r: [x0, y0, x1, y1], pw, ph, far: Math.hypot(eye[0] - c[0], eye[1] - c[1], eye[2] - c[2]) });
      }
    }
  }
  if (!L.length) return false;
  L.sort((a, b) => a.far - b.far); const M = P.main, one = v => v, Rm = m4.create(), rv = m4.create(), rp = m4.create(), crop = m4.create(), a = m4.create(), rvp = m4.create(), free = m4.create(), inv = m4.create();
  L.slice(0, MIR.max).forEach((o, i) => {
    const s = mirrorSlot(i), [nx, ny, nz] = o.N, D = nx * o.c[0] + ny * o.c[1] + nz * o.c[2], k = Math.min(2, MIR.size / o.pw, MIR.size / o.ph), w = Math.max(8, Math.floor(o.pw * k)), h = Math.max(8, Math.floor(o.ph * k));
    Rm.set([1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * nz, 0, -2 * nx * ny, 1 - 2 * ny * ny, -2 * ny * nz, 0, -2 * nx * nz, -2 * ny * nz, 1 - 2 * nz * nz, 0, 2 * D * nx, 2 * D * ny, 2 * D * nz, 1]);
    m4.mul(rv, view, Rm); const e = xf(Rm, eye, 1).slice(0, 3), [x0, y0, x1, y1] = o.r, sx = 2 / (x1 - x0), sy = 2 / (y1 - y0);
    crop.set([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, -(x0 + x1) / (x1 - x0), -(y0 + y1) / (y1 - y0), 0, 1]);
    m4.mul(a, crop, proj); m4.mul(free, a, rv); m4.invert(inv, free);
    // near plane laid on the glass (Lengyel): nothing behind the mirror gets into its picture
    const pc = xf(rv, [o.c[0] + nx * 5e-4 * m.radius, o.c[1] + ny * 5e-4 * m.radius, o.c[2] + nz * 5e-4 * m.radius], 1), pn = xf(rv, o.N, 0), C = [pn[0], pn[1], pn[2], -(pn[0] * pc[0] + pn[1] * pc[1] + pn[2] * pc[2])]; rp.set(proj);
    const Q = [(Math.sign(C[0]) + rp[8]) / rp[0], (Math.sign(C[1]) + rp[9]) / rp[5], -1, (1 + rp[10]) / rp[14]], g = 2 / (C[0] * Q[0] + C[1] * Q[1] + C[2] * Q[2] + C[3] * Q[3]); rp[2] = C[0] * g; rp[6] = C[1] * g; rp[10] = C[2] * g + 1; rp[14] = C[3] * g;
    m4.mul(a, crop, rp); m4.mul(rvp, a, rv);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawSkyGround(m, env, sun, lvp, rvp, inv, e, 1, one);
    M.use(); M.m('u_viewProj', rvp); M.v3('u_cam', e); M.f('u_raw', 1); gl.frontFace(gl.CW);      // seen in a mirror every triangle turns the other way
    M.f('u_objScale', m.objScale); M.i('u_skin', S.skin); drawModel(M, 'opaque'); M.f('u_objScale', 1); M.i('u_skin', 0); for (const pm of S.props) drawModel(M, 'opaque', pm);
    M.i('u_skin', S.skin); M.f('u_objScale', m.objScale); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); drawModel(M, 'blend'); gl.depthMask(true); gl.disable(gl.BLEND); gl.frontFace(gl.CCW);
    o.q.shot = { tex: s.tex, N: o.N, r: [sx * w / MIR.size / canvas.width, sy * h / MIR.size / canvas.height, (-1 - x0) / (x1 - x0) * w / MIR.size, (-1 - y0) / (y1 - y0) * h / MIR.size] };
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); M.use(); return true;
}
function captureProbe(m, env, sun, lvp) {
  if (!PROBE.tex) probeInit();
  const C = m.center, N = PROBE.size, pp = m4.create(), pv = m4.create(), pvp = m4.create(), pivp = m4.create(), M = P.main, one = v => v;
  m4.perspective(pp, Math.PI / 2, 1, m.radius * 0.05, m.radius * 80);
  gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_CUBE_MAP, PROBE.dummy);        // never sample the cube being drawn into
  gl.bindFramebuffer(gl.FRAMEBUFFER, PROBE.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, PROBE.rb); gl.viewport(0, 0, N, N); gl.disable(gl.BLEND);
  for (let i = 0; i < 6; i++) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, PROBE.tex, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const [f, u] = PFACES[i]; m4.lookAt(pv, C, [C[0] + f[0], C[1] + f[1], C[2] + f[2]], u); m4.mul(pvp, pp, pv); m4.invert(pivp, pvp);
    drawSkyGround(m, env, sun, lvp, pvp, pivp, C, 1, one);
    if (S.props.length) { M.use(); M.m('u_viewProj', pvp); M.v3('u_cam', C); M.f('u_raw', 1); M.f('u_hasProbe', 0); M.f('u_objScale', 1); M.i('u_skin', 0); for (const pm of S.props) drawModel(M, 'opaque', pm); }
  }
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, PROBE.tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
}
function frame(now) {
  requestAnimationFrame(frame); const c = S.compare, b = S.model;
  if (c && b === c.b && !S.busy) { S.model = c.a; c.pass = true; try { draw(now); c.copy(canvas); } finally { S.model = b; c.pass = false; } }      // before | after: the other model is drawn first and its picture kept
  draw(now);
}
function draw(now) {
  const raw = Math.min(Math.max((now - last) / 1000, 0), 1), dt = Math.min(raw, 0.1); last = now; S.time += dt;
  fpsT += dt; fpsN++; if (fpsT > 0.5 && !(S.compare && S.compare.pass)) { fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; updateStats(); }
  if (S.busy) return; // a long lab job is running: skip drawing so it gets the CPU/GPU
  resize();
  const m = S.model; if (!m) { gl.clearColor(0.05, 0.065, 0.055, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
  tickAnim(dt);
  if (S.cycle) { S.cycleT += raw; if (S.cycleT > 20) step(1); }
  const c = S.cam;
  if (S.spin && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) c.yaw += dt * 0.25;
  c.dist = Math.max(m.radius * 0.12, Math.min(m.radius * 8, c.dist));
  const env = ENVS[S.env], eye = camPos();
  m4.perspective(proj, c.fov, canvas.width / canvas.height, m.radius * 0.02, m.radius * 60); m4.lookAt(view, eye, c.target, [0, 1, 0]); m4.mul(vp, proj, view); m4.invert(ivp, vp);
  const az = S.az * Math.PI / 180, el = S.el * Math.PI / 180, sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const R = m.radius * 1.25, ctr = m.center;
  m4.lookAt(lview, [ctr[0] + sun[0] * R * 3, ctr[1] + sun[1] * R * 3, ctr[2] + sun[2] * R * 3], ctr, Math.abs(sun[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0]); m4.ortho(lproj, -R, R, -R, R, R * 0.5, R * 5.5); m4.mul(lvp, lproj, lview);
  const holo = S.skin === 6;

  // shadow pass
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
  if (S.shadows) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFB); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    P.depth.use(); P.depth.m('u_viewProj', lvp); P.depth.i('u_bones', 0); P.depth.f('u_inflate', 0); P.depth.f('u_objScale', 1);
    if (!holo) { drawModel(P.depth, 'shadow'); for (const pm of S.props) drawModel(P.depth, 'shadow', pm); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const k = holo ? 0.25 : 1; const dim = v => [v[0] * k, v[1] * k, v[2] * k];
  drawSkyGround(m, env, sun, lvp, vp, ivp, eye, 0, dim);
  // toon outline
  if (S.skin === 5) { gl.enable(gl.CULL_FACE); P.flat.use(); P.flat.m('u_viewProj', vp); P.flat.i('u_bones', 0); P.flat.f('u_inflate', m.radius * 0.0028); P.flat.f('u_objScale', 1); P.flat.v4('u_color', [0.03, 0.025, 0.02, 1]); drawModel(P.flat, 'outline'); gl.cullFace(gl.BACK); }
  // model
  const M = P.main; M.use();
  M.m('u_viewProj', vp); M.m('u_lightVP', lvp); M.v3('u_cam', eye); M.v3('u_sunDir', sun); M.v3('u_sunCol', env.sun); M.v3('u_skyCol', env.sky); M.v3('u_gndCol', env.gnd); M.v3('u_fogCol', env.fog);
  M.f('u_exposure', S.expo); M.f('u_time', S.time); M.f('u_fog', env.fogD * 6.5 / m.radius); M.f('u_ambient', env.amb); M.f('u_inflate', 0); M.f('u_objScale', m.objScale); M.f('u_water', env.water ? 1 : 0);
  M.f('u_normalStrength', S.nstr); M.f('u_specBoost', S.spec); M.f('u_roughMul', S.rough); M.f('u_texScale', 1 / S.tscale);
  M.f('u_mAlbedo', S.maps.albedo); M.f('u_mNormal', S.maps.normal); M.f('u_mSpec', S.maps.spec); M.f('u_mRough', S.maps.rough); M.f('u_mAO', S.maps.ao); M.f('u_mEmis', S.maps.emis * (S.glow ?? 1)); M.f('u_shadowOn', S.shadows ? 1 : 0);
  M.i('u_skin', S.skin); M.f('u_selJoint', S.selJoint); M.i('u_bones', 0); M.i('u_tBase', 1); M.i('u_tNormal', 2); M.i('u_tMR', 3); M.i('u_tOcc', 4); M.i('u_tEmis', 5); M.i('u_tSpec', 6); M.i('u_tRough', 7); M.i('u_tScale', 8); M.i('u_tShadow', 9); M.i('u_tHeight', 13); M.i('u_tPaint', 14); M.i('u_tBump', 15); M.i('u_pA', 10); M.i('u_pN', 11); M.i('u_pS', 12); M.f('u_microK', 0.32);
  // reflection probe: captured again when the scene changes, and every 6th frame while a clip plays (the ground may be scrolling)
  const psig = [S.mi, S.env, S.rocks, S.ground, S.props.length, S.az, S.el, S.expo].join('|');
  if (S.refl && !holo && (psig !== PROBE.sig || (S.anim.playing && ++PROBE.n % 6 === 0))) {
    captureProbe(m, env, sun, lvp); PROBE.sig = psig;
    M.use(); M.m('u_viewProj', vp); M.v3('u_cam', eye); M.f('u_objScale', m.objScale); M.i('u_skin', S.skin);
  }
  M.f('u_raw', 0); M.f('u_hasProbe', S.refl && PROBE.tex && !holo ? 1 : 0); M.f('u_probeLod', PROBE.lod); M.v3('u_probeC', m.center); M.f('u_probeR', m.radius * 6);
  M.f('u_groundY', m.min[1] - ((m.entry && m.entry.lift) || 0)); M.i('u_probe', 17); gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_CUBE_MAP, PROBE.tex && S.refl ? PROBE.tex : (PROBE.dummy || null));
  M.f('u_mir', 0); MIR.live = false;
  if (S.refl && !holo && S.skin < 5 && !S.wire) { const live = drawMirrors(m, env, sun, lvp, eye); if (live) { M.m('u_viewProj', vp); M.v3('u_cam', eye); M.f('u_raw', 0); M.f('u_objScale', m.objScale); M.i('u_skin', S.skin); gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_CUBE_MAP, PROBE.tex || PROBE.dummy); } MIR.live = live; }
  if (holo) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); drawModel(M, 'opaque'); drawModel(M, 'blend'); gl.depthMask(true); gl.disable(gl.BLEND); }
  else { drawModel(M, 'opaque'); M.f('u_objScale', 1); M.i('u_skin', 0); for (const pm of S.props) drawModel(M, 'opaque', pm); M.i('u_skin', S.skin); M.f('u_objScale', m.objScale); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); drawModel(M, 'blend'); gl.depthMask(true); gl.disable(gl.BLEND); }
  // overlays
  if (S.wire) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
    P.flat.use(); P.flat.m('u_viewProj', vp); P.flat.i('u_bones', 0); P.flat.f('u_inflate', m.radius * 0.0006); P.flat.f('u_objScale', 1); P.flat.v4('u_color', [0.94, 0.63, 0.13, 0.42]); drawModel(P.flat, 'wire');
    gl.disable(gl.BLEND); gl.depthFunc(gl.LESS);
  }
  if (S.bones && m.skins.length) {
    const seg = [], pt = [];
    for (const s of m.skins) { const set = new Set(s.joints); for (const j of s.joints) { const n = m.nodes[j]; pt.push(n.world[12], n.world[13], n.world[14]); if (n.parent >= 0 && set.has(n.parent)) { const q = m.nodes[n.parent].world; seg.push(q[12], q[13], q[14], n.world[12], n.world[13], n.world[14]); } } }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(lineVAO); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
    P.line.use(); P.line.m('u_viewProj', vp); P.line.f('u_ps', 6 * Math.min(window.devicePixelRatio || 1, 2));
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seg), gl.DYNAMIC_DRAW); P.line.v4('u_color', [0.35, 0.95, 1, 1]); gl.drawArrays(gl.LINES, 0, seg.length / 3);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pt), gl.DYNAMIC_DRAW); P.line.v4('u_color', [1, 1, 1, 1]); gl.drawArrays(gl.POINTS, 0, pt.length / 3);
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  }
  // drifting particles underwater
  if (env.water) drawSnow(m, vp);
  for (const h of HOOKS.draw) { try { h({ vp, eye, m }); } catch (e) { console.error(e); } }
  // timeline
  if (m.anims[S.anim.cur] && document.activeElement !== $('scrub')) $('scrub').value = S.anim.t / m.anims[S.anim.cur].dur;
}

const SNOW_N = 700, snowSeed = new Float32Array(SNOW_N * 4).map(() => Math.random()), snowPos = new Float32Array(SNOW_N * 3);
function drawSnow(m, vpM) {
  const box = m.radius * 2.6, t = S.time, ctr = m.center;
  const wrap = v => ((v % 1) + 1) % 1;
  for (let i = 0; i < SNOW_N; i++) {
    const a = snowSeed[i * 4], b = snowSeed[i * 4 + 1], c = snowSeed[i * 4 + 2], d = snowSeed[i * 4 + 3];
    snowPos[i * 3] = ctr[0] + (wrap(a + 0.004 * Math.sin(t * 0.3 + d * 9)) - 0.5) * box;
    snowPos[i * 3 + 1] = ctr[1] + (wrap(b - t * (0.004 + 0.006 * d)) - 0.5) * box * 0.6;
    snowPos[i * 3 + 2] = ctr[2] + (wrap(c - S.scroll / box) - 0.5) * box;
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
  gl.bindVertexArray(lineVAO); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, snowPos, gl.DYNAMIC_DRAW);
  P.line.use(); P.line.m('u_viewProj', vpM); P.line.f('u_ps', 2.2 * Math.min(window.devicePixelRatio || 1, 2)); P.line.v4('u_color', [0.55, 0.75, 0.8, 0.28]);
  gl.drawArrays(gl.POINTS, 0, SNOW_N);
  gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND);
}

// ------------------------------------------------------------------ UI
function updateStats() { const m = S.model; if (!m) return; $('stats').textContent = `${m.tris.toLocaleString()} tris · ${m.bones} bones · ${m.anims.length} clips · ${fps} fps`; }
function chip(label, small, on) { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-pressed', 'false'); const s = document.createElement('span'); s.textContent = label; b.append(s); if (small) { const sm = document.createElement('small'); sm.textContent = small; b.append(sm); } b.addEventListener('click', on); return b; }
function syncUI() {
  const m = S.model, A = S.anim;
  [...$('clips').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === A.cur)));
  [...$('skins').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === S.skin)));
  [...$('envs').children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.env === S.env)));
  if (window.LabNav) window.LabNav.sync(); if (window.LabAnim && LabAnim.sync) LabAnim.sync();
  $('clipname').textContent = m && m.anims.length && m.anims[A.cur] ? m.anims[A.cur].name : (m && m.anims.length ? 'rest pose' : 'no clips');
  $('pause').textContent = A.playing ? 'Pause' : 'Play'; $('pause').setAttribute('aria-pressed', String(!A.playing));
  for (const id of ['loop', 'sound', 'spin', 'wire', 'bones', 'shadows', 'ground', 'rocks', 'refl', 'cycle']) $(id).setAttribute('aria-pressed', String(id === 'loop' ? A.loop : S[id]));
  for (const [key] of MAPS) { const row = $('map-' + key); if (row) { row.querySelector('.src').textContent = S.ov[key] ? 'your image' : mapSource(key); row.querySelector('.clr').hidden = !S.ov[key]; } }
}
function mapSource(key) {
  const m = S.model; if (!m) return ''; const f = MAPS.find(x => x[0] === key)[2]; let has = false, proc = false;
  for (const ms of m.meshes) for (const p of ms) { if (p.mat.proc) proc = true; if (key === 'rough' ? p.mat.tMR : p.mat[f]) has = true; }
  if (S.photo && m.meshes.some(ms => ms.some(p => p.mat.photo)) && ['albedo', 'normal', 'spec', 'rough', 'ao'].includes(key)) return 'photo-derived + procedural';
  if (has) return 'from file'; if (proc) return key === 'emis' ? 'Ember skin only' : key === 'albedo' ? 'vertex colour + procedural' : 'procedural'; return 'none in this model';
}
const step = d => { S.cycleT = 0; showModel(window.LabNav ? window.LabNav.step(d) : S.mi + d); };   // through the set chosen in the library
function buildUI() {
  SKINS.forEach(([n, s], i) => $('skins').append(chip(n, s, () => { S.skin = i; syncUI(); })));
  for (const [key, e] of Object.entries(ENVS)) { const b = chip(e.label, '', () => setEnv(key)); b.dataset.env = key; $('envs').append(b); }
  buildModelChips();
  $('prev').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input')) return;
    if (e.key === ']' || e.key === 'PageDown') { step(1); e.preventDefault(); }
    else if (e.key === '[' || e.key === 'PageUp') { step(-1); e.preventDefault(); }
  });
  for (const [key, label] of MAPS) {
    const row = document.createElement('div'); row.className = 'maprow'; row.id = 'map-' + key;
    row.innerHTML = `<label for="sw-${key}">${label}<span class="src"></span></label><span class="inline"><button class="chip mini clr" hidden aria-label="Remove your ${label} image">Remove</button><button class="chip mini ld" aria-label="Load an image for ${label}">Load…</button></span><input type="checkbox" class="sw" id="sw-${key}" checked aria-label="${label} map on">`;
    row.querySelector('.sw').addEventListener('change', e => { S.maps[key] = e.target.checked ? 1 : 0; });
    row.querySelector('.ld').addEventListener('click', () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { const bmp = await createImageBitmap(f, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); S.ov[key] = texFromImage(bmp, key === 'albedo' || key === 'emis'); S.maps[key] = 1; $('sw-' + key).checked = true; syncUI(); } catch (e) { toast('That image could not be read. Try a PNG or JPEG.', 4000); } }; inp.click(); });
    row.querySelector('.clr').addEventListener('click', () => { gl.deleteTexture(S.ov[key]); delete S.ov[key]; syncUI(); });
    $('maplist').append(row);
  }
  const slider = (id, key, fmt, obj = S) => { $(id).addEventListener('input', e => { obj[key] = +e.target.value; $(id + '-o').textContent = fmt(obj[key]); }); };
  slider('speed', 'speed', v => v.toFixed(2) + '×', S.anim); slider('nstr', 'nstr', v => v.toFixed(2)); slider('spec', 'spec', v => v.toFixed(2)); slider('rough', 'rough', v => v.toFixed(2)); slider('tscale', 'tscale', v => v.toFixed(2));
  slider('az', 'az', v => v + '°'); slider('el', 'el', v => v + '°'); slider('expo', 'expo', v => v.toFixed(2));
  for (const id of ['sound', 'spin', 'wire', 'bones', 'shadows', 'ground', 'rocks', 'refl', 'cycle']) $(id).addEventListener('click', () => { S[id] = !S[id]; S.cycleT = 0; if (id === 'sound' && S.sound) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) { } } syncUI(); });
  $('rocks').addEventListener('click', () => placeRocks());
  $('sw-photo').addEventListener('change', e => { S.photo = e.target.checked; syncUI(); });
  $('loop').addEventListener('click', () => { S.anim.loop = !S.anim.loop; syncUI(); });
  $('pause').addEventListener('click', () => { S.anim.playing = !S.anim.playing; syncUI(); });
  $('scrub').addEventListener('input', e => { const m = S.model; if (!m || !m.anims[S.anim.cur]) return; S.anim.t = +e.target.value * m.anims[S.anim.cur].dur * 0.9999; S.anim.fade = 1; S.anim.fired = true; if (m.live) m.live.pace = null; LabAnim.jump(m); });
  $('scrub').addEventListener('change', e => e.target.blur());
  document.querySelectorAll('#views button').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  document.querySelectorAll('#tabs [data-tab]').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#tabs [data-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === 'p-' + b.dataset.tab)); $('panel').classList.remove('closed'); $('collapse').textContent = '▾';
  }));
  $('collapse').addEventListener('click', () => { const c = $('panel').classList.toggle('closed'); $('collapse').textContent = c ? '▴' : '▾'; $('collapse').setAttribute('aria-label', c ? 'Expand panel' : 'Collapse panel'); });
  $('open').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', e => { openFiles([...e.target.files]); e.target.value = ''; });
  const stage = $('stage');
  stage.addEventListener('dragover', e => { e.preventDefault(); $('drop').style.display = 'flex'; });
  stage.addEventListener('dragleave', () => { $('drop').style.display = 'none'; });
  stage.addEventListener('drop', e => { e.preventDefault(); $('drop').style.display = 'none'; openFiles([...e.dataTransfer.files]); });
}
async function openFiles(files) {
  const main = files.find(f => /\.(glb|gltf)$/i.test(f.name));
  if (!main) { toast('Choose a .glb or .gltf file. Pick its .bin and textures in the same selection.', 5000); return; }
  const ext = new Map(files.map(f => [f.name.toLowerCase(), f]));
  toast('Loading ' + main.name + '…');
  const name = main.name.replace(/\.(glb|gltf)$/i, '');
  try {
    const m = await loadGLTF(await main.arrayBuffer(), name, ext);
    const e = { id: 'file' + Date.now(), name, about: 'Opened from ' + main.name + '.', file: /\.glb$/i.test(main.name) ? main : null };
    MODELS.push(e); S.cache.set(e.id, m); buildModelChips(); toast('');
    showModel(MODELS.length - 1);
    if (window.LabSlimUI) setTimeout(() => window.LabSlimUI.offer(e, m), 400);   // a raw AI mesh (Tripo and the like) is far heavier than a phone can draw smoothly
  } catch (e) { console.error(e); toast('Could not load ' + main.name + '. ' + e.message, 7000); }
}
function showPhotoMaps(m) {
  let pm = null; for (const ms of m.meshes) for (const p of ms) if (p.mat.photo) pm = p.mat.photo;
  $('photosec').hidden = !pm; $('thumbs').textContent = '';
  if (!pm) return;
  ['Albedo', 'Normal', 'Spec · rough · cavity'].forEach((label, i) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; cv.getContext('2d').drawImage(pm.bitmaps[i], 0, 0, 256, 256);
    const f = document.createElement('figure'), im = document.createElement('img'), c = document.createElement('figcaption');
    im.src = cv.toDataURL('image/jpeg', 0.85); im.alt = label + ' atlas'; c.textContent = label; f.append(im, c); $('thumbs').append(f);
  });
}
function setModel(m) {
  S.model = m; S.scroll = 0; S.scrollX = 0; showPhotoMaps(m);
  $('mname').textContent = m.entry ? m.entry.name : m.name;
  $('about').textContent = (m.entry && m.entry.about) || '';
  const A = S.anim; A.cur = -1; A.prev = -1; A.base = -1; A.fade = 1; A.t = 0;
  $('clips').textContent = '';
  m.anims.forEach((a, i) => $('clips').append(chip(a.name, a.loop ? 'loop' : a.dur.toFixed(1) + ' s', () => tapClip(i))));
  if (!m.anims.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'This model has no animation clips.'; $('clips').append(p); }
  else { let i = m.anims.findIndex(a => /idle/i.test(a.name)); playClip(i < 0 ? 0 : i); }
  setView((m.entry && m.entry.view) || '34'); updateStats(); syncUI();
  for (const h of HOOKS.model) { try { h(m); } catch (e) { console.error(e); } }
  placeRocks();
}
function setModelClips(m) {
  const A = S.anim; if (!m.anims[A.cur]) { A.cur = -1; A.t = 0; } A.prev = -1; A.fade = 1; if (!m.anims[A.base] || !m.anims[A.base].loop) A.base = -1;
  $('clips').textContent = '';
  m.anims.forEach((a, i) => $('clips').append(chip(a.name, a.loop ? 'loop' : a.dur.toFixed(1) + ' s', () => tapClip(i))));
  if (!m.anims.length) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'This model has no animation clips.'; $('clips').append(p); }
  syncUI();
}
function setEnv(key) {
  const e = ENVS[key]; if (!e) return;
  setTimeout(placeRocks, 0);
  S.env = key; S.az = e.az; S.el = e.el; $('az').value = e.az; $('el').value = e.el; $('az-o').textContent = e.az + '°'; $('el-o').textContent = e.el + '°'; syncUI();
}
function buildModelChips() {
  if (window.LabNav) window.LabNav.rebuild();   // the library and the row in the Model tab: lab-nav.js
  syncUI();
}
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = () => { s.remove(); res(); }; s.onerror = () => rej(new Error('could not fetch ' + src)); document.head.append(s); });
}
let packed = null;
async function entryBuffer(e) {
  if (e.buf) return e.buf;
  // packed.json names the models that also lie here as plain binary (bin/<id>.bin, a quarter smaller than the script): src/pack_bin.py
  packed = packed || fetch('packed.json').then(r => r.ok ? r.json() : []).catch(() => []);
  let raw = null; if ((await packed).includes(e.id)) raw = await fetch('bin/' + e.id + '.bin').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Uint8Array(b)).catch(() => null);
  if (!raw) {
    if (!window[e.key]) await loadScript(e.src);
    if (!window[e.key]) throw new Error(e.src + ' did not define the model');
    raw = b64(',' + window[e.key]); window[e.key] = null;
  }
  if (e.deflate) {
    if (!window.DecompressionStream) throw new Error('this browser cannot decompress the model; update it');
    e.buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  } else e.buf = raw.buffer;
  return e.buf;
}
// ---- memory: only the last few models stay loaded. Every model used to stay in memory (its decoded file and all its GPU
// textures and buffers), so after a dozen big models a phone ran out of memory and every later load failed.
const KEEP = (navigator.deviceMemory && navigator.deviceMemory >= 8) || !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 4 : 2;
function disposeModel(m) {
  if (!m || m === S.model || m._disposed) return; m._disposed = true; const T = new Set();
  for (const ps of m.meshes) for (const p of ps) {
    gl.deleteVertexArray(p.vao); for (const b of Object.values(p.bufs || {})) gl.deleteBuffer(b); if (p.wire) gl.deleteBuffer(p.wire);
    const t = p.mat; if (t) { for (const k of ['tBase', 'tNormal', 'tMR', 'tOcc', 'tEmis', 'tSpec', 'tHeight', 'tPaint', 'tBump']) { if (t[k]) T.add(t[k]); if (t._orig && t._orig[k]) T.add(t._orig[k]); } if (t.photo) for (const k of ['a', 'n', 's']) T.add(t.photo[k]); }
  }
  for (const sk of m.skins) if (sk.tex) T.add(sk.tex);
  for (const t of T) if (t && !t.shared && !(window.LabHost && LabHost.materials && LabHost.materials.shared && LabHost.materials.shared.has(t))) gl.deleteTexture(t);
  for (const b of m.bitmaps || []) if (b && b.close) b.close(); m.bitmaps = null;
}
function trimCache(keepId) {
  const ids = [...S.cache.keys()];
  while (S.cache.size > KEEP) { const id = ids.shift(); if (id === keepId) { ids.push(id); continue; } const m = S.cache.get(id); S.cache.delete(id); disposeModel(m); const e = MODELS.find(x => x.id === id); if (e && !e.keepBuf) e.buf = null; }
}
let loadSeq = 0;
async function showModel(i) {
  const n = MODELS.length; i = ((i % n) + n) % n;
  const e = MODELS[i], seq = ++loadSeq;
  S.mi = i; syncUI();
  try {
    let m = S.cache.get(e.id);
    if (!m) {
      toast('Loading the ' + e.name + '…');
      const buf = await entryBuffer(e); if (seq !== loadSeq) return;
      m = await loadGLTF(buf, e.name, e.ext); S.cache.set(e.id, m); e.buf = null;
    }
    if (seq !== loadSeq) return;
    m.entry = e; toast(''); S.cache.delete(e.id); S.cache.set(e.id, m);
    const swap = () => { setModel(m); if (e.env) setEnv(e.env); canvas.classList.remove('swap'); trimCache(e.id); };
    if (S.model && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) { canvas.classList.add('swap'); setTimeout(swap, 180); } else swap();
  } catch (err) { console.error(err); if (seq === loadSeq) toast('The ' + e.name + ' could not be loaded (' + err.message + '). Try the other models with ‹ ›.', 7000); }
}
// ------------------------------------------------------------------ scene rocks: the reduced Rock Smasher set, scattered round the model in outdoor scenes
let rockSet = null, rockLoad = null, rockProp = null;
function placeRocks() {
  S.props = S.props.filter(p => p !== rockProp); rockProp = null;
  const m = S.model, env = ENVS[S.env]; if (!m || !S.rocks || !env || !env.rocks || S.mode !== 'view' || (m.entry && m.entry.id === 'rocks')) return;
  if (!rockSet) { if (!rockLoad) { const e = MODELS.find(x => x.id === 'rocks'); rockLoad = entryBuffer(e).then(b => loadGLTF(b, e.name, e.ext)).then(r => { rockSet = r; placeRocks(); }).catch(err => { console.error(err); }); } return; }
  const all = rockSet.nodes.filter(n => n.mesh !== undefined && n.mesh !== null && n.mesh >= 0), pick = re => all.filter(n => re.test(n.name)); if (!all.length) return;
  let seed = 7; for (const ch of (m.name || 'model')) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const R = m.radius, k = Math.min(2.2, Math.max(0.45, R / 3.5)), nodes = [], put = [];
  const place = (list, count, r0, r1, s0, s1, back) => {      // back: landmarks go behind the model as seen from the camera
    for (let i = 0, tries = 0; list.length && i < count && tries < 400; tries++) {
      const s = list[Math.floor(rnd() * list.length)], a = rnd() * 6.2832, d = R * (r0 + (r1 - r0) * rnd()) + 0.4, sc = k * (s0 + (s1 - s0) * rnd()), yaw = rnd() * 6.2832;
      let da = a - S.cam.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if (back ? Math.abs(da) < 1.3 : (Math.abs(da) < 0.55 && d > R * 1.2)) continue;
      const x = m.center[0] + d * Math.sin(a), z = m.center[2] + d * Math.cos(a); if (put.some(q => Math.hypot(q[0] - x, q[1] - z) < (q[2] + sc) * 0.8)) continue;
      const c = Math.cos(yaw) * sc, sn = Math.sin(yaw) * sc; nodes.push({ name: s.name, mesh: s.mesh, world: new Float32Array([c, 0, -sn, 0, 0, sc, 0, 0, sn, 0, c, 0, x, s.world[13] * sc, z, 1]) }); put.push([x, z, sc]); i++;
    }
  };
  place(pick(/^(spire|hoodoo|arch)/), 5, 2.3, 3.6, 1.3, 2.2, true); place(pick(/^(boulder|slab|lava)/), 12, 1.0, 2.7, 0.6, 1.4, false); place(pick(/^(pebbles|pile|smooth|cairn)/), 14, 0.75, 2.2, 0.5, 1.0, false);
  rockProp = { name: 'Scene rocks', nodes, order: nodes.map((_, i) => i), meshes: rockSet.meshes, skins: [] }; S.props.push(rockProp);
}
// ------------------------------------------------------------------ plug-in services
function camRay(cx, cy) {
  const r = canvas.getBoundingClientRect(), x = (cx - r.left) / r.width * 2 - 1, y = 1 - (cy - r.top) / r.height * 2;
  const p = (z) => { const v = [x, y, z, 1], o = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) o[i] += ivp[k * 4 + i] * v[k]; return [o[0] / o[3], o[1] / o[3], o[2] / o[3]]; };
  const a = p(-1), b = p(1), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1;
  return { o: a, d: [d[0] / l, d[1] / l, d[2] / l], sx: cx - r.left, sy: cy - r.top };
}
/** project a world point to CSS pixels in the canvas (null if behind the camera) */
function project(p) {
  const v = [p[0], p[1], p[2], 1], o = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) o[i] += vp[k * 4 + i] * v[k];
  if (o[3] <= 0) return null; const r = canvas.getBoundingClientRect();
  return [(o[0] / o[3] * 0.5 + 0.5) * r.width, (0.5 - o[1] / o[3] * 0.5) * r.height, o[2] / o[3]];
}
function drawLines(pts, color, opt = {}) {
  if (!pts.length) return;
  if (opt.noDepth) gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(lineVAO); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, pts instanceof Float32Array ? pts : new Float32Array(pts), gl.DYNAMIC_DRAW);
  P.line.use(); P.line.m('u_viewProj', vp); P.line.f('u_ps', (opt.size || 6) * Math.min(window.devicePixelRatio || 1, 2)); P.line.v4('u_color', color);
  gl.drawArrays(opt.points ? gl.POINTS : (opt.strip ? gl.LINE_STRIP : gl.LINES), 0, pts.length / 3);
  gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
}
const drawPoints = (pts, color, size = 8, noDepth = true) => drawLines(pts, color, { points: true, size, noDepth });
/** Render a model orthographically along a view axis. Returns {color, depth} canvases (alpha = coverage; depth: white = nearest). */
const capFB = { fb: null, size: 0, col: null, dep: null };
function renderOrtho(m, axes, size = 512, extentPad = 1.04) {
  if (capFB.size !== size) {
    if (capFB.fb) { gl.deleteFramebuffer(capFB.fb); gl.deleteTexture(capFB.col); gl.deleteRenderbuffer(capFB.dep); }
    capFB.fb = gl.createFramebuffer(); capFB.col = tex2D(size, size, null, { wrap: gl.CLAMP_TO_EDGE }); capFB.dep = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, capFB.dep); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size);
    gl.bindFramebuffer(gl.FRAMEBUFFER, capFB.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, capFB.col, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, capFB.dep);
    capFB.size = size;
  }
  const c = m.center, half = [(m.max[0] - m.min[0]) / 2, (m.max[1] - m.min[1]) / 2, (m.max[2] - m.min[2]) / 2];
  const ext = a => Math.abs(a[0]) * half[0] + Math.abs(a[1]) * half[1] + Math.abs(a[2]) * half[2];
  const eu = ext(axes.u), ev = ext(axes.v), ed = ext(axes.d), e = Math.max(eu, ev) * extentPad;
  const V = m4.create(), Pm = m4.create(), VP = m4.create();
  m4.lookAt(V, [c[0] + axes.d[0] * ed * 3, c[1] + axes.d[1] * ed * 3, c[2] + axes.d[2] * ed * 3], c, axes.v);
  m4.ortho(Pm, -e, e, -e, e, ed * 1.9, ed * 4.1); m4.mul(VP, Pm, V);
  const out = {};
  gl.bindFramebuffer(gl.FRAMEBUFFER, capFB.fb); gl.viewport(0, 0, size, size); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  for (const kind of ['color', 'depth']) {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    P.cap.use(); P.cap.m('u_viewProj', VP); P.cap.i('u_bones', 0); P.cap.f('u_inflate', 0); P.cap.f('u_objScale', 1); P.cap.i('u_kind', kind === 'color' ? 0 : 1); P.cap.v3('u_dir', axes.d);
    P.cap.v3('u_c', c); P.cap.f('u_ed', ed);
    drawModel(P.cap, 'shadow', m);
    const px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const cx = cv.getContext('2d'), id = cx.createImageData(size, size);
    for (let y = 0; y < size; y++) id.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    cx.putImageData(id, 0, 0); out[kind] = cv;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
  out.worldSize = 2 * e; out.depthExtent = 2 * ed;
  return out;
}
/** add an in-memory model to the gallery and show it */
function addModel(model, name, about, opt = {}) {
  const e = { id: 'lab' + Date.now() + Math.random().toString(36).slice(2, 6), name, about: about || '', view: opt.view, env: opt.env };
  MODELS.push(e); S.cache.set(e.id, model); buildModelChips(); return showModel(MODELS.length - 1);
}
function replaceModel(model) { // swap the model behind the current gallery entry
  const e = MODELS[S.mi]; S.cache.set(e.id, model); model.entry = e; setModel(model);
}

buildUI(); syncUI(); resize();
new ResizeObserver(resize).observe(canvas);
requestAnimationFrame(frame);
let first = 0; try { first = Math.max(0, MODELS.findIndex(e => e.id === JSON.parse(localStorage.getItem('rml.nav')).last)); } catch (e) { }   // where the viewer left off
showModel(first);
window.__viewer = { S, playClip, setView, showModel, MODELS };
/* Lab host API: everything a workspace module may use. Modules never touch viewer internals beyond this. */
canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); toast('The graphics memory ran out and the view stopped. Reload the page to continue.', 15000); });
window.LabHost = { entryBuffer, clipCurve, playSound, disposeModel, trimCache, placeRocks, gl, S, m4, P, HOOKS, MODELS, TEXSRC, toast, chip, syncUI, loadGLTF, setModel, showModel, addModel, replaceModel, setView, playClip, updateWorld, computeBounds, sampleClip, copyPose, camRay, project, drawLines, drawPoints, renderOrtho, tex2D, fitDist, setEnv, updateStats, setModelClips, camPos, refreshModels: buildModelChips, get canvas() { return canvas; } };
for (const fn of (window.LAB_READY || [])) fn(window.LabHost);
LabAnim.controls(window.LabHost);
