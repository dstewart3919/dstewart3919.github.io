// The same registry as objects.js, but with the drawing code left where it is until it is needed. Every object is listed at
// once from the catalogue; ready([...]) brings in the generator files that hold the given types. Use objects.js instead to
// have everything at hand straight away.
import { FILES, CATS, LISTS, WORDS, STD, ROWS } from './catalogue.js';
import { OBJECTS, CATEGORIES } from './registry.js';

const home = new Map(), coming = new Map();
for (const c of CATS) if (!CATEGORIES.includes(c)) CATEGORIES.push(c);
for (const [id, name, cat, file, at, params, slots, styles, more] of ROWS) {
  const P = {}, S = {}; for (const k in params) { const q = params[k] === 1 ? STD[k] : params[k]; P[k] = typeof q === 'boolean' ? { t: 'b', d: q } : typeof q[0] === 'string' ? { t: 'c', d: q[0].split('|')[0], of: q[0].split('|'), ...(q[1] ? { extra: 1 } : {}) } : { t: 'n', d: q[0], min: q[1], max: q[2], int: !!q[3], ...(q[4] ? { pct: q[4] } : {}) }; } for (const k in slots) S[k] = LISTS[slots[k]].split(' ').map((w) => WORDS[parseInt(w, 36)]);
  OBJECTS.set(id, { id, name, cat: CATS[cat], params: P, slots: S, build: null, at: at || 'floor', ...(styles ? { styles } : {}), ...(more || {}) }); home.set(id, file);
}
const bring = (f) => { let p = coming.get(f); if (!p) { p = import(`./objects/${FILES[f]}.js`).catch((e) => { coming.delete(f); throw new Error(`Could not load the ${FILES[f]} objects. Check the connection and try again. (${e.message})`); }); coming.set(f, p); } return p; };
/** Can these types be built now? */
export const isReady = (ids) => ids.every((id) => !OBJECTS.has(id) || OBJECTS.get(id).build);
/** Load what these types need. */
export const ready = (ids) => Promise.all([...new Set(ids.filter((id) => OBJECTS.has(id) && !OBJECTS.get(id).build).map((id) => home.get(id)))].map(bring));
/** The types a room may use, read from the function that lays it out. */
export const typesIn = (f) => [...new Set([...String(f).matchAll(/'([a-z][a-z0-9-]*)'/g)].map((m) => m[1]).filter((id) => OBJECTS.has(id)))];
export * from './registry.js';
