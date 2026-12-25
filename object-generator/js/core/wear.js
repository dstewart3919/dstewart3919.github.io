// Wear that follows an object's shape. A small grid holds, for every point near the surface, how much of a ball round it is
// solid: about half on a flat face, less on edges and corners, more in creases. Edges lose their finish, creases gather dirt.
// The page's shader and the texture baker below use the same grid and the same sums, so an export looks like the view.
import { matOf } from './materials.js';
const S = 12, M = 3, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, fr = (x) => x - Math.floor(x);
const lin = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); };

/** obj: from buildObject. Returns { D, d (four bytes per cell: near solidity for edges, wide and near solidity for creases), lo, size, q (noise scale byte) }. */
export function wearField(obj, D = 64) {
  const lo = obj.lo, size = obj.size.map((v) => Math.max(v, 1e-3)), W = D - 2 * M, O = new Float32Array(D * D * D), idx = (p, c) => M + (p - lo[c]) / size[c] * W, cols = new Map();
  for (const part of obj.parts) {
    const m = matOf(obj.specOf(part.slot)); if (part.open || (m.opacity !== undefined && m.opacity < .95) || m.vcol) continue; const s = part.soup; cols.clear();
    for (let t = 0; t < s.length; t += S * 3) {
      const y0 = idx(s[t + 1], 1), z0 = idx(s[t + 2], 2), y1 = idx(s[t + S + 1], 1), z1 = idx(s[t + S + 2], 2), y2 = idx(s[t + 2 * S + 1], 1), z2 = idx(s[t + 2 * S + 2], 2), a = (y1 - y0) * (z2 - z0) - (y2 - y0) * (z1 - z0); if (Math.abs(a) < 1e-9) continue;
      const x0 = idx(s[t], 0), x1 = idx(s[t + S], 0), x2 = idx(s[t + 2 * S], 0), ja = Math.max(0, Math.floor(Math.min(y0, y1, y2) - .5)), jb = Math.min(D - 1, Math.ceil(Math.max(y0, y1, y2))), ka = Math.max(0, Math.floor(Math.min(z0, z1, z2) - .5)), kb = Math.min(D - 1, Math.ceil(Math.max(z0, z1, z2)));
      for (let k = ka; k <= kb; k++) for (let j = ja; j <= jb; j++) { const y = j + .50137, z = k + .49871, u = ((y - y0) * (z2 - z0) - (y2 - y0) * (z - z0)) / a, v = ((y1 - y0) * (z - z0) - (y - y0) * (z1 - z0)) / a; if (u < 0 || v < 0 || u + v > 1) continue; const c = k * D + j; let L = cols.get(c); if (!L) cols.set(c, (L = [])); L.push(x0 + (x1 - x0) * u + (x2 - x0) * v); }
    }
    for (const [c, L] of cols) { L.sort((p, q) => p - q); const b = c * D; for (let i = 0; i + 1 < L.length; i += 2) { const p = L[i], q = L[i + 1]; for (let x = Math.max(0, Math.floor(p)); x < D && x < q; x++) { const f = Math.min(q, x + 1) - Math.max(p, x), o = b + x; if (f > 0) O[o] = Math.min(1, Math.max(O[o], f) + (O[o] > 0 && O[o] < 1 && f < 1 ? Math.min(O[o], f) : 0)); } } }
  }
  // closed hollows (cabinets, boxes, chests) count as solid: anything the outside air cannot reach
  { const air = new Uint8Array(D * D * D), q = [0]; air[0] = 1; while (q.length) { const c = q.pop(), x = c % D, y = ((c / D) | 0) % D, z = (c / D / D) | 0; for (const [k, ok] of [[c - 1, x > 0], [c + 1, x < D - 1], [c - D, y > 0], [c + D, y < D - 1], [c - D * D, z > 0], [c + D * D, z < D - 1]]) if (ok && !air[k] && O[k] < .1) { air[k] = 1; q.push(k); } } for (let i = 0; i < O.length; i++) if (!air[i] && O[i] < .1) O[i] = 1; }
  const top = (A, r) => { let a = A; for (const st of [1, D, D * D]) { const b = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { const k = ((i / st) | 0) % D; let m = 0; for (let e = -r; e <= r; e++) if (k + e >= 0 && k + e < D && a[i + e * st] > m) m = a[i + e * st]; b[i] = m; } a = b; } return a; };
  const blur = (A, r) => { let a = A; for (let pass = 0; pass < 2; pass++) for (const st of [1, D, D * D]) { const b = new Float32Array(a.length), n = 2 * r + 1; for (let i = 0; i < D; i++) for (let j = 0; j < D; j++) { const o = st === 1 ? (i * D + j) * D : st === D ? i * D * D + j : i * D + j; let s = 0; for (let k = 0; k <= r; k++) s += a[o + k * st] || 0; for (let k = 0; k < D; k++) { b[o + k * st] = s / n; if (k + r + 1 < D) s += a[o + (k + r + 1) * st]; if (k - r >= 0) s -= a[o + (k - r) * st]; } } a = b; } return a; };
  const near = blur(O, 1), wide = blur(O, Math.max(2, Math.round(D / 18))), most = top(near, 2), d = new Uint8Array(D * D * D * 4); for (let i = 0; i < near.length; i++) { d[i * 4] = Math.min(1, near[i] / Math.max(.06, most[i])) * 255; d[i * 4 + 1] = wide[i] * 255; d[i * 4 + 2] = near[i] * 255; }   // the first is measured against the thickest point nearby, so a thin panel is flat, not all edge
  const q = clamp(Math.round(Math.log2(clamp(13 / Math.hypot(...size), 3, 220)) / 8 * 255), 1, 255); d[0] = q; return { D, d, lo, size, q }; // the first cell is outside the object and carries the noise scale
}
/** Where a point sits in its grid, 0 to 1 on each axis. */
export const inField = (f, p, c) => (M + (p - f.lo[c]) / f.size[c] * (f.D - 2 * M)) / f.D;

