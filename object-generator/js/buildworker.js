// Builds objects off the page's thread: every detail level asked for, as indexed meshes ready for the GPU.
import { ready, buildObject, meshes, summary } from './core/lazy.js';
import { roughen } from './core/bumps.js';
self.onmessage = async ({ data: m }) => {
  try {
    await ready([m.type]);
    const out = { id: m.id, lods: [] }, T = []; for (const l of m.levels) { const b = buildObject(m.type, m.cfg, l === 'hi' ? 0 : l, l === 'hi'); let M = meshes(b); if (l === 0 || l === 'hi') out.b = summary(b); if (m.bump) { const deep = M.filter((q) => m.bump.of[q.spec]); M = M.map((q) => (m.bump.of[q.spec] ? roughen(q, m.bump.of[q.spec], m.bump.most / deep.length) : q)); } out.lods.push(M); for (const q of M) for (const k of ['position', 'normal', 'uv', 'color', 'inner', 'index', 'dn', 'dh', 'dw']) if (q[k]) T.push(q[k].buffer); }
    self.postMessage(out, T);
  } catch (e) { self.postMessage({ id: m.id, error: String(e && e.message || e) }); }
};
