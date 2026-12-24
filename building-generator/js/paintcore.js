// The painting line: queue, worker pool, graphics-card painter, ready-made and remembered textures. Nothing here touches the page or
// three.js. It normally runs inside its own worker (paintboss.js), so joining and packing large pictures never holds up the view.
import { hasStarter, starter, fetchStarter } from './starters.js'; export { fetchStarter };
import { load, has, save, setStoreCap } from './store.js';
/* a pool of workers fed by one queue: what you are looking at goes first, whatever it was waiting behind.
   Priorities: 0 first look, 1 quick close-ups and normal textures, 3 full close-ups, 5 larger textures, 8 warming up */
const CFG = new URLSearchParams(typeof WorkerGlobalScope !== 'undefined' ? self.location.search : location.search), PHONE = CFG.get('phone') === '1' || (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches), CORES = navigator.hardwareConcurrency || 2;
/* a core stays free for the view itself, two where there are plenty */
const WN = Math.max(1, Math.min(PHONE ? 4 : 8, CORES - (CORES > 4 ? 2 : 1))), url = new URL('./texworker.js', import.meta.url);
let jid = 0, onFail = () => {}; export const onWorkerError = (f) => { onFail = f; };
const queue = [], pool = Array.from({ length: WN }, () => { const w = new Worker(url); w.onmessage = (e) => { const c = w.job; w.job = null; pump(); if (!c) return; e.data.error ? c.rej(new Error(e.data.error)) : c.res(e.data); }; w.onerror = (e) => { console.error(e); onFail(e.message || 'unknown error'); const c = w.job; w.job = null; c?.rej(new Error('worker failed')); pump(); }; return w; });
const STALE = new Error('stale');
function pump() {
  for (;;) { const w = pool.find((q) => !q.job); if (!w || !queue.length) return; let b = -1; for (let i = 0; i < queue.length; i++) { const q = queue[i]; if (q.tok.dead) { queue.splice(i--, 1); q.rej(STALE); continue; } if (b < 0 || q.tok.pri < queue[b].tok.pri || (q.tok.pri === queue[b].tok.pri && q.id < queue[b].id)) b = i; } if (b < 0) return; if (queue[b].tok.pri >= 5 && WN > 2 && pool.filter((q) => q.job && q.job.tok.pri >= 5).length >= WN - 1) return;   // slow background work never takes the last worker
    const q = queue.splice(b, 1)[0]; w.job = q; q.msg.id = q.id; w.postMessage(q.msg, q.tr); }
}
const ANY = { pri: 0 }; function call(msg, tr = [], tok = ANY) { return new Promise((res, rej) => { queue.push({ id: ++jid, msg, tr, tok, res, rej }); pump(); }); }
const LIB = {}; export const library = call({ type: 'meta' }).then((m) => { for (const p of m.presets) LIB[p.id] = p; return m; });
const libDefaults = (id) => { const o = {}, p = LIB[id]; if (!p) return o; for (const a of p.p) o[a[0]] = a[5]; for (const a of p.sel || []) o[a[0]] = a[2][0][0]; return o; };
/* pixels for a tile: small stock and thin cut-outs get half size, long tiles get fewer rows or columns */
function pixelsFor(s, N) {
  if (s.def === 'glow') return [8, 8]; let n = N; if (/steel|insul/.test(s.def) || (s.def === 'paint' && s.P.seams === false && !s.P.text)) n = Math.max(128, N / 4); else if (/wood|cut/.test(s.def) && Math.max(...s.tile) < 4.5) n = N / 2; const a = s.tile[0] / s.tile[1];
  const f = a >= 1 ? Math.min(3, Math.round(Math.log2(a))) : 0, g = a < 1 ? Math.min(3, Math.round(Math.log2(1 / a))) : 0; return [Math.max(16, n >> g), Math.max(16, n >> f)];
}
const stainOf = (s) => (s.def !== 'elev' || s.lib ? 0 : Math.min(1, (s.P.dirt == null ? .4 : s.P.dirt) * 1.5));
/* ---------- painting on the graphics card, with the processor as backup ----------
   Both paint the same picture. The card is asked first; if its shader is still being built, or it cannot do this surface, the workers
   start as well and whichever is done first is used. */
