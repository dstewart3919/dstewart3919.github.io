// Styles that suit many objects at once, on top of the choices each generator has of its own. Three kinds: a cut for turned
// bodies (fluted, lobed, faceted, twisted, ribbed), corners for boxy ones (square or rounded), and a second colour painted
// on (dipped, banded, striped, split). Each list names an object and, after a colon, the slots it works on; ~ leaves out square corners
// where they are square already.
import { trim } from './marks.js';
import { matOf } from './materials.js';

export const CUTS = ['plain', 'fluted', 'lobed', 'faceted', 'twisted', 'ribbed'], CORNERS = ['standard', 'square', 'rounded'], PAINTS = ['plain', 'dipped', 'banded', 'striped', 'split'];
const L = (s) => new Map(s.trim().split(/\s+/).map((x) => { const [id, k] = x.split(':'); return [id, k ? k.split('+') : null]; }));
export const CUT = L(`teacup:glaze tumbler:glass mixing-bowl:bowl mortar:stone cake-stand:stand utensil-pot:pot fruit-bowl:bowl umbrella-stand:stand toilet-brush:pot soap-dispenser:body toothbrushes:cup bucket:body
 watering-can:body bird-bath:stone fountain:stone cauldron:iron goblet:metal candelabra:metal menorah:metal hat-box:paper dutch-oven:enamel tagine:clay samovar:metal ice-bucket:metal cocktail-shaker:metal
 oil-cruet:glass sugar-bowl:china egg-cup:china honey-dipper:pot soup-tureen:china soda-siphon:glass sundae:glass salad-bowl:bowl ramen-bowl:bowl wedding-cake:icing shaving-set:bowl smoking-pipe:briar genie-lamp:metal
 chiminea:clay stone-lantern:stone miners-lamp:metal fibre-optic-lamp:base fondue-set:pot rocket:hull flying-saucer:hull measuring-cups:metal dragon-egg:shell piano-stool:frame spinning-top:a+b thread-spools:spool
 milkshake:glass plasma-ball:base orrery:base armillary-sphere:base wine-glass:glass kettle:body teapot:glaze sauna-bucket:wood `);
export const CORNER = L(`microwave:body kitchen-scale:body safe:body filing-cabinet:body~ locker:body~ computer:case~ monitor:case calculator:body news-box:body tissue-box:box~ remote-control:body espresso-machine:body water-cooler:body washing-machine:body projector:body~ popcorn-machine:body tool-chest:paint~ coffee-grinder:wood rice-cooker:body egg-slicer:body router:body storage-drives:body
 photocopier:body game-console:body car-battery:body power-strip:body payphone:body oscilloscope:body soldering-station:body card-reader:body atm:body dj-decks:body guitar-amp:cloth paper-shredder:bin ticket-machine:body speed-camera:box boom-barrier:body turnstile:body tape-recorder:body jack-in-the-box:box~ steamer-trunk:body tea-infuser:tin light-box-sign:frame~ butter-dish:china printer:body+dark lap-desk:top record-player:wood~ gramophone:case~ wallet:leather socket-set:box makeup-set:case box-truck:box robot:body~ extractor:body~ workbench:wood~ chocolate-bar:choc~ tv-tray:top`);
