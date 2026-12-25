// The object registry. def(id, name, category, params, slots, build, options)
//   params  number: [default, min, max]   choice: ['a', 'b', ...]   switch: true / false
//   slots   slot name: list of materials that suit it (the first is the default look)
//   build   (k, p, r): draws the object with the kit k from settings p; r is a seeded random stream
//   options at: 'floor' (default) | 'table' | 'wall' | 'ceiling'   where it goes, used by the scene filler
import { Kit, makeRng, v3, TRI, STRIDE } from './kit.js';
import { matOf } from './materials.js';
import { holdsSticker, stick } from './marks.js';
import { paintOver } from './styles.js';

export const OBJECTS = new Map(), CATEGORIES = [];
const ROUND = new Set('ball hoop dice globe tyre wagon-wheel wall-clock dartboard gym-ball disco-ball crystal-ball marbles bicycle wheelbarrow door window mirror picture'.split(' '));   // these must keep their shape
export function def(id, name, cat, params, slots, build, o = {}) {
  const had = OBJECTS.get(id); if (had) { if (had.build) throw new Error(`object "${id}" is defined twice`); had.build = build; return; }   // listed from the catalogue already: only the drawing was missing
  const norm = {}; for (const [k, v] of Object.entries(params)) norm[k] = Array.isArray(v) ? (typeof v[0] === 'number' ? { t: 'n', d: v[0], min: v[1], max: v[2], int: !!v[3] } : { t: 'c', d: v[0], of: v }) : { t: 'b', d: v };
  // proportions: every type can be taller or squatter and wider at the top or foot, unless that would spoil it
  if (o.form !== false && cat !== 'Vehicles' && !ROUND.has(id)) { norm.stretch = { t: 'n', d: 1, min: .8, max: 1.25, int: false, pct: 1 }; norm.flare = { t: 'n', d: 0, min: -.18, max: .18, int: false, pct: 2 }; } if (norm.size) norm.size.pct = 1;
  const sl = {}; for (const [k, v] of Object.entries(slots)) sl[k] = Array.isArray(v) ? v : [v];
  OBJECTS.set(id, { id, name, cat, params: norm, slots: sl, build, at: 'floor', ...o }); if (!CATEGORIES.includes(cat)) CATEGORIES.push(cat);
}
const LABEL = { w: 'Width', d: 'Depth', h: 'Height', l: 'Length', r: 'Radius', n: 'Count', t: 'Thickness', seat: 'Seat height', back: 'Back height', top: 'Top size', arms: 'Arms', style: 'Style', legs: 'Legs', bend: 'Bend', shade: 'Shade', wear: 'Wear', fill: 'Fill', lid: 'Lid', open: 'Open', rows: 'Rows', cols: 'Columns', shelves: 'Shelves', drawers: 'Drawers', doors: 'Doors', handle: 'Handle', lit: 'Lit' };
Object.assign(LABEL, { size: 'Size', stretch: 'Height stretch', flare: 'Flare' });
Object.assign(LABEL, { cut: 'Body', corner: 'Corners', paint: 'Paint', accent: 'Second colour' });
export const labelOf = (k) => LABEL[k] || k[0].toUpperCase() + k.slice(1).replace(/([A-Z])/g, (m) => ' ' + m.toLowerCase());

export function defaultCfg(id, seed = 1) { const O = need(id), params = {}, mats = {}; for (const k in O.params) params[k] = O.params[k].d; for (const k in O.slots) mats[k] = O.slots[k][0]; return { seed, params, mats }; }
/** A random variation: sizes stay near sensible proportions, choices and materials are picked freely. wild 0..1 widens it. */
export function randomCfg(id, seed, { wild = .75, mats: keepMats = null } = {}) {
  const O = need(id), r = makeRng(seed * 9176 + 77), r2 = makeRng(seed * 5279 + 31), params = {}, mats = {};   // the shared styles draw on a stream of their own, so rooms keep the look they had
  for (const k in O.params) { const q = O.params[k]; if (q.extra) { params[k] = wild > .3 && r2() < .42 ? q.of[Math.floor(r2() * q.of.length)] : q.d; continue; } if (q.t === 'n') { const g = (r() + r() - 1) * wild * (q.pct === 2 ? .5 : 1); let v = g < 0 ? q.d + (q.d - q.min) * g : q.d + (q.max - q.d) * g; if (q.int) v = Math.round(v); params[k] = +v.toFixed(4); } else if (q.t === 'c') params[k] = q.of[Math.floor(r() * q.of.length)]; else params[k] = r() < .5; }
  for (const k in O.slots) { const L = O.slots[k]; mats[k] = keepMats?.[k] || L[Math.floor((k === 'accent' ? r2 : r)() * L.length)]; }
  return { seed, params, mats };
}
const need = (id) => { const O = OBJECTS.get(id); if (!O) throw new Error(`no object "${id}"`); return O; };

