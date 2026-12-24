// Ready-made textures for the most opened buildings, so a first visit does not wait for painting. One file per building in
// starters/, made by tools/starters.html from the same painting code: colour, roughness, relief and masks at 512 pixels.
// If a file is slow or missing, the surface is painted as usual.
import { STARTERS } from './starters.gen.js';
const files = new Map(), of = new Map(); for (const [f, keys] of Object.entries(STARTERS)) for (const k of keys) if (!of.has(k)) of.set(k, f);
export const hasStarter = (key) => of.has(key);
export function fetchStarter(file) { if (!STARTERS[file]) return null; if (!files.has(file)) files.set(file, fetch(new URL(`../starters/${file}.bin`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => { const n = new Uint32Array(b, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); return { b, at: 4 + n, list: new Map(head.map((h) => [h.k, h])) }; }).catch(() => null)); return files.get(file); }
/* the packed picture for a surface, for a worker to open (unpack in texworker.js), or null */
export async function starter(key) { const file = of.get(key); if (!file) return null; const f = await Promise.race([fetchStarter(file), new Promise((r) => setTimeout(r, 2500))]), e = f?.list.get(key); return e ? { w: e.w, h: e.h, lo: e.lo, st: e.st, img: [e.a, e.b, e.c, e.d].map(([o, l]) => new Uint8Array(f.b.slice(f.at + o, f.at + o + l))) } : null; }