export const PAINT = L(`teacup:glaze pitcher:glaze mixing-bowl:bowl jerrycan:body dumpster:body wheelie-bin:body skateboard:deck surfboard:board skis:ski kayak:hull rowing-boat:hull sailing-boat:hull racing-car:body bus:body tractor:body
 helicopter:body excavator:body forklift:body kick-scooter:frame lawn-mower:body oil-drum:body gas-bottle:body bucket:body watering-can:body dustpan:pan cash-box:paint locker:body filing-cabinet:body safe:body
 school-chair:shell stadium-seats:shell welding-mask:shell hat-box:paper piggy-bank:body lucky-cat:cat barrel:wood dog-house:wall garden-shed:wall shipping-container:steel portable-toilet:shell garage-door:panel barn-light:metal
 clip-lamp:metal drum-kit:shell saucepan:pan dutch-oven:enamel plate-rack:plate egg-cup:china butter-dish:china gravy-boat:china sugar-bowl:china soup-tureen:china cake-stand:stand utensil-pot:pot toilet-brush:pot soap-dispenser:body
 toothbrushes:cup umbrella-stand:stand hair-dryer:body hand-mixer:body air-fryer:body drone:body walkie-talkies:body oxygen-cylinder:tank air-compressor:tank cement-mixer:drum pressure-washer:body boxing-gloves:leather golf-bag:bag
 punch-bag:bag bowling-pins:pin yo-yo:body rocking-horse:body treasure-chest:wood coffin:wood record-player:wood jukebox:wood post-box:body news-box:body signpost:arm trestle-table:wood picnic-table:wood step-stool:frame high-heels:upper
 smartphone:case mouse:body game-console:body stapler:body tape-measure:body spirit-level:body padlock:body chiminea:clay goblet:metal ice-bucket:metal cocktail-shaker:metal pet-carrier:shell cooler-box:body storage-tote:box
 adirondack-chair:wood lifeguard-chair:wood nesting-tables:top corner-shelf:wood cube-shelf:frame tray:wood lazy-susan:wood sauna-bucket:wood hot-tub:wood windmill:wall rocket:hull submarine:hull flying-saucer:hull steam-engine:body
 robot-arm:body robot:body circular-saw:body chainsaw:body nail-gun:body drill:body blowtorch:tank footbridge:wood chicken-coop:wood ramekins:dish pie-dish:dish honey-dipper:pot ramen-bowl:bowl fruit-bowl:bowl salad-bowl:bowl
 toaster:body kitchen-scale:body microwave:body espresso-machine:body washing-machine:body water-cooler:body tool-chest:paint first-aid-kit:box car-battery:body socket-set:box fire-extinguisher:body traffic-cone:cone doll-house:wall
 high-chair:wood cot:frame piano-stool:frame school-desk:frame roll-top-desk:wood pew:wood tree-bench:wood porch-swing:wood nesting-dolls:wood toy-train:a bollard:body parking-meter:body
 street-clock:iron water-pump:iron wind-turbine:white satellite-dish:dish croquet-set:wood paint-bucket:tin stapler:body scissors:handle kalimba:wood tambourine:wood
 fan:body hand-dryer:body sewing-machine:body typewriter:body payphone:body card-reader:body metronome:wood music-box:wood tissue-box:box shaving-set:bowl soap-dish:dish pet-bowls:bowl detergent-bottle:bottle mop-bucket:bucket
 wine-rack:wood spotlight:metal flashlight:body knife-block:wood cannon:wood hoop:board microscope:body lectern:wood tv-tray:leg cuckoo-clock:wood gong:wood barometer:wood exercise-bike:frame weight-bench:frame compost-bin:wood engine-hoist:frame floor-jack:body`);
const ACCENT = ['enamel:#f3ede0', 'enamel:#22252b', 'enamel:#c4553d', 'enamel:#2f6f7f', 'enamel:#e0a93a', 'gilt', 'copper', 'enamel:#7fae8a', 'glitter', 'oak'];

