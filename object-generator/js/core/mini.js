// Short-hand for writing many objects: one-letter builders on the kit, material families by letter, and a size setting for all.
import { Kit } from './kit.js';
import { def } from './registry.js';
import { curve, ring } from './common.js';

Object.assign(Kit.prototype, {
  B(s, w, h, d, x = 0, y = 0, z = 0, o) { return this.box(s, [w, h, d], [x, y, z], o); },                       // box standing on y
  Q(s, w, h, d, x = 0, y = 0, z = 0, o) { return this.box(s, [w, h, d], [x, y, z], { c: true, ...o }); },        // box centred on y
  C(s, r, h, x = 0, y = 0, z = 0, o) { return this.cyl(s, r, h, [x, y, z], o); },
  X(s, r, l, x = 0, y = 0, z = 0, o) { return this.cyl(s, r, l, [x, y, z], { c: true, r: [0, 0, 90], ...o }); },  // cylinder along x
  Z(s, r, l, x = 0, y = 0, z = 0, o) { return this.cyl(s, r, l, [x, y, z], { c: true, r: [90, 0, 0], ...o }); },  // cylinder along z
  L(s, p, x = 0, y = 0, z = 0, o) { return this.lathe(s, p, [x, y, z], o); },
  T(s, p, r, o) { return this.tube(s, p, r, o); },
  S(s, a, b, c, x = 0, y = 0, z = 0, o) { return this.ball(s, [a, b, c], [x, y, z], o); },
  E(s, p, d, x = 0, y = 0, z = 0, o) { return this.extrude(s, p, d, [x, y, z], o); },                            // outline facing z
  F(s, p, h, x = 0, y = 0, z = 0, o) { return this.extrude(s, p, h, [x, y + h / 2, z], { up: true, ...o }); },    // outline lying flat
  O(s, R, r, x = 0, y = 0, z = 0, o) { return this.torus(s, R, r, [x, y, z], o); },
  V(s, R, r, x = 0, y = 0, z = 0, o) { return this.torus(s, R, r, [x, y, z], { r: [90, 0, 0], ...o }); },         // ring facing z
  U(s, R, r, x = 0, y = 0, z = 0, o) { return this.torus(s, R, r, [x, y, z], { r: [0, 0, 90], ...o }); },         // ring facing x
  P(s, w, h, d, x = 0, y = 0, z = 0, o) { return this.pad(s, [w, h, d], [x, y, z], o); },
  A(s, w, h, d, R, x = 0, y = 0, z = 0, o) { return this.slab(s, [w, h, d], R, [x, y, z], o); },                  // rounded slab, seen from above
});
export const m2 = (f) => { f(-1); f(1); }, m4 = (X, Z, f) => { for (const x of [-X, X]) for (const z of [-Z, Z]) f(x, z); };
export const N = (n, f) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; f(i, a, Math.cos(a), Math.sin(a)); } };
export const FAM = {
  W: ['oak', 'walnut', 'pine', 'cherry', 'teak', 'birch', 'ashwood', 'rosewood', 'olive', 'zebrawood', 'pwood:#e9e4d8', 'pwood:#3f5d5a', 'peelpaint'],
  R: ['rustic', 'driftwood', 'oak', 'pine', 'greyplanks', 'redwood', 'hickory', 'peelred'],
  M: ['steel', 'chrome', 'brass', 'blackmetal', 'copper', 'gunmetal', 'titanium', 'rosegold', 'pewter'],
  I: ['castiron', 'blackmetal', 'rusty', 'gunmetal', 'bronze', 'damascus', 'patina'],
  P: ['pmetal:#c23b2e', 'pmetal:#2f6f8f', 'pmetal:#e0a526', 'pmetal:#3d7d54', 'pmetal:#e9e4d8', 'wornmetal:#b5532f', 'wornmetal:#4d7a8c', 'pmetal:#2c2e33'],
  L: ['gloss:#d8322a', 'gloss:#2f7fc1', 'gloss:#f2b632', 'plastic:#f0eee8', 'gloss:#4aa36b', 'blackplastic', 'plastic:#8f7fb8', 'glitter'],
  D: ['blackplastic', 'plastic:#e4e2dc', 'plastic:#5b6067', 'gloss:#1c1d22', 'carbon', 'gloss:#c4281c'],
  C: ['linen:#6f8f8b', 'canvas', 'twill:#4d5a73', 'velvet:#7a2f45', 'corduroy', 'knit', 'houndstooth', 'floral', 'plaid', 'blueplaid', 'patchwork', 'leopard'],
  H: ['leather', 'blackleather', 'tanleather', 'redleather', 'croc', 'snakeskin', 'cowhide'],
  S: ['granite', 'concrete', 'sandstone', 'marble', 'limestone', 'rosemarble', 'travertine', 'basalt'],
  Y: ['terracotta', 'stoneware', 'slipware', 'unglazed', 'dripamber', 'raku'],
  G: ['porcelain', 'glazed:#4f8f8b', 'bluewhite', 'dripblue', 'stoneware', 'redwhite', 'crackle', 'glazed:#b5533a', 'dripmoss'],
  T: ['glass', 'tglass:#3f7a4c', 'tglass:#4f7fa8', 'tglass:#a8683a', 'tglass:#8a4f8f', 'frosted'],
  J: ['crystal', 'emeraldm', 'citrinem', 'quartzm', 'icem'],
};
/** cat('Seating') gives a def() for one category. Slot values that are one capital letter name a family above. */
export const cat = (C, where = 'floor') => (id, name, params, slots, build, o = {}) => def(id, name, C, { size: [1, .75, 1.35], ...params }, Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, typeof v === 'string' ? FAM[v] || [v] : v.flatMap((x) => FAM[x] || [x])])), (k, p, r) => k.at([0, 0, 0], null, () => build(k, p, r), p.size), { at: where, ...o });
/* ---------- soft bodies: clothes and anything else with volume, drawn as outlines that change along a line ---------- */
/** An upright body from rows of [y, half width, half depth, x, z]. o.e squareness (1 round, .6 boxy), o.fold depth of folds, o.n rows between. */
export function body(k, slot, rows, o = {}) {
  const m = k.lod === 2 ? 14 : k.lod ? 22 : k.hi ? 84 : 40, e = o.e ?? .84, fold = o.fold || 0, R = [], n = k.div(o.n || 3), at = (i) => rows[Math.max(0, Math.min(rows.length - 1, i))]; for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < n; j++) { const t = j / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), q = []; for (let s = 0; s < 5; s++) { const [A, B, C, D] = [a, b, c, d].map((v) => v[s] || 0); q.push(s ? B + .5 * t * (C - A + t * (2 * A - 5 * B + 4 * C - D + t * (3 * (B - C) + D - A))) : B + (C - B) * t); } R.push(q); } R.push(at(1e9));
  return k.loft(slot, R.map(([y, w, d, x = 0, z = 0], i) => Array.from({ length: m }, (_, j) => { const a = j / m * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = 1 + fold * (Math.sin(a * 5 + y * (o.fy || 14)) + .7 * Math.sin(a * 9 - y * (o.fy || 14) * 1.7 + 2)) * (o.ease ? Math.min(1, i / R.length * 3) : 1), g = o.mod ? o.mod(y, a) : 1; return [x + Math.sign(c) * Math.abs(c) ** e * w * (1 + (f - 1) * .35) * g, y, z + Math.sign(s) * Math.abs(s) ** e * d * f * g]; })), { crease: 60, ...o });
}
/** A soft limb along a path: s(t) gives [half width, half thickness]; up is the direction the thickness faces. */
export const limb = (k, slot, path, s, up = [0, 0, 1], o = {}) => k.sweep(slot, curve(path, k.div(5)), ring(1, k.lod === 2 ? 8 : k.lod ? 12 : 24), { up, crease: 60, s, ...o });
/** Rounds a limb off at both ends: k(t) goes 0 to 1 over the first a and last b of its length. */
export const blunt = (t, a = .12, b = .12) => Math.sqrt(Math.max(.02, 1 - (t < a ? (1 - t / a) ** 2 : t > 1 - b ? (1 - (1 - t) / b) ** 2 : 0)));
