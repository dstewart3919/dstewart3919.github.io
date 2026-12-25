// Runs the physics world off the page's thread.
import { World } from './core/world.js';
import { ready, isReady } from './core/lazy.js';
const W = new World(); let alive = false;
const reply = (extra = {}) => { const r = W.flush(), T = [r.move.buffer]; for (const a of r.add) for (const m of a.meshes) for (const k of ['position', 'normal', 'uv', 'color', 'inner', 'index']) T.push(m[k].buffer); self.postMessage({ ...r, ...extra }, T); };
// messages are answered in order, also when one has to wait for a generator file
let line = null; self.onmessage = ({ data }) => { const types = data.t === 'place' ? data.list.map((o) => o.type) : []; if (!line && isReady(types)) { handle(data); return; } const p = (line = (line || Promise.resolve()).then(() => ready(types)).then(() => handle(data), (e) => self.postMessage({ error: String(e && e.message || e), add: [], del: [], fx: [], move: new Float32Array(0), awake: 0 }))); p.then(() => { if (line === p) line = null; }); };
const handle = (m) => {
  try {
    if (m.t === 'clear') { W.clear(); W.walls = m.walls || []; W.tough = m.tough || 1; if (m.max) W.max = m.max; }
    else if (m.t === 'place') { const ids = {}; for (const o of m.list) { const b = W.place(o.oid, o.type, o.cfg, o.pos, o.yaw); ids[o.oid] = { id: b.id, com: b.com }; } reply({ ids, token: m.token }); return; }
    else if (m.t === 'hit') W.hit(m.id, m.at, m.dir, m.power, m.tool); else if (m.t === 'blast') W.blast(m.at, m.r, m.power); else if (m.t === 'lift') W.lift(m.oid, m.h, m.tilt); else if (m.t === 'poke') W.poke(m.id, m.at, m.dv); else if (m.t === 'tough') W.tough = m.v;
    else if (m.t === 'slice') { const { eye, a, b, f } = m, cut = W.slice(m.n, m.d, (p, r) => { const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2]; if (z < .01) return false; const dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2]; return dot(v, a) > -r && dot(v, b) > -r; }); reply({ cut }); return; }
    else if (m.t === 'step') { alive = W.step(m.dt); }
    reply({ step: m.t === 'step', alive });
  } catch (e) { self.postMessage({ error: String(e && e.stack || e), add: [], del: [], fx: [], move: new Float32Array(0), awake: 0, step: m.t === 'step' }); }
};
