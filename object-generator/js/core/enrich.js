// Half as many looks again for the first 478 types: every list of materials grows from n to at least 1.5 n, with materials of the same
// family. Quiet ones come first, loud ones (animal prints, camouflage, glitter) only where the quiet ones are used up.
// This file runs after the first collection has been registered and before the second one, which has its own wide lists.
import { OBJECTS } from './registry.js';
import { matOf } from './materials.js';

const T = (id, cols) => cols.split(' ').map((c) => `${id}:#${c}`), S = (s) => s.split(' ');
const BRIGHT = 'c8553d 2f7f86 e0a93a 5f8f5a 7a4f9a e87a5a 3f5f9a d85a7a 8fb84a f0ece2 33363c 4fb0c8 b8462f 6b7f3a e8c8a0', MUTED = '8a6f5a 6f8a86 a88a4f 7a6f8a 9a5f4f 5f6f7a c9b89a 4f5f4a b89a8a 3f4650 d8d0c0 7f8a5f';
/* family: which materials belong to it, what to offer first, what to offer when that runs out */
const F = {
  wood: ['oak walnut pine cherry maple mahogany teak ebony birch bamboo cork', S('ashwood hickory rosewood redwood olive wenge zebrawood herringwood cherry teak mahogany walnut birch maple oak ebony purpleheart strips bamboo pine'), S('diamonds starinlay cubes')],
  rough: ['rustic driftwood charred pwood chipped barkm birchbark plankwall', S('greyplanks peelpaint hickory redwood peelred driftwood rustic chipped ashwood').concat(T('pwood', BRIGHT)), []],
  bark: ['barkm birchbark', S('pinebark birchbark driftwood'), []],
  bright: ['steel chrome brass gold silver copper bronze hammered', S('pewter rosegold titanium gilt turnedsteel damascus patinalight hammeredcopper patina gunmetal bronze copper silver brass steel hammered chrome gold blackmetal'), S('anodised flake')],
  iron: ['blackmetal castiron wrought galv rusty meshmetal diamondplate corrugated rivetplate', S('gunmetal pewter patina galv patinalight castiron blackmetal rusty titanium wrought weldplate steel bronze'), S('navalrivets')],
  paint: ['pmetal wornmetal enamel', T('pmetal', BRIGHT).concat(S('flake anodised wornmetal gunmetal navalrivets'), T('enamel', MUTED)), S('hazardm')],
  pottery: ['porcelain glazed crackle stoneware terracotta unglazed', S('dripblue dripamber dripmoss raku slipware bluewhite redwhite greenwhite pearl crackle stoneware terracotta unglazed').concat(T('glazed', BRIGHT)), S('goldmosaic poolmosaic')],
  clear: ['glass frosted', T('tglass', 'a8c8c0 c8b89a 9ab0c8 d0b0b8 b0c890').concat(['frosted']), []],
  tinted: ['tglass stained', T('tglass', '3f8f8a c4683a 7a5fb0 4f7fb8 b84a5f d8a83a 5f9a5a 8a6a4a c88ab0 3f4f6a a8b84a 6fb0c8'), []],
  glow: ['neon bulb', T('neon', 'ff7a4a 6fd8ff c88aff 8aff9a ffd84f ff6fb0 fff0d0 5f8fff 4fffd8'), []],
  cloth: ['linen canvas twill wool denim burlap stripes plaid gingham forestplaid plush carpetm', S('corduroy ticking houndstooth felt chevron ikat blueplaid knit leafcloth floral argyle paisley cableknit blackplaid herringbone fairisle navyquilt polka greycarpet patchwork starcloth').filter((m) => m !== 'herringbone').concat(T('linen', MUTED), T('twill', BRIGHT)), S('lace cowhide leopard zebra camo sequin tiger giraffe desertcamo navycamo')],
  velvet: ['velvet quilted chesterfield creamquilt', S('corduroy navyquilt').concat(T('velvet', '7a2f3f 2f4f6a 4f6a4a 8a6a3a 5a3f6a c48a7a 3a3f44 b8a88a 2f6a66 9a4f2f'), S('paisley floral houndstooth ikat')), S('leopard zebra')],
  leather: ['leather blackleather tanleather redleather', S('tanleather croc snakeskin redleather blackleather leather').concat(T('leather', '5a3a2a 3f4a5a 7a5a3a 4a5a45 8a3f35 c9a57a 2f2c2b 6a4f5f')), S('cowhide')],
  rope: ['rope string', T('string', 'c9a56a 8a5a3a 3f3f45 d8d0bc 7a3f35 4f6a7a').concat(['rope']), []],
  weave: ['wicker darkwicker cane', S('herringwicker whitewicker darkwicker cane wicker bamboo'), []],
  straw: ['straw thatch', S('thatch straw burlap wicker'), []],
  plastic: ['plastic gloss', T('gloss', BRIGHT).concat(S('flake pearl tortoise carbon'), T('plastic', MUTED)), S('glitter')],
  dark: ['blackplastic', S('carbon gunmetal').concat(T('plastic', '4a5058 5f5548 3f4a44 6a6f78 2f3540 8a8f96')), []],
  clearpl: ['clearplastic', T('clearplastic', 'a8d0d8 d8b8a0 b8d0a0 c8b8d8'), []],
  rubber: ['rubber tread offroad foam', S('ribrubber studrubber').concat(T('rubber', '5a4a42 3f4f5f 7a3f35 4f5a48 8a8478')), []],
  stone: ['marble blackmarble greenmarble granite blackgranite terrazzo travertine onyx', S('rosemarble pinkgranite pinkterrazzo limestone goldgranite agate travertine granite blackmarble greenmarble terrazzo onyx blackgranite marble basalt'), S('moonrock')],
  rock: ['concrete sandstone roughstone slatestone plaster rubble ashlar mossy', S('limestone basalt mossy redscoria sandstone rubble ashlar roughstone slatestone granite concrete moonrock pinkgranite'), []],
  brick: ['brick whitebrick', S('yellowbrick whitebrick brick ashlar rubble'), []],
  tile: ['mosaicm tilewall', S('poolmosaic goldmosaic bluewhite greenwhite redwhite mosaicm tilewall'), []],
  paper: ['paper parchment cardboard pages cover ricepaper shade', S('parchment').concat(T('paper', 'e8d8b8 d8c0b0 c8d0c0 b8c8d8 e0c8d0 d0b890 c0a8a0 a8b8a8')), []],
  shade: ['shade ricepaper', T('ricepaper', 'f0d8b0 e8c0a8 d0d8c0 c8d0e0 e8d0d8').concat(T('shade', 'd8c0a0 b8a890 a8b0a0')), []],
  crumb: ['bread pastry', S('cookie').concat(T('pastry', 'b87a3a e0b87a 8a5a2f'), ['bread']), []],
  sweet: ['choc icing', S('fudge').concat(T('icing', 'f4b8c8 b8e0d0 f6e0a0 c8b8e8 a8d0f0 e88a7a 8a5a3a')), []],
  drink: ['wine coffee milk potion', T('wine', '9a3f5a c4883a 5f9a5a 4f7fb0 d86a4a 7a4fa0 e0c85a'), []],
  wax: ['wax', T('wax', 'd8b88a a83f3a 5f7a6a 3f5f7a c88a9a 8a6fa0 e0a04a f0e4c8'), []],
  gem: ['crystal', S('emeraldm citrinem quartzm rosemarble agate'), []],
  scales: ['scalesm', S('redscales goldscales alienskin snakeskin croc'), []],
  green: ['mossm lawn soil', S('mossm lawn greens'), []],
  art: ['artwork rugart screen label', null, []],
  water: ['water', T('tglass', '5f9aa8 4f8a7a'), []],
  honey: ['cheese honeycomb', T('wax', 'f0c04a e8d088 d88a3a'), []],
};
const KEEP = new Set('chessboard dartface globe foliage tomato snowm f_sand flame ember mirror circuit'.split(' ')), FAM = {}; for (const [f, [m]] of Object.entries(F)) for (const id of m.split(' ')) FAM[id] = f;
const base = (s) => s.split(/[:@~]/)[0], hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const lum = (h) => { const n = parseInt(h, 16); return .3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255); };