/** Build an object. Returns { parts, lights, surfaces, size, lo, hi, slots } standing on y = 0 and centred over the origin. */
export function buildObject(id, cfg = {}, lod = 0, close = false) {
  const O = need(id); if (!O.build) throw Object.assign(new Error(`the ${O.name} is not loaded yet`), { missing: id }); const D = defaultCfg(id, cfg.seed), p = { ...D.params, ...(cfg.params || {}) }, mats = { ...D.mats, ...(cfg.mats || {}) };
  const k = new Kit({ seed: cfg.seed || 1, lod, mats, hi: close }); if (O.styles) { const on = (k, d) => (O.styles[k] && p[k] && p[k] !== d ? p[k] : ''), cut = on('cut', 'plain'), corner = on('corner', 'standard'); if (cut || corner) k.style = { cut, corner, cutOn: new Set(O.styles.cut), cornerOn: new Set(O.styles.corner) }; } O.build(k, p, makeRng((cfg.seed || 1) * 1319 + 7));
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const q of k.parts) for (let i = 0; i < q.soup.length; i += STRIDE) for (let c = 0; c < 3; c++) { const x = q.soup[i + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; }
  const keepXZ = O.at === 'wall' || O.pivot, sh = [keepXZ ? 0 : -(lo[0] + hi[0]) / 2, O.at === 'ceiling' ? -hi[1] : -lo[1], keepXZ ? (O.at === 'wall' ? -lo[2] : 0) : -(lo[2] + hi[2]) / 2];
  for (const q of k.parts) { for (let i = 0; i < q.soup.length; i += STRIDE) for (let c = 0; c < 3; c++) q.soup[i + c] += sh[c]; q.mid = v3.add(q.mid, sh); } for (const l of k.lights) l.pos = v3.add(l.pos, sh); for (const s of k.surfaces) s.pos = v3.add(s.pos, sh);
  // pictures, rugs and screens differ from one seed to the next; tiled surfaces are shared by everything
  const specOf = (slot) => { const s = mats[slot] || slot; return !s.includes('@') && matOf(s).unit && /^(art|rug|screen|label)$/.test(matOf(s).gen) ? s.replace(/^[^:]+/, (n) => n + '@' + (1 + (cfg.seed || 1) % 24)) : s; };
  for (const q of k.parts) thick(q, matOf(mats[q.slot] || q.slot));
  if (!k.parts.some((q) => matOf(mats[q.slot] || q.slot).mirror)) form(k, p.stretch ?? 1, p.flare ?? 0, lo, hi, sh);
  const size = v3.sub(hi, lo), big = Math.hypot(...size); let parts = k.parts; if (lod) { const min = big * [0, .012, .045][lod]; const keep = parts.filter((q) => q.size > min); if (keep.length) parts = keep; }
  const coat = O.styles?.paint && p.paint && p.paint !== 'plain' ? paintOver(parts, O.styles.paint, p.paint, big) : []; if (coat.length) parts = [...parts, ...coat];
  if (cfg.marks?.list?.length) parts = [...parts, ...stick(parts, cfg.marks.list, (q) => q.slot !== 'accent' && holdsSticker(matOf(mats[q.slot] || q.slot)), coat.length ? big * .00025 : 0)];
  return { id, name: O.name, at: O.at, parts, lights: k.lights, surfaces: k.surfaces, size, lo: v3.add(lo, sh), hi: v3.add(hi, sh), mats, specOf, tris: parts.reduce((s, q) => s + q.nTri, 0) };
}
/* stretch the height and flare the sides, keeping normals true */
function form(k, st, fl, lo, hi, sh) {
  if (st === 1 && !fl) return; const y0 = lo[1] + sh[1], h = Math.max(1e-4, hi[1] - lo[1]), top = y0 + h, hang = Math.abs(top) < 1e-6 && y0 < 0, ds = 2 * fl / h, s = (y) => 1 + fl * ((y - y0) / h * 2 - 1), py = (y) => (hang ? y * st : (y - y0) * st + y0);
  for (const q of k.parts) { const a = q.soup; for (let i = 0; i < a.length; i += STRIDE) { const x = a[i], y = a[i + 1], z = a[i + 2], f = s(y), nx = a[i + 3] / f, nz = a[i + 5] / f, ny = (a[i + 4] - ds * (x * nx + z * nz)) / st, l = Math.hypot(nx, ny, nz) || 1; a[i] = x * f; a[i + 1] = py(y); a[i + 2] = z * f; a[i + 3] = nx / l; a[i + 4] = ny / l; a[i + 5] = nz / l; } const f = s(q.mid[1]); q.mid = [q.mid[0] * f, py(q.mid[1]), q.mid[2] * f]; }
  for (const l of k.lights) { const f = s(l.pos[1]); l.pos = [l.pos[0] * f, py(l.pos[1]), l.pos[2] * f]; } for (const l of k.surfaces) { const f = s(l.pos[1]); l.pos = [l.pos[0] * f, py(l.pos[1]), l.pos[2] * f]; l.size = l.size.map((v) => v * f); l.clear *= st; }
  // the box round it is measured again from the moved corners
  const L = [1e9, 1e9, 1e9], H = [-1e9, -1e9, -1e9]; for (const q of k.parts) for (let i = 0; i < q.soup.length; i += STRIDE) for (let c = 0; c < 3; c++) { const x = q.soup[i + c]; if (x < L[c]) L[c] = x; if (x > H[c]) H[c] = x; } for (let c = 0; c < 3; c++) { lo[c] = L[c] - sh[c]; hi[c] = H[c] - sh[c]; }
}
/* Glass and liquids carry their thickness in "inner" as a negative number. The mean way through a closed shape is 4 x volume / area
   (Cauchy), which separates a pane (0..10), a solid lump (10..20) and the wall of a vessel (20..). */
