// Material pages. A scene uses fifty materials or more, and drawing each on its own is what costs a phone the most. Here every
// texture set is one layer of three texture arrays and every material one row of a small table, so objects made of any mix
// of materials are drawn in one go. The layers are block-compressed where the chip allows it: 18 bits a texel instead of 64.
import * as THREE from 'three';
import { matOf, texKey } from '../core/materials.js';
import { shared, settings, jobOf, packing } from './shading.js';

/* One block of each kind with known colours: (200, 120, 60, 140) as colour, 90 and 210 as a pair. */
const TRY = { astc: [[66, 132, 175, 203, 251, 214, 124, 222, 0, 0, 0, 0, 0, 0, 0, 0], [66, 132, 180, 180, 164, 165, 1, 192, 0, 0, 0, 0, 0, 0, 0, 0]], bc: [[140, 140, 0, 0, 0, 0, 0, 0, 199, 195, 199, 195, 0, 0, 0, 0], [90, 90, 0, 0, 0, 0, 0, 0, 210, 210, 0, 0, 0, 0, 0, 0]] };
/* Draw those blocks the way the pages use them and read the colours back, so a chip that gets them wrong falls back to plain textures. */
function works(gl, kind, F) {
  const lin = (v) => { v /= 255; return Math.round((v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) * 255); }, want = [[lin(200), lin(120), lin(60), 140], kind === 'astc' ? [90, 90, 90, 210] : [90, 210, 0, 255]], out = []; while (gl.getError()) { /* clear */ }
  const sh = (t, src) => { const q = gl.createShader(t); gl.shaderSource(q, src); gl.compileShader(q); return q; }, v = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }'), f = sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; precision highp sampler2DArray; uniform sampler2DArray t; out vec4 o; void main(){ o = texture(t, vec3(.4, .6, 1.)); }'), p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); gl.useProgram(p); const fb = gl.createFramebuffer(), to = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, to); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0); gl.viewport(0, 0, 1, 1); gl.disable(gl.BLEND);
  F.slice(0, 2).forEach((fmt, i) => { const t = gl.createTexture(), px = new Uint8Array(4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, fmt, 4, 4, 2); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1, 4, 4, 1, fmt, new Uint8Array(TRY[kind][i])); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push([...px]); gl.deleteTexture(t); });
  const err = gl.getError(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(to); gl.deleteProgram(p); gl.deleteShader(v); gl.deleteShader(f); return !err && out.every((px, i) => px.every((c, k) => Math.abs(c - want[i][k]) <= 6));
}
const formats = (gl, kind) => { if (kind === 'astc') { const A = gl.getExtension('WEBGL_compressed_texture_astc'); return A && [A.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR, A.COMPRESSED_RGBA_ASTC_4x4_KHR, A.COMPRESSED_RGBA_ASTC_4x4_KHR]; } const D = gl.getExtension('WEBGL_compressed_texture_s3tc'), S = gl.getExtension('WEBGL_compressed_texture_s3tc_srgb'), G = gl.getExtension('EXT_texture_compression_rgtc'); return D && S && G && [S.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT, G.COMPRESSED_RED_GREEN_RGTC2_EXT, G.COMPRESSED_RED_GREEN_RGTC2_EXT]; };
/** Which block compression this device can read: 'astc' on phones, 'bc' on computers, or 'raw'. */
export function chooseFormat(renderer) { const gl = renderer.getContext(); let got = 'raw'; if (!globalThis.RAWTEX) for (const kind of ['astc', 'bc']) { const F = formats(gl, kind); if (F && works(gl, kind, F)) { packing.fmt = got = kind; packing.sw = kind === 'astc' ? 'ra' : 'rg'; break; } } if (got === 'raw') packing.fmt = null; renderer.resetState(); return got; }
export class Pages {
  constructor(renderer, surfaces, { aniso = 4, onChange = () => {} } = {}) { this.r = renderer; this.gl = renderer.getContext(); this.surfaces = surfaces; this.aniso = aniso; this.onChange = onChange; this.fmt = packing.fmt || 'raw'; this.sets = new Map(); this.rows = new Map(); this.list = []; this.N = 0; this.cap = 0; this.pending = 0; this.gen = 0; this.free = []; this.table(128); shared.uPagePk.value = this.fmt === 'raw' ? 0 : 1; this.tex = null; }
  table(n) { const old = this.data; this.data = new Float32Array(8 * n * 4); if (old) this.data.set(old); this.nRows = n; const t = new THREE.DataTexture(this.data, 8, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; shared.tMat.value?.dispose(); shared.tMat.value = t; }
  /** The row of a material in the table; it is filled in further when its textures arrive. */
  row(spec, deep) { const id = deep ? spec + '|d' : spec; let i = this.rows.get(id); if (i !== undefined) return i; i = this.free.length ? this.free.pop() : this.list.length; if (i >= this.nRows) this.table(this.nRows * 2); const m = matOf(spec), e = { spec, m, i, key: m.gen && !m.vcol ? texKey(m) : '', k: settings(m, deep) }; this.list[i] = e; this.rows.set(id, i); this.write(e); return i; }
  write(e) {
    const { k, m } = e, s = e.key ? this.sets.get(e.key) : null, d = this.data, o = e.i * 32; let inn = k.inn; if (!m.k.in && s?.avg) { const c = new THREE.Color().setRGB(...s.avg, THREE.SRGBColorSpace); if (m.tinted) c.multiply(new THREE.Color(m.tint)); inn = c.toArray(); }
    d.set([...k.tile, k.relief, k.para, ...k.tint, k.tk, ...inn, k.sheen, ...k.wp, ...k.wc, k.glow, k.kind, k.mirror, k.scat, k.liq, k.ior, s?.have ? this.N : 1, s?.have ? s.layer : -1, k.flag, ...k.coat], o); shared.tMat.value.needsUpdate = true;
  }
  /** Three arrays with room for n texture sets of N texels. */
  open(N, n) {
    this.close(); const gl = this.gl, P = this.r.properties, an = gl.getExtension('EXT_texture_filter_anisotropic'); this.N = N; this.cap = n; this.next = 0; this.holes = [];
    const F = this.fmt !== 'raw' ? formats(gl, this.fmt) : [gl.SRGB8_ALPHA8, gl.RGBA8, gl.RGBA8];
    this.tex = F.map((f, i) => { const M = i === 2 ? (this.fmt === 'raw' ? 1 : N / 2) : N, lv = Math.log2(M) + 1, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, f, M, M, i === 2 && this.fmt === 'raw' ? 1 : n); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, this.aniso); const o = new THREE.DataArrayTexture(null, M, M, n); o.version = 0; const p = P.get(o); p.__webglInit = true; p.__webglTexture = t; p.__version = 0; return { o, t, f, M }; });
    shared.tPA.value = this.tex[0].o; shared.tPB.value = this.tex[1].o; shared.tPR.value = this.tex[2].o; this.r.resetState();
  }
  close() { this.gen++; if (this.tex) for (const { t } of this.tex) this.gl.deleteTexture(t); this.tex = null; this.pending = 0; this.sets.clear(); this.cap = 0; }
  put(s, r) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); const UP = [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, gl.UNPACK_ROW_LENGTH, gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_PIXELS]; for (const k of UP) gl.pixelStorei(k, k === UP[0] || k === UP[1] ? false : 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    ['a', 'b', 'c'].forEach((q, i) => { const { t, f, M } = this.tex[i]; if (!r[q].length) return; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); r[q].forEach((d, l) => { const n = Math.max(1, M >> l); if (this.fmt === 'raw') gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, s.layer, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); else gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, s.layer, n, n, 1, f, d); }); }); this.r.resetState();
  }
  /** Make sure these materials have rows and textures of N texels, and let go of the rest. more: only add. */
  want(specs, N, more) {
    if (more) { if (!this.tex) return; for (const sp of specs) { this.row(sp); const m = matOf(sp), k = m.gen && !m.vcol && texKey(m); if (!k || this.sets.has(k) || !(this.holes.length || this.next < this.cap)) continue; const s = { key: k, m, layer: this.holes.length ? this.holes.pop() : this.next++, have: 0 }; this.sets.set(k, s); this.fill(s, this.gen); } return; }
    const keep = new Set(specs), keys = new Map(); for (const [id, i] of this.rows) if (!keep.has(this.list[i].spec)) { this.rows.delete(id); this.list[i] = null; this.free.push(i); } for (const sp of keep) { this.row(sp); const m = matOf(sp); if (m.gen && !m.vcol) keys.set(texKey(m), m); }
    let fresh = [...keys.keys()].filter((k) => !this.sets.has(k)); if (N !== this.N || !this.tex) { this.open(N, Math.min(256, Math.ceil((keys.size + 12) / 8) * 8)); fresh = [...keys.keys()]; } else { const spare = [...this.sets.values()].filter((s) => !keys.has(s.key)); let room = this.cap - this.next; while (room < fresh.length && spare.length) { const s = spare.pop(); this.sets.delete(s.key); this.holes.push(s.layer); room++; } if (room < fresh.length) { this.open(N, Math.min(256, Math.ceil((keys.size + 24) / 8) * 8)); fresh = [...keys.keys()]; } }
    for (const k of fresh) { const layer = this.holes.length ? this.holes.pop() : this.next++; if (layer >= this.cap) continue; const s = { key: k, m: keys.get(k), layer, have: 0 }; this.sets.set(k, s); this.fill(s, this.gen); } for (const e of this.list) if (e) this.write(e);
  }
  async fill(s, gen) {
    const live = () => gen === this.gen && this.sets.get(s.key) === s, took = (r, n) => { if (!live()) return; this.put(s, r); s.have = n; s.avg = r.avg; for (const e of this.list) if (e && e.key === s.key) this.write(e); this.onChange(s); }; this.pending++; const p = { fmt: this.fmt, N: this.N }, run = (N, pri, peek) => this.surfaces.run({ ...jobOf(s.m, N, p), ...(peek ? { peek: true } : {}) }, pri);
    try { let r = await run(this.N, 1, true); if (r.a) { took(r, this.N); return; } if (!live()) return; r = await run(128, 128); if (r.error) { this.surfaces.onError(`${s.m.n}: ${r.error}`); return; } took(r, 128); if (!live()) return; r = await run(this.N, this.N); if (r.a) took(r, this.N); } finally { if (gen === this.gen) { this.pending--; this.onChange(s); } }
  }
  /** Bytes held on the graphics chip. */
  get bytes() { const T = this.cap * this.N * this.N * 4 / 3; return this.fmt === 'raw' ? T * 8 : T * 2.25; }
}
