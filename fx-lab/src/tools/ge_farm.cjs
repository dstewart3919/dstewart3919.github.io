// Render farm for the Predator Engine: draws a list of bookmarked views headless, several frames from each, repeatably (fixed clock, time step and seed),
// and writes one picture per frame, one sidecar (.json) per view and a manifest. Compare two runs with tools/ge_farm_diff.py.
//   node tools/ge_farm.cjs [--out DIR] [--views a,b,c | --file views.json | --survey 100] [--frames 2] [--every 6] [--warm 10] [--thumb 480] [--set '{"key":value}'] [--url URL]
// Start `python3 -m http.server 8771` in the build folder first. Default views: the engine's standard set (GE_BM_STD). Default out: /tmp/ge_farm.
// The scene is pinned the same way as tools/ge_test.cjs (tier Medium, skybox, no TAA, uncompressed textures) unless --set changes it.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const A = process.argv.slice(2), arg = (n, d) => { const i = A.indexOf(n); return i >= 0 && i + 1 < A.length ? A[i + 1] : d; }, has = n => A.includes(n);
const URL = arg('--url', 'http://127.0.0.1:8771/split/index.html#game_engine'), OUT = arg('--out', '/tmp/ge_farm');
const BASE = Object.assign({ tier: 'Medium', autoOrbit: 0, sky: 'Skybox (procedural, fast)', taa: false, texCompress: false }, JSON.parse(arg('--set', '{}')));
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
/* The standard list in batches, a fresh browser each: one browser over all 33 views ran the 8 GB machine out of memory after 24 (v188, v189). `--batch 0` = one run. */
const STD = ['overview', 'mid', 'shore', 'shore low sun', 'sea', 'sea fft', 'underwater', 'sea above', 'waterline', 'waterfall', 'forest', 'grass', 'flowers', 'road', 'peak', 'lake', 'top down', 'player third', 'player first', 'player road', 'fly', 'effect object', 'sunset', 'night', 'night flashlight', 'storm', 'snow', 'sandstorm', 'planet', 'map materials', 'map water', 'map plants', 'map shadows'];
const BATCH = +arg('--batch', 11);
if (BATCH > 0 && !arg('--views') && !arg('--file') && !arg('--survey')) {
  let all = null, bad = 0;
  for (let k = 0; k < STD.length; k += BATCH) {
    const mf = path.join(OUT, 'manifest.json');
    if (fs.existsSync(mf)) fs.unlinkSync(mf);
    const r = require('child_process').spawnSync(process.execPath, [__filename, ...process.argv.slice(2), '--views', STD.slice(k, k + BATCH).join(','), ...(k ? ['--keep'] : [])], { stdio: 'inherit' });
    if (r.status || !fs.existsSync(mf)) { bad++; console.log('BATCH FAILED from view ' + STD[k]); continue; }
    const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
    if (!all) all = m;
    else { all.views.push(...m.views); all.errors.push(...m.errors); all.seconds += m.seconds; all.finished = m.finished; }
  }
  if (all) fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(all, null, 1));
  console.log(`all batches: ${all ? all.views.length : 0} of ${STD.length} views, ${bad} batches failed; errors: ${all && all.errors.length ? all.errors.join(' | ') : 'none'}`);
  process.exit(bad ? 1 : 0);
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); if (!has('--keep')) for (const f of fs.readdirSync(OUT)) if (/\.(png|jpg|json)$/.test(f)) fs.unlinkSync(path.join(OUT, f));
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +arg('--w', 430), height: +arg('--h', 860) } }); const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  const t0 = Date.now(); await p.goto(URL, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(([o, w]) => { GE.debug(true); applyPreset(o); GameEngine.waterFixed(w); }, [BASE, +arg('--water', 600)]);
  const first = await p.evaluate(() => GE.ready(300000)); console.log('world ready in', Date.now() - t0, 'ms', first.ready ? '' : 'STILL WAITING: ' + first.waiting.join(', '));
  const manifest = { url: URL, base: BASE, started: new Date().toISOString(), size: null, views: [], errors };
  await p.exposeFunction('__farmRow', row => {
    const s = slug(row.name), files = [];
    row.frames.forEach((f, k) => { const m = /^data:image\/(png|jpeg);base64,(.*)$/.exec(f.url || ''); if (!m) return; const fn = `${s}_${k}.${m[1] === 'png' ? 'png' : 'jpg'}`; fs.writeFileSync(path.join(OUT, fn), Buffer.from(m[2], 'base64')); files.push(fn); });
    const side = { name: row.name, ready: row.ready, waiting: row.waiting, bookmark: row.bookmark, meta: row.meta, frames: row.frames.map((f, k) => ({ file: files[k] || null, frame: f.frame, hash: f.hash })) };
    fs.writeFileSync(path.join(OUT, s + '.json'), JSON.stringify(side, null, 1)); manifest.views.push({ name: row.name, file: s + '.json', hashes: side.frames.map(f => f.hash), ready: row.ready }); manifest.size = row.meta && row.meta.size;
    console.log(`${String(manifest.views.length).padStart(3)} ${row.name.padEnd(18)} ${side.frames.map(f => f.hash).join(' ')}${row.ready ? '' : '  NOT READY: ' + row.waiting.join(', ')}  ${row.meta ? row.meta.calls + ' calls, ' + row.meta.tris + ' tris' : ''}`);
  });
  const views = arg('--views') ? arg('--views').split(',') : arg('--file') ? JSON.parse(fs.readFileSync(arg('--file'), 'utf8')) : null, survey = +arg('--survey', 0);
  const res = await p.evaluate(async o => {
    const views = o.survey ? GE.survey(o.survey, o.seed) : o.views || GE_BM_STD;
    const r = await GE.shots({ views, frames: o.frames, every: o.every, warm: o.warm, thumb: o.thumb || undefined, base: o.base, water: o.water, each: row => window.__farmRow(row) });
    return r.error ? r : { n: r.length };
  }, { views, survey, seed: +arg('--seed', 1), frames: +arg('--frames', 2), every: +arg('--every', 6), warm: +arg('--warm', 10), thumb: +arg('--thumb', 0), water: +arg('--water', 600), base: BASE });
  if (res.error) { console.log('FAILED:', res.error); errors.push(res.error); }
  manifest.finished = new Date().toISOString(); manifest.seconds = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
  console.log(`${manifest.views.length} views in ${manifest.seconds} s -> ${OUT}; errors: ${errors.length ? errors.join(' | ') : 'none'}`); await b.close();
})();
