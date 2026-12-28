// The list of modes, their default settings, and the function that turns settings into a mesh. Pure JS.
import { Mesh } from './mesh.js';
import { BUILDINGS } from './buildings.js';
import { INFRA } from './infra.js';
import { MORE } from './more.js';
import { CITY2 } from './city2.js';
import { HOMES2 } from './homes2.js';
import { INDUSTRY2 } from './industry2.js';
import { TRANSPORT } from './transport.js';
import { LANDMARKS2 } from './landmarks2.js';
import { PARKING } from './parking.js';
import { RETAIL } from './retail.js';
import { CITY3 } from './city3.js';
import { BIG } from './big.js';
import { CASTLES } from './castles.js';
import { TEMPLES } from './temples.js';
import { FANTASY } from './fantasy.js';
import { BRIDGES } from './bridges.js';
const ORDER = ['tower', 'office', 'flats', 'shops', 'hospital', 'stadium', 'site', 'hotel', 'cinema', 'school', 'library', 'museum', 'fire', 'police', 'bank', 'diner', 'burger', 'motel', 'arena', 'ballpark', 'twin', 'supertall', 'twist', 'diagrid', 'terraces', 'estate', 'convention', 'concert', 'university', 'casino', 'aquatics', 'prison', 'block', 'mall', 'megamall', 'openmall', 'stripmall', 'outlet', 'malltowers', 'deptstore', 'gallery', 'markethall', 'market', 'bigbox', 'homecenter', 'furniture', 'cardealer', 'garage', 'spiralpark', 'roundpark', 'autopark', 'podpark', 'finpark', 'slopepark', 'megapark', 'greenpark', 'carlot', 'solarpark', 'evhub', 'truckstop', 'house', 'barn', 'grain', 'windmill', 'cabin', 'cottage', 'villa', 'mansion', 'rowhouse', 'trailer', 'stilt', 'igloo', 'greenhouse', 'stable', 'windpump', 'hayshed', 'beachhuts', 'warehouse', 'gigafactory', 'distribution', 'highbay', 'chipfab', 'station', 'refinery', 'containers', 'shipyard', 'hangar', 'airship', 'tanks', 'factory', 'sawmill', 'brewery', 'cement', 'furnace', 'mine', 'pumpjack', 'oilrig', 'datacenter', 'treatment', 'nuclear', 'coal', 'gas', 'dam', 'solar', 'turbine', 'substation', 'pylon', 'poles', 'biogas', 'battery', 'soltower', 'gasholder', 'control', 'railway', 'grandstation', 'airport', 'concourse', 'cruiseport', 'containerport', 'busstation', 'busdepot', 'metro', 'signalbox', 'toll', 'pier', 'launchpad', 'water', 'lighthouse', 'mast', 'church', 'cathedral', 'civic', 'palace', 'amphitheater', 'archway', 'clocktower', 'mosque', 'tvtower', 'observatory', 'radiotel', 'ferris', 'circus', 'billboard', 'bridge', 'viaduct', 'logbridge', 'ropebridge', 'rootbridge', 'stonebridge', 'aqueduct', 'housebridge', 'gardenbridge', 'pontoon', 'coveredbridge', 'trestle', 'ironbridge', 'cantilever', 'stonesuspension', 'bascule', 'steelarch', 'liftbridge', 'motorway', 'mastbridge', 'skywalk', 'greenbridge', 'kingsbridge', 'castle', 'greatwall', 'gatehouse', 'motte', 'fairycastle', 'darkfort', 'starfort', 'japcastle', 'kasbah', 'walledtown', 'ruins', 'beacon', 'leaning', 'ancientlight', 'pyramid', 'temple', 'pagoda', 'obelisk', 'ziggurat', 'jungle', 'egypt', 'lotustemple', 'spires', 'stupa', 'shrine', 'palacehall', 'roundhall', 'stones', 'rocktemple', 'onions', 'wizard', 'skycastle', 'treecity', 'dwarfgate', 'mushrooms', 'burrow', 'crystal', 'haunted', 'portal', 'candy', 'elven', 'inn', 'witch', 'steam'];
export const MODES = ORDER.map((id) => [...BUILDINGS, ...INFRA, ...MORE, ...CITY2, ...HOMES2, ...INDUSTRY2, ...TRANSPORT, ...LANDMARKS2, ...PARKING, ...RETAIL, ...CITY3, ...BIG, ...CASTLES, ...TEMPLES, ...FANTASY, ...BRIDGES].find((m) => m.id === id));
export const GROUPS = [...new Set(MODES.map((m) => m.group))];
export const modeOf = (id) => MODES.find((m) => m.id === id);
export function defaults(m) {  const o = {}; for (const a of m.p) o[a[0]] = a[5]; for (const a of m.sel) o[a[0]] = a[2][0][0]; for (const a of m.text || []) o[a[0]] = a[2]; return o; }
/* a new look within sensible ranges: sliders stay inside the middle of their range, choices are free */
export function randomise(m, rnd) { const o = defaults(m); for (const [k, , a, b, st, d] of m.p) { if (k === 'wear' || k === 'rust') { o[k] = Math.round((.1 + .6 * rnd()) * 100) / 100; continue; } const lo = Math.max(a, d - (d - a) * .7), hi = Math.min(b, d + (b - d) * .45); o[k] = Math.round((lo + (hi - lo) * rnd()) / st) * st; } for (const [k, , opts] of m.sel) o[k] = opts[Math.floor(rnd() * opts.length) % opts.length][0]; return o; }
export function buildAsset(mode, P, seed, lod = 0) { const m = new Mesh(lod); m.inside = mode.inside || 'floors'; mode.build(m, P, seed); const a = m.finish(); a.flood = m.flood || null; return a; }
