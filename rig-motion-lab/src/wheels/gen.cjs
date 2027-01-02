/* Wheels from the user's two generators, at real sizes, light enough for the Lab.
     node src/wheels/gen.cjs <out dir> [name ...]        settings: src/wheels/wheels.json
   Runs the generators' own code (github.com/dstewart3919/wheel-gen-system-opus and -fable, cloned next to this repo or named by
   WHEEL_OPUS / WHEEL_FABLE) in a headless browser, keeps the rim, tyre, disc and caliper, and thins them with meshoptimizer.
   Needs playwright and three 0.160 / 0.170 (THREE_DIR: a node_modules folder with "three" and "three17").
   A part: { name, set: spin | still, look, pos, nrm, uv?, idx } in metres, wheel axis +Z = street side, wheel centre at 0. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), url = require('url');
const HERE = __dirname, UP = path.join(HERE, '..', '..', '..'), pick = (...a) => a.find(d => d && fs.existsSync(d));
const REPO = { opus: pick(process.env.WHEEL_OPUS, path.join(UP, 'wheel-gen-system-opus'), path.join(UP, 'dstewart3919/wheel-gen-system-opus')), fable: pick(process.env.WHEEL_FABLE, path.join(UP, 'wheel-gen-system-fable'), path.join(UP, 'dstewart3919/wheel-gen-system-fable')) };
const THREE_DIR = process.env.THREE_DIR || '/tmp/f/three/node_modules';
const page = which => `<!doctype html><meta charset=utf8><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module" src="/run-${which}.js"></script>`;

// ---- in the page
const COMMON = `
const strip = (o, keep) => { const n = o.idx.length / 3, I = []; for (let t = 0; t < n; t++) { const a = o.idx[t * 3], b = o.idx[t * 3 + 1], c = o.idx[t * 3 + 2]; if (keep([a, b, c], o)) I.push(a, b, c); } o.idx = I; return o; };
const fromGeo = (g, scale = 1) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, m = g.attributes.mask; return { pos: Array.from(p.array, v => v * scale), nrm: Array.from(n.array), uv: u ? Array.from(u.array) : null, mask: m ? Array.from(m.array) : null, idx: g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i) }; };
const splitMask = o => { const f = v => ({ ...o, idx: o.idx.slice() }), hi = strip(f(), t => t.reduce((s, i) => s + o.mask[i], 0) >= 1.5), lo = strip(f(), t => t.reduce((s, i) => s + o.mask[i], 0) < 1.5); return [hi, lo]; };
const shot = c => c.toDataURL('image/png').split(',')[1];
const canvasOf = (d, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), I = x.createImageData(w, h); I.data.set(d); x.putImageData(I, 0, 0); return c; };
const grey = (H, w, h) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = H[i] * 255; d[i * 4 + 3] = 255; } return canvasOf(d, w, h); };
const flipY = c => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'); x.translate(0, c.height); x.scale(1, -1); x.drawImage(c, 0, 0); return o; };
const R = (o, i) => Math.hypot(o.pos[i * 3], o.pos[i * 3 + 1]), outw = (o, i) => (o.pos[i * 3] * o.nrm[i * 3] + o.pos[i * 3 + 1] * o.nrm[i * 3 + 1]) / Math.max(R(o, i), 1e-9);
`;
const OPUS = `
import * as THREE from 'three';
import { STYLES, STYLE_DEF, dims, design, buildRim } from '/js/rim.js';
import { TREADS, tireDims, buildTire, treadTextures, wallTextures, tireSize, field } from '/js/tire.js';
import { brakeDims, buildRotor, buildCaliper } from '/js/brakes.js';
import { DEFAULTS } from '/js/presets.js';
import { FIN } from '/js/materials.js';
import { smooth } from '/js/mesher.js';
${COMMON}
window.make = q => {
  const P = { ...DEFAULTS, ...STYLE_DEF, ...STYLES[q.style].def, press: 0, ...q, lod: 'medium' }; let D = dims(P), X = brakeDims(P, D);
  // as the app does: move the disc in until the caliper clears the back of the spokes
  if (X.zone && P.fit) { const G = design(P, D); let gap = 99; for (let r = X.zone.r0; r <= Math.min(X.zone.r1, D.rr); r += 6) gap = Math.min(gap, G.z0(r) - 10 - X.zone.z); if (gap < 3) X = brakeDims({ ...P, hat: P.hat + Math.min(P.hat + Math.ceil(3 - gap), 140) - P.hat }, D); }
  const fin = id => id === 'custom' ? { c: P.custom, m: .45, r: .3 } : FIN[id] || FIN.silver, look = f => ({ c: f.c, m: f.m, r: f.r, k: f.k || 0 }), out = [], add = (name, buf, L, set = 'spin', z = 0, keep) => { if (!buf || !buf.count) return; const o = fromGeo(buf.geo(false)); if (z) for (let i = 2; i < o.pos.length; i += 3) o.pos[i] += z; if (keep) strip(o, keep); delete o.uv; if (Array.isArray(L)) splitMask(o).forEach((s, i) => s.idx.length && out.push({ name: name + (i ? '.side' : '.face'), set, look: L[i], ...s, mask: null })); else out.push({ name, set, look: L, ...o, mask: null }); };
  const r = buildRim(P, D, X.zone), plain = (c, m, r) => ({ c, m, r, k: 0 }), face = look(fin(P.face)), side = look(fin(P.side)), nut = plain(P.nutC, .9, .25), seat = D.seat / 1000, zl = D.zl / 1000;
  add('face', r.face, [face, side]); add('under', r.under, look(fin(P.underF))); add('hub', r.hub, [face, side]); add('wire', r.wire, face); add('ring', r.ring, look(fin(P.lipF))); add('pin', r.pin, { ...plain(P.pinC, 0, .32), k: 'pin' });
  // the barrel under the tyre is never seen
  add('barrel', r.barrel, [look(fin(P.lipF)), look(fin(P.barF))], 'spin', 0, (t, o) => !t.every(i => outw(o, i) > .3 && R(o, i) < seat + .004) && !t.every(i => outw(o, i) > .8 && Math.abs(o.pos[i * 3 + 2]) < zl - .012));
  add('bolts', r.bolts, plain('#b9bbbd', 1, .25)); add('valve', r.valve, plain('#1b1b1c', .1, .5)); add('nuts', r.nuts, nut); add('cap', r.cap, nut);
  // tyre: one smooth skin, the tread in height, normal and colour maps
  const Q = tireDims(P, D), T = buildTire({ ...P, lod: 'low' }, D, { ...Q }), rubber = { k: 'tread' }, tr = fromGeo(T.tread.geo(false)), wl = fromGeo(T.wall.geo(false));
  out.push({ name: 'tread', set: 'spin', look: rubber, ...tr }, { name: 'wall', set: 'spin', look: { k: 'wall' }, ...wl });
  const bead = fromGeo(T.carcass.geo(false)); strip(bead, t => t.every(i => R(bead, i) < seat + .03 && Math.abs(bead.pos[i * 3 + 2]) > D.W / 2000 - .001)); delete bead.uv; if (bead.idx.length) out.push({ name: 'bead', set: 'spin', look: plain('#29292a', 0, .95), ...bead });
  const tt = treadTextures({ ...P, lod: 'low' }, Q), wt = wallTextures(P, D, Q, 2048), w = 128, h = 512, f = field(Q), c = { L: Q.L, S: Q.S }, H = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = (i + .5) / w * Q.L, s = (1 - (j + .5) / h) * 2 * Q.S - Q.S; let y = smooth(-.8, .8, f(u, s)); if (Q.T.sipe) y *= .7 + .3 * smooth(-.25, .35, Q.T.sipe(u, s, c)); H[j * w + i] = y; }
  // brakes
  const z = X.cz / 1000; let cal = null;
  if (q.brakes !== false) {
    const b = buildRotor(P, D, X), cc = P.rmat === 'ceramic'; add('disc', b.disc, cc ? plain('#4b4c4d', .35, .42) : plain('#a9aaab', .95, .3), 'spin', z); add('hat', b.hat, plain(P.hatC, .75, .42), 'spin', z); add('bob', b.bob, plain('#c4c6c8', 1, .25), 'spin', z); add('core', b.core, plain('#4a4543', .6, .75), 'spin', z);
    if (!X.drum) { const k = buildCaliper(P, D, X); for (const [n, L] of [['body', plain(P.calC, P.calG ? .15 : .6, P.calG ? .34 : .62)], ['pad', plain('#1d1d1f', .3, .6)], ['pins', plain('#c9cbcd', 1, .24)], ['bracket', plain('#6a6c6e', .7, .55)]]) add('caliper.' + n, k[n], L, 'still', z); }
  }
  return { size: tireSize(P), rim: P.dia + 'x' + P.width, R: D.R / 1000, W: Q.SW / 1000, calPos: P.pos, parts: out, maps: { tread: { base: shot(tt.map.image), normal: shot(tt.normalMap.image), height: shot(grey(H, w, h)), depth: P.td / 1000 / (2 * Q.S / 1000), flip: 1 }, wall: { base: shot(wt.map.image), normal: shot(wt.normalMap.image), flip: 1 } } };
};
window.ready = document.fonts.ready.then(() => true);`;
const FABLE = `
import * as THREE from 'three';
import { layout } from '/js/layout.js';
import { buildTire, treadMaps, drawSidewall } from '/js/tire.js';
import { buildRim } from '/js/rim.js';
import { buildRotor, buildCaliper } from '/js/brakes.js';
${COMMON}
const D0 = { tireWidth: 245, aspect: 40, tread: 'sport', treadDepth: 8, pitches: 72, shoulder: .5, rimDia: 18, rimWidth: 8.5, rimStyle: 'split', spokes: 5, spokeWidth: .6, taper: .5, twist: 0, concavity: 30, lipDepth: 15, lugs: 5, rimBolts: false, dishCurve: 0, rimMachined: false, beadlock: false, capStyle: 'dome', rotorDia: 355, rotorThick: 32, rotorVent: 'vented', rotorFace: 'both', rotorWave: false, rotorHat: 'one', calType: 'fixed', pistons: 3, calSize: 1, calPos: 150 };
window.make = q => {
  const P = { ...D0, ...q }, L = layout(P), Q = { tireSegs: 96, treadCols: 14, sideCols: 9, rimSegs: 96, bendTol: .0009 }, out = [], C = { ...{ face: '#c7cacf', side: '#c7cacf', barrel: '#c7cacf', caliper: '#a80f1a', nuts: '#8d9094', hat: '#17181b', disc: 'iron' }, ...q.colors }, plain = (c, m, r, k = 0) => ({ c, m, r, k }), M = { ...{ face: [1, .3], side: [1, .3], barrel: [1, .3] }, ...q.finish };
  const add = (name, g, look, set = 'spin', z = 0, keep) => { if (!g) return; const o = fromGeo(g); if (z) for (let i = 2; i < o.pos.length; i += 3) o.pos[i] += z; if (keep) strip(o, keep); delete o.uv; out.push({ name, set, look, ...o }); };
  const r = buildRim(L, P, Q), seat = L.Rr; add('face', r.face, plain(C.side, ...M.side)); add('faceCut', r.faceCut, plain(C.face, ...M.face)); add('wires', r.wires, plain('#d0d2d4', 1, .2)); add('beadlock', r.beadlock, plain(C.face, ...M.face)); add('bolts', r.hardware, plain('#c4c6c8', 1, .25)); add('valve', r.valve, plain('#1b1b1c', .1, .5)); add('cap', r.cap, plain(C.nuts, .9, .25)); add('spinner', r.spinner, plain(C.nuts, .9, .25)); add('nuts', r.nuts, plain(C.nuts, .9, .25));
  add('barrel', r.barrel, plain(C.barrel, ...M.barrel), 'spin', 0, (t, o) => !t.every(i => outw(o, i) > .3 && R(o, i) < seat + .004) && !t.every(i => outw(o, i) > .8 && Math.abs(o.pos[i * 3 + 2]) < L.zf - .012));
  // tyre: the pattern comes from its height, normal and colour maps; the mesh stays smooth
  const PT = 24, T = buildTire(L, { ...P, tread: 'slick', treadDepth: 0, pitches: PT }, Q), T1 = buildTire(L, P, { ...Q, tireSegs: 72 }), t = fromGeo(T.geometry); for (let i = 0; i < t.uv.length; i += 2) t.uv[i] *= P.pitches / PT; out.push({ name: 'tread', set: 'spin', look: { k: 'tread' }, ...t });
  const S = 256, mp = treadMaps(P.tread, P.treadDepth / 1000, T1.pitchLen, T1.tw, S), H = new Float32Array(S * S), col = new Uint8ClampedArray(S * S * 4), src = mp.map.image.data; for (let i = 0; i < S * S; i++) { H[i] = Math.pow(Math.max(0, (src[i * 4] / 255 - .42) / .58), 1 / 1.4); const v = 46 * src[i * 4] / 255; col[i * 4] = col[i * 4 + 1] = v; col[i * 4 + 2] = v * 1.03; col[i * 4 + 3] = 255; }
  if (q.letters !== false && T.letters) { const c = document.createElement('canvas'); c.width = 2048; c.height = 128; drawSidewall(c, q.brand || '', P.tireWidth + '/' + L.aspect + ' R' + P.rimDia, T.bandLen, T.bandR, 'text'); const o = fromGeo(T.letters); out.push({ name: 'letters', set: 'spin', look: { k: 'letters' }, ...o }); window.LT = shot(c); }
  if (q.brakes !== false) {
    const z = L.zR || 0, b = buildRotor(L, P, Q), cc = C.disc === 'ceramic'; add('disc', b.plates, cc ? plain('#4b4c4d', .35, .42) : plain('#a9aaab', .95, .3)); add('core', b.core, plain('#4a4543', .6, .75)); add('hat', b.hat, plain(C.hat, .75, .4)); add('bob', b.bobbins, plain('#c4c6c8', 1, .25));
    const k = buildCaliper(L, P); add('caliper.body', k.body, plain(C.caliper, .15, .3), 'still'); add('caliper.pad', k.dark, plain('#1d1d1f', .3, .6), 'still'); add('caliper.pins', k.hardware, plain('#c9cbcd', 1, .24), 'still'); add('caliper.bracket', k.bracket, plain('#6a6c6e', .7, .55), 'still');
  }
  return { size: P.tireWidth + '/' + L.aspect + ' R' + P.rimDia, rim: P.rimDia + 'x' + P.rimWidth, R: L.Rt, W: L.W, calPos: P.calPos, parts: out, maps: { tread: { base: shot(flipY(canvasOf(col, S, S))), normal: shot(flipY(canvasOf(mp.normalMap.image.data, S, S))), height: shot(flipY(grey(H, S, S))), depth: P.treadDepth / 1000 / (3 * T1.tw / 2), flip: 1 }, ...(window.LT ? { letters: { base: window.LT, flip: 1 } } : {}) } };
};
window.ready = document.fonts.ready.then(() => true);`;

(async () => {
  const [out, ...names] = process.argv.slice(2), W = JSON.parse(fs.readFileSync(path.join(HERE, 'wheels.json'), 'utf8')); fs.mkdirSync(out, { recursive: true });
  const { MeshoptSimplifier: S } = await import(url.pathToFileURL(path.join(HERE, '../reduce/vendor/meshopt_simplifier.mjs'))); await S.ready;
  /** weld, then drop triangles while the shape stays within err (metres) */
  function thin(p, err, want, nw = .05) {
    const n = p.pos.length / 3, st = p.uv ? 8 : 6, key = new Map(), re = new Uint32Array(n), P = [], N = [], U = []; let m = 0; const q = (v, s) => Math.round(v * s);
    for (let i = 0; i < n; i++) { const k = [q(p.pos[i * 3], 2e4), q(p.pos[i * 3 + 1], 2e4), q(p.pos[i * 3 + 2], 2e4), q(p.nrm[i * 3], 12), q(p.nrm[i * 3 + 1], 12), q(p.nrm[i * 3 + 2], 12), ...(p.uv ? [q(p.uv[i * 2], 200), q(p.uv[i * 2 + 1], 200)] : [])].join(); let j = key.get(k); if (j === undefined) { key.set(k, j = m++); P.push(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]); N.push(p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]); if (p.uv) U.push(p.uv[i * 2], p.uv[i * 2 + 1]); } re[i] = j; }
    let I = []; for (let t = 0; t < p.idx.length; t += 3) { const a = re[p.idx[t]], b = re[p.idx[t + 1]], c = re[p.idx[t + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
    const t0 = I.length / 3, V = new Float32Array(P); I = new Uint32Array(I); let s = 0; for (const v of V) s = Math.max(s, Math.abs(v)); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i++) { lo[i % 3] = Math.min(lo[i % 3], V[i]); hi[i % 3] = Math.max(hi[i % 3], V[i]); } const ext = Math.max(...hi.map((v, k) => v - lo[k]), 1e-6);
    if (err > 0) { const A = new Float32Array(m * (p.uv ? 5 : 3)); for (let i = 0; i < m; i++) { const w = p.uv ? 5 : 3; A.set(N.slice(i * 3, i * 3 + 3), i * w); if (p.uv) { A[i * w + 3] = U[i * 2]; A[i * w + 4] = U[i * 2 + 1]; } } const [J] = S.simplifyWithAttributes(I, V, 3, A, p.uv ? 5 : 3, p.uv ? [nw, nw, nw, .3, .3] : [nw, nw, nw], null, Math.min(I.length, Math.max(3, Math.round(want) * 3)), err / ext, []); I = J; }
    const u = new Map(), F = []; for (const i of I) { let j = u.get(i); if (j === undefined) u.set(i, j = u.size); F.push(j); } const K = [...u.keys()], g = (a, k) => K.flatMap(i => a.slice(i * k, i * k + k)).map(v => +v.toFixed(5)); return { ...p, pos: g(P, 3), nrm: g(N, 3), uv: p.uv ? g(U, 2) : undefined, mask: undefined, idx: F, t0 };
  }
  const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--use-angle=swiftshader'] });
  for (const which of ['opus', 'fable']) {
    const list = Object.entries(W).filter(([n, w]) => w.by === which && (!names.length || names.includes(n))); if (!list.length) continue; if (!REPO[which]) throw new Error('clone wheel-gen-system-' + which + ' next to this repo');
    const p = await br.newPage(); p.on('pageerror', e => console.log('page:', e.message)); p.on('console', m => m.type() === 'error' && console.log('page:', m.text()));
    await p.route('**/*', r => { const u = new URL(r.request().url()).pathname; let b = null; if (u === '/') return r.fulfill({ body: page(which), contentType: 'text/html' }); if (u === '/run-' + which + '.js') b = which === 'opus' ? OPUS : FABLE; else if (u.startsWith('/three/')) b = fs.readFileSync(path.join(THREE_DIR, which === 'opus' ? 'three' : 'three17', u.slice(7))); else if (/^\/js\/[a-z]+\.js$/.test(u)) { b = fs.readFileSync(path.join(REPO[which], u), 'utf8'); if (u === '/js/tire.js' && which === 'opus') b = b.replace('low: 56 }', 'low: 88 }'); } b ? r.fulfill({ body: b, contentType: 'text/javascript' }) : r.abort(); });
    await p.goto('http://wheels.local/'); await p.waitForFunction(() => window.ready && window.make); await p.evaluate(() => window.ready);
    for (const [n, w] of list) {
      const o = await p.evaluate(q => window.make(q), w.set), B = { face: 3300, 'face.face': 2100, 'face.side': 1500, faceCut: 1300, barrel: 900, 'barrel.face': 420, 'barrel.side': 520, tread: 1900, wall: 1300, bead: 260, disc: 1500, hat: 360, core: 120, bob: 160, nuts: 260, cap: 160, bolts: 500, letters: 288, pin: 180, 'caliper.body': 760, 'caliper.pad': 90, 'caliper.pins': 140, 'caliper.bracket': 120, ...(w.budget || {}) }, line = [];
      o.parts = o.parts.map(q => { const keep = ['tread', 'wall', 'letters'].includes(q.name), r = thin(q, keep ? (q.name === 'letters' ? 0 : .0012) : (/^(core|hat|bob|barrel|bead|caliper.p|nuts)/.test(q.name) ? .004 : .002) * (w.coarse || 1), B[q.name] || 200, /^face/.test(q.name) ? .25 : .05); line.push(q.name + ' ' + r.t0 + '>' + r.idx.length / 3); return r; }).filter(q => q.idx.length); o.by = which; o.set = w.set; o.name = n;
      fs.writeFileSync(path.join(out, n + '.json'), JSON.stringify(o)); console.log(n, which, o.size, 'on', o.rim, 'r', o.R.toFixed(4), 'w', o.W.toFixed(3), 'triangles', o.parts.reduce((s, q) => s + q.idx.length / 3, 0), '|', line.join(', '));
    }
    await p.close();
  }
  await br.close();
})().catch(e => { console.error(e); process.exit(1); });
