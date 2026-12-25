// Marks on top of any object. Stickers and labels are cut out of the object's own surface, so they wrap over it, and they
// travel with it: they are parts like any other. Scratches, stains, fingerprints and dust are sums over the surface, written
// twice, once for the shader and once for the texture sheets, so an export looks like the view.
import { v3 } from '../../vendor/dynamic-plants/core/rng.js';
const S = 12, TRI = 36, D2R = Math.PI / 180, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, fr = (x) => x - Math.floor(x);

/** id, name, colours (background, ink), and whether it carries words. */
export const STICKERS = [
  ['label', 'Label', 'f6f2e6', '22242a', 'HANDMADE'], ['tape', 'Tape', 'f2c21f', '1c1d22', 'CAUTION'], ['badge', 'Badge', 'c4281c', 'fff6e6', 'NEW'], ['tag', 'Price', 'ffe14d', 'c4281c', '9.99'], ['fragile', 'Fragile', 'd8322a', 'ffffff', 'FRAGILE'], ['warning', 'Warning', 'f2c21f', '1c1d22'],
  ['barcode', 'Barcode', 'ffffff', '16171a'], ['star', 'Star', 'f2b632', 'c4731c'], ['heart', 'Heart', 'e0394f', 'ffd9de'], ['smile', 'Smile', 'ffd23f', '2a2320'], ['flower', 'Flower', 'f08ab0', 'ffd84a'], ['bolt', 'Bolt', '2f5fc4', 'ffe14d'], ['sun', 'Sun', 'ff9a3c', 'fff0a8'], ['arrow', 'Arrow', '2f8f6a', 'ffffff'], ['stripes', 'Stripes', 'f4f1ea', 'c4281c'], ['moon', 'Moon', '2c3a6b', 'f4e6a8'],
].map(([id, n, bg, fg, text]) => ({ id, n, bg, fg, text }));
export const STICKER = Object.fromEntries(STICKERS.map((s) => [s.id, s]));
const word = (t) => encodeURIComponent(String(t || '').slice(0, 16)).replace(/[~@:.!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
/** The material string of a sticker: { k kind, t words, b background, f ink }. */
export const stickSpec = (q) => { const d = STICKER[q.k] || STICKERS[0]; return `stk~${d.id}~${d.text ? word(q.t ?? d.text) : ''}~${(q.b || d.bg).replace('#', '')}~${(q.f || d.fg).replace('#', '')}`; };
/** Width over height: labels grow with their words. */
export const stickShape = (q) => { const d = STICKER[q.k] || STICKERS[0], n = String(q.t ?? d.text ?? '').length; return d.id === 'label' ? clamp(.5 + n * .3, 1.3, 4.6) : d.id === 'tape' ? clamp(2 + n * .45, 4, 8) : d.id === 'fragile' ? 1.7 : d.id === 'barcode' ? 1.6 : d.id === 'tag' ? 1.5 : 1; };
export function stickMat(id) { const [, k, t, b, f] = id.split('~'); return { id, n: STICKER[k]?.n || 'Sticker', g: 'Stickers', cls: 'paper', gen: 'sticker', P: { k: STICKER[k] ? k : 'label', a: +stickShape({ k, t: decodeURIComponent(t || '') }).toFixed(2), t: decodeURIComponent(t || ''), b: /^[0-9a-f]{6}$/i.test(b) ? b : 'ffffff', f: /^[0-9a-f]{6}$/i.test(f) ? f : '000000' }, tile: [1, 1], unit: 1, cut: 1, relief: .0003, pom: 0, tint: null }; }

/* keep the part of a polygon (corners of 12 numbers) on one side of a plane in sticker space */
export const trim = (P, f) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = f(a), y = f(b); if (x >= 0) o.push(a); if (x >= 0 !== y >= 0) { const t = x / (x - y); o.push({ v: a.v.map((q, j) => q + (b.v[j] - q) * t), s: a.s.map((q, j) => q + (b.s[j] - q) * t) }); } } return o; };
/** Can a sticker hold on this material? */
export const holdsSticker = (m) => m.cls !== 'liquid' && !m.vcol && !m.glow && !m.mirror;
/** Cut stickers out of finished parts. list: [{ k, t, b, f, s (height, m), r (turn, degrees), p (place), n (direction it faces) }]. */
export function stick(parts, list, solid, over = 0) {
  const out = []; for (const q of list.slice(0, 24)) {
    const n = v3.norm(q.n), up = Math.abs(n[1]) > .97 ? [0, 0, -Math.sign(n[1]) || -1] : [0, 1, 0], X = v3.norm(v3.cross(up, n)), Y = v3.cross(n, X), c = Math.cos((q.r || 0) * D2R), s = Math.sin((q.r || 0) * D2R), U = X.map((v, i) => v * c + Y[i] * s), V = Y.map((v, i) => v * c - X[i] * s), h = q.s || .05, w = h * stickShape(q), deep = Math.max(w, h) * .45, lift = over + Math.min(.0012, .00025 + h * .006);
    parts.forEach((part, host) => { if (!solid(part)) return; const keep = [], a = part.soup; for (let t = 0; t < a.length; t += TRI) {
      const P = [0, 1, 2].map((i) => { const o = t + i * S, d = [a[o] - q.p[0], a[o + 1] - q.p[1], a[o + 2] - q.p[2]]; return { v: Array.from(a.subarray ? a.subarray(o, o + S) : a.slice(o, o + S)), s: [v3.dot(d, U) / w + .5, v3.dot(d, V) / h + .5, v3.dot(d, n)] }; });
      if (P.every((p) => p.s[0] < 0) || P.every((p) => p.s[0] > 1) || P.every((p) => p.s[1] < 0) || P.every((p) => p.s[1] > 1) || P.every((p) => p.s[2] < -deep) || P.every((p) => p.s[2] > deep)) continue;
      const e = v3.sub(P[1].v, P[0].v), g = v3.sub(P[2].v, P[0].v), fn = v3.cross(e.slice(0, 3), g.slice(0, 3)), l = v3.len(fn); if (l < 1e-12 || v3.dot(fn, n) / l < .22) continue;
      let F = P; for (const f of [(p) => p.s[0], (p) => 1 - p.s[0], (p) => p.s[1], (p) => 1 - p.s[1], (p) => p.s[2] + deep, (p) => deep - p.s[2]]) { F = trim(F, f); if (F.length < 3) break; } if (F.length < 3) continue; for (let i = 2; i < F.length; i++) keep.push(F[0], F[i - 1], F[i]);
      }
    if (!keep.length) return; const soup = new Float32Array(keep.length * S); keep.forEach((p, i) => { const o = i * S; for (let j = 0; j < 3; j++) { soup[o + j] = p.v[j] + p.v[3 + j] * lift; soup[o + 3 + j] = p.v[3 + j]; soup[o + 9 + j] = 1; } soup[o + 6] = p.s[0]; soup[o + 7] = 1 - p.s[1]; });
    out.push({ slot: stickSpec(q), soup, nTri: keep.length / 3, grain: U, mid: q.p.map((v, i) => v + n[i] * lift), open: true, loose: false, size: Math.hypot(w, h), mark: 1, host });
    });
  } return out;
}
/** The parts of an object with each sticker handed to the part it sits on, as its skin, so it breaks when that does. */
export function skinned(parts, specOf) { if (!parts.some((p) => p.mark)) return parts; const L = parts.map((p) => (p.mark ? null : { ...p })); for (const p of parts) if (p.mark && L[p.host]) (L[p.host].skin ||= []).push({ spec: specOf(p.slot), soup: p.soup, nTri: p.nTri, open: true }); return L.filter(Boolean); }
/** An object's settings without the amounts of wear, dust and so on, which do not change its shape. */
export const bare = (cfg) => { if (!cfg.marks) return cfg; const { marks, ...c } = cfg; return marks.list?.length ? { ...c, marks: { list: marks.list } } : c; };
/** How coarse the marks are for an object of this size: a step on a scale of sixteen. */
export const markStep = (size) => clamp(Math.round(Math.log2(clamp(13 / Math.hypot(...size), 1, 180)) * 2), 0, 15);
/** The four numbers the shader reads: scratches, stains, fingerprints, and dust with the size step. */
export const markRow = (m, size) => { const q = m || {}; return [clamp(q.s || 0, 0, 1), clamp(q.t || 0, 0, 1), clamp(q.f || 0, 0, 1), markStep(size) + clamp(q.d || 0, 0, 1) * .98]; };
export const marked = (m) => !!m && ((m.s || 0) + (m.t || 0) + (m.f || 0) + (m.d || 0) > 0);

