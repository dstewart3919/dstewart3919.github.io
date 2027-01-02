/* Pictures and numbers for the model library (lab-nav.js): one small picture a model, laid out on sheets in shelf order.
     NODE_PATH=<playwright> node src/nav/thumbs.cjs shoot <work dir> [ids] [--stride k/n]     one PNG and one JSON a model
     python3 src/nav/sheets.py <work dir>                                                     -> thumbs/<n>.webp, thumbs.json
   After new or changed models: shoot those ids into the same work dir (or a fresh one: sheets.py keeps the old pictures), then sheets.py. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [, , , out, want = ''] = process.argv, av = process.argv, si = av.indexOf('--stride'), [sk, sn] = (si < 0 ? '0/1' : av[si + 1]).split('/').map(Number), repo = path.join(__dirname, '..', '..'); fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => { const f = path.join(repo, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
const W = 720, H = 540;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--use-angle=swiftshader', '--disable-gpu-watchdog'] }); let p;
  const open = async () => {
    if (p) await p.close(); p = await b.newPage({ viewport: { width: 800, height: 800 }, reducedMotion: 'reduce' });
    await p.addInitScript(() => { window.__raf = null; window.requestAnimationFrame = f => { window.__raf = f; return 1; }; });
    await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => window.LabHost && LabHost.S.model, null, { timeout: 60000, polling: 200 });
    await p.addStyleTag({ content: 'canvas{transition:none!important;opacity:1!important}' });
    await p.evaluate(([W, H]) => { LabHost.canvas.style.cssText += `;width:${W}px!important;height:${H}px!important;min-width:0;min-height:0;max-width:none;max-height:none;position:fixed;inset:auto;left:0;top:0`; window.__now = 1000; window.__step = dt => { window.__now += dt; const f = window.__raf; window.__raf = null; f(window.__now); }; const S = LabHost.S; S.rocks = false; S.spin = false; }, [W, H]);
  };
  await open(); let list = await p.evaluate(() => LabHost.MODELS.map((m, i) => [i, m.id])); if (want && !want.startsWith('--')) { const s = new Set(want.split(',')); list = list.filter(m => s.has(m[1])); }
  list = list.filter((_, i) => i % sn === sk); let n = 0;
  for (const [i, id] of list) {
    if (n && n % 12 === 0) await open(); n++;
    try {
      const r = await p.evaluate(async ([i, W, H]) => {
        const L = LabHost, S = L.S; await L.showModel(i); await new Promise(r => setTimeout(r, 600)); L.setEnv('studio'); S.anim.playing = false; S.hideGround = true; const m = S.model, c = S.cam, half = [0, 1, 2].map(k => (m.max[k] - m.min[k]) / 2);
        // long things (guns, blades lying down) from the side, everything else three-quarter; flat things from higher up
        const flat = half[1] < 0.42 * Math.max(half[0], half[2]), thin = Math.min(half[0], half[2]) < 0.34 * Math.max(half[0], half[2]), gun = thin && half[2] > half[0] && half[1] < half[2] && half[0] < 0.6 * half[1] + 0.02 * half[2];
        c.yaw = gun ? 1.32 : thin && half[0] > half[2] ? 0.3 : 0.72; c.pitch = gun ? 0.08 : flat ? 0.5 : half[1] > 1.2 * Math.max(half[0], half[2]) ? 0.1 : 0.24; c.vyaw = 0; c.target = m.center.slice(); c.dist = L.fitDist(m.radius);
        window.__step(16); window.__step(16);
        for (let k = 0; k < 5; k++) {                                              // fit the box of the model into the picture
          const X = [], Y = []; for (let a = 0; a < 8; a++) { const q = L.project([0, 1, 2].map(j => m.center[j] + ((a >> j & 1) ? 1 : -1) * half[j])); if (q) { X.push(q[0]); Y.push(q[1]); } }
          const w = Math.max(...X) - Math.min(...X), h = Math.max(...Y) - Math.min(...Y); const f = gun ? 0.94 : Math.abs(c.yaw - 0.72) < 0.01 && half[1] < 1.2 * Math.max(half[0], half[2]) ? 1.1 : 0.92; c.dist *= Math.max(w / (W * f), h / (H * f)); c.vyaw = 0; window.__step(1);
        }
        window.__step(1); return { png: L.canvas.toDataURL('image/png'), tris: Math.round(m.tris), clips: m.anims.map(a => a.name).filter(a => !/^display$/i.test(a)) };
      }, [i, W, H]);
      fs.writeFileSync(path.join(out, id + '.png'), Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify(r)); console.log(i + 1, id);
    } catch (e) { console.log(i + 1, id, 'FAILED', String(e).slice(0, 160)); await open(); }
  }
  await b.close(); srv.close();
})();
