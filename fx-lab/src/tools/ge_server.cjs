// Game Engine test server: serves the build folder and keeps ONE headless page open, so a test does not pay a full page load each time.
//   node tools/ge_server.cjs            (started by `python3 tools/ge.py start`; listens on 8771 for files, 8790 for commands)
// Commands (POST JSON to http://127.0.0.1:8790/):
//   {op:'reload'}                                   reload the page (after a build) and wait until the engine is ready
//   {op:'run', set:{...}, js:'...', wait:ms, shot:'name', clip:[x,y,w,h]}
//                                                   apply settings, run js, wait, return the read-out (and save /tmp/ge_<shot>.png)
//   {op:'eval', js:'...'}                           return the value of an expression in the page
// Every answer carries the page errors seen since the last answer.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), VW = +(process.env.VW || 430), VH = +(process.env.VH || 860);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.bin': 'application/octet-stream' };
http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(8771, '127.0.0.1');
let page, errs = [];
async function ready() { for (let i = 0; i < 400; i++) { const ok = await page.evaluate(() => { try { const G = GameEngine; return !!(G && G.H && G.veg && G.veg.ch && !G.veg.queue.length && typeof cur !== 'undefined' && cur.hud); } catch (e) { return false; } }).catch(() => false); if (ok) return true; await page.waitForTimeout(1000); } return false; }
async function reload(first) { errs = []; if (first) await page.goto('http://127.0.0.1:8771/index.html#game_engine', { waitUntil: 'load', timeout: 180000 }); else await page.reload({ waitUntil: 'load', timeout: 180000 }); await page.waitForTimeout(1500); return ready(); }   // reload(): a goto to the same URL with only a #hash would not reload
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  page = await b.newPage({ viewport: { width: VW, height: VH } });
  page.on('pageerror', e => errs.push(String(e).slice(0, 400)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  await reload(true);
  http.createServer((q, r) => { let body = ''; q.on('data', d => body += d); q.on('end', async () => {
    let out = {}; try { const c = JSON.parse(body || '{}');
      if (c.op === 'reload') out.ready = await reload();
      else if (c.op === 'goto') { errs = []; await page.goto('http://127.0.0.1:8771/' + c.path + '#game_engine', { waitUntil: 'load', timeout: 180000 }); await page.waitForTimeout(1500); out.ready = await ready(); }   // another build, for before/after
      else if (c.op === 'eval') out.value = await page.evaluate(js => { const v = eval(js); return v; }, c.js);
      else if (c.op === 'run') {
        await page.evaluate(([set, js]) => { if (set) applyPreset({ autoOrbit: 0, camMode: 'Orbit', ...set }); if (js) eval(js); }, [c.set || null, c.js || '']);
        await page.waitForTimeout(c.wait || 6000);
        out.hud = await page.evaluate(() => cur.hud());
        if (c.shot) { const p = `/tmp/ge_${c.shot}.png`; await page.screenshot({ path: p, clip: c.clip ? { x: c.clip[0], y: c.clip[1], width: c.clip[2], height: c.clip[3] } : { x: 0, y: 0, width: VW, height: VH } }); out.shot = p; }
      } } catch (e) { out.error = String(e).slice(0, 400); }
    out.errors = errs; errs = []; r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(out)); }); }).listen(8790, '127.0.0.1');
  console.log('ge_server ready');
})();