function thick(q, m) {
  if (m.opacity === undefined || m.opacity >= .985) return; const s = q.soup, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let V = 0, A = 0; for (let t = 0; t < s.length; t += TRI) { const a = [s[t], s[t + 1], s[t + 2]], b = [s[t + 12], s[t + 13], s[t + 14]], c = [s[t + 24], s[t + 25], s[t + 26]], x = v3.cross(v3.sub(b, a), v3.sub(c, a)); A += v3.len(x) / 2; V += v3.dot(a, x) / 6; for (const p of [a, b, c]) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; } }
  const c = Math.min(.6, Math.max(.0008, 4 * Math.abs(V) / Math.max(A, 1e-9))), d = Math.min(...v3.sub(hi, lo)), r = c / Math.max(d, 1e-5), code = -((r > 1.3 ? 0 : r > .3 ? 10 : 20) + (r > 1.3 ? c / 2 : c)); for (let i = 8; i < s.length; i += STRIDE) if (s[i] <= .3) s[i] = code;
}
/** What the app needs to know about an object once its meshes are made. */
export const summary = (b) => ({ id: b.id, at: b.at, lights: b.lights, surfaces: b.surfaces, size: b.size, lo: b.lo, hi: b.hi, tris: b.tris, specs: [...new Set(b.parts.map((p) => b.specOf(p.slot)))] });
/** Merge an object's parts into one indexed mesh per material: { spec, position, normal, uv, color, inner, index }. */
export function meshes(obj) {
  const by = new Map(); for (const q of obj.parts) { const s = obj.specOf(q.slot); if (!by.has(s)) by.set(s, []); by.get(s).push(q); }
  return [...by].map(([spec, L]) => ({ spec, ...indexSoups(L.map((q) => q.soup)) }));
}
export function indexSoups(list) {
  const n = list.reduce((s, a) => s + a.length / STRIDE, 0), H = new Map(), idx = new Uint32Array(n), V = []; let nv = 0, w = 0; const q = (x, k) => Math.round(x * k);
  list.forEach((s, li) => { for (let i = 0; i < s.length; i += STRIDE) { const key = li + '|' + q(s[i], 5e4) + ',' + q(s[i + 1], 5e4) + ',' + q(s[i + 2], 5e4) + ',' + q(s[i + 3], 200) + ',' + q(s[i + 4], 200) + ',' + q(s[i + 5], 200) + ',' + q(s[i + 6], 4e3) + ',' + q(s[i + 7], 4e3) + ',' + q(s[i + 8], 100); let v = H.get(key); if (v === undefined) { H.set(key, v = nv++); V.push(s, i); } idx[w++] = v; } });
  const position = new Float32Array(nv * 3), normal = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), color = new Float32Array(nv * 3), inner = new Float32Array(nv);
  for (let v = 0; v < nv; v++) { const s = V[v * 2], i = V[v * 2 + 1]; for (let c = 0; c < 3; c++) { position[v * 3 + c] = s[i + c]; normal[v * 3 + c] = s[i + 3 + c]; color[v * 3 + c] = s[i + 9 + c]; } uv[v * 2] = s[i + 6]; uv[v * 2 + 1] = s[i + 7]; inner[v] = s[i + 8]; }
  return { position, normal, uv, color, inner, index: nv < 65536 ? Uint16Array.from(idx) : idx, tris: n / 3 };
}
export { TRI };