/** What shows where the finish is gone: { c colour or null, mul, amt, rough, metal }. */
export function wearOf(m) {
  const k = (amt, rough, metal, mul, c) => ({ amt, rough, metal, mul, c: c ? lin(c) : [0, 0, 0] }); if (m.glow || m.vcol || (m.opacity !== undefined && m.opacity < .95) || m.mirror) return k(0, .5, 0, 1);
  if (m.gen === 'pmetal' || m.gen === 'enamel') return k(1, .42, 1, 0, '#8f9194'); if (m.gen === 'pwood') return k(1, .8, 0, 0, m.k.in || '#cfa671');
  return { wood: k(.75, .6, 0, 1.75), metal: /castiron|blackmetal/.test(m.id) ? k(.9, .3, 1, 0, '#a3a5a8') : k(.55, .22, 1, 1.35), ceramic: k(.9, .85, 0, 0, '#e4dccd'), clay: k(.6, .95, 0, 1.45), stone: k(.6, .85, 0, 1.4), plastic: k(.6, .75, 0, 1.3), fabric: m.gen === 'leather' || /leather/.test(m.id) ? k(.75, .85, 0, 0, m.k.in || '#b58a5c') : k(.5, .95, 0, 1.4), rubber: k(.5, .95, 0, 1.8), paper: k(.4, .95, 0, 1.15) }[m.cls] || k(0, .5, 0, 1);
}
const h13 = (x, y, z) => { x = fr(x * .1031); y = fr(y * .1031); z = fr(z * .1031); const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32); x += d; y += d; z += d; return fr((x + y) * z); };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (c, e) => mix(h13(i, j + c, k + e), h13(i + 1, j + c, k + e), u); return mix(mix(l(0, 0), l(1, 0), v), mix(l(0, 1), l(1, 1), v), w); };
const cell = (f, x, y, z, c) => { const D = f.D, q = (v) => clamp(v * D - .5, 0, D - 1.001), a = q(x), b = q(y), e = q(z), i = a | 0, j = b | 0, k = e | 0, u = a - i, v = b - j, w = e - k, g = (l, m, n) => f.d[(((k + n) * D + j + m) * D + i + l) * 4 + c] / 255, r = (m, n) => mix(g(0, m, n), g(1, m, n), u); return mix(mix(r(0, 0), r(1, 0), v), mix(r(0, 1), r(1, 1), v), w); };
/** Wear at a point: o = [edge 0..1, dirt 0..1]. h is the height in the surface texture, W the amount of wear. */
export function wearAt(f, p, h, W, o) {
  const x = inField(f, p[0], 0), y = inField(f, p[1], 1), z = inField(f, p[2], 2), R = cell(f, x, y, z, 0), G = cell(f, x, y, z, 1), B = cell(f, x, y, z, 2), s = Math.pow(2, f.q / 255 * 8), n = clamp((n3(p[0] * s, p[1] * s, p[2] * s) * .45 + n3(p[0] * s * 4.3, p[1] * s * 4.3, p[2] * s * 4.3) * .35 + n3(p[0] * s * 15, p[1] * s * 15, p[2] * s * 15) * .2 - .5) * 2.4 + .5, 0, 1), e = sm(.46, .3, R) * sm(.03, .14, R), g = sm(.53, .72, B) * .7 + sm(.5, .74, G) * .75, cav = (1 - h) * .5;
  const T = 1.12 - W * .8; o[0] = sm(T, T + .12, e * (1.12 + (n - .5) * .9)); const d = g * W * 1.7 + cav * .45 * W + sm(.12, 0, (y * f.D - M) / (f.D - 2 * M)) * .4 * W + (n - .5) * .55; o[1] = sm(.26, .74, d + W * .12) * Math.min(1, W * 1.6); return o;
}
/** The same sums for the shader. */
export const WEAR_GLSL = `
uniform highp sampler3D tFld; uniform float uFldN, uFldD; 
#ifndef MANY
uniform vec4 uWearP; uniform vec3 uWearC;
#endif
varying vec4 vFw;
vec2 wearAt(float h, float W){
  float s = floor(vFw.w + .5) - 2.; vec3 q = vec3(vFw.xy, (s + clamp(vFw.z, .5 / uFldD, 1. - .5 / uFldD)) / uFldN); vec3 r = texture(tFld, q).rgb; float f = exp2(texelFetch(tFld, ivec3(0, 0, int(s * uFldD + .5)), 0).r * 8.), n = clamp((n3(vRest * f) * .45 + n3(vRest * f * 4.3) * .35 + n3(vRest * f * 15.) * .2 - .5) * 2.4 + .5, 0., 1.), e = (1. - smoothstep(.3, .46, r.x)) * smoothstep(.03, .14, r.x), g = smoothstep(.53, .72, r.z) * .7 + smoothstep(.5, .74, r.y) * .75, T = 1.12 - W * .8;
  float d = g * W * 1.7 + (1. - h) * .225 * W + (1. - smoothstep(0., .12, (vFw.y * uFldD - 3.) / (uFldD - 6.))) * .4 * W + (n - .5) * .55; return vec2(smoothstep(T, T + .12, e * (1.12 + (n - .5) * .9)), smoothstep(.26, .74, d + W * .12) * min(1., W * 1.6));
}`;
/** Apply wear to a texel: c linear colour, rm = [roughness, metalness]. */
export function weather(c, rm, w, o) { const a = o[0] * w.amt, D = o[1]; for (let i = 0; i < 3; i++) c[i] = mix(c[i], w.mul > 0 ? Math.min(1, c[i] * w.mul + .02) : w.c[i], a); rm[0] = mix(rm[0], w.rough, a); rm[1] = mix(rm[1], w.metal, a); c[0] = mix(c[0], c[0] * .4 + .012, D * .85); c[1] = mix(c[1], c[1] * .35 + .01, D * .85); c[2] = mix(c[2], c[2] * .28 + .007, D * .85); rm[0] = mix(rm[0], .93, D * .8); rm[1] *= 1 - D * .7; }
