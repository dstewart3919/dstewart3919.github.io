// Runs destruction off the main thread: cuts the model, then steps the rubble and sends back where every piece is.
import { shatter, buffers, Ruin } from './core/break.js';
let ruin = null, data = null, n = 0;
self.onmessage = ({ data: m }) => {
  try {
    if (m.t === 'cut') { data = shatter(m); n = data.cells.length; const b = buffers(data); ruin = new Ruin(data, { tough: m.tough, seed: m.seed }); const L = m.pieces ? { com: data.cells.map((c) => c.com), mass: data.cells.map((c) => c.m), rad: data.cells.map((c) => c.rad), bonds: data.bonds.map((x) => [x.a, x.b, +x.s.toFixed(2)]) } : null; self.postMessage({ t: 'cut', id: m.id, parts: b, n, caps: data.capSlots, pieces: L }, b.flatMap((p) => [p.position.buffer, p.normal.buffer, p.uv.buffer, p.pid.buffer, p.index.buffer])); return; }
    if (!ruin) return; let ball = -1; for (const c of m.cmds) { if (c.t === 'blast') ruin.blast(c.p, c.r, c.power); else if (c.t === 'ball') ball = ruin.ball(c.p, c.v, c.r); else if (c.t === 'collapse') ruin.collapse(c.p); else if (c.t === 'topple') ruin.topple(c.dir, c.p); else if (c.t === 'quake') ruin.quake(6, c.k); else if (c.t === 'tough') ruin.tough = c.v; }
    if (ruin.moving && m.dt > 0) ruin.step(Math.min(.05, m.dt)); const ev = ruin.events; ruin.events = []; const x = ruin.transforms(n), balls = ruin.cells.slice(n).map((c) => [...ruin.world(c), c.rad]); self.postMessage({ t: 'step', x, ev, balls, ball, moving: ruin.moving, shake: ruin.shake, loose: ruin.bodies.length - 1 }, [x.buffer]);
  } catch (e) { self.postMessage({ t: 'error', id: m.id, error: String((e && e.stack) || e) }); }
};
