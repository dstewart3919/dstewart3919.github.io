// Material textures for the viewer. Painting happens elsewhere (paintcore.js, in a worker); this asks for pictures, puts them on the
// graphics card a little at a time, and keeps a cache by content.
import * as THREE from 'three';
/* ---------- the painting line, in its own worker, or in the page where a browser cannot nest workers ---------- */
let rid = 0, onFail = () => {}, R3 = null, direct = null; export const onWorkerError = (f) => { onFail = f; };
const phone0 = matchMedia('(pointer:coarse)').matches, G = {}, waits = new Map(), Q = new URLSearchParams(location.search), boss = new Worker(new URL(`./paintboss.js?phone=${+phone0}&gpu=${Q.get('gpu') || ''}`, import.meta.url), { type: 'module' }); export const paintStats = G;
export const workerCount = Math.max(1, Math.min(phone0 ? 4 : 8, (navigator.hardwareConcurrency || 2) - ((navigator.hardwareConcurrency || 2) > 4 ? 2 : 1)));
const early = []; let state = 0, libDone; export const library = new Promise((r) => { libDone = r; });
async function local(why) { if (state === 2) return; state = 2; G.local = why; boss.terminate(); direct = await import('./paintcore.js'); direct.onWorkerError((t) => onFail(t)); direct.library.then(libDone); for (const f of early.splice(0)) f(); }
boss.onmessage = ({ data: d }) => { if (d.up) { state = 1; libDone(d); for (const f of early.splice(0)) f(); return; } if (d.none) { local(d.none); return; } if (d.fail) { onFail(d.fail); return; } const w = waits.get(d.id); waits.delete(d.id); if (!w) return; d.error ? w.rej(d.error === 'stale' ? STALE : new Error(d.error)) : w.res(d.r); };
boss.onerror = (e) => { e.preventDefault?.(); if (!state) local(e.message || 'worker failed'); else onFail(e.message || 'worker failed'); };
const STALE = new Error('stale'); export const isStale = (e) => e === STALE || e?.message === 'stale';
/* a place in the queue: set pri to move it, dead to drop it */
class Tok { constructor(pri) { this.p = pri; this.d = false; this.id = 0; } get pri() { return this.p; } set pri(v) { if (v === this.p) return; this.p = v; this.tell({ pri: v }); } get dead() { return this.d; } set dead(v) { if (v && !this.d) { this.d = true; this.tell({ dead: true }); } } tell(o) { if (direct) direct.repump(); else if (this.id) boss.postMessage({ type: 'tok', id: this.id, ...o }); } }
function ask(fn, args, tok = null) { return new Promise((res, rej) => { const go = () => { if (tok?.dead) { rej(STALE); return; } if (direct) { Promise.resolve(direct[fn](...args, ...(tok ? [tok] : []))).then(res, rej); return; } const id = ++rid; if (tok) tok.id = id; waits.set(id, { res, rej }); boss.postMessage({ id, fn, args, tok: !!tok, pri: tok?.pri }); }; state ? go() : early.push(go); }); }
const plainSpec = (s) => ({ def: s.def, lib: !!s.lib, P: s.P, tile: s.tile, seed: s.seed, depth: s.depth, amb: s.amb, refl: s.refl, cut: !!s.cut });
export const newTok = (pri) => new Tok(pri), fetchStarter = (id) => { ask('fetchStarter1', [id]).catch(() => {}); }, stored = (s, N) => ask('stored', [plainSpec(s), N]), quickStart = (s) => ask('quickStart', [plainSpec(s)]), starterKey = (s) => ask('starterKey', [plainSpec(s)]), rawPaint = (s, N) => ask('rawPaint', [plainSpec(s), N]), refreshStats = () => ask('stats', []).then((o) => Object.assign(G, o));
/* raw maps for one material at a given size, for exports */
export const bake = (s, N, o = {}) => ask('bake', [plainSpec(s), N, o]);
/* pixels for a tile: small stock and thin cut-outs get half size, long tiles get fewer rows or columns */
function pixelsFor(s, N) {
  if (s.def === 'glow') return [8, 8]; let n = N; if (/steel|insul/.test(s.def) || (s.def === 'paint' && s.P.seams === false && !s.P.text)) n = Math.max(128, N / 4); else if (/wood|cut/.test(s.def) && Math.max(...s.tile) < 4.5) n = N / 2; const a = s.tile[0] / s.tile[1];
  const f = a >= 1 ? Math.min(3, Math.round(Math.log2(a))) : 0, g = a < 1 ? Math.min(3, Math.round(Math.log2(1 / a))) : 0; return [Math.max(16, n >> g), Math.max(16, n >> f)];
}