const FLAG = CFG.get('gpu'), G = { ok: FLAG !== 'off' && typeof OffscreenCanvas !== 'undefined', w: null, wait: new Map(), q: [], busy: 0, ns: 0, cpu: 0, done: 0, cpuDone: 0, no: {} };
function gpuWorker() { if (G.w) return G.w; try { const w = G.w = new Worker(new URL('./gpuworker.js', import.meta.url), { type: 'module' }); const off = (why) => { G.ok = false; G.why = why; for (const c of G.wait.values()) c.res(null); G.wait.clear(); for (const j of G.q.splice(0)) j.res(null); G.busy = 0; }; w.postMessage({ type: 'hello' }); w.onerror = (e) => { e.preventDefault?.(); off(e.message || 'worker failed'); }; w.onmessage = ({ data: d }) => { if (d.soft !== undefined) { G.name = d.name; if (d.soft && FLAG !== 'on') { off('no graphics card'); w.terminate(); } return; } const c = G.wait.get(d.id); G.wait.delete(d.id); G.busy = Math.max(0, G.busy - 1); if (d.no) { G.no[d.no] = (G.no[d.no] || 0) + 1; if (d.lost) off(d.no); c?.res(null); } else { const ns = d.ms * 1e6 / d.h.length; if (d.h.length > 2e5) G.ns = G.ns ? G.ns * .7 + ns * .3 : ns; G.done++; c?.res(d); } gpuNext(); }; } catch (e) { G.ok = false; G.why = e.message; } return G.w; }
function gpuNext() { while (G.ok && G.busy < 4 && G.q.length) { let b = 0; G.q.forEach((j, i) => { if (j.tok.pri < G.q[b].tok.pri) b = i; }); const j = G.q.splice(b, 1)[0]; if (j.tok.dead || j.off) { j.res(null); continue; } G.busy++; G.wait.set(j.id, j); G.w.postMessage({ type: 'gpu', id: j.id, m: j.m, wait: 12000 }); } }
function fill(base, Nx, Ny, st, tok) {
  const n = Nx * Ny, join = (parts) => { const alb = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), h = new Float32Array(n); for (const [y0, r] of parts) { alb.set(r.alb, y0 * Nx * 4); mat.set(r.mat, y0 * Nx * 4); h.set(r.h, y0 * Nx); } return { alb, mat, h }; }, cpu = (t) => Promise.all(Array.from({ length: Math.ceil(Ny / st) }, (_, i) => { const y0 = i * st, y1 = Math.min(Ny, y0 + st); return call({ ...base, y0, y1 }, [], t).then((r) => { G.cpuDone++; return [y0, r]; }); })).then(join);
  if (!G.ok || n < (FLAG === 'on' ? 60000 : 5e5) || !gpuWorker() || !G.ok) return cpu(tok);
  return new Promise((res, rej) => {
    let over = false, begun = false; const side = { off: false, get pri() { return tok.pri; }, get dead() { return tok.dead || side.off; } }, job = { id: ++jid, m: base, tok }, fin = (r) => { if (over) return; over = true; side.off = true; clearTimeout(tm); pump(); res(r); }, begin = () => { if (begun || over) return; begun = true; cpu(side).then((r) => { if (!over) { job.off = true; if (G.wait.has(job.id)) G.w.postMessage({ type: 'drop', id: job.id }); } fin(r); }, (e) => { if (!over) { over = true; rej(e); } }); };
    job.res = (r) => { if (r) fin(r); else if (tok.dead && !begun) { over = true; clearTimeout(tm); rej(STALE); } else begin(); }; const ahead = G.q.length + G.busy, tm = setTimeout(begin, G.ns ? Math.min(2500, 60 + 2 * (ahead + 1) * n * G.ns / 1e6) : n > 7e5 ? 700 : 80); G.q.push(job); gpuNext();
  });
}
async function paint(s, N, win, extra, fine = 1, tok = ANY, raw = null) {
  if (s.lib) await library;                                  // library materials take their defaults from its catalogue
  const [Nx, Ny] = win ? [N, N] : pixelsFor(s, N), P = s.lib ? { ...libDefaults(s.def), ...(s.P || {}) } : s.P, bands = Nx * Ny < 40000 ? 1 : Nx * Ny < 3e5 ? Math.min(4, WN) : Nx * Ny < 2e6 ? 8 : 16,   // small enough that urgent work never waits long
     st = Math.ceil(Ny / bands), base = { type: 'gen', def: s.def, P, seed: s.seed || 1, Nx, Ny, W: s.tile[0], H: s.tile[1], depth: s.depth || .03, cut: !!s.cut, win, micro: fine };
  const { alb, mat, h } = raw || await fill(base, Nx, Ny, st, tok); if (extra === 'raw') return { alb, mat, h, Nx, Ny };
  const q = await call({ type: 'post', h, mat, alb, Nx, Ny, W: base.W, H: base.H, seed: base.seed, cut: base.cut, refl: s.refl, amb: s.amb, stain: stainOf(s), win, split: !win && Nx * Ny > 6e5, ...extra }, [h.buffer, mat.buffer, alb.buffer], tok);
  const c = (src, ch, kind, srgb, cone) => call({ type: 'chain', src, ch, w: Nx, h: Ny, kind, fam, srgb, cone }, [src.buffer], tok).then((r) => r.L);
  if (q.hc) { const [a, b, z, d] = await Promise.all([c(q.alb, 4, q.hasE || s.cut ? 'rgba' : 'rgb', true), c(q.rg, 2, 'rg'), c(q.hc, 2, 'rg', false, 1), c(q.mat, 4, q.hasG ? 'rgba' : 'rgb')]); q.maps = { alb: a, nrm: b, dep: z, mat: d }; for (const k of ['alb', 'rg', 'hc', 'mat']) delete q[k]; }
  if (win) { const [a, b, d] = await Promise.all([c(q.alb, 4, q.hasE || s.cut ? 'rgba' : 'rgb', true), c(q.two, 2, 'rg'), c(q.mat, 4, q.hasG ? 'rgba' : 'rgb')]); q.maps = { alb: a, nrm: b, dep: q.dep, mat: d }; delete q.alb; delete q.two; delete q.mat; }
  return { Nx, Ny, ...q, depth: s.cut ? 0 : q.hi - q.lo };
}
/* raw maps for one material at a given size, for exports */
export const bake = (s, N, { h16 = false, cone = false, fine = 1 } = {}) => paint(s, N, null, { h16, cone }, fine);


