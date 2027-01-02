'use strict';
const $ = id => document.getElementById(id), cv = $('gl');
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.LENS_TEST });
const fail = m => { $('err').hidden = false; $('err').textContent = m; $('load').hidden = true; };
const DEMO = {}; // test hooks
{
  if (!gl) { fail('This page needs WebGL 2, which this browser does not offer.'); throw new Error('no webgl2'); }
  const F32 = gl.getExtension('EXT_color_buffer_float'), F16 = gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
  if (!F32 && !F16) { fail('This device cannot draw high-range colour, which every lens effect here depends on.'); throw new Error('no float targets'); }

  // ------------------------------------------------------------------ small maths and GL helpers
  const V = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm: a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, len: a => Math.hypot(...a) };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const viewM = (e, r, u, f) => new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -V.dot(r, e), -V.dot(u, e), V.dot(f, e), 1]);
  const persp = (tx, ty, n, f, sx = 0, sy = 0) => new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, sx, sy, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
  const ortho = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
  const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;

  const progs = {};
  function compile(name, vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); (p.sh = p.sh || []).push(h); } gl.linkProgram(p); progs[name] = { p, u: {}, vs, fs, ok: false }; }
  function ready(P, name) { if (P.ok) return; if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { const l = P.p.sh.map(h => gl.getShaderInfoLog(h)).join('\n') + (gl.getProgramInfoLog(P.p) || ''); fail('A shader did not build (' + name + ').\n' + l.slice(0, 900)); throw new Error(name + ': ' + l); } const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i); P.u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(P.p, a.name), t: a.type }; } P.ok = true; }
  let cur = null, unit = 0;
  function use(name, vals) { const P = progs[name]; ready(P, name); gl.useProgram(P.p); cur = P; unit = 0; for (const k in P.u) if (vals && vals[k] !== undefined) setU(k, vals[k]); else if (UN[k] !== undefined) setU(k, UN[k]); }
  function setU(k, v) {
    const u = cur.u[k]; if (!u) return; const t = u.t;
    if (t === gl.SAMPLER_2D || t === gl.SAMPLER_2D_SHADOW) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); gl.uniform1i(u.l, unit++); }
    else if (t === gl.FLOAT) gl.uniform1f(u.l, v); else if (t === gl.INT) gl.uniform1i(u.l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(u.l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(u.l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(u.l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.l, false, v);
  }
  const FM = { h4: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], f4: [gl.RGBA32F, gl.RGBA, gl.FLOAT], b1: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] };
  const T = {};
  function mkTex(w, h, f, lin, mip) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const lv = mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(gl.TEXTURE_2D, lv, f[0], w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  function rt(name, w, h, o = {}) { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); let r = T[name]; if (r && r.w === w && r.h === h) return r; if (r) { gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.fb); if (r.tex2) gl.deleteTexture(r.tex2); if (r.rb) gl.deleteRenderbuffer(r.rb); } r = T[name] = { w, h, tex: mkTex(w, h, FM[o.f || 'h4'], o.lin !== false, o.mip), fb: gl.createFramebuffer(), fresh: true }; gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.tex, 0); if (o.two) { r.tex2 = mkTex(w, h, FM.h4, true); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, r.tex2, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); r.vel = { tex: r.tex2 }; } if (o.depth) { r.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r.rb); } gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return r; }
  const to = r => { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.fb : null); gl.viewport(0, 0, r ? r.w : cv.width, r ? r.h : cv.height); };
  const vaoE = gl.createVertexArray();
  function pass(name, dst, vals, blend) { use(name, vals); to(dst); if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } gl.bindVertexArray(vaoE); gl.drawArrays(gl.TRIANGLES, 0, 3); if (blend) gl.disable(gl.BLEND); }
  const mips = r => { gl.bindTexture(gl.TEXTURE_2D, r.tex); gl.generateMipmap(gl.TEXTURE_2D); };

  // ------------------------------------------------------------------ build
  compile('scene', SH.sceneVS, SH.sceneFS); compile('sky', SH.skyVS, SH.skyFS); compile('depth', SH.depthVS, SH.depthFS); compile('spr', SH.sprVS, SH.sprFS); compile('fl', SH.flVS, SH.flFS);
  for (const k of ['copy', 'pre', 'tile', 'gather', 'fill', 'dofMix', 'velTile', 'blur', 'optics', 'down', 'up', 'bright', 'streak', 'add', 'bkBlur', 'ghost', 'smear', 'trail', 'meter', 'fftIn', 'fft', 'fftMul', 'final', 'look']) compile(k, SH.fsVS, SH[k]);
  function upload(mesh) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.v), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 4, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 52, o); }); const i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: mesh.i.length }; }
  const city = buildCity(), chart = buildChart(), G = { city: upload(city.mesh), chart: upload(chart.mesh), car: upload(buildCar()) }; DEMO.tris = city.mesh.i.length / 3; city.mesh = chart.mesh = null;
  const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  function inst(attrs, stride, max) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, stride * 4 * max, gl.DYNAMIC_DRAW); attrs.forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null); return { vao, b, d: new Float32Array(stride * max), stride }; }
  const SPR = inst([[1, 4, 0], [2, 4, 4]], 8, 900), FLR = inst([[1, 4, 0], [2, 4, 4], [3, 4, 8], [4, 4, 12]], 16, 400);
  const drawInst = (B, n) => { gl.bindVertexArray(B.vao); gl.bindBuffer(gl.ARRAY_BUFFER, B.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.d.subarray(0, n * B.stride)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
  // shadow maps
  const shadow = n => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { tex: t, fb, w: n, h: n, m: I4 }; };
  const S0 = shadow(2048), S1 = shadow(2048);
  const black = (() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); return { tex: t }; })();
  // dirt on the front glass, painted once
  const dirt = (() => {
    const c = document.createElement('canvas'), n = 1024; c.width = c.height = n; const g = c.getContext('2d'), R = rng(5); g.fillStyle = '#060606'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 90; k++) { const x = R() * n, y = R() * n, r = 24 + R() * 95, a = 0.03 + R() * 0.06, q = g.createRadialGradient(x, y, r * 0.2, x, y, r); q.addColorStop(0, `rgba(255,245,230,${a})`); q.addColorStop(0.85, `rgba(230,240,255,${a * 0.7})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (let k = 0; k < 1500; k++) { const r = 0.6 + Math.pow(R(), 5) * 9, a = 0.12 + R() * 0.5; g.fillStyle = `rgba(255,250,240,${a})`; g.beginPath(); g.ellipse(R() * n, R() * n, r, r * (0.6 + R() * 0.4), R() * 3, 0, 7); g.fill(); }
    g.lineCap = 'round'; for (let k = 0; k < 34; k++) { let x = R() * n, y = R() * n, a = R() * 6.3; g.strokeStyle = `rgba(255,250,240,${0.12 + R() * 0.28})`; g.lineWidth = 0.7 + R(); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 14; j++) { a += (R() - 0.5) * 0.8; x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); } g.stroke(); }
    g.lineWidth = 16; for (let k = 0; k < 22; k++) { g.strokeStyle = `rgba(255,255,255,${0.012 + R() * 0.03})`; g.beginPath(); const y = 150 + k * 34 + R() * 20; g.moveTo(60, y); g.bezierCurveTo(300, y - 120, 640, y - 150, 980, y - 40 + R() * 60); g.stroke(); }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); return { tex: t };
  })();

  // ------------------------------------------------------------------ glow kernels: iris -> Fourier transform -> star
  const fftOK = (() => { if (!F32) return false; const r = rt('probe', 4, 4, { f: 'f4', lin: false }); gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; })();
  function fft1(re, im, off, st, n) { for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = off + i * st, c = off + j * st; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; } } for (let L = 2; L <= n; L <<= 1) { const h = L >> 1, w0 = Math.cos(6.283185307179586 / L), w1 = -Math.sin(6.283185307179586 / L); for (let i = 0; i < n; i += L) { let c = 1, s = 0; for (let k = 0; k < h; k++) { const a = off + (i + k) * st, b = a + h * st, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; const q = c * w0 - s * w1; s = c * w1 + s * w0; c = q; } } } }
  const fft2 = (re, im, n) => { for (let y = 0; y < n; y++) fft1(re, im, y * n, 1, n); for (let x = 0; x < n; x++) fft1(re, im, x, n, n); };
  let kernKey = '', kernTex = null;
  function kernel(o, n) {
    const key = JSON.stringify([o.kind, o.n, o.dust, o.s, n]); if (key === kernKey) return kernTex; kernKey = key;
    const K = [0, 1, 2].map(() => new Float32Array(n * n)), sum = [0, 0, 0];
    if (o.kind === 'star') {
      const re = new Float32Array(n * n), im = new Float32Array(n * n), Ra = n * 0.25, sec = 6.283185 / o.n, R = rng(11), ss = [-0.33, 0, 0.33];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let m = 0; for (const a of ss) for (const b of ss) { const X = x - n / 2 + a, Y = y - n / 2 + b, r = Math.hypot(X, Y); if (r > Ra) continue; const t = ((Math.atan2(Y, X) + 0.26) % sec + sec) % sec - sec / 2; if (r * Math.cos(t) < Ra * Math.cos(sec / 2)) m += 1 / 9; } re[y * n + x] = m; }
      const dn = Math.round(o.dust * 130); for (let k = 0; k < dn; k++) { const cx = n / 2 + (R() - 0.5) * 2 * Ra, cy = n / 2 + (R() - 0.5) * 2 * Ra; if (k % 4) { const r = 1 + R() * 2.6; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < r * r) re[((cy | 0) + y) * n + (cx | 0) + x] *= 0.15; } else { let a = R() * 6.28, x = cx, y = cy; for (let j = 0; j < 46; j++) { a += (R() - 0.5) * 0.25; x += Math.cos(a); y += Math.sin(a); if (x > 0 && y > 0 && x < n && y < n) re[(y | 0) * n + (x | 0)] *= 0.2; } } }
      fft2(re, im, n); const P = new Float32Array(n * n); let e = 0; for (let i = 0; i < n * n; i++) { P[i] = re[i] * re[i] + im[i] * im[i]; e += P[i]; }
      const L = 12, col = [];
      for (let l = 0; l < L; l++) { const t = l / (L - 1), nm = 425 + 245 * t, g = (c, w) => Math.exp(-(((nm - c) / w) ** 2)); col.push([nm / 550, g(610, 45) + 0.25 * g(435, 20), g(545, 42), g(455, 32)]); }
      const at = (x, y) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; const a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b, a1 = (a + 1) % n, b1 = (b + 1) % n; return (P[b * n + a] * (1 - f) + P[b * n + a1] * f) * (1 - g) + (P[b1 * n + a] * (1 - f) + P[b1 * n + a1] * f) * g; };
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x < n / 2 ? x : x - n, Y = y < n / 2 ? y : y - n, r = Math.hypot(X, Y); if (r < 1.5) continue; const w = Math.pow(r / 8, 0.55) * Math.exp(-r / (n * 0.21)) * clamp((n * 0.44 - r) / (n * 0.1), 0, 1); if (w < 1e-5) continue; const i = y * n + x; for (const c of col) { const v = at(X / c[0], Y / c[0]) * w / (c[0] * c[0]); K[0][i] += v * c[1]; K[1][i] += v * c[2]; K[2][i] += v * c[3]; } }
    } else for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x < n / 2 ? x : x - n, Y = y < n / 2 ? y : y - n, r = Math.hypot(X, Y) / n / (o.s || 0.5), i = y * n + x, w = clamp((0.47 - Math.hypot(X, Y) / n) / 0.12, 0, 1); K[0][i] = w * (0.02 / Math.pow(r * r + 0.003, 1.15) + 9 * Math.exp(-r * 9)); K[1][i] = w * (0.02 / Math.pow(r * r + 0.003, 1.17) + 8 * Math.exp(-r * 9.6)); K[2][i] = w * (0.02 / Math.pow(r * r + 0.003, 1.19) + 7.6 * Math.exp(-r * 10)); }
    for (let c = 0; c < 3; c++) for (let i = 0; i < n * n; i++) sum[c] += K[c][i];
    const a = K[0].map(v => v / sum[0]), b = K[1].map(v => v / sum[1]); fft2(a, b, n); // both are even, so one transform gives both spectra
    const c = K[2].map(v => v / sum[2]), z = new Float32Array(n * n); fft2(c, z, n);
    const out = new Float32Array(n * n * 4); for (let i = 0; i < n * n; i++) { out[i * 4] = a[i]; out[i * 4 + 1] = b[i]; out[i * 4 + 2] = c[i]; out[i * 4 + 3] = 1; }
    if (kernTex) gl.deleteTexture(kernTex.tex); const t = mkTex(n, n, FM.f4, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.FLOAT, out); return kernTex = { tex: t };
  }

  // ------------------------------------------------------------------ state
  const byId = Object.fromEntries(FX.map(f => [f.id, f])), val = {}; FX.forEach(f => { val[f.id] = f.p.map(p => p.d); });
  const st = { on: new Set(['dof']), sel: 'dof', kit: 1, keep: false, follow: true, wipe: 0, play: true, scene: 0, q: 'auto', panel: true };
  const cam = { e: [0, 0, 0], yaw: 0, pitch: 0, focal: 50, fstop: 1.4, focus: 1, goal: 1, orb: 0, t: [0, 0, 0], cut: true, home: null };
  let time = 0, frame = 0, UN = {}, qs = 0.8, prevVP = I4, sceneDirty = true, over = [1, 1], lastU = {}, mv = [0, 0], evFresh = true;
  const SUN = V.nrm([-0.008, 0.2, -1]);
  const cars = [[-3.15, 1, -18, 9, [0.25, 0.02, 0.02]], [-3.15, 1, -62, 9, [0.5, 0.5, 0.52]], [-3.15, 1, -112, 9, [0.03, 0.07, 0.14]], [-7.05, -1, -34, 8, [0.55, 0.36, 0.04]], [-7.05, -1, -78, 8, [0.04, 0.05, 0.05]], [-7.05, -1, -128, 8, [0.3, 0.32, 0.3]]].map(c => ({ x: c[0], dir: c[1], z: c[2], sp: c[3], tint: c[4], m: I4, pm: I4 }));
  const hero = { x: -3.6, dir: 1, z: 400, sp: 0, tint: [0.62, 0.05, 0.03], m: I4, pm: I4, hero: true }; cars.push(hero); // only on the road for the motion blur shot
  const tr = { mode: 0, left: 0 }; let heldAt = -1, dblKey = '', evK = 0;
  const carM = c => { const s = c.dir > 0 ? 1 : -1; return new Float32Array([s, 0, 0, 0, 0, 1, 0, 0, 0, 0, s, 0, c.x, 0, c.z, 1]); };

  function setShot(name, extra) { const s = Object.assign({}, SHOTS[name], extra || {}); st.scene = s.s; cam.home = s; cam.e = s.e.slice(); cam.t = s.t.slice(); cam.orb = s.orb || 0; const d = V.nrm(V.sub(s.t, s.e)); cam.yaw = Math.atan2(d[0], -d[2]); cam.pitch = Math.asin(d[1]); cam.focal = s.f; cam.fstop = s.N; cam.focus = cam.goal = s.fo; cam.cut = true; sceneDirty = true; evFresh = true; rings(); segs(); }

  const NEUT = () => ({
    uTiltX: 0, uTiltY: 0, uField: 0, uDiopt: 0, uFocus2: 1, uDioptX: 0, uBlades: 0, uRound: 0, uRot: 0, uCat: 0, uPetz: 0, uPetzF: 1, uSqz: 1, uSA: 0, uOnion: 0, uOnionN: 6, uDonut: 0, uApod: 0, uLoca: 0, uMatte: 0, uShape: 0, uDust: 0,
    uDist: [0, 0, 0, 1], uFish: 0, uPani: 0, uCA: 0, uCAs: 0, uComa: 0, uSoft: 0, uDiff: 0, uHeat: 0, uPrism: 0, uPrismN: 5, uKal: 0, uDrops: 0, uDropS: 1, uFog: 0, uFogW: 0, uFrost: 0, uCrack: 0, uRoll: 0, uJel: 0, uZoom: 0, uAst: 0, uSmud: 0,
    uBloomK: 0, uConvK: 0, uDirtK: 0, uFlareK: 0, uStreakK: 0, uHal: 0, uMist: 0, uMistB: 0, uVeil: 0, uPurp: 0, uSmearK: 0, uTrailK: 0, uLeak: 0, uVig: [0, 1, 0.5, 1], uVigC: [0, 0, 0, 0], uCos4: 0, uCircle: 0, uCircS: 0.1, uAuto: 0, uManual: 1, uSharp: 0, uGrain: 0, uGrainS: 1, uGrainC: 0, uNoiseK: 0, uHot: 0, uLocH: 1, uLocS: 1, uGND: 0, uGNDp: 0, uBand: 0, uBandF: 5, uFilm: 0, uBars: 0, uPeak: 0, uLayers: 0, uBayer: 0, uHeld: 0, uAwb: 0, uDig: 0, uSand: 0, uEmb: 0, uStab: [0, 0, 1, 0], uWat: [0, 0, 0, 0], uSpl: [0, 0, 0, 0], uPower: 1, uFlash: 0, uFlashCut: 0, uIsCar: 0,
    uNV: [0, 0, 0, 0], uTherm: [0, 0, 0, 0], uIR: [0, 0, 0, 0], uScope: [0, 0, 0, 0], uVhs: [0, 0, 0, 0], uCctv: [0, 0, 0, 0], uDrone: [0, 0, 0, 0], uStock: [0, 0, 0, 0], uDbl: [0, 0, 0, 0], uFalse: [0, 0, 0, 0], uZeb: [0, 0, 0, 0], uWB: [1, 1, 1], uFilt: [1, 1, 1], uPola: 0
  });
  const noise1 = (x, s) => { const f = i => { const q = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return q - Math.floor(q); }, i = Math.floor(x), k = x - i, w = k * k * (3 - 2 * k); return (f(i) * (1 - w) + f(i + 1) * w) * 2 - 1; };
  // the same bend as lens() in the optics shader, used for the wide-render margin and for flare positions
  function lensJS(u, n, N) { const p = [n[0] * N[0], n[1] * N[1]], r2 = p[0] * p[0] + p[1] * p[1]; if (u.uFish > 0) { const r = Math.sqrt(r2) || 1e-4, m = Math.tan(Math.min(r * u.uFish, 1.45)) / r / Math.tan(u.uFish) * u.uDist[3]; return [n[0] * m, n[1] * m]; } if (u.uPani > 0) return n; const k = 1 + u.uDist[0] * r2 + u.uDist[1] * r2 * r2; if (u.uDist[2]) return [n[0] * (1 + u.uDist[2] * (p[0] * p[0] * 1.4 + p[1] * p[1] * 0.3)), n[1] * (1 + u.uDist[2] * p[0] * p[0] * 0.75)]; return [n[0] * k, n[1] * k]; }

  function basis(yaw, pitch, roll) { const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]; let r = V.nrm(V.cross(f, [0, 1, 0])), u = V.cross(r, f); if (roll) { const c = Math.cos(roll), s = Math.sin(roll), r2 = V.add(r.map(v => v * c), u, s); u = V.add(u.map(v => v * c), r, -s); r = r2; } return { f, r, u }; }

  const DBL = ['street', 'sun', 'table', 'lights'];
  function second(k) { // photograph another view for the double exposure, then put everything back
    const key = [k, cv.width, cv.height].join(); if (key === dblKey) return; dblKey = key; const keep = { on: st.on, play: st.play, scene: st.scene, sel: st.sel, wipe: st.wipe, cam: Object.assign({}, cam), time };
    st.on = new Set(['dof', 'bloom']); st.play = false; st.sel = 'dof'; st.wipe = 0; const s = SHOTS[DBL[k - 1]], d = V.nrm(V.sub(s.t, s.e)); st.scene = s.s; Object.assign(cam, { e: s.e.slice(), t: s.t.slice(), yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(d[1]), focal: s.f, fstop: s.N, focus: s.fo, goal: s.fo, orb: 0, cut: true }); sceneDirty = true; render(0, rt('dbl', cv.width, cv.height, { mip: true }));
    st.on = keep.on; st.play = keep.play; st.scene = keep.scene; st.sel = keep.sel; st.wipe = keep.wipe; Object.assign(cam, keep.cam, { cut: true }); time = keep.time; sceneDirty = true;
  }
  function render(dt, target) {
    if (!target && st.on.has('dbl')) second(val.dbl[0]);
    frame++; if (st.play) time += dt; const W = cv.width, H = cv.height, asp = W / H;
    // --- gather settings from the active effects
    const u = NEUT(), c = { t: time, blur: 1, focus: cam.focus, focal: cam.focal, fstop: cam.fstop, shift: [0, 0], dolly: 0, shake: null, stab: null, follow: 0, pace: 0 };
    cam.focus = Math.exp(mix(Math.log(cam.focus), Math.log(cam.goal), 1 - Math.exp(-dt * 7))); c.focus = cam.focus;
    for (const f of FX) if (st.on.has(f.id)) { const v = {}; f.p.forEach((p, i) => v[p.k] = val[f.id][i]); f.f(u, v, c); }
    if (u._trail) u._mb = Math.max(u._mb || 0, dt); lastU = u; const useDof = st.on.has('dof') || FX.some(f => f.g < 2 && st.on.has(f.id));
    // --- camera
    let yaw = cam.yaw, pitch = cam.pitch, roll = 0, e = cam.e.slice(); const sel = byId[st.sel];
    if (sel && sel.move && st.on.has(sel.id) && st.play) { if (sel.move === 'pan') yaw += 0.42 * Math.sin(time * 2.1); if (sel.move === 'sway') yaw += 0.32 * Math.sin(time * 2.3); if (sel.move === 'tiltup') { const k = 0.5 - 0.5 * Math.cos(time * 0.7), q = k * k * (3 - 2 * k); pitch += q * 0.5 - (1 - q) * 0.1; yaw += (1 - q) * 0.55; } if (sel.move === 'fly') { e[2] -= 9 * (0.5 - 0.5 * Math.cos(time * 0.4)); e[0] += 1.6 * Math.sin(time * 0.53); roll += -0.13 * Math.cos(time * 0.53); } if (sel.move === 'swing') { const k = 0.5 - 0.5 * Math.cos(time * 0.75), q = k * k * (3 - 2 * k); yaw -= q * 1.15; pitch -= q * 0.42; } }
    { const run = sel && sel.move === 'track' && st.on.has(sel.id) && c.pace > 0; if (run) { const from = cam.home ? cam.home.e[2] + 17 : 9, len = 34, z0 = hero.z; if (hero.z > 300) hero.z = from - len * 0.42; if (st.play) hero.z -= c.pace * dt; if (hero.z < from - len) hero.z += len; hero.jump = hero.z > z0 || z0 > 300; const tz = hero.z - 0.1, a = Math.atan2(hero.x - e[0], -(tz - e[2])), lim = clamp(a, cam.yaw - 0.95, cam.yaw + 0.95); yaw = mix(yaw, lim, c.follow); if (hero.jump) prevVP = null; } else hero.z = 400; }
    const yaw0 = yaw, pitch0 = pitch;
    if (c.shake) { const a = c.shake.a * 0.0075, s = time * c.shake.s; yaw += a * (noise1(s * 0.9, 1) + 0.35 * noise1(s * 4.7, 2) + 0.12 * noise1(s * 13, 3)); pitch += a * (noise1(s * 0.8, 4) + 0.35 * noise1(s * 5.1, 5) + 0.12 * noise1(s * 14, 6)); roll += a * 0.6 * noise1(s * 0.7, 7); e = V.add(e, [noise1(s * 0.6, 8), noise1(s * 0.7, 9), 0], a * 0.35); }
    if (c.stab) { const v = c.stab, z = 1 - v.c, tl0 = 18 / c.focal, A0 = W / H, tx0 = A0 >= 1 ? tl0 : tl0 * A0, ty0 = A0 >= 1 ? tl0 / A0 : tl0; roll *= 1 - v.s; u.uStab = [clamp(-(yaw - yaw0) / tx0 * v.s, -v.c, v.c), clamp(-(pitch - pitch0) / ty0 * v.s, -v.c, v.c), Math.min(z, 0.9999), v.w * v.s * Math.min(1, v.k / 3)]; }
    let B = basis(yaw, pitch, roll);
    if (c.dolly) { const d0 = c.focus; e = V.add(e, B.f, -c.dolly); c.focal *= (d0 + c.dolly) / d0; c.focus = d0 + c.dolly; }
    if (cam.orb) { const q = Math.max(e[1], 0.8); e[1] = q; }
    const long = Math.max(asp, 1), tl = 18 / c.focal, tx = asp >= 1 ? tl : tl * asp, ty = asp >= 1 ? tl / asp : tl, nl = Math.hypot(asp, 1), N = [asp / nl, 1 / nl];
    if (u.uFish > 0) u.uDist[3] = Math.tan(u.uFish) / Math.hypot(tx, ty); if (u.uPani > 0) { const D = u.uPani, h = Math.atan(tx); u.uDist[3] = tx; u.uDist[2] = (D + 1) * Math.sin(h) / (D + Math.cos(h)); }
    let ox = 1, oy = 1; if (!(u.uPani > 0)) for (const n of [[1, 1], [1, 0], [0, 1], [1, 0.5], [0.5, 1], [0.7, 0.7], [1, 0.25], [0.25, 1]]) { const q = lensJS(u, n, N); if (n[0] === 1) ox = Math.max(ox, q[0]); if (n[1] === 1) oy = Math.max(oy, q[1]); ox = Math.max(ox, q[0]); oy = Math.max(oy, q[1]); }
    const wob = u.uCrack || u.uFrost || u.uHeat || u.uJel || u.uRoll || u.uCA ? 1.07 : u.uDrops || u.uWat[3] || u.uSpl[3] || u.uSand ? 1.12 : 1; ox = Math.min(ox * wob, 5); oy = Math.min(oy * wob, 5); over = [ox, oy];
    const ss = clamp(Math.max(ox, oy), 1, u.uFish ? 1.5 : 1.25), SW = Math.round(W * ss), SH_ = Math.round(H * ss);
    const VM = viewM(e, B.r, B.u, B.f), sh = [c.shift[0] / 18 / long * (asp >= 1 ? long : 1) * (asp >= 1 ? 1 : 1 / asp), c.shift[1] / 18 * (asp >= 1 ? asp : 1)], PM = persp(tx * ox, ty * oy, 0.05, 1500, sh[0] / ox, sh[1] / oy), VP = mul(PM, VM); if (cam.cut || !prevVP) prevVP = VP;
    const pxLong = Math.max(W, H) * (asp >= 1 ? ss * 1 / ox : ss / oy); // pixels of the wide render that cover the 36 mm long side
    const fmm = c.focal, dfm = Math.max(c.focus * 1000, fmm * 1.6), Kmm = (fmm / c.fstop) * fmm / (dfm - fmm) / 2;
    Object.assign(u, { uCocK: useDof ? Kmm / 36 * pxLong * c.blur : 0, uFocus: c.focus, uMaxC: pxLong * 0.062, uN: N, uRes: [W, H], uAsp: asp, uT: time, uTime: time, uFrame: frame, uSeed: frame % 64, uScene: st.scene, uSun: SUN, uOver: over, uWet: st.scene === 1 ? 0.4 : 1, uFlick: 0.88 + 0.12 * Math.sin(time * 11) * Math.sin(time * 7.3) + 0.06 * Math.sin(time * 23), uLampOn: (st.scene === 1 ? 0.22 : 1) * u.uPower, uSat: 1.08, uBase: [1.25, 0.5, 1][st.scene] });
    UN = u; cam.now = { e, B, tx, ty, sh, focus: c.focus, focal: c.focal };
    const Nr = [N[0] * ox, N[1] * oy];

    // --- moving things
    const night = st.scene === 0, live = st.scene === 2 ? chart : city; let ne = 0; const D = SPR.d, put = (x, y, z, r, a, b, q, f) => { if (ne >= 900) return; const o = ne++ * 8; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = r; D[o + 4] = a; D[o + 5] = b; D[o + 6] = q; D[o + 7] = f; };
    for (const E of live.emitters) { if (E[4] === -1) { if (st.scene === 1) put(E[0], E[1], E[2], E[3], 190, 120, 50, 0); } else { const k = st.scene === 1 ? (E[3] === 0.19 ? 0.22 : E[3] === 0.34 ? 0 : 0.35) : 1; const kp = k * (E[3] < 0.009 ? 1 : u.uPower); if (k) put(E[0], E[1], E[2], E[3], E[4] * kp, E[5] * kp, E[6] * kp, E[7] * kp); } }
    if (st.scene !== 2) {
      for (const q of cars) { let jump = false; if (q.hero) { jump = q.jump; q.jump = false; if (q.z > 300) { q.m = q.pm = carM(q); continue; } } else if (st.play) q.z -= q.dir * q.sp * dt; if (q.hero) { } else if (q.z < -165) { q.z += 190; jump = true; } if (!q.hero && q.z > 25) { q.z -= 190; jump = true; } q.pm = q.m; q.m = carM(q); if (jump || cam.cut) q.pm = q.m; const s = q.dir, vz = e[2] - q.z; if (vz * s < 0) for (const x of [-0.6, 0.6]) put(q.x + x * s, 0.6, q.z - 2.22 * s, 0.075, 420, 380, 310, 1.3); else for (const x of [-0.62, 0.62]) put(q.x + x * s, 0.74, q.z + 2.2 * s, 0.08, 95, 6, 4, 0); }
      const ph = time % 12, L = ph < 5 ? [3.05, [8, 190, 90]] : ph < 6.4 ? [3.35, [230, 130, 10]] : [3.65, [240, 16, 10]]; for (const [x, z] of [[-1.5, -48.8], [-8.7, -49.8]]) put(x, L[0], z, 0.1, ...L[1], 0);
    }

    // --- shadows
    const key = night ? V.nrm([0.35, 0.85, 0.45]) : st.scene === 1 ? SUN : V.nrm([0.35, 0.75, 0.65]);
    const drawAll = (nm, cars_) => { setU('uM', I4); setU('uPM', I4); setU('uTint', [1, 1, 1]); const g = st.scene === 2 ? G.chart : G.city; gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); if (cars_ && st.scene !== 2) { gl.bindVertexArray(G.car.vao); setU('uIsCar', 1); for (const q of cars) { if (q.z > 300) continue; setU('uM', q.m); setU('uPM', q.pm); setU('uTint', q.tint); gl.drawElements(gl.TRIANGLES, G.car.n, gl.UNSIGNED_INT, 0); } setU('uIsCar', 0); } };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
    const cast = (S, ctr, r, dep, cr) => { const up = Math.abs(key[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], f = key.map(v => -v), r0 = V.nrm(V.cross(f, up)), u0 = V.cross(r0, f), eye = V.add(ctr, key, dep); S.m = mul(ortho(r, 0, dep * 2), viewM(eye, r0, u0, f)); use('depth', { uVP: S.m }); to(S); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); drawAll('depth', cr); gl.disable(gl.POLYGON_OFFSET_FILL); };
    if (sceneDirty) { cast(S0, st.scene === 2 ? [0, 0.9, -1.5] : [1.02, 0.8, -0.05], st.scene === 2 ? 4 : 0.62, st.scene === 2 ? 14 : 60, false); cast(S1, st.scene === 2 ? [0, 0.9, -1.5] : [-4, 2, -22], st.scene === 2 ? 8 : 36, 130, true); sceneDirty = false; }
    else if (st.scene === 1) cast(S1, [-4, 2, -22], 36, 130, true);

    // --- the scene, twice: once upside down for the wet road
    const light = { uEye: e, uKey: key, uKeyC: night ? [2.9, 2.0, 1.25] : st.scene === 1 ? [10.5, 5.9, 2.7] : [1.9, 1.85, 1.75], uAmb: night ? [0.105, 0.1, 0.135] : st.scene === 1 ? [0.62, 0.6, 0.68] : [0.42, 0.42, 0.45], uAmb2: night ? [0.1, 0.06, 0.035] : st.scene === 1 ? [0.36, 0.22, 0.14] : [0.2, 0.2, 0.2], uSh0: S0, uSh1: S1, uSM0: S0.m, uSM1: S1.m, uVP: VP, uPVP: prevVP, uTL: [0, 0, 0] };
    const world = (mode, res) => {
      const eye = mode ? [e[0], -e[1], e[2]] : e; use('scene', Object.assign({}, light, { uEye: eye, uFlipY: mode ? -1 : 1, uMode: mode, uRefl: mode ? black : (T.refl || black), uRes: res })); drawAll('scene', true);
      use('sky', { uR: B.r.map(v => v * tx * ox), uU: B.u.map(v => v * ty * oy), uF: V.add(V.add(B.f, B.r, sh[0] * tx), B.u, sh[1] * ty), uPVP: prevVP, uEye: e, uFlipY: mode ? -1 : 1, uDisc: mode ? 0.15 : 1 }); gl.bindVertexArray(vaoE); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    if (st.scene !== 2) { const r = rt('refl', SW / 2, SH_ / 2, { depth: true, mip: true }); to(r); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); world(1, [r.w, r.h]); mips(r); }
    const sc = rt('scene', SW, SH_, { two: true, depth: true }); const aa = st.ms > 1 ? msaa(SW, SH_) : null;
    if (aa) { gl.bindFramebuffer(gl.FRAMEBUFFER, aa.fb); gl.viewport(0, 0, SW, SH_); } else to(sc);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); world(0, [SW, SH_]); gl.disable(gl.DEPTH_TEST);
    if (aa) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, aa.fb); for (let k = 0; k < 2; k++) { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolveFB(sc, k)); gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); gl.blitFramebuffer(0, 0, SW, SH_, 0, 0, SW, SH_, gl.COLOR_BUFFER_BIT, gl.NEAREST); } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); }
    prevVP = VP; let img = sc;

    // --- depth of field: gather for surfaces, discs for lights
    if (useDof && u.uCocK > 0) {
      const w2 = SW / 2, h2 = SH_ / 2, a = rt('pre', w2, h2), t1 = rt('ta', w2 / 8, h2 / 8, { lin: false }), t2 = rt('tb', w2 / 8, h2 / 8), g = rt('ga', w2, h2), g2 = rt('gb', w2, h2), d = rt('dof', SW, SH_, { mip: true });
      pass('pre', a, { uA: sc, uN: Nr, uHalf: 0.5, uClamp: st.scene === 1 ? 14 : 3.2 }); pass('tile', t1, { uA: a, uDil: 0 }); pass('tile', t2, { uA: t1, uDil: 1 });
      pass('gather', g, { uA: a, uT: t2, uN: Nr, uCount: st.taps }); pass('fill', g2, { uA: g, uT: t2 }); pass('dofMix', d, { uA: sc, uB: g2, uN: Nr });
      use('spr', { uVP: VP, uRes: [SW, SH_], uN: Nr, uPxM: SH_ / 2 / (ty * oy), uGain: 1, uS: sc }); to(d); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); drawInst(SPR, ne); gl.disable(gl.BLEND); img = d;
    }
    // --- motion blur
    if (u._mb && dt > 0) { const k = clamp(u._mb / dt, 0, 6), mx = Math.max(W, H) * 0.075, a = rt('va', SW / 16, SH_ / 16, { lin: false }), b = rt('vb', SW / 16, SH_ / 16), o = rt('mb', SW, SH_, { mip: true }), q = { uRes: [SW, SH_], uK: k, uMx: mx }; pass('velTile', a, { ...q, uA: sc.vel, uDil: 0 }); pass('velTile', b, { ...q, uA: a, uDil: 1 }); pass('blur', o, { ...q, uA: img, uV: sc.vel, uT: b, uCount: st.taps > 60 ? 22 : 14 }); img = o; }
    // --- bend the light
    if (u.uFog || u.uFrost || u.uDrops || u.uSmud || u.uComa || u.uZoom || u.uAst || u.uSoft || u.uDiff || u.uWat[3] || u.uSpl[3] || u.uSand) { if (img === sc) { const d = rt('dof', SW, SH_, { mip: true }); pass('copy', d, { uA: sc, uLod: 0 }); img = d; } mips(img); }
    if (u._roll) u.uRoll *= clamp(0.014 / Math.max(dt, 0.004), 0.2, 3);
    const op = rt('opt', W, H); pass('optics', op, { uA: img, uV: sc.vel, uPyr: img, uCount: st.taps > 60 ? 40 : 26 });
    // --- glow
    const bl = u._bloom, lv = []; let s = op; for (let i = 0; i < 6; i++) { const d = rt('d' + i, W / 2 ** (i + 1), H / 2 ** (i + 1)); pass('down', d, { uA: s, uTh: bl && bl.th > 0 ? bl.th : -1, uFirst: i === 0 ? 1 : 0 }); lv.push(d); s = d; }
    if (bl) { const Tn = [[0.3465, 0.3465, 0.3465], [0.138, 0.138, 0.138], [0.1176, 0.1176, 0.1176], [0.066, 0.066, 0.066], [0.066, 0.066, 0.066], [0.061, 0.061, 0.061]]; let b = lv[5], bk = 0.061; for (let i = 4; i >= 0; i--) { const o = rt('u' + i, lv[i].w, lv[i].h); pass('up', o, { uA: lv[i], uB: b, uTintA: Tn[i], uKb: i === 4 ? bk : 1, uRad: bl.s * 1.2 }); b = o; } u.uBloomK = bl.a * 0.55; u._bt = b; }
    // --- flares
    const need = u._ghost || u._streak || u._star; let fl = null;
    if (need) { const th = u._ghost ? u._ghost[1] : 4; pass('bright', rt('br', W / 4, H / 4), { uA: lv[0], uTh: th }); if (u._streak || u._star) pass('bright', rt('br2', W / 4, H / 4), { uA: lv[0], uTh: u._streak ? 3.5 : 2.2 }); }
    const sprites = [];
    if (u._elem || u._halo || u._arc || u._dots || u._glint || u.uVeil) {
      const Ls = []; const add = (p, col, k, dp) => { const v = V.sub(p, e), z = V.dot(v, B.f); if (z < 0.1) return; const n = [V.dot(v, B.r) / z / tx - sh[0], V.dot(v, B.u) / z / ty - sh[1]]; let q = n.slice(); for (let i = 0; i < 6; i++) { const w = lensJS(u, q, N); q = [q[0] + (n[0] - w[0]) * 0.8, q[1] + (n[1] - w[1]) * 0.8]; } const m = Math.max(Math.abs(q[0]), Math.abs(q[1])); if (m > 1.7) return; Ls.push({ q, r: [n[0] / ox, n[1] / oy], col, k: k * clamp(2.7 - m * 1.6, 0, 1), z: dp || z }); };
      if (st.scene === 1) add(V.add(e, SUN, 800), [1, 0.78, 0.5], 1.7, 800);
      for (let i = 0; i < ne; i++) { const o = i * 8; if (D[o + 7] > 0.05) { const p = [D[o], D[o + 1], D[o + 2]], d = V.len(V.sub(p, e)), m = Math.max(D[o + 4], D[o + 5], D[o + 6]); add(p, [D[o + 4] / m, D[o + 5] / m, D[o + 6] / m], D[o + 7] * clamp(Math.pow(9 / Math.max(d, 1), 1.15), 0, 1.3)); } }
      Ls.sort((a, b) => b.k - a.k); Ls.length = Math.min(Ls.length, 7); const main = Ls[0]; if (main && st.scene === 1) while (Ls[Ls.length - 1].k < main.k * 0.5) Ls.pop(); u.uSunS = main ? [main.q[0], main.q[1], main.k] : [0, 0, 0];
      const S = (L, kind, pos, size, col, k, ax = 0) => sprites.push(L.q[0], L.q[1], L.r[0], L.r[1], L.z, kind, pos, size, col[0] * L.col[0] * k * L.k, col[1] * L.col[1] * k * L.k, col[2] * L.col[2] * k * L.k, ax, 0, 0, 0, 0);
      Ls.forEach((L, i) => {
        if (u._elem && i < 5) { // every two-bounce path through the chosen design, scaled to the current focal length and iris
          const v = u._elem, Q = DESIGNS[Math.round(v.l) - 1], sc = c.focal / 50 / (18 / Math.max(asp, 1 / asp)), iris = Q.s.find(z => z[0] === 0)[3] * Math.min(1, Q.N / c.fstop);
          for (const g of Q.g.list) { const m = g.ch[1], rad = m.size * iris * sc, clip = m.csize * g.H * sc; if (rad < 0.006 || rad > 4.5) continue; const I = Math.pow(g.R * 1e4 / (g.m0 * g.m0), 0.42) * 0.05 / Math.sqrt(sc / 0.055) * clamp(0.55 / rad, 0.13, 1.5), hue = (g.i * 0.37 + g.j * 0.61) % 1, col = [0, 1, 2].map(k => mix(0.8, 0.12 + 1.25 * Math.pow(0.5 + 0.5 * Math.cos(6.283 * (hue - k / 3)), 1.5), v.c)); sprites.push(L.q[0], L.q[1], L.r[0], L.r[1], L.z, 6, m.pos, rad, ...col.map((q, k) => q * L.col[k] * I * v.a * L.k * (st.scene === 1 ? 2.1 : 1) * (1.5 - 0.6 * v.c)), rad, m.cpos - m.pos, clip, (g.ch[2].size - g.ch[0].size) / 2 / m.size * 1.6, (g.ch[2].pos - g.ch[0].pos) / 2 / rad * 1.6); }
          S(L, 4, 1, 0.5, [1, 0.85, 0.7], 0.3 * v.a); }
        if (u._halo && i < 3) S(L, 1, 1, u._halo.s, [1, 1, 1], 0.5 * u._halo.a);
        if (u._arc && i < 3) { S(L, 3, -0.35, u._arc.s, [1, 1, 1], 0.5 * u._arc.a, 1); S(L, 3, -0.8, u._arc.s * 0.55, [1, 1, 1], 0.3 * u._arc.a, -1); }
        if (u._dots && i < 3) { S(L, 2, 1, u._dots.s, [1, 1, 1], 2.6 * u._dots.a); S(L, 2, -0.75, u._dots.s * 0.6, [1, 1, 1], 0.8 * u._dots.a); }
        if (u._glint) { const z = u._glint.s * clamp(L.k, 0.25, 1); S(L, 5, 1, 0.62 * z, [1, 0.95, 0.9], 0.85 * u._glint.a); S(L, 4, 1, 0.26 * z, [1, 0.9, 0.8], 0.4 * u._glint.a); }
      });
    }
    if (u._ghost || sprites.length) {
      fl = rt('flare', W / 2, H / 2); to(fl); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (u._ghost) { const g = rt('gsrc', W / 4, H / 4); pass('bkBlur', g, { uA: T.br, uSz: u._ghost[2], uAsp: asp, uBlades: u.uBlades || 6 }); pass('ghost', fl, { uA: g, uGT: [1, 1, 1].map(v => v * u._ghost[0] * 0.22) }, true); }
      if (sprites.length) { FLR.d.set(sprites.slice(0, 16 * 400)); use('fl', { uS: sc, uBlades: u.uBlades || (u._conv && u._conv.n) || 7, uRound: 0.25, uRot: 0.26, uCat: 0.35, uSqz: 1, uPetz: 0, uLoca: 0, uSA: 0, uOnion: 0, uDonut: u.uDonut, uApod: 0, uMatte: 0 }); to(fl); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); drawInst(FLR, Math.min(400, sprites.length / 16)); gl.disable(gl.BLEND); }
      u.uFlareK = 1;
    }
    if (u._streak || u._star) {
      const o = rt('streaks', W / 4, H / 4); to(o); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const A = rt('sa', W / 4, H / 4), Bq = rt('sb', W / 4, H / 4);
      const run = (dx, dy, att, np, tint) => { let src = T.br2; for (let k = 0; k < np; k++) { const d = k & 1 ? Bq : A; pass('streak', d, { uA: src, uD: [dx, dy], uAtt: att, uStep: 4 ** k }); src = d; } pass('add', o, { uA: src, uTintA: tint }, true); };
      if (u._streak) { const v = u._streak, h = v.h, col = [0, 1, 2].map(k => 0.18 + 0.95 * clamp(0.5 + Math.cos(6.283 * (h - k / 3)) * 0.75, 0, 1) ** 1.8), g = Math.max(W, H) / 4, att = Math.exp(-1 / (g * 0.15 * v.l)), a = v.a * 3.2; for (const s of [-1, 1]) run(s, 0, att, 4, col.map(q => q * a)); }
      if (u._star) { const v = u._star, g = Math.max(W, H) / 4, att = Math.exp(-1 / (g * 0.055)); for (let k = 0; k < v.n; k++) { const a = v.o / 57.3 + k / v.n * 6.283185; run(Math.cos(a), Math.sin(a), att, 3, [1.05, 0.98, 0.9].map(q => q * v.a * 0.85)); } }
      u.uStreakK = 1;
    }
    if (u._conv && fftOK) {
      const n = st.taps > 60 ? 512 : 256, K = kernel(u._conv, n), m = Math.max(W, H), sz = [Math.round(W / m * n * 0.8), Math.round(H / m * n * 0.8)]; let a = rt('fa', n, n, { f: 'f4', lin: false }), b = rt('fb', n, n, { f: 'f4', lin: false }); const src = m / 2 / (n * 0.8) > 1.5 ? lv[1] : lv[0];
      pass('fftIn', a, { uA: src, uSize: sz, uTh: u._conv.th || -1, uBoost: u._conv.kind === 'star' ? 0.22 : 0.02 }); const go = (sg) => { for (const ax of [0, 1]) for (let p = 2; p <= n; p <<= 1) { pass('fft', b, { uA: a, uP: p, uNn: n, uSign: sg, uV: ax });[a, b] = [b, a]; } };
      go(-1); pass('fftMul', b, { uA: a, uK: K, uNorm: 1 / (n * n) });[a, b] = [b, a]; go(1); const o = rt('conv', n, n); pass('copy', o, { uA: a, uLod: 0 }); u.uConvK = u._conv.kind === 'star' ? u._conv.a * 0.5 : u._conv.a * 0.36; u.uConvS = [sz[0] / n, sz[1] / n]; u._ct = o;
    } else if (u._conv) { u.uBloomK = Math.max(u.uBloomK, u._conv.a * 0.4); u.uConvS = [1, 1]; }
    if (u._smear) { pass('smear', rt('smear', W / 2, 1), { uA: lv[0], uTh: u._smear.t }); u.uSmearK = u._smear.a * 1.7; }
    if (u._trail) { const k = frame & 1, a = rt('tr' + k, W, H), b = rt('tr' + (1 - k), W, H); if (cam.cut || mv.moved || tr.clear) { tr.clear = false; to(b); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } pass('trail', a, { uA: op, uB: b, uKeep: tr.mode ? 1 : Math.exp(-(st.play ? dt : 0) / u._trail.t * 1.4), uTh: 3.4 }); u.uTrailK = u._trail.a * 0.42; u._tt = a; } mv.moved = false;
    { const k = frame & 1, a = rt('ex' + k, 1, 1, { lin: false }), b = rt('ex' + (1 - k), 1, 1, { lin: false }), v = u._auto || (u._awb && { m: 0, u: 0, w: 0 }); if (v) { pass('meter', a, { uA: lv[4], uB: b, uE: [-v.m, v.m, dt * v.u, evFresh ? 1 : 0], uAwbS: u._awb ? u._awb.s * dt : 0 }); u.uAuto = u._auto ? 1 : 0; u.uAwb = u._awb ? u._awb.a : 0; evFresh = false; } else evFresh = true; u._et = a; }
    // --- picture
    const look = [u.uNV, u.uTherm, u.uIR, u.uScope, u.uVhs, u.uCctv, u.uDrone, u.uStock, u.uDbl, u.uFalse, u.uZeb].some(z => z[3] > 0), pic = target || (look || u._graph ? rt('pic', W, H, { mip: true }) : null);
    pass('final', pic, { uImg: op, uRaw: sc, uBloom: u._bt || black, uP1: lv[0], uP2: lv[2], uP4: lv[3], uP5: lv[5], uConv: u._ct || black, uFlare: fl || black, uStreakT: T.streaks || black, uSmearT: T.smear || black, uTrailT: u._tt || black, uExp: u._et, uDirtT: dirt, uV: sc.vel, uConvS: u.uConvS || [1, 1], uSunS: u.uSunS || [0, 0, 0], uWipe: st.wipe, uCocK: u.uCocK / ss * ox });
    if (pic) mips(pic);
    if (pic && !target) {
      if (u._hold !== undefined) { const h = rt('hold', W, H, { mip: true }); if (heldAt < 0 || h.fresh || time < heldAt || time - heldAt >= u._hold || !st.play) { if (u._hold > 0 || h.fresh) { pass('copy', h, { uA: pic, uLod: 0 }); mips(h); } heldAt = time; h.fresh = false; } }
      pass('look', null, { uPic: pic, uImg: op, uHold: T.hold || pic, uDblT: u._dbl && T.dbl || black, uV2: sc.vel, uP2: lv[2], uP4: lv[3], uWipe: st.wipe });
      if (u._hold === 0) { pass('copy', T.hold, { uA: pic, uLod: 0 }); }
      if (u._graph && frame % 4 === 0) graph(pic, u._graph);
    } else heldAt = -1;
    if (!target) { hud(u, c); cam.cut = false; if (tr.mode === 1) { tr.left -= st.play ? dt : 0; if (tr.left <= 0) { tr.mode = 2; if (st.play) $('play').click(); say('Exposure done and frozen.'); } acts(); } if (tr.mode && !st.on.has('trail')) endTrail(); }
  }
  // ------------------------------------------------------------------ read-outs drawn over the picture
  let osdT = ''; function hud(u, c) { const s = u._osd ? u._osd(c) : ''; if (s !== osdT) { osdT = s; $('osd').textContent = s; $('osd').hidden = !s; } $('graph').hidden = !u._graph; }
  const GW = 128, GH = 72, gpx = new Uint8Array(GW * GH * 4);
  function graph(pic, v) {
    const s = rt('gsm', GW, GH, { f: 'b1' }); pass('copy', s, { uA: pic, uLod: Math.max(0, Math.log2(pic.w / GW)) }); gl.readPixels(0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, gpx);
    const c = $('graph'), box = $('view').getBoundingClientRect(), w = Math.round(Math.min(box.width - 20, 460) * v.s), h = Math.round(Math.min(w * 0.44, box.height * 0.42)), d = Math.min(devicePixelRatio || 1, 2); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = w + 'px'; c.style.height = h + 'px'; }
    const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(12,12,13,.78)'; g.fillRect(0, 0, w, h); const L = 30, R = w - 8, T0 = 8, B0 = h - 8, Y = q => B0 - q * (B0 - T0); g.font = '600 12px "Sofia Sans Semi Condensed",sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    const k = Math.round(v.k); if (k < 3) { for (const q of [0, 0.25, 0.5, 0.75, 1]) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(L, Y(q), R - L, 1); g.fillStyle = '#d8d9da'; g.fillText(Math.round(q * 100), L - 5, clamp(Y(q), 7, h - 7)); } }
    const cols = ['255,90,80', '90,230,110', '100,150,255']; g.globalCompositeOperation = 'lighter';
    if (k === 1) { g.fillStyle = 'rgba(200,255,210,.20)'; const sx = (R - L) / GW; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = (y * GW + x) * 4, l = (gpx[i] * 0.2126 + gpx[i + 1] * 0.7152 + gpx[i + 2] * 0.0722) / 255; g.fillRect(L + x * sx, Y(l) - 0.6, sx + 0.3, 1.3); } }
    if (k === 2) { const pw = (R - L) / 3; for (let ch = 0; ch < 3; ch++) { g.fillStyle = `rgba(${cols[ch]},.2)`; const sx = (pw - 5) / GW * 2; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x += 2) { const i = (y * GW + x) * 4; g.fillRect(L + ch * pw + x / 2 * sx, Y(gpx[i + ch] / 255) - 0.6, sx + 0.3, 1.3); } } }
    if (k === 3) { const H = [0, 1, 2].map(() => new Float32Array(64)); for (let i = 0; i < gpx.length; i += 4) for (let ch = 0; ch < 3; ch++) H[ch][gpx[i + ch] >> 2]++; const mx = Math.max(...H.map(q => [...q].sort((a, b) => b - a)[2])) * 1.1 || 1; for (let ch = 0; ch < 3; ch++) { g.fillStyle = `rgba(${cols[ch]},.55)`; g.beginPath(); g.moveTo(8, B0 - 12); for (let q = 0; q < 64; q++) g.lineTo(8 + (w - 16) * q / 63, B0 - 12 - Math.min(H[ch][q] / mx, 1) * (B0 - T0 - 14)); g.lineTo(w - 8, B0 - 12); g.fill(); } g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d8d9da'; g.textAlign = 'left'; g.fillText('Dark', 8, h - 9); g.textAlign = 'right'; g.fillText('Bright', w - 8, h - 9); }
    g.globalCompositeOperation = 'source-over';
  }
  function endTrail() { tr.mode = 0; tr.clear = true; if (!st.play) $('play').click(); acts(); }
  function acts() { const f = byId[st.sel], b = $('act'); b.hidden = !f.act; if (!f.act) return; const s = tr.mode === 0 ? 'Open the shutter' : tr.mode === 1 ? 'Exposing, ' + Math.max(0, Math.ceil(tr.left)) + ' s left' : 'Back to live'; if (b.textContent !== s) b.textContent = s; }
  let MS = null; const msaa = (w, h) => { if (MS && MS.w === w && MS.h === h && MS.n === st.ms) return MS; if (MS) { MS.r.forEach(r => gl.deleteRenderbuffer(r)); gl.deleteFramebuffer(MS.fb); } const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const r = [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.RGBA16F, gl.COLOR_ATTACHMENT1], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([f, a]) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, st.ms, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b); return b; }); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { r.forEach(b => gl.deleteRenderbuffer(b)); gl.deleteFramebuffer(fb); MS = null; st.ms = 0; return null; } return MS = { fb, r, w, h, n: st.ms }; };
  const resolveFB = (sc, k) => { const n = 'r' + k; if (!sc[n]) { sc[n] = gl.createFramebuffer(); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sc[n]); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, k ? sc.tex2 : sc.tex, 0); } return sc[n]; };
  const maxMS = (() => { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES); return s && s.length ? Math.min(4, s[0]) : 0; })();

  // ------------------------------------------------------------------ quality
  const small = Math.min(innerWidth, innerHeight) < 600;
  function quality() { const q = st.q; st.ms = q === 'low' ? 0 : maxMS; st.taps = q === 'low' ? 36 : q === 'medium' ? 52 : q === 'high' ? 110 : small ? 52 : 80; qs = q === 'low' ? 0.5 : q === 'medium' ? 0.75 : q === 'high' ? 1 : small ? 0.7 : 0.8; size(); }
  function size() { const r = cv.getBoundingClientRect(); let k = Math.min(devicePixelRatio || 1, 2) * qs; const w = Math.max(64, r.width), h = Math.max(64, r.height), cap = st.q === 'high' ? 2.6e6 : 1.5e6; k = Math.min(k, Math.sqrt(cap / (w * h))); const a = Math.round(w * k), b = Math.round(h * k); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; cam.cut = true; } }
  let ema = 20, tq = 0; function adapt(ms, now) { ema += (Math.min(ms, 200) - ema) * 0.06; if (st.q !== 'auto' || now - tq < 1600) return; const lo = 0.38, hi = 1; if (ema > 27 && qs > lo) { qs = Math.max(lo, qs * 0.86); tq = now; size(); } else if (ema < 17.5 && qs < hi && now - tq > 5000) { qs = Math.min(hi, qs * 1.07); tq = now; size(); } }

  // ------------------------------------------------------------------ controls on the picture
  const setWipe = x => { st.wipe = clamp(x, 0, 1); const w = $('wipe'); w.hidden = !st.cmp; w.style.left = st.wipe * 100 + '%'; w.setAttribute('aria-valuenow', Math.round(st.wipe * 100)); };
  const ptr = new Map(); let drag0 = null, pinch = 0, moved = 0;
  cv.addEventListener('pointerdown', ev => { try { cv.setPointerCapture(ev.pointerId); } catch (_) { } ptr.set(ev.pointerId, [ev.clientX, ev.clientY]); moved = 0; if (ptr.size === 2) { const a = [...ptr.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); moved = 99; } });
  cv.addEventListener('pointermove', ev => { const p = ptr.get(ev.pointerId); if (!p) return; const dx = ev.clientX - p[0], dy = ev.clientY - p[1]; p[0] = ev.clientX; p[1] = ev.clientY; if (ptr.size === 2) { const a = [...ptr.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); cam.focal = clamp(cam.focal * d / Math.max(pinch, 1), 12, 200); pinch = d; mv.moved = true; rings(); return; } moved += Math.abs(dx) + Math.abs(dy); if (moved > 5) look(dx, dy); });
  const up = ev => { if (ptr.has(ev.pointerId) && ptr.size === 1 && moved <= 5 && ev.type === 'pointerup') tapFocus(ev.clientX, ev.clientY); ptr.delete(ev.pointerId); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  function look(dx, dy) { mv.moved = true; if (tr.mode) endTrail(); const r = cv.getBoundingClientRect(), k = 2 * 18 / cam.focal / Math.max(r.width, r.height); if (cam.orb) { const v = V.sub(cam.e, cam.t), R = V.len(v), a = Math.atan2(v[0], v[2]) - dx * 0.006, b = clamp(Math.asin(v[1] / R) + dy * 0.005, -0.02, 1.2); const old = basis(cam.yaw, cam.pitch, 0); cam.e = [cam.t[0] + R * Math.cos(b) * Math.sin(a), cam.t[1] + R * Math.sin(b), cam.t[2] + R * Math.cos(b) * Math.cos(a)]; const d = V.nrm(V.sub(cam.t, cam.e)); cam.yaw = Math.atan2(d[0], -d[2]); cam.pitch = Math.asin(d[1]); } else { cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch + dy * k, -1.3, 1.3); } }
  cv.addEventListener('wheel', ev => { ev.preventDefault(); cam.focal = clamp(cam.focal * Math.exp(-ev.deltaY * 0.0012), 12, 200); mv.moved = true; rings(); }, { passive: false });
  function tapFocus(x, y) { const r = cv.getBoundingClientRect(), nx = (x - r.left) / r.width * 2 - 1, ny = 1 - (y - r.top) / r.height * 2, N = UN.uN, q = lensJS(lastU, [nx, ny], N); const S = T.scene, px = clamp(Math.floor((q[0] / over[0] * 0.5 + 0.5) * S.w), 0, S.w - 1), py = clamp(Math.floor((q[1] / over[1] * 0.5 + 0.5) * S.h), 0, S.h - 1); const o = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(px, py, 1, 1, gl.RGBA, gl.FLOAT, o); const d = o[3]; if (d > 0.05) { cam.goal = clamp(d, 0.2, 200); rings(); } const c = $('ret'); c.style.left = nx * 50 + 50 + '%'; c.style.top = 50 - ny * 50 + '%'; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); }
  const keys = new Set(); addEventListener('keydown', ev => { if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName) || ev.metaKey || ev.ctrlKey) return; const k = ev.key.toLowerCase(); if ('wasdqe'.includes(k) && k.length === 1) { keys.add(k); ev.preventDefault(); } else if (ev.target.getAttribute && ev.target.getAttribute('role') === 'slider') return; else if (k === 'arrowright') step(1); else if (k === 'arrowleft') step(-1); else if (k === ' ' && ev.target.tagName !== 'BUTTON') { ev.preventDefault(); $('play').click(); } });
  addEventListener('keyup', ev => keys.delete(ev.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  function fly(dt) { if (!keys.size) return; const B = basis(cam.yaw, cam.pitch, 0), s = dt * (cam.orb ? 0.5 : 4); mv.moved = true; let d = [0, 0, 0]; if (keys.has('w')) d = V.add(d, B.f); if (keys.has('s')) d = V.add(d, B.f, -1); if (keys.has('d')) d = V.add(d, B.r); if (keys.has('a')) d = V.add(d, B.r, -1); if (keys.has('e')) d[1] += 1; if (keys.has('q')) d[1] -= 1; const n = V.add(cam.e, d, s); n[0] = clamp(n[0], -11.6, st.scene === 2 ? 8 : 3.9); n[1] = clamp(n[1], 0.3, 30); n[2] = clamp(n[2], st.scene === 2 ? -4.4 : -150, 20); cam.t = V.add(cam.t, V.sub(n, cam.e)); cam.e = n; }
  { const w = $('wipe'); const mvw = ev => { const r = $('view').getBoundingClientRect(); setWipe((ev.clientX - r.left) / r.width); }; w.addEventListener('pointerdown', ev => { w.setPointerCapture(ev.pointerId); w.onpointermove = mvw; ev.preventDefault(); }); w.addEventListener('pointerup', () => { w.onpointermove = null; }); w.addEventListener('keydown', ev => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); setWipe(st.wipe + d); } }); }

  // ------------------------------------------------------------------ the three lens rings
  const RING = { focus: { n: 'Focus', s: [0.3, 0.4, 0.5, 0.7, 1, 1.5, 2, 3, 5, 10, 20, 50, 100], get: () => cam.goal, set: v => { cam.goal = v; }, f: v => v >= 95 ? '∞' : v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : String(Math.round(v)), u: ' m', l: v => v >= 95 ? '∞' : String(v) }, ap: { n: 'Aperture', s: [1, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22], get: () => cam.fstop, set: v => { cam.fstop = v; }, f: v => 'f/' + (v < 10 ? v.toFixed(1) : Math.round(v)), u: '', l: v => String(v) }, zoom: { n: 'Focal length', s: [12, 16, 20, 28, 35, 50, 85, 135, 200], get: () => cam.focal, set: v => { cam.focal = v; mv.moved = true; }, f: v => String(Math.round(v)), u: ' mm', l: v => String(v) } };
  const pos = (R, v) => { const s = R.s; if (v <= s[0]) return 0; for (let i = 1; i < s.length; i++) if (v <= s[i]) return i - 1 + Math.log(v / s[i - 1]) / Math.log(s[i] / s[i - 1]); return s.length - 1; }, inv = (R, t) => { const s = R.s; t = clamp(t, 0, s.length - 1); const i = Math.min(Math.floor(t), s.length - 2); return s[i] * Math.pow(s[i + 1] / s[i], t - i); };
  for (const k in RING) { const R = RING[k], el = $('r-' + k); R.el = el; R.c = el.querySelector('canvas'); let x0 = null, t0 = 0; el.addEventListener('pointerdown', ev => { el.setPointerCapture(ev.pointerId); x0 = ev.clientX; t0 = pos(R, R.get()); }); el.addEventListener('pointermove', ev => { if (x0 === null) return; R.set(inv(R, t0 - (ev.clientX - x0) / 42)); rings(); }); const end = () => { x0 = null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('keydown', ev => { const d = { ArrowLeft: -0.25, ArrowDown: -0.25, ArrowRight: 0.25, ArrowUp: 0.25 }[ev.key]; if (d) { ev.preventDefault(); ev.stopPropagation(); R.set(inv(R, pos(R, R.get()) + d)); rings(); } }); }
  function rings() {
    for (const k in RING) {
      const R = RING[k]; if (!R.el) continue; const v = R.get(), t = pos(R, v), c = R.c, w = c.clientWidth || 110, h = c.clientHeight || 40, d = Math.min(devicePixelRatio || 1, 3); if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
      const bg = g.createLinearGradient(0, 0, w, 0); bg.addColorStop(0, '#0a0a0b'); bg.addColorStop(0.5, '#2c2d30'); bg.addColorStop(1, '#0a0a0b'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const X = q => { const a = (q - t) * 42 / (w * 0.62); return Math.abs(a) > 1.5 ? null : w / 2 + Math.sin(a) * w * 0.5; };
      g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < R.s.length * 8; i++) { const x = X(i / 8); if (x !== null && x > 0 && x < w) g.fillRect(x - 0.6, h - 9, 1.2, 9); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 15px "Sofia Sans Semi Condensed",sans-serif'; R.s.forEach((s, i) => { const x = X(i); if (x === null || Math.abs(x - w / 2) > w * 0.42) return; g.globalAlpha = clamp(1.35 - Math.abs(x - w / 2) / (w * 0.42), 0.12, 1); g.fillStyle = '#fff'; g.fillText(R.l(s), x, h * 0.46); g.fillRect(x - 0.75, h - 9, 1.5, 9); }); g.globalAlpha = 1; g.fillStyle = '#ff3a2f'; g.beginPath(); g.moveTo(w / 2 - 5, 0); g.lineTo(w / 2 + 5, 0); g.lineTo(w / 2, 7); g.fill();
      R.el.querySelector('output').textContent = R.f(v) + (R.f(v) === '∞' ? '' : R.u); R.el.setAttribute('aria-valuenow', +v.toFixed(2)); R.el.setAttribute('aria-valuetext', R.f(v) + R.u);
    }
  }

  // ------------------------------------------------------------------ the panel
  const STN = ['Built into Unreal', 'Unreal plugin, variable or keyed', 'Needs your own material'], esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const segs = () => { document.querySelectorAll('#scenes button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === st.scene)); };
  function card() {
    const f = byId[st.sel], i = FX.indexOf(f); $('nm').textContent = f.n; $('grp').textContent = GROUPS[f.g] + ', ' + (i + 1) + ' of ' + FX.length; $('ds').textContent = f.d; $('ue').className = 's' + f.st; $('uet').textContent = STN[f.st]; $('uep').textContent = f.ue; const on = st.on.has(f.id); $('sw').setAttribute('aria-checked', on);
    $('sl').innerHTML = f.p.map((p, k) => { const v = val[f.id][k]; return `<label for="p-${f.id}-${k}"><span>${esc(p.l)}</span><input type="range" id="p-${f.id}-${k}" data-k="${k}" min="${p.a}" max="${p.b}" step="${p.st}" value="${v}"><output>${fmt(p, v)}</output></label>`; }).join('');
    const n = [...st.on].filter(x => x !== 'dof').length; $('cnt').textContent = n ? n + ' on' : 'Clean lens'; acts(); list();
  }
  const fmt = (p, v) => p.names ? p.names[Math.round(v) - 1] : (p.st >= 1 ? Math.round(v) : +(+v).toFixed(2)) + (p.un ? (/^[a-zA-Z]/.test(p.un) ? ' ' : '') + p.un : '');
  $('sl').addEventListener('input', ev => { const k = +ev.target.dataset.k, f = byId[st.sel]; val[f.id][k] = +ev.target.value; ev.target.nextElementSibling.textContent = fmt(f.p[k], val[f.id][k]); if (!st.on.has(f.id)) { st.on.add(f.id); card0(); } });
  const card0 = () => { $('sw').setAttribute('aria-checked', st.on.has(st.sel)); const n = [...st.on].filter(x => x !== 'dof').length; $('cnt').textContent = n ? n + ' on' : 'Clean lens'; list(); };
  function pick(id, listed) { // from the list, an effect that belongs to the current whole lens is opened for tuning; anything else is shown alone unless stacking is on
    const f = byId[id], part = listed && st.kit >= 0 && st.on.has(id); st.sel = id; $('say').classList.remove('on');
    if (!part) { if (!st.keep) { if (st.kit >= 0) FX.forEach(g => { val[g.id] = g.p.map(p => p.d); }); st.on = new Set(['dof', id]); st.kit = -1; } else st.on.add(id); if (st.follow) setShot(f.shot, f.cam); } card(); if (matchMedia('(max-width:899px)').matches) show('card'); }
  const step = d => { const i = FX.indexOf(byId[st.sel]); pick(FX[(i + d + FX.length) % FX.length].id); };
  function kit(k) { const K = KITS[k]; st.kit = k; st.on = new Set(Object.keys(K.on)); FX.forEach(f => { val[f.id] = f.p.map(p => p.d); }); for (const i in K.on) val[i] = K.on[i].slice(); const lead = Object.keys(K.on).find(i => i !== 'dof'); st.sel = lead; if (st.follow) setShot(K.shot, K.cam); card(); say(K.n + '. ' + K.d); if (matchMedia('(max-width:899px)').matches) show('card'); }
  function list() {
    const q = $('find').value.trim().toLowerCase(); $('all').innerHTML = GROUPS.map((g, i) => { const L = FX.filter(f => f.g === i && (!q || (f.n + ' ' + f.ue + ' ' + f.d).toLowerCase().includes(q))); return L.length ? `<h3>${g}</h3><div class="wrap">` + L.map(f => `<button type="button" data-id="${f.id}" class="s${f.st}${st.on.has(f.id) ? ' on' : ''}${f.id === st.sel ? ' sel' : ''}"><i></i>${esc(f.n)}</button>`).join('') + '</div>' : ''; }).join('') || '<p class="none">Nothing matches that. Try a word like bokeh, flare or rain.</p>';
    $('kits').innerHTML = KITS.map((k, i) => `<button type="button" data-k="${i}" class="kit${st.kit === i ? ' sel' : ''}"><b>${esc(k.n)}</b><span>${esc(k.d)}</span></button>`).join('');
  }
  $('tabAll').textContent = 'All ' + FX.length; $('all').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) pick(b.dataset.id, true); }); $('kits').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) kit(+b.dataset.k); }); $('find').addEventListener('input', list);
  function show(t) { $('panel').dataset.tab = t; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); $('body').scrollTop = 0; if (t === 'card') rings(); }
  $('tabs').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) show(b.dataset.t); });
  $('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('sw').onclick = () => { st.on.has(st.sel) ? st.on.delete(st.sel) : st.on.add(st.sel); card0(); };
  const tog = (id, k, fn) => { $(id).onclick = () => { st[k] = !st[k]; $(id).setAttribute('aria-checked', st[k]); fn && fn(); }; }; tog('keep', 'keep'); tog('follow', 'follow');
  $('scenes').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const s = +b.dataset.s; if (s === st.scene) return; if (s === 2 || st.scene === 2) setShot(s === 2 ? 'chart' : s === 1 ? 'gold' : 'bokeh'); else { st.scene = s; cam.cut = true; sceneDirty = true; evFresh = true; segs(); } });
  $('cmp').onclick = () => { st.cmp = !st.cmp; $('cmp').setAttribute('aria-pressed', st.cmp); setWipe(st.cmp ? 0.5 : 0); };
  $('play').onclick = () => { st.play = !st.play; $('play').setAttribute('aria-pressed', !st.play); $('play').textContent = st.play ? 'Pause' : 'Play'; };
  $('full').onclick = () => { st.panel = !st.panel; $('app').classList.toggle('solo', !st.panel); $('full').setAttribute('aria-pressed', !st.panel); $('full').textContent = st.panel ? 'Full view' : 'Controls'; requestAnimationFrame(() => { size(); rings(); }); };
  $('act').onclick = () => { if (tr.mode === 0) { if (!st.on.has('trail')) { st.on.add('trail'); card0(); } if (!st.play) $('play').click(); tr.mode = 1; tr.clear = true; tr.left = val.trail[0]; } else endTrail(); acts(); };
  $('home').onclick = () => { const h = cam.home; setShot('table', h); }; $('clean').onclick = () => { st.on = new Set(['dof']); FX.forEach(f => { val[f.id] = f.p.map(p => p.d); }); st.sel = 'dof'; st.kit = -1; st.keep = false; $('keep').setAttribute('aria-checked', false); card(); }; $('q').onchange = () => { st.q = $('q').value; quality(); };
  let sayT = 0; const say = m => { const s = $('say'); s.textContent = m; s.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove('on'), 3600); };

  function script() {
    const pp = {}, skip = []; for (const f of FX) if (st.on.has(f.id)) { const v = {}; f.p.forEach((p, i) => v[p.k] = val[f.id][i]); if (UE_OUT[f.id]) Object.assign(pp, UE_OUT[f.id](v)); else if (f.id !== 'dof') skip.push(f.n + ': ' + f.ue); } const py = v => typeof v === 'string' ? (v[0] === '=' ? v.slice(1) : `'${v}'`) : String(v); const bl = pp.depth_of_field_blade_count, sq = pp.depth_of_field_squeeze_factor; delete pp.depth_of_field_blade_count; delete pp.depth_of_field_squeeze_factor;
    return `# Lens settings for Unreal Engine 5\n# Select a Cine Camera Actor in the level, then run this in the Output Log's Python console.\nimport unreal\n\nactors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem).get_selected_level_actors()\ncam = actors[0].get_cine_camera_component()\ncam.set_editor_property('current_focal_length', ${cam.focal.toFixed(1)})\ncam.set_editor_property('current_aperture', ${cam.fstop.toFixed(2)})\n\nfocus = cam.get_editor_property('focus_settings')\nfocus.set_editor_property('focus_method', unreal.CameraFocusMethod.MANUAL)\nfocus.set_editor_property('manual_focus_distance', ${(cam.goal * 100).toFixed(1)})  # cm\ncam.set_editor_property('focus_settings', focus)\n${bl || sq ? `\nlens = cam.get_editor_property('lens_settings')\n${bl ? `lens.set_editor_property('diaphragm_blade_count', ${bl})\n` : ''}${sq ? `lens.set_editor_property('squeeze_factor', ${sq})\n` : ''}cam.set_editor_property('lens_settings', lens)\n` : ''}${Object.keys(pp).length ? `\npp = cam.get_editor_property('post_process_settings')\nfor name, value in {\n${Object.entries(pp).map(([k, v]) => `    '${k}': ${py(v)},`).join('\n')}\n}.items():\n    pp.set_editor_property('override_' + name, True)\n    pp.set_editor_property(name, value)\ncam.set_editor_property('post_process_settings', pp)\n` : ''}${skip.length ? `\n# On in the lab, but not a camera setting in Unreal:\n${skip.map(s => '#   ' + s).join('\n')}\n` : ''}`;
  }
  $('ueb').onclick = () => { $('code').value = script(); $('dlg').showModal(); $('code').setSelectionRange(0, 0); $('code').scrollTop = 0; }; $('close').onclick = () => $('dlg').close(); $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('code').value); $('copy').textContent = 'Copied'; } catch (_) { $('code').focus(); $('code').select(); $('copy').textContent = 'Selected, now copy'; } setTimeout(() => { $('copy').textContent = 'Copy'; }, 2200); };

  // ------------------------------------------------------------------ start
  const save = () => ({ on: [...st.on], sel: st.sel, kit: st.kit, keep: st.keep, val, scene: st.scene, cam: { e: cam.e, t: cam.t, yaw: cam.yaw, pitch: cam.pitch, focal: cam.focal, fstop: cam.fstop, goal: cam.goal, orb: cam.orb } });
  function start(d) {
    quality(); kit(1); $('say').classList.remove('on');
    if (d && d.val && d.cam) { Object.assign(val, d.val); st.on = new Set(d.on); st.sel = byId[d.sel] ? d.sel : 'dof'; st.kit = d.kit; st.keep = d.keep; $('keep').setAttribute('aria-checked', st.keep); Object.assign(cam, d.cam, { focus: d.cam.goal, cut: true }); st.scene = d.scene; sceneDirty = true; segs(); card(); rings(); }
    show('card'); if (window.LENS_TEST) { $('load').hidden = true; return; }
    let last = performance.now(), first = true; const loop = now => { const ms = now - last; last = now; const dt = clamp(ms / 1000, 0.001, 0.1); if (!document.hidden) { fly(dt); try { render(dt); } catch (er) { if ($('err').hidden) fail('The picture stopped: ' + er.message); throw er; } if (first) { first = false; $('load').hidden = true; } adapt(ms, now); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  new ResizeObserver(() => { size(); rings(); }).observe($('view')); document.fonts && document.fonts.ready.then(rings);
  cv.addEventListener('webglcontextlost', ev => { ev.preventDefault(); fail('The graphics card dropped this page. Reload to carry on.'); });
  Object.assign(DEMO, { render, pick, kit, st, cam, val, setShot, script, setWipe, card, size, setTime: t => { time = t; }, quality, tapFocus });
  window.claude?.hot?.snapshot?.(save); requestAnimationFrame(() => setTimeout(() => { window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data); }, 30));
}
