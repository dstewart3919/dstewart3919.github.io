// Clips that push a model through the floor are lifted: a looping clip by a fixed height, a one-off by a smooth curve that is zero where nothing dips.
//   node src/reduce/lift.mjs <id.js> [...] [--floor metres below the model that the floor lies] [--only Display,Charge] [--dry]
// Glass, flames and flashes (blended materials) don't count: only solid parts can stand on a floor.
import path from 'path'; import { readLab, writeLab } from './finish.mjs'; import { Glb, world, posed, clipLength, sound } from './glb.mjs'; import { packer } from './pack.mjs';
const av = process.argv.slice(2), dry = av.includes('--dry'), below = av.includes('--floor') ? +av[av.indexOf('--floor') + 1] : 0, F = av.filter((a, i) => !a.startsWith('--') && !['--floor', '--only'].includes(av[i - 1])), only = av.includes('--only') ? av[av.indexOf('--only') + 1].split(',') : null;
for (const f of F) {
  const q = readLab(f), g = await Glb.open(q.glb), J = g.J, P = []; let done = [];
  J.nodes.forEach((n, ni) => { if (n.mesh === undefined) return; for (const p of J.meshes[n.mesh].primitives) {
    if (((J.materials || [])[p.material] || {}).alphaMode === 'BLEND') continue; const A = {}; for (const k of ['POSITION', 'JOINTS_0', 'WEIGHTS_0']) if (p.attributes[k] !== undefined) { const d = g.val(p.attributes[k]); A[k] = { d, n: d.length / J.accessors[p.attributes[k]].count }; } P.push([ni, A]); } });
  const low = W => { let m = 1e9; for (const [ni, A] of P) { const v = posed(g, ni, A, W); for (let i = 1; i < v.length; i += 3) if (v[i] < m) m = v[i]; } return m; }, floor = low(world(g)) - below;
  const joints = new Set((J.skins || []).flatMap(s => s.joints)), par = Array(J.nodes.length).fill(-1); J.nodes.forEach((n, i) => (n.children || []).forEach(c => par[c] = i)); const root = [...joints].find(j => !joints.has(par[j])); if (root === undefined) { console.log(path.basename(f), 'no skeleton'); continue; }
  const up = (() => { const W = par[root] < 0 ? null : world(g)[par[root]]; if (!W) return [0, 1, 0]; const s = W[4] ** 2 + W[5] ** 2 + W[6] ** 2; return [W[1], W[5], W[9]].map(x => x / s); })();       // one metre up, in the parent's axes
  for (const [ci, a] of (J.animations || []).entries()) {
    if (only && !only.includes(a.name)) continue; const L = clipLength(g, ci), n = Math.min(240, Math.max(30, Math.round(L * 30))), loop = (a.extras || {}).loop !== false, need = []; for (let i = 0; i <= n; i++) need.push(Math.max(0, floor + .001 - low(world(g, ci, L * i / n)))); const m = Math.max(...need); if (m < .004) continue;
    let h = need.map(() => m); if (!loop) { const w = Math.round(n * .08) + 1, at = (x, i) => x[Math.min(n, Math.max(0, i))], wide = need.map((_, i) => { let k = 0; for (let j = -w; j <= w; j++) k = Math.max(k, at(need, i + j)); return k; }); h = wide.map((_, i) => { let s = 0, t = 0; for (let j = -w; j <= w; j++) { const c = 1 + Math.cos(Math.PI * j / (w + 1)); s += c * at(wide, i + j); t += c; } return s / t; }); }
    const ch = a.channels.find(c => c.target.node === root && c.target.path === 'translation'), S = ch && a.samplers[ch.sampler]; if (S && S.interpolation === 'CUBICSPLINE') { console.log(path.basename(f), a.name, 'spline: skipped'); continue; }
    const T0 = S ? g.val(S.input) : Float32Array.of(0, L), V0 = S ? g.val(S.output) : Float32Array.from([...(J.nodes[root].translation || [0, 0, 0]), ...(J.nodes[root].translation || [0, 0, 0])]);
    const T = loop ? T0 : Float32Array.from([...new Set([...T0, ...need.map((_, i) => L * i / n)].map(x => Math.fround(x)))].sort((x, y) => x - y)), V = new Float32Array(T.length * 3); let k = 0;
    T.forEach((t, i) => { while (k < T0.length - 2 && T0[k + 1] < t) k++; const u = T0.length > 1 ? Math.min(1, Math.max(0, (t - T0[k]) / (T0[k + 1] - T0[k] || 1))) : 0, e = S && S.interpolation === 'STEP' ? (u >= 1 ? 1 : 0) : u, x = t / L * n, i0 = Math.min(n, Math.floor(x)), d = h[i0] + (h[Math.min(n, i0 + 1)] - h[i0]) * (x - i0); for (let c = 0; c < 3; c++) { const p = V0[k * 3 + c], r = T0.length > 1 ? V0[k * 3 + 3 + c] : p; V[i * 3 + c] = p + (r - p) * e + up[c] * d; } });
    a.samplers.push({ input: g.add(T, 'SCALAR', { minmax: 1 }), output: g.add(V, 'VEC3'), interpolation: 'LINEAR' }); if (ch) ch.sampler = a.samplers.length - 1; else a.channels.push({ sampler: a.samplers.length - 1, target: { node: root, path: 'translation' } });
    let after = 1e9; for (let i = 0; i <= n; i++) after = Math.min(after, low(world(g, ci, L * i / n)) - floor); done.push(`${a.name} +${m.toFixed(3)} m (lowest now ${after.toFixed(3)})`);
  }
  if (done.length && !dry) { for (const a of J.animations) { const use = [...new Set(a.channels.map(c => c.sampler))]; a.samplers = use.map(i => a.samplers[i]); a.channels.forEach(c => c.sampler = use.indexOf(c.sampler)); } const b = g.write(await packer()); sound(await Glb.open(b.slice())); writeLab(f, q, b); }
  console.log(path.basename(f), done.join(', ') || 'nothing dips');
}
process.exit(0);