let fam = null; export function configure(o) { fam = o.fam; setStoreCap(o.store); if (G.ok) gpuWorker(); }
const sizeOf = (maps) => Object.values(maps).reduce((a, L) => a + L.reduce((b, l) => b + l.data.byteLength, 0), 0);
export const patch = async (s, base, rect, N, fine, tok) => { const k = known.get(keyOf(s, 0)), r = await paint(s, N, rect, { pack: true, fam, lo: base.lo, hi: base.hi, run: k?.run }, fine, tok); return { hasE: r.hasE, hasG: r.hasG, maps: r.maps, bytes: sizeOf(r.maps) }; };
const known = new Map(), busy = new Map();                   // known: a surface's height range, streaks and coarse relief, shared by every size of it so they line up
const keyOf = (s, N) => JSON.stringify([s.def, s.P, s.tile, s.seed, s.depth, s.amb, s.refl, !!s.cut, N]);
const hashOf = (t) => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return `${fam}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}-${t.length}`; };
export const stored = (s, N) => has(hashOf(keyOf(s, N)));       // painted on an earlier visit
export const starterKey = (s) => hashOf(keyOf(s, 0)).replace(/^\w+-/, ''), quickStart = (s) => hasStarter(starterKey(s)), rawPaint = (s, N) => paint(s, N, null, 'raw');
/* one size of one surface, ready for the graphics card */
export function make(s, N, tok) { const key = keyOf(s, N); if (busy.has(key)) { const b = busy.get(key); b.shared = true; if (tok.pri < b.tok.pri) b.tok.pri = tok.pri; return b.p.then((r) => copy(r)); } const b = { tok, p: null }; b.p = make1(s, N, tok); busy.set(key, b); const end = () => busy.delete(key); b.p.then(end, end); return b.p.then((r) => (b.shared ? copy(r) : r)); }
const copy = (r) => ({ ...r, maps: Object.fromEntries(Object.entries(r.maps).map(([k, L]) => [k, L.map((l) => ({ ...l, data: l.data.slice() }))])) });
async function first(s, tok) { const id = keyOf(s, 0); if (known.has(id)) return; const r = await make(s, 512, { pri: Math.min(1, tok.pri) }); keep(id, r); }
const keep = (id, r) => { if (!known.has(id)) known.set(id, { lo: r.lo, hi: r.hi, run: r.run && { ...r.run, d: r.run.d.slice() }, rel: r.rel && { ...r.rel, d: r.rel.d.slice() } }); };
async function make1(s, N, tok) {
  const id = keyOf(s, 0), kept = N >= 512 && N <= 2048, key = kept ? hashOf(keyOf(s, N)) : '', old = kept ? await load(key) : null; if (N > 512) await first(s, tok); const k = known.get(id), done = (r) => { if (N >= 512) keep(id, r); return { Nx: r.Nx, Ny: r.Ny, hasE: r.hasE, hasG: r.hasG, lo: r.lo, hi: r.hi, depth: r.depth, thumbs: r.thumbs, maps: r.maps, bytes: sizeOf(r.maps), rel: r.rel && { ...r.rel, d: r.rel.d.slice() } }; };
  if (old && (!k || (Math.abs(old.lo - k.lo) < 1e-6 && Math.abs(old.hi - k.hi) < 1e-6))) return done(old); const k0 = N === 512 && hasStarter(starterKey(s)) ? await starter(starterKey(s)).then((q) => q && call({ type: 'unpack', ...q }, q.img.map((b) => b.buffer), tok)).catch((e) => { if (e === STALE) throw e; return null; }) : null, r = await paint(s, N, null, { pack: true, fam, ...(k ? { fix: true, lo: k.lo, hi: k.hi, run: k.run } : {}) }, 1, tok, k0); if (k) r.rel = k.rel; if (kept) await save(key, r, sizeOf(r.maps) + 3e5); return done(r);
}
export const stats = () => ({ ok: G.ok, why: G.why, name: G.name, done: G.done, cpuDone: G.cpuDone, ns: G.ns, no: G.no }), fetchStarter1 = (id) => { fetchStarter(id); };
export const repump = pump, workerCount = WN;
