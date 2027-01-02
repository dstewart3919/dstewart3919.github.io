// More cores for the engine: a few workers that hold the mesh and run single tries. Node (worker_threads, shared memory) and browser (Worker, one copy each).
import { attempt, firstCut, look, lookOver, snap, Tree, ready } from './engine.mjs';
import { bake } from './bake.mjs';
const node = typeof process !== 'undefined' && process.versions && process.versions.node;
const made = new WeakMap(), share = a => { if (!a || !ArrayBuffer.isView(a)) return a; if (!made.has(a)) made.set(a, shareable(a)); return made.get(a); };      // (the same array is put in shared memory once)
const shareable = a => { if (!a || !node || !ArrayBuffer.isView(a) || a.buffer instanceof SharedArrayBuffer) return a; const b = new a.constructor(new SharedArrayBuffer(a.byteLength)); b.set(a); return b; };
/** worker side: answers {id, kind, ...}. `post` sends back. */
export function serve(post) {
  let P = null, job = null; return async m => {
    await ready; if (m.kind === 'load') { P = m.P; job = m.job; if (m.tree) P.T0 = new Tree(P.V, P.I0, m.tree); return post({ id: m.id, r: true }); }
    try { const r = m.kind === 'cut' ? firstCut(P, m.a) : m.kind === 'see' ? look(m.a) : m.kind === 'snap' ? snap(m.a) : m.kind === 'over' ? lookOver(P, m.a) : m.kind === 'bake' ? bake(m.a) : attempt(P, job, m.a); post({ id: m.id, r }); } catch (e) { post({ id: m.id, err: String(e && e.stack || e) }); }
  };
}
export async function makePool(size, spawn) {
  const W = [], wait = new Map(); let id = 0, next = 0; const free = [], queue = [];
  for (let i = 0; i < size; i++) { const w = await spawn(m => { const q = wait.get(m.id); wait.delete(m.id); if (q) (m.err ? q[1](new Error(m.err)) : q[0](m.r)); }); W.push(w); free.push(i); }
  const ask = (i, m) => new Promise((a, b) => { m.id = ++id; wait.set(m.id, [a, b]); W[i].postMessage(m); }), pump = () => { while (free.length && queue.length) { const i = free.pop(), [m, a, b] = queue.shift(); ask(i, m).then(a, b).finally(() => { free.push(i); pump(); }); } };
  return { size, async load(P, job) { const t = P.T0 && P.T0.arrays(), Q = { V: shareable(P.V), X: shareable(P.X), S: P.S, I0: shareable(P.I0), groups: P.groups, tol: P.tol, loose: P.loose, look: P.look, tear: P.tear, move: P.move, plane: P.plane, R: shareable(P.R) }, tree = t && Object.fromEntries(Object.entries(t).map(([k, v]) => [k, shareable(v)])); await Promise.all(W.map((_, i) => ask(i, { kind: 'load', P: Q, job: { flags: job.flags, samples: job.samples, corners: job.corners }, tree }))); }, run(P, job, kind, a) { if (kind === 'see' || kind === 'snap' || kind === 'bake') a = Object.fromEntries(Object.entries(a).map(([k, v]) => [k, share(v)])); return new Promise((x, y) => { queue.push([{ kind, a }, x, y]); pump(); }); }, end() { W.forEach(w => w.terminate()); } };
}
export async function nodePool(size) {
  const { Worker, isMainThread } = await import('worker_threads'); return makePool(size, async on => { const w = new Worker(new URL('./node_worker.mjs', import.meta.url)); w.on('message', on); w.on('error', e => { throw e; }); return w; });
}
