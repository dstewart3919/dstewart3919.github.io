/* A cabin from the user's VIG system (github.com/dstewart3919/vig-system), built inside a vehicle's own space.
     NODE_PATH=... node src/vig/gen.cjs <out dir> [id ...]        settings: src/vig/cabins.json
   Runs the app's own code in a headless browser with the design in "design" (its cabin volume is in metres, floor at 0, measured
   from the vehicle), saves its GLB, a picture, and notes. Needs the repo beside this one (or VIG=...), playwright, and three 0.160 (THREE_DIR). */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const UP = path.join(__dirname, '..', '..', '..'), R = [process.env.VIG, path.join(UP, 'vig-system'), path.join(UP, 'dstewart3919/vig-system')].find(d => d && fs.existsSync(d)), T = (process.env.THREE_DIR || '/tmp/f/three/node_modules') + '/three';
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.css': 'text/css' };
/* fewer triangles in every piece, never moving a surface by more than err metres; the shorter index lists go back into the same file */
async function thin(b, err) {
  const { MeshoptSimplifier: S } = await import(path.join(__dirname, '..', 'reduce', 'vendor', 'meshopt_simplifier.mjs')); await S.ready; const n = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + n)), B = b.subarray(28 + n); let t0 = 0, t1 = 0;
  const at = (i, T, k) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(B.buffer.slice(B.byteOffset + o, B.byteOffset + o + a.count * k * T.BYTES_PER_ELEMENT)); };
  for (const m of J.meshes) for (const p of m.primitives) {
    const A = J.accessors[p.indices], T = A.componentType === 5125 ? Uint32Array : Uint16Array, I = Uint32Array.from(at(p.indices, T, 1)), P = at(p.attributes.POSITION, Float32Array, 3), N = at(p.attributes.NORMAL, Float32Array, 3), k = S.getScale(P, 3); t0 += I.length / 3;
    const [R] = I.length > 90 ? S.simplifyWithAttributes(I, P, 3, N, 3, [.12, .12, .12], null, Math.floor(I.length * .3 / 3) * 3, err / k, []) : [I]; t1 += R.length / 3; const v = J.bufferViews[A.bufferView]; Buffer.from(T.from(R).buffer).copy(B, (v.byteOffset || 0) + (A.byteOffset || 0)); A.count = R.length; delete A.min; delete A.max;
  }
  let j = Buffer.from(JSON.stringify(J)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]); const h = Buffer.from(b.subarray(0, 20)); h.writeUInt32LE(28 + j.length + B.length, 8); h.writeUInt32LE(j.length, 12); const c = Buffer.from(b.subarray(20 + n, 28 + n)); return [Buffer.concat([h, j, c, B]), t0, t1];
}
(async () => {
  const [out, ...ids] = process.argv.slice(2), C = JSON.parse(fs.readFileSync(path.join(__dirname, 'cabins.json'), 'utf8')); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--use-angle=swiftshader'] }), p = await b.newPage({ viewport: { width: 1100, height: 760 } }); p.on('pageerror', e => console.log('page:', e.message));
  await p.route('**/*', r => { const u = new URL(r.request().url()), m = r.request().url().match(/three@[\d.]+\/(.*?)(\?|$)/); const f = m ? path.join(T, m[1]) : u.host === 'vig.local' ? path.join(R, decodeURIComponent(u.pathname) === '/' ? 'index.html' : decodeURIComponent(u.pathname)) : null; f && fs.existsSync(f) && !fs.statSync(f).isDirectory() ? r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' }) : r.abort(); });
  await p.goto('http://vig.local/'); await p.waitForFunction(() => window.cabin && window.cabin.kit, null, { timeout: 90000 });
  for (const id of ids.length ? ids : Object.keys(C)) {
    const o = await p.evaluate(async d => { const c = window.cabin; c.D = { mats: {}, scene: null, ...d }; await new Promise(r => setTimeout(r, 9000)); const { tile, tileReady } = await import('/js/materials.js'); await Promise.all(Object.values(c.slots).map(s => (tile(s.id), tileReady(s.id)))); await new Promise(r => setTimeout(r, 4000)); c.S.on = true; c.S.power = 1; c.S.speed = d.speed || 0; c.disp.refresh(); for (const e of c.disp.list) { c.disp.draw(e, c.S); c.disp.big.drawImage(e.c, e.x, e.y); } c.st.shot = c.disp.tex; const lit = c.disp.tex.image.toDataURL('image/png').split(',')[1]; const { glb } = await import('/js/export.js'), g = await glb(c.st, c.slots, 'cabin'), a = new Uint8Array(await g.blob.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return { lit, glb: btoa(s), parts: g.parts, clips: g.clips, notes: c.kit.notes, count: c.kit.count, eyes: c.kit.eyes.map(e => ({ name: e.name, p: e.p })), slots: c.slots }; }, C[id].design);
    const [raw, a0, a1] = await thin(Buffer.from(o.glb, 'base64'), C[id].error ?? .0008); console.log(id, 'triangles', a0, '->', a1); fs.writeFileSync(path.join(out, id + '.glb'), raw); fs.writeFileSync(path.join(out, id + '-screens.png'), Buffer.from(o.lit, 'base64')); delete o.glb; delete o.lit; fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify(o, null, 1)); await p.screenshot({ path: path.join(out, id + '.png') }); console.log(id, (fs.statSync(path.join(out, id + '.glb')).size / 1e6).toFixed(1), 'MB', o.parts, 'parts', o.clips, 'clips', JSON.stringify(o.notes));
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
