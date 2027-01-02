/* Bake a material's tileable maps with the Parallax Texture Generator library (ptg_lib.js), in Node, no packages.

     node src/tripo/materials/ptg_bake.cjs <material id or name | ptg:<preset>> <out dir> [res 512] [seed 7]

   Writes <out>/color.png, height.png, rough.png, normal.png, ao.png (all tile without seams) and maps.json
   (the material's PBR values from matlib.json, the texture's real size in metres, parallax depth).
   The material picks its texture and settings from the Material Manager library (ptg, ptgP, ptgTint, ptgMetal). */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const PTG_MAKE = require('./ptg_lib.js');
const LIB = JSON.parse(fs.readFileSync(path.join(__dirname, 'matlib.json'), 'utf8'));
const [, , want, outDir, resArg, seedArg] = process.argv;
if (!want || !outDir) {
  console.error('usage: ptg_bake.cjs <material id or name | ptg:preset> <out dir> [res] [seed]');
  process.exit(2);
}
const N = +(resArg || 512), seed = +(seedArg || 7);
const lower = s => String(s).toLowerCase();
let mat = null, preset = null;
if (want.startsWith('ptg:'))
  preset = want.slice(4);
else {
  mat = LIB.materials.find(m => lower(m.id) === lower(want)) || LIB.materials.find(m => lower(m.name) === lower(want))
    || LIB.materials.find(m => lower(m.name).includes(lower(want)) || lower(m.id).includes(lower(want)));
  if (!mat) {
    console.error('no material like', want);
    process.exit(1);
  }
  preset = mat.ptg || '';
}
const PTG = PTG_MAKE({}, () => { });
const meta = preset && PTG.META.find(q => q.id === preset);
fs.mkdirSync(outDir, { recursive: true });
const info = { material: mat && { id: mat.id, name: mat.name, group: mat.group, color: mat.color, metal: mat.metal, rough: mat.rough, coat: mat.coat,
  emit: mat.emit, glow: mat.glow, sss: mat.sss, trans: mat.trans, pattern: mat.pattern, scale: mat.scale }, ptg: preset || null, res: N };

function png(file, w, h, ch, data) {   // data: Uint8Array w*h*ch
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const raw = Buffer.alloc((w * ch + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * ch + 1)] = 0; Buffer.from(data.buffer, data.byteOffset + y * w * ch, w * ch).copy(raw, y * (w * ch + 1) + 1); }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = ch === 1 ? 0 : 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const u8 = v => Math.max(0, Math.min(255, Math.round(v * 255)));

if (!meta) {
  // no texture for this material: flat maps in its colour and roughness, so a part still gets the right look
  const c = hex(mat.color), C = new Uint8Array(N * N * 3), G = new Uint8Array(N * N), R = new Uint8Array(N * N), NR = new Uint8Array(N * N * 3), A = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { C.set(c.map(u8), i * 3); G[i] = 128; R[i] = u8(mat.rough); NR.set([128, 128, 255], i * 3); A[i] = 255; }
  png(path.join(outDir, 'color.png'), N, N, 3, C); png(path.join(outDir, 'height.png'), N, N, 1, G); png(path.join(outDir, 'rough.png'), N, N, 1, R);
  png(path.join(outDir, 'normal.png'), N, N, 3, NR); png(path.join(outDir, 'ao.png'), N, N, 1, A);
  Object.assign(info, { flat: true, tile_m: 1, depth: 0 });
  fs.writeFileSync(path.join(outDir, 'maps.json'), JSON.stringify(info, null, 1));
  console.log(JSON.stringify({ out: outDir, material: mat.id, ptg: null, flat: true }));
  process.exit(0);
}
const P = Object.assign({}, PTG.defaults(preset), (mat && mat.ptgP) || {});
const port = {}, out = [];
PTG_MAKE(port, m => out.push(m));
const call = msg => { out.length = 0; port.onmessage({ data: msg }); const r = out.pop(); if (!r || r.error) throw new Error(r ? r.error : 'no answer'); return r; };
const t0 = Date.now();
const g = call({ type: 'gen', preset, P, seed, N, y0: 0, y1: N });
const h = Float32Array.from(g.h);
let lo = 1e9, hi = -1e9;
for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
const k = hi > lo ? Math.min(1 / (hi - lo), 8) : 1;   // as the Material Manager: stretch heights, at most 8x (polished stone stays flat)
for (let i = 0; i < h.length; i++) h[i] = (h[i] - lo) * k;
const post = call({ type: 'post', h, N, D: 0.05, nup: false });
// colour: the material's tint pulls the texture's overall colour toward the material's own
const alb = g.alb, tint = (mat && mat.ptgTint) || 0;
let mean = [0, 0, 0];
for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) mean[c] += alb[i * 3 + c] / (N * N);
const target = mat ? hex(mat.color) : mean, C = new Uint8Array(N * N * 3);
for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) {
  const v = alb[i * 3 + c];
  C[i * 3 + c] = u8(v * (1 - tint) + v * (target[c] / Math.max(mean[c], 1e-3)) * tint);
}
const G = new Uint8Array(N * N), R = new Uint8Array(N * N), A = new Uint8Array(N * N), NR = new Uint8Array(N * N * 3);
for (let i = 0; i < N * N; i++) {
  G[i] = u8(h[i]);
  R[i] = u8(g.r[i]);
  A[i] = u8(1 - post.occ[i]);                       // occ is how much is hidden; ao.png is how much light gets in
  for (let c = 0; c < 3; c++) NR[i * 3 + c] = post.nrm[i * 4 + c];   // already RGBA bytes
}
png(path.join(outDir, 'color.png'), N, N, 3, C);
png(path.join(outDir, 'height.png'), N, N, 1, G);
png(path.join(outDir, 'rough.png'), N, N, 1, R);
png(path.join(outDir, 'normal.png'), N, N, 3, NR);
png(path.join(outDir, 'ao.png'), N, N, 1, A);
const look = meta.look || {};
Object.assign(info, { name: meta.name, tile_m: look.tile || 1, depth: look.depth || 0.03, metal: mat && mat.ptgMetal >= 0 ? mat.ptgMetal : mat ? mat.metal : 0,
  iso: !!(mat && mat.ptgIso), settings: P, ms: Date.now() - t0 });
fs.writeFileSync(path.join(outDir, 'maps.json'), JSON.stringify(info, null, 1));
console.log(JSON.stringify({ out: outDir, material: mat && mat.id, ptg: preset, tile_m: info.tile_m, ms: info.ms }));
