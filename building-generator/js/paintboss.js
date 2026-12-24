// Hosts the painting line (paintcore.js) in a worker of its own and answers textures.js. Pictures are handed over, not copied.
let C = null; const toks = new Map(), send = (id, r) => { const seen = new Set(), dig = (v, d) => { if (!v || typeof v !== 'object' || d > 5) return; if (ArrayBuffer.isView(v)) { seen.add(v.buffer); return; } for (const k in v) dig(v[k], d + 1); }; dig(r, 0); postMessage({ id, r }, [...seen]); };
const ready = typeof Worker === 'undefined' ? Promise.reject(new Error('no nested workers')) : import('./paintcore.js').then((m) => { C = m; C.onWorkerError((t) => postMessage({ fail: t })); return m.library; });
ready.then((m) => postMessage({ up: true, presets: m.presets, biomes: m.biomes, workers: C.workerCount }), (e) => postMessage({ none: String(e.message || e) }));
self.onmessage = async ({ data: m }) => {
  if (m.type === 'tok') { const t = toks.get(m.id); if (t) { if (m.pri !== undefined) t.pri = m.pri; if (m.dead) t.dead = true; C?.repump(); } return; }
  const tok = { pri: m.pri ?? 1 }; toks.set(m.id, tok); try { await ready; if (tok.dead) throw new Error('stale'); const r = await C[m.fn](...m.args, ...(m.tok ? [tok] : [])); if (m.fn === 'stats') { postMessage({ id: m.id, r }); } else send(m.id, r); } catch (e) { postMessage({ id: m.id, error: String(e?.message || e) }); } toks.delete(m.id);
};
