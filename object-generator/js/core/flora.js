// Leafy plants, cut flowers, cacti, mushrooms and fruit from the Dynamic Plants generators, for the objects that hold some.
import { lerp, smooth } from './common.js';
import { buildFlora, makeFloraVariants, TROPICAL_PRESETS, FERN_PRESETS, MUSHROOM_PRESETS } from '../../vendor/dynamic-plants/core/flora.js';
import { buildSucculent, SUCCULENT_PRESETS } from '../../vendor/dynamic-plants/core/succulent.js';
import { buildFlower, makeVariants, FLOWER_PRESETS } from '../../vendor/dynamic-plants/core/flower.js';
import { template, PRODUCE } from '../../vendor/dynamic-plants/core/produce.js';
import { hsl } from '../../vendor/dynamic-plants/core/mesh.js';

const fit = (g, h) => { let lo = 1e9, hi = -1e9, m = 0; for (let i = 1; i < g.position.length; i += 3) { lo = Math.min(lo, g.position[i]); hi = Math.max(hi, g.position[i]); } for (let i = 0; i < g.position.length; i += 3) m = Math.max(m, Math.hypot(g.position[i], g.position[i + 2])); return { s: h / Math.max(.01, hi), w: m }; };
export const HOUSEPLANTS = { monstera: [TROPICAL_PRESETS, 'Monstera'], calathea: [TROPICAL_PRESETS, 'Calathea (prayer plant)'], strelitzia: [TROPICAL_PRESETS, 'Bird of paradise'], alocasia: [TROPICAL_PRESETS, 'Alocasia (upright)'], bromeliad: [TROPICAL_PRESETS, 'Bromeliad'], cordyline: [TROPICAL_PRESETS, 'Ti plant (cordyline)'], fern: [FERN_PRESETS, 'Lady fern'], maidenhair: [FERN_PRESETS, 'Maidenhair fern'] };
/** A leafy plant h tall growing from pos. */
export function plant(k, kind, pos, h, o = {}) { const [S, n] = HOUSEPLANTS[kind], P = { ...S[n], seed: k.seed + 3 }, g = buildFlora(P, makeFloraVariants(P, 1)[0], k.lod), f = fit(g, h); return k.raw('foliage', g, pos, { s: f.s, open: true, r: [0, k.r() * 360, 0], ...o }); }
export function mushroom(k, name, pos, h) { const P = { ...MUSHROOM_PRESETS[name], seed: k.seed + 3 }, g = buildFlora(P, makeFloraVariants(P, 1)[0], k.lod), f = fit(g, h); return k.raw('foliage', g, pos, { s: f.s, open: true }); }
export function cactus(k, kind, pos, h) { const P = { ...SUCCULENT_PRESETS[kind], seed: k.seed + 5 }, g = buildSucculent(P, k.lod).body, f = fit(g, h); return k.raw('foliage', g, pos, { s: f.s, open: true }); }
export const BLOOMS = ['Tulip', 'Rose', 'Daisy', 'Lavender', 'Lily', 'Peony', 'Sunflower', 'Iris', 'Poppy', 'Dahlia', 'Hyacinth', 'Calla lily'];
/** Cut stems leaning out of a vase. pos is the mouth's centre, h how far they rise above it. */
export function bouquet(k, kind, n, pos, h, mouth) {
  const P = FLOWER_PRESETS[kind], V = makeVariants({ ...P, seed: k.seed + 2 }, 3), r = k.r; for (let i = 0; i < n; i++) { const g = buildFlower({ ...P, leafArr: P.leafArr === 'basal' ? 'alternate' : P.leafArr }, V[i % 3], Math.min(2, k.lod + 1)), f = fit(g, 1), a = i * 2.4 + r() * .5, q = Math.sqrt((i + .3) / n), H = h * (.8 + .35 * r()) * (1 - .18 * q), dip = Math.min(.12, h * .4), s = f.s * (H + dip), lean = 6 + q * 26; k.raw('foliage', g, [pos[0] + Math.cos(a) * mouth * .4 * q, pos[1] - dip, pos[2] + Math.sin(a) * mouth * .4 * q], { s, open: true, r: [Math.sin(a) * lean, r() * 360 * 0, -Math.cos(a) * lean] }); }
}
export const FRUITS = ['Orange', 'Lemon', 'Pear', 'Banana', 'Tomato', 'Lime', 'Plum', 'Avocado', 'Peach'];
/** A real-size fruit or vegetable resting on pos. Returns its radius. */
export function fruit(k, name, pos, o = {}) {
  const T = PRODUCE[name], g = template(name, Math.min(3, k.lod + 1), null, 1 + (k.seed + k.parts.length) % 3), L = (o.len || T.len), n = g.position.length / 3, col = new Float32Array(n * 3), c0 = T.c[0], c1 = T.c[1], r = k.r, dh = r() * 8 - 4;
  for (let i = 0; i < n; i++) { const y = -g.position[i * 3 + 1], q = smooth(.35, 0, y) * .6 + .25 * Math.sin(i * 12.9) ** 2, a = hsl(lerp(c0[0], c1[0], q) + dh, lerp(c0[1], c1[1], q), lerp(c0[2], c1[2], q)); col.set(a, i * 3); }
  const R = g.S.Rmax * L, lie = o.lie ?? T.lie; k.raw('wax:#ffffff', { position: g.position, index: g.index, normal: g.normal, color: col, uv: g.uv }, lie ? [pos[0], pos[1] + R * .98, pos[2]] : [pos[0], pos[1] + L * g.S.hi, pos[2]], { s: L, uvs: L * 4, r: lie ? [r() * 40, (o.turn ?? r() * 360), 90] : [r() * 16 - 8, r() * 360, r() * 16 - 8], loose: true }); return R;
}
