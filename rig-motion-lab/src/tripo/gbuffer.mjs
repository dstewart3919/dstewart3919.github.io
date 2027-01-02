// Which triangle, and where on it, every texel of a model's picture belongs to.   node gbuffer.mjs <id.js|file.glb> <out dir> [size]
// -> tri.i32 (triangle number or -1), bary.f32 (u v w), and the mesh: V N U C .f32, I .u32, M .u8 (material of each triangle), info.json
import fs from 'fs'; import { readLab } from '../reduce/finish.mjs'; import { Glb } from '../reduce/glb.mjs';
const [f, out, size = '2048'] = process.argv.slice(2), S = +size, g = await Glb.open(f.endsWith('.js') ? readLab(f).glb : new Uint8Array(fs.readFileSync(f))), J = g.J; fs.mkdirSync(out, { recursive: true });
const V = [], N = [], U = [], C = [], I = [], M = []; const push = (A, d) => { for (let i = 0; i < d.length; i++) A.push(d[i]); };
for (const p of J.meshes[0].primitives) { const b = V.length / 3; push(V, g.val(p.attributes.POSITION)); push(N, g.val(p.attributes.NORMAL)); push(U, g.val(p.attributes.TEXCOORD_0)); if (p.attributes.COLOR_0 !== undefined) push(C, g.val(p.attributes.COLOR_0)); const q = g.raw(p.indices); for (let i = 0; i < q.length; i++) I.push(q[i] + b); for (let t = 0; t < q.length / 3; t++) M.push(p.material); }
const T = new Int32Array(S * S).fill(-1), B = new Float32Array(S * S * 3);
for (let t = 0; t < I.length / 3; t++) {
  const [a, b, c] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], x = [a, b, c].map(i => U[i * 2] * S - .5), y = [a, b, c].map(i => U[i * 2 + 1] * S - .5), D = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (Math.abs(D) < 1e-9) continue;
  for (let j = Math.max(0, Math.floor(Math.min(...y))); j <= Math.min(S - 1, Math.ceil(Math.max(...y))); j++) for (let i = Math.max(0, Math.floor(Math.min(...x))); i <= Math.min(S - 1, Math.ceil(Math.max(...x))); i++) {
    const v = ((i - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (j - y[0])) / D, w = ((x[1] - x[0]) * (j - y[0]) - (i - x[0]) * (y[1] - y[0])) / D, u = 1 - v - w; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; const k = j * S + i; T[k] = t; B[k * 3] = u; B[k * 3 + 1] = v; B[k * 3 + 2] = w; }
}
const w = (n, a) => fs.writeFileSync(out + '/' + n, Buffer.from(a.buffer, a.byteOffset, a.byteLength)); w('tri.i32', T); w('bary.f32', B); for (const [n, a] of Object.entries({ V, N, U, C })) w(n + '.f32', Float32Array.from(a)); w('I.u32', Uint32Array.from(I)); w('M.u8', Uint8Array.from(M)); fs.writeFileSync(out + '/info.json', JSON.stringify({ size: S, materials: J.materials.map(m => m.name) })); process.exit(0);
