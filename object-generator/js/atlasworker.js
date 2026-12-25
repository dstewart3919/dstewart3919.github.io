// Bakes one object's texture sheet, with its wear, off the page's thread.
import { ready, buildObject } from './core/lazy.js';
import { wearField } from './core/wear.js';
import { atlas } from './core/atlas.js';
import { markRow, marked } from './core/marks.js';
self.onmessage = async ({ data: m }) => { try { await ready([m.type]);
  const L = m.lods.map((l) => buildObject(m.type, m.cfg, l)), r = atlas(L, (s) => m.maps[s] || null, { N: m.N, age: m.age, marks: marked(m.cfg.marks) ? markRow(m.cfg.marks, L[0].size) : null, field: m.age > 0 ? L.map((b) => wearField(b, 56)) : null, tint: (q) => (q.tint ? m.tints[q.tint] || [1, 1, 1] : [1, 1, 1]) }); if (!r) throw new Error('This object has too many small parts for one texture sheet of this size');
  const T = []; for (const l of r.lods) { l.rest = l.rest.map((p) => p.slot); if (l.mesh) for (const k of ['position', 'normal', 'uv', 'color', 'inner', 'index']) T.push(l.mesh[k].buffer); } if (r.N) T.push(r.color.buffer, r.normal.buffer, r.orm.buffer); self.postMessage({ id: m.id, ...r }, T);
} catch (e) { self.postMessage({ id: m.id, error: String(e && e.message || e) }); } };