export const BEFORE = new Map();   // id -> how many looks the type had
for (const o of OBJECTS.values()) {
  const spare = []; let n0 = 0; for (const [slot, all] of Object.entries(o.slots)) {
    const L = [...new Set(all)]; n0 += L.length; const b = base(L[0]); if (KEEP.has(b) || L[0].startsWith('tx~')) continue;
    let want = Math.ceil(L.length * 1.5) - L.length, fam = FAM[b], pool, loud = []; const h = hash(o.id + slot), tint = L[0].split(':#')[1];
    if (/^(w_|wp_|f_)/.test(b)) { const pre = b.match(/^(w_|wp_|f_)/)[1]; pool = L.length > 1 ? POOL(pre) : []; }
    else if (fam === 'art') pool = Array.from({ length: 8 }, (_, i) => `${b}@${40 + (h + i * 7) % 50}`);
    else if (tint && L.length === 1) { const d = lum(tint) < 60, w = lum(tint) > 225; pool = (d ? '1c2a3a 2f2a26 243026' : w ? 'f4ead8 e6ecee f0e0dc' : MUTED).split(' ').map((c) => `${b}:#${c}`); }   // a part with one fixed colour gets a near one
    else if (fam) [, pool, loud] = F[fam]; else continue;
    if (fam === 'glow' && b === 'bulb') pool = ['bulb:#ffd8a0', 'bulb:#e8f0ff', 'neon:#ffc88a', 'neon:#cfe4ff'];
    // start at a place that depends on the type, so that not everything gets the same two; tints come after whole materials
    const has = new Set(L), kind = L.filter((m) => m.includes(':')).length > L.length / 2; let P = pool.filter((m) => !has.has(m)); const plain = P.filter((m) => !m.includes(':')), tints = P.filter((m) => m.includes(':'));
    const rot = (a) => (a.length ? a.slice(h % a.length).concat(a.slice(0, h % a.length)) : a); P = (kind ? [...rot(tints), ...rot(plain)] : [...rot(plain), ...rot(tints)]).concat(rot(loud).filter((m) => !has.has(m)));
    if (kind && plain.length && tints.length) P.splice(1, 0, ...rot(plain).slice(0, 1));   // coloured parts get one real material early
    const add = []; for (const m of P) { if (add.length >= want) break; if (!add.includes(m)) { matOf(m); add.push(m); } }
    o.slots[slot] = [...L, ...add]; let left = 0; for (const m of P) if (!add.includes(m)) { spare.push([slot, m]); if (++left > 1) break; }
  }
  let now = Object.values(o.slots).reduce((t, l) => t + l.length, 0); for (const [slot, m] of spare) if (now++ < n0 * 1.5) o.slots[slot].push(m);
  BEFORE.set(o.id, n0);
}
function POOL(pre) { return { w_: S('w_yellowbrick w_splitblock w_redshakes w_greyboards w_slate w_basalt w_stucco w_brick w_whitebrick w_rubble w_block w_siding w_castle w_logs'), wp_: S('wp_damask wp_stripe wp_trellis wp_leaf wp_deco wp_dots'), f_: S('f_maple f_pine f_pavers f_interlock f_pebbles f_autumn f_parquet f_slabs f_cobble f_flag f_gravel f_herring f_walnut') }[pre]; }