/* ---------- the sums ---------- */
const h12 = (x, y) => { let a = fr(x * .1031), b = fr(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
const h13 = (x, y, z) => { x = fr(x * .1031); y = fr(y * .1031); z = fr(z * .1031); const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32); x += d; y += d; z += d; return fr((x + y) * z); };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (c, e) => mix(h13(i, j + c, k + e), h13(i + 1, j + c, k + e), u); return mix(mix(l(0, 0), l(1, 0), v), mix(l(0, 1), l(1, 1), v), w); };
const line = (x, y, s, dens, wd) => { const i = Math.floor(x), j = Math.floor(y), h = h12(i + s + 31.7, j + 5.1); if (h > dens) return 0; const a = h12(i + s, j), b = h12(i + s + 17.3, j + 2.9), X = x - i - .35 - .3 * a, Y = y - j - .35 - .3 * b, t = a * 43.98, c = Math.cos(t), d = Math.sin(t), l = X * c + Y * d, w = Y * c - X * d + (b - .5) * .7 * l * l; return (1 - sm(0, wd, Math.abs(w))) * (1 - sm(.08 + .2 * b, .14 + .2 * b, Math.abs(l))) * (.55 + .45 * a); };
const tip = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = h12(i, j + 3.7), b = h12(i + 11.3, j), c = h12(i + 4.1, j + 8.3), X = x - i - .3 - .4 * a, Y = y - j - .3 - .4 * b, t = (c - .5) * 1.6, C = Math.cos(t), D = Math.sin(t), u = (X * C + Y * D) * 4.4, v = (Y * C - X * D) * 3.3, r = Math.hypot(u, v), k = 1 - sm(.72, 1, r); if (k <= 0) return [0, c]; const w = Math.hypot(u * 1.15, v + .25) * 40 + 2.5 * Math.sin(v * 5 + a * 6); return [k * (.45 + .55 * (.5 + .5 * Math.sin(w))), c]; };
/** Marks at one texel. c linear colour, rm [roughness, metal]; m from markRow; p place, uv in metres, ny how far it faces up, w from wearOf. */
export function markAt(c, rm, m, p, uv, ny, w) {
  const step = Math.floor(m[3]), dust = (m[3] - step) / .98, f = Math.pow(2, step * .5);
  if (m[1] > 0) { const b = n3(p[0] * f * .55 + 7, p[1] * f * .55 + 7, p[2] * f * .55 + 7) * .62 + n3(p[0] * f * 1.7, p[1] * f * 1.7, p[2] * f * 1.7) * .26 + n3(p[0] * f * 6, p[1] * f * 6, p[2] * f * 6) * .12, T = .84 - .42 * m[1], a = sm(T, T + .035, b), k = a * .5 + a * (1 - sm(T + .02, T + .11, b)) * .42; c[0] *= mix(1, .5, k); c[1] *= mix(1, .38, k); c[2] *= mix(1, .25, k); rm[0] = mix(rm[0], .72, k * .8); }
  if (m[2] > 0) { const x = uv[0] / .036, y = uv[1] / .036, [a, h] = tip(x, y), [b, g] = tip(x * .71 + 9.4, y * .71 + 3.3), k = Math.max(h < m[2] ? a : 0, g < m[2] * .8 ? b : 0) * .85; rm[0] = mix(rm[0], Math.max(rm[0], .5), k); for (let i = 0; i < 3; i++) c[i] = mix(c[i], c[i] * .8 + .012, k * .6); }
  if (m[0] > 0) { const x = uv[0] * f * .8, y = uv[1] * f * .8, k = Math.min(1, Math.max(line(x, y, 3, m[0] * .8, .012), line(x * 2.3 + 4.2, y * 2.3 + 1.7, 19, m[0], .016) * .8, line(x * 4.9 + .6, y * 4.9 + 8.1, 41, m[0] * .9, .022) * .55)); if (k > 0) { const a = k * (.35 + .6 * m[0]) * Math.min(1, w.amt + .35); for (let i = 0; i < 3; i++) c[i] = mix(c[i], w.mul > 0 ? Math.min(1, c[i] * w.mul + .05) : w.c[i], a); rm[0] = mix(rm[0], w.rough, a * .8); rm[1] = mix(rm[1], Math.max(rm[1], w.metal), a); } }
  if (dust > 0) { const k = sm(.12, .85, ny) * dust * (.55 + .5 * n3(p[0] * f * 2.3, p[1] * f * 2.3, p[2] * f * 2.3)) * .9; c[0] = mix(c[0], .4, k); c[1] = mix(c[1], .37, k); c[2] = mix(c[2], .325, k); rm[0] = mix(rm[0], .96, k); rm[1] *= 1 - k; }
}
/** The same for the shader. Needs h12, n3 and the wear uniforms; "fp" is a pixel's size in metres. */
export const MARKS_GLSL = `
flat varying vec4 vMk; float mHaze;
float mLine(vec2 x, float s, float dens, float wd, float aa){ vec2 i = floor(x), f = x - i; if(h12(i + vec2(s + 31.7, 5.1)) > dens) return 0.; float a = h12(i + vec2(s, 0.)), b = h12(i + vec2(s + 17.3, 2.9)), t = a * 43.98, c = cos(t), d = sin(t); f -= .35 + .3 * vec2(a, b); float l = dot(f, vec2(c, d)), w = f.y * c - f.x * d + (b - .5) * .7 * l * l, W = max(wd, aa); return (1. - smoothstep(0., W, abs(w))) * (1. - smoothstep(.08 + .2 * b, .14 + .2 * b, abs(l))) * (.55 + .45 * a) * min(1., wd / W * 1.4); }
vec2 mTip(vec2 x, float aa){ vec2 i = floor(x); float a = h12(i + vec2(0., 3.7)), b = h12(i + vec2(11.3, 0.)), c = h12(i + vec2(4.1, 8.3)); vec2 f = x - i - .3 - .4 * vec2(a, b); float t = (c - .5) * 1.6, C = cos(t), D = sin(t), u = (f.x * C + f.y * D) * 4.4, v = (f.y * C - f.x * D) * 3.3, k = 1. - smoothstep(.72, 1., length(vec2(u, v))); if(k <= 0.) return vec2(0., c); float w = length(vec2(u * 1.15, v + .25)) * 40. + 2.5 * sin(v * 5. + a * 6.); return vec2(k * (.45 + .55 * (.5 + .5 * sin(w) * (1. - smoothstep(.006, .02, aa)))), c); }
void marks(inout vec3 col, inout float ro, inout float me, float ny, vec2 uvm, float fp){
  float st = floor(vMk.w), dust = (vMk.w - st) / .98, f = exp2(st * .5); mHaze = 0.; vec3 p = vRest;
  if(vMk.y > 0.){ float b = n3(p * f * .55 + 7.) * .62 + n3(p * f * 1.7) * .26 + n3(p * f * 6.) * .12, T = .84 - .42 * vMk.y, a = smoothstep(T, T + .035, b), k = a * .5 + a * (1. - smoothstep(T + .02, T + .11, b)) * .42; col *= mix(vec3(1.), vec3(.5, .38, .25), k); ro = mix(ro, .72, k * .8); mHaze = k * .35; }
  if(vMk.z > 0.){ vec2 x = uvm / .036; float aa = fp / .036; vec2 a = mTip(x, aa), b = mTip(x * .71 + vec2(9.4, 3.3), aa * .71); float k = max(a.y < vMk.z ? a.x : 0., b.y < vMk.z * .8 ? b.x : 0.) * .85; ro = mix(ro, max(ro, .5), k); col = mix(col, col * .8 + .012, k * .6); mHaze = max(mHaze, k * .16); }
  if(vMk.x > 0.){ vec2 x = uvm * f * .8; float aa = fp * f * .8, k = min(1., max(max(mLine(x, 3., vMk.x * .8, .012, aa), mLine(x * 2.3 + vec2(4.2, 1.7), 19., vMk.x, .016, aa * 2.3) * .8), mLine(x * 4.9 + vec2(.6, 8.1), 41., vMk.x * .9, .022, aa * 4.9) * .55)); if(k > 0.){ float a = k * (.35 + .6 * vMk.x) * min(1., uWearP.x + .35); col = mix(col, uWearP.w > 0. ? min(vec3(1.), col * uWearP.w + .05) : uWearC, a); ro = mix(ro, uWearP.y, a * .8); me = mix(me, max(me, uWearP.z), a); mHaze = max(mHaze, k * .3); } }
  if(dust > 0.){ float k = smoothstep(.12, .85, ny) * dust * (.55 + .5 * n3(p * f * 2.3)) * .9; col = mix(col, vec3(.4, .37, .325), k); ro = mix(ro, .96, k); me *= 1. - k; mHaze = max(mHaze, k * .8); }
}`;
