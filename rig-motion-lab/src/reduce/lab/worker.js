// The slimmer in the browser. As a worker it answers { slim, bytes, opt }; its helpers are more copies of this same file. Loaded as an ordinary script it only
// sets LabSlim (for browsers that refuse workers). Pictures are decoded and encoded by the page, which can do it everywhere.
import { slim } from '../slim.mjs'; import { serve, makePool } from '../pool.mjs'; import { draco } from './draco.js';
const inWorker = typeof document === 'undefined' && typeof postMessage === 'function'; globalThis.LabSlim = { slim, draco };
if (inWorker) {
  const wait = new Map(); let id = 0, helper = null, base = ''; const ask = (kind, a, move) => new Promise((x, y) => { wait.set(++id, [x, y]); postMessage({ ask: kind, id, a }, move || []); });
  onmessage = async e => {
    const m = e.data; if (m.answer) { const w = wait.get(m.answer); wait.delete(m.answer); if (w) (m.err ? w[1](new Error(m.err)) : w[0](m.r)); return; } if (m.kind) { helper = helper || serve(r => postMessage(r)); return helper(m); } if (!m.slim) return;
    base = m.base || ''; const n = m.cores || 1, env = { say: t => postMessage({ say: t }), draco: () => draco(base), decode: (b, mime, cap) => { const c = b.slice(); return ask('decode', { b: c, mime, cap }, [c.buffer]); }, encode: (rgb, w, h, small) => ask('encode', { rgb, w, h, small }, [rgb.buffer]) };
    if (n > 1 && typeof Worker === 'function') env.pool = () => makePool(n, async on => { const w = new Worker(self.location.href); w.onmessage = e => on(e.data); return w; }).catch(() => null);
    try { const r = await slim(new Uint8Array(m.bytes), m.opt, env); postMessage({ done: r }, [r.bytes.buffer]); } catch (e) { postMessage({ failed: String(e && e.message || e) }); }
  };
}