/** Give the listed types their extra choices. */
export function addStyles(OBJECTS) {
  for (const [list, key, of] of [[CUT, 'cut', CUTS], [CORNER, 'corner', CORNERS], [PAINT, 'paint', PAINTS]]) for (const [id, slots] of list) { const O = OBJECTS.get(id); if (!O || !slots || O.params[key]) continue; const few = slots[slots.length - 1].endsWith('~'); if (few) slots[slots.length - 1] = slots[slots.length - 1].slice(0, -1); O.params[key] = { t: 'c', d: of[0], of: few ? [of[0], of[2]] : of, extra: 1 }; (O.styles ||= {})[key] = slots; if (key === 'paint') { const t = matOf((O.slots[slots[0]] || ['steel'])[0]).tint || '#808080', light = [1, 3, 5].every((i) => parseInt(t.slice(i, i + 2), 16) > 175); O.slots.accent = light ? [ACCENT[3], ...ACCENT.filter((_, i) => i !== 3)] : ACCENT; } }
}
/* ---------- the cut of a turned body: how far the outline dips below round, from 0 to amp, at an angle ---------- */
export function cutOf(kind, lod, hi) {
  if (kind === 'faceted') { const n = 8, w = Math.PI * 2 / n; return { seg: n, crease: 22, mod: null, w }; } if (lod > 1) return null; const segs = (n, a) => n * (hi ? a * 2 : lod ? a >> 1 : a);
  if (kind === 'fluted') return { seg: segs(16, 6), mod: (a, y, R) => 1 - .055 * Math.abs(Math.sin(a * 8)), crease: 34 };
  if (kind === 'lobed') return { seg: segs(8, 10), mod: (a) => 1 - .09 * (1 - Math.abs(Math.cos(a * 4))), crease: 34 };
  if (kind === 'twisted') return { seg: segs(12, 8), rows: 1, mod: (a, y, R) => 1 - .06 * (1 - Math.abs(Math.cos(a * 6 + y / Math.max(R, .001) * 1.5))), crease: 34 };
  if (kind === 'ribbed') return { rows: 2, mod: (a, y, R) => 1 - .045 * (1 - Math.abs(Math.cos(y / Math.max(R, .001) * 9))), crease: 34 }; return null;
}
/* extra points down the outline, so a twist or ribs have something to bend */
export function moreRows(prof, step) { const o = []; for (let i = 0; i + 1 < prof.length; i++) { const a = prof[i], b = prof[i + 1], n = Math.min(40, Math.max(1, Math.round(Math.abs(b[1] - a[1]) / step))); for (let j = 0; j < n; j++) o.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } o.push(prof[prof.length - 1]); return o; }

/* ---------- a second colour: the object's own surface between a few planes, lifted by a hair ---------- */
export function paintOver(parts, slots, kind, big) {
  const S = new Set(slots), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of parts) if (S.has(p.slot)) for (let i = 0; i < p.soup.length; i += 12) for (let c = 0; c < 3; c++) { const v = p.soup[i + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; } if (lo[0] > hi[0]) return [];
  const H = hi[1] - lo[1], W = hi[0] - lo[0], D = hi[2] - lo[2], long = W >= D ? 0 : 2, ax = kind === 'striped' ? 2 - long : kind === 'split' ? (H > Math.max(W, D) * .25 ? long : 2 - long) : 1, e = hi[ax] - lo[ax], bands = (H < Math.max(W, D) * .16 && kind !== 'striped' && kind !== 'split' ? { dipped: [[0, .3]], banded: [[.2, .32], [.36, .39], [.68, .8]] } : { dipped: [[-.01, .36]], banded: [[.46, .6], [.64, .67]], striped: [[.36, .455], [.545, .64]], split: [[.5, 1.01]] })[kind]; if (!bands) return [];
  const a2 = H < Math.max(W, D) * .16 && ax === 1 ? long : ax, e2 = hi[a2] - lo[a2] || e, lift = .00016 + big * .00022, out = [];
  parts.forEach((p, host) => { if (!S.has(p.slot) || p.open) return; const keep = [], s = p.soup; for (let t = 0; t < s.length; t += 36) for (const [u, v] of bands) { const A = lo[a2] + e2 * u, B = lo[a2] + e2 * v, x = [s[t + a2], s[t + 12 + a2], s[t + 24 + a2]]; if (Math.max(...x) <= A || Math.min(...x) >= B || s[t + 8] > .3) continue; let F = [0, 1, 2].map((i) => ({ v: Array.from(s.subarray(t + i * 12, t + i * 12 + 12)), s: [s[t + i * 12 + a2]] })); F = trim(F, (q) => q.s[0] - A); if (F.length > 2) F = trim(F, (q) => B - q.s[0]); for (let i = 2; i < F.length; i++) keep.push(F[0], F[i - 1], F[i]); }
    if (!keep.length) return; const soup = new Float32Array(keep.length * 12); keep.forEach(({ v }, i) => { const o = i * 12; soup.set(v, o); for (let c = 0; c < 3; c++) { soup[o + c] = v[c] + v[3 + c] * lift; soup[o + 9 + c] = 1; } }); out.push({ slot: 'accent', soup, nTri: keep.length / 3, grain: p.grain, mid: p.mid, open: true, loose: false, size: Math.max(p.size * .5, big * .05), mark: 1, host }); }); return out;
}