/* ---------- textures on the GPU: block compressed where the device can, which is about a quarter of the memory ---------- */
let aniso = 8, fam = null, CAP = 600e6, gl = null; const F = { bc: { rgb: THREE.RGB_S3TC_DXT1_Format, rgba: THREE.RGBA_S3TC_DXT5_Format, rg: 'COMPRESSED_RED_GREEN_RGTC2_EXT' }, etc: { rgb: THREE.RGB_ETC2_Format, rgba: THREE.RGBA_ETC2_EAC_Format, rg: 'COMPRESSED_RG11_EAC' } };
export function setupTextures(renderer, phone, force) {
  aniso = Math.min(phone ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); CAP = phone ? 190e6 : 600e6; const x = (n) => renderer.extensions.get(n), bc = x('WEBGL_compressed_texture_s3tc') && x('WEBGL_compressed_texture_s3tc_srgb') && x('EXT_texture_compression_rgtc'), etc = x('WEBGL_compressed_texture_etc'); gl = renderer.getContext(); if (etc) gl.COMPRESSED_RG11_EAC = etc.COMPRESSED_RG11_EAC; if (bc) gl.COMPRESSED_RED_GREEN_RGTC2_EXT = x('EXT_texture_compression_rgtc').COMPRESSED_RED_GREEN_RGTC2_EXT; fam = force === 'none' ? null : force || (bc ? 'bc' : etc ? 'etc' : null); if ((fam === 'bc' && !bc) || (fam === 'etc' && !etc)) fam = null;
  if (fam) { const s = x('WEBGL_compressed_texture_s3tc'), q = x('WEBGL_compressed_texture_s3tc_srgb'), L = fam === 'bc' ? [[s.COMPRESSED_RGB_S3TC_DXT1_EXT, 8], [q.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT, 16], [gl.COMPRESSED_RED_GREEN_RGTC2_EXT, 16]] : [[etc.COMPRESSED_SRGB8_ETC2, 8], [etc.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC, 16], [etc.COMPRESSED_RG11_EAC, 16]]; while (gl.getError()); for (const [f, n] of L) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, 4, 4); gl.compressedTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, 4, f, new Uint8Array(n)); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteTexture(t); if (gl.getError()) { fam = null; break; } } renderer.resetState(); }   // some drivers list a format they cannot take
  R3 = renderer; ask('configure', [{ fam, store: phone ? 90e6 : 300e6 }]); }
function gpu(L, kind, srgb, clamp, raw = !fam) {
  const [a] = L; let t; if (!raw) t = new THREE.CompressedTexture(L, a.width, a.height, F[fam][kind], THREE.UnsignedByteType); else { t = new THREE.DataTexture(a.data, a.width, a.height, kind[1] === 'g' && kind[2] !== 'b' ? THREE.RGFormat : THREE.RGBAFormat, kind === 'rgf' ? THREE.HalfFloatType : THREE.UnsignedByteType); t.unpackAlignment = 1; t.mipmaps = L; } t.generateMipmaps = false; t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  t.onUpdate = () => { t.mipmaps = L.map((l) => ({ data: null, width: l.width, height: l.height })); if (raw) t.image = { data: null, width: a.width, height: a.height }; t.onUpdate = null; }; return t;   // the page keeps no second copy
}
const up = (r, clamp, cut) => ({ alb: gpu(r.maps.alb, r.hasE || cut ? 'rgba' : 'rgb', true, clamp), nrm: gpu(r.maps.nrm, 'rg', false, clamp), dep: gpu(r.maps.dep, clamp ? 'rgf' : 'rg', false, clamp, clamp || !fam), mat: gpu(r.maps.mat, r.hasG ? 'rgba' : 'rgb', false, clamp) });
const canvasOf = (d, n = 96) => { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').putImageData(new ImageData(d, n, n), 0, 0); return c; };

/* ---------- onto the graphics card: a few milliseconds a frame, so a large texture never makes the view skip ---------- */
const lift = []; let lifting = false; function raise() { const t0 = performance.now(); let sent = 0; while (lift.length && (!sent || (performance.now() - t0 < 3 && sent < 3.5e6))) { const j = lift.shift(); if (!j.t.dead) { try { R3.initTexture(j.t); } catch (e) { console.error(e); } sent += j.n; } j.res(); } if (lift.length) next(); else lifting = false; }
const next = () => { let done = false; const go = () => { if (!done) { done = true; raise(); } }; requestAnimationFrame(go); setTimeout(go, 120); };
const lifted = (maps, L) => Promise.all(Object.keys(maps).map((k) => new Promise((res) => { lift.push({ t: maps[k], n: L[k][0].data.byteLength, res }); if (!lifting) { lifting = true; next(); } }))).then(() => maps);
/* a small patch of a surface painted far finer than the whole tile: rect is [x, y, w, h] in metres inside the tile */
export async function patch(s, base, rect, N, fine, tok) { const r = await ask('patch', [plainSpec(s), { lo: base.lo, hi: base.hi }, rect, N, fine], tok), maps = await lifted(up(r, true), r.maps); return { rect, N, bytes: r.bytes, gate: [+r.hasE, +r.hasG], maps }; }
const cache = new Map(); let bytes = 0; export const keyOf = (s, N) => JSON.stringify([s.def, s.P, s.tile, s.seed, s.depth, s.amb, s.refl, !!s.cut, N]);
export function getTextures(s, N, pri = 1, own = false) {     // own: asked for by the building on show, so it may be set aside when that changes
  const key = keyOf(s, N); if (cache.has(key)) { const e = cache.get(key); if (!own) e.own = false; cache.delete(key); cache.set(key, e); if (pri < e.tok.pri) e.tok.pri = pri; return e; }
  const e = { done: false, size: N, own, id: keyOf(s, 0), tok: new Tok(pri) }; e.ready = ask('make', [plainSpec(s), N], e.tok).then(async (r) => { const maps = up(r, false, s.cut); await lifted(maps, r.maps); e.bytes = r.bytes; e.maps = maps; e.gate = [+(r.hasE || !!s.cut), +r.hasG]; e.thumbs = Object.fromEntries(Object.entries(r.thumbs).map(([k, d]) => [k, canvasOf(d)])); e.rel = r.rel; e.depth = r.depth; e.lo = r.lo; e.hi = r.hi; e.N = [r.Nx, r.Ny]; bytes += e.bytes; e.done = true; return e; }); e.ready.catch(() => { if (cache.get(key) === e) cache.delete(key); }); cache.set(key, e); return e;
}
/* roughly what a texture set takes on the card */
export const weigh = (s, N) => { const [a, b] = pixelsFor(s, N); return a * b * (fam ? (s.cut ? 3.5 : 3) : 12) * 1.334; };
/* the building changed: work for surfaces no longer on show steps back, and the large sizes of them are dropped */
export function settleQueue(live) { for (const [k, e] of cache) if (!e.done && e.own && !live.has(e.id)) { e.tok.pri = 9; if (e.size > 512) { e.tok.dead = true; cache.delete(k); } } }
/* drop the oldest surfaces nobody is showing once the cache gets large. extra: what the close-ups take */
export function trim(inUse, extra = 0) { for (const [k, e] of cache) { if (bytes + extra < CAP) break; if (!e.done || inUse.has(e)) continue; for (const t of Object.values(e.maps)) t.dispose(); bytes -= e.bytes; cache.delete(k); } }
export const memory = () => bytes, memoryCap = () => CAP, overBudget = () => bytes > CAP;
