/* Contact sheets of the Lab's models without playing the app: 20 angles per model, headless.
     NODE_PATH=<playwright> node src/review/shoot.cjs <out dir> [ids | from-to | all] [--stride k/n] [--w 320 --h 240] [--repo dir] [--clips] [--env night (sheet <id>_night.jpg)] [--over dir (files there win over the repo's)]
   The page's animation loop is held (requestAnimationFrame is captured) and only the wanted frames are drawn.
   Writes <out>/<id>.jpg (5 x 4: eye-level ring of 8, raised ring of 4, top, 3 from below, 4 close-ups) and
   <out>/<id>.json (triangles, bones, clips, size, errors). --clips: a second sheet <id>_clips.jpg, 5 frames per clip, up to 4 clips.
   --anim: ONLY the clips, all of them (or --only "Fire,Reload"): <id>_anim.jpg, one row per clip, --frames 8 even steps (--from/--to seconds for a close look at one moment),
   camera --yaw 0.7 --pitch 0.15 --zoom 1 (2 = closer) --at x,y,z (model metres; default the centre). The camera stands still, so travel shows. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; };
const out = av[0], want = av[1] && !av[1].startsWith('--') ? av[1] : 'all', W = +opt('w', 320), H = +opt('h', 240), repo = path.resolve(opt('repo', path.join(__dirname, '..', '..')));
if (!want.trim()) { console.error('no ids given'); process.exit(2); }
const [sk, sn] = opt('stride', '0/1').split('/').map(Number), clips = av.includes('--clips'), env = opt('env', 'studio'), anim = av.includes('--anim'), AO = { only: opt('only', ''), frames: +opt('frames', 8), from: +opt('from', 0), to: +opt('to', 0), yaw: +opt('yaw', 0.7), pitch: +opt('pitch', 0.15), zoom: +opt('zoom', 1), at: opt('at', '') }, over = opt('over', '') && path.resolve(opt('over', ''));
fs.mkdirSync(out, { recursive: true });
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(repo, u); if (over && fs.existsSync(path.join(over, u)) && u !== '/') f = path.join(over, u);
  if (!(f.startsWith(repo) || (over && f.startsWith(over))) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
const PI = Math.PI, SHOTS = [];
for (let i = 0; i < 8; i++) SHOTS.push({ y: i * PI / 4, p: 0.08, n: ['front', 'front-left', 'left', 'rear-left', 'rear', 'rear-right', 'right', 'front-right'][i] });
for (let i = 0; i < 4; i++) SHOTS.push({ y: PI / 4 + i * PI / 2, p: 0.6, n: 'high ' + (45 + i * 90) });
SHOTS.push({ y: 0, p: 1.5, n: 'top' }, { y: 0.6, p: -0.5, n: 'below front', g: 1 }, { y: 3.7, p: -0.5, n: 'below rear', g: 1 }, { y: 0, p: -1.45, n: 'underside', g: 1 });
SHOTS.push({ y: 0.5, p: 0.12, n: 'close front', d: 0.42, t: [0, 0.15, 0.55] }, { y: 1.35, p: 0.1, n: 'close side', d: 0.42, t: [0, 0, 0] }, { y: 2.6, p: 0.2, n: 'close rear', d: 0.42, t: [0, 0.1, -0.55] }, { y: 0.7, p: 0.75, n: 'close top', d: 0.42, t: [0, 0.6, 0] });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--use-angle=swiftshader', '--disable-gpu-watchdog'] });
  let p, errs = [];
  const open = async () => {
    if (p) await p.close(); p = await b.newPage({ viewport: { width: 640, height: 800 }, reducedMotion: 'reduce' });
    p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
    await p.addInitScript(() => { window.__raf = null; window.requestAnimationFrame = f => { window.__raf = f; return 1; }; });
    await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => window.LabHost && window.LabHost.S.model, null, { timeout: 60000, polling: 200 });
    await p.addStyleTag({ content: `canvas{transition:none!important;opacity:1!important}` });
    await p.evaluate(([W, H]) => { const c = LabHost.canvas; c.style.cssText += `;width:${W}px!important;height:${H}px!important;min-width:0;min-height:0;max-width:none;max-height:none;position:fixed;inset:auto;left:0;top:0`; window.__now = 1000; window.__step = dt => { window.__now += dt; const f = window.__raf; window.__raf = null; f(window.__now); }; const S = LabHost.S; S.rocks = false; S.spin = false; }, [W, H]);
  };
  await open();
  const all = await p.evaluate(() => LabHost.MODELS.map((m, i) => [i, m.id, m.name]));
  let list = all; if (/^\d+-\d+$/.test(want)) { const [a, z] = want.split('-').map(Number); list = all.slice(a - 1, z); } else if (want !== 'all') { const s = new Set(want.split(',')); list = all.filter(m => s.has(m[1])); }
  list = list.filter((_, i) => i % sn === sk); let done = 0;
  for (const [i, id, name] of list) {
    if (done && done % 12 === 0) await open();
    errs = []; const t0 = Date.now();
    try {
      const r = await p.evaluate(async ([i, SHOTS, W, H, clips, name, env, anim, AO]) => {
        const L = LabHost, S = L.S; await L.showModel(i); const e = L.MODELS[i]; if (!S.model || !S.model.entry || S.model.entry.id !== e.id) throw new Error('did not load');
        await new Promise(r => setTimeout(r, 700)); L.setEnv(env); S.anim.playing = false; const m = S.model, c = S.cam, R = m.radius, half = [0, 1, 2].map(k => (m.max[k] - m.min[k]) / 2);
        const mk = rows => { const k = document.createElement('canvas'); k.width = W * 5; k.height = H * rows; const g = k.getContext('2d'); g.font = '12px sans-serif'; return [k, g]; };
        const put = (g, j, label) => { const x = j % 5 * W, y = Math.floor(j / 5) * H; g.drawImage(L.canvas, x, y, W, H); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, y, 8 + label.length * 7, 17); g.fillStyle = '#ff0'; g.fillText(label, x + 4, y + 13); };
        if (anim) {
          const want = AO.only ? AO.only.split(',').map(x => x.trim()) : null, A = m.anims.filter(a => want ? want.includes(a.name) : !/^display$/i.test(a.name)), n = AO.frames, k = document.createElement('canvas'); k.width = W * n; k.height = H * Math.max(1, A.length); const g = k.getContext('2d'); g.font = '12px sans-serif'; const D = L.fitDist(R) * 1.1 / AO.zoom, at = AO.at ? AO.at.split(',').map(Number) : m.center.slice(); window.__step(16);
          A.forEach((a, r) => { const ci = m.anims.indexOf(a), z = AO.to || a.dur; L.playClip(ci, { restart: true }); S.anim.fade = 1; S.anim.prev = -1; for (let f = 0; f < n; f++) { S.anim.playing = false; S.anim.t = AO.from + (z - AO.from) * (AO.to ? f / Math.max(1, n - 1) : f / n); S.scroll = a.speed * S.anim.t; c.yaw = AO.yaw; c.pitch = AO.pitch; c.dist = D; c.vyaw = 0; c.target = at.slice(); window.__step(1); g.drawImage(L.canvas, f * W, r * H, W, H); g.fillStyle = 'rgba(0,0,0,.6)'; const s = a.name + ' ' + S.anim.t.toFixed(2); g.fillRect(f * W, r * H, 8 + s.length * 7, 17); g.fillStyle = '#ff0'; g.fillText(s, f * W + 4, r * H + 13); } });
          return { id: e.id, n: i + 1, name, tris: Math.round(m.tris), clips: m.anims.map(a => a.name), animSheet: k.toDataURL('image/jpeg', 0.85) };
        }
        const base = L.fitDist(R) * (half[1] > 1.2 * Math.max(half[0], half[2]) ? 1.08 : 0.86), [K, g] = mk(4); window.__step(16); window.__step(16);
        SHOTS.forEach((s, j) => { c.yaw = s.y; c.pitch = s.p; c.dist = base * (s.d || 1); c.vyaw = 0; const t = s.t || [0, 0, 0]; c.target = [0, 1, 2].map(k => m.center[k] + t[k] * half[k]); S.hideGround = !!s.g; window.__step(1); put(g, j, (j + 1) + ' ' + s.n); });
        S.hideGround = false; const res = { id: e.id, n: i + 1, name, tris: Math.round(m.tris), bones: m.skins.length ? m.skins[0].joints.length : 0, clips: m.anims.map(a => a.name), size: half.map(h => +(h * 2).toFixed(2)), sheet: K.toDataURL('image/jpeg', 0.86) };
        if (clips) { const [Q, q] = mk(4); m.anims.slice(0, 20).filter(a => !/display/i.test(a.name)).slice(0, 4).forEach((a, r) => { const ci = m.anims.indexOf(a); L.playClip(ci, { restart: true }); S.anim.fade = 1; S.anim.prev = -1; S.anim.playing = false; for (let f = 0; f < 5; f++) { S.anim.t = a.dur * (f + 0.5) / 5; c.yaw = 0.7; c.pitch = 0.15; c.dist = base * 1.15; c.target = m.center.slice(); window.__step(1); put(q, r * 5 + f, a.name + ' ' + S.anim.t.toFixed(1) + 's'); } }); res.clipSheet = Q.toDataURL('image/jpeg', 0.84); }
        return res;
      }, [i, SHOTS, W, H, clips, name, env, anim, AO]);
      const save = (k, f) => { if (r[k]) { fs.writeFileSync(path.join(out, f), Buffer.from(r[k].split(',')[1], 'base64')); delete r[k]; } }; save('sheet', id + (env === 'studio' ? '' : '_' + env) + '.jpg'); save('clipSheet', id + '_clips.jpg'); save('animSheet', id + '_anim.jpg');
      r.errors = errs; if (!anim) fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify(r)); console.log(i + 1, id, r.tris, Date.now() - t0 + 'ms', errs.length ? errs[0] : '');
    } catch (e) { console.log(i + 1, id, 'FAILED', String(e).slice(0, 200)); await open(); }
    done++;
  }
  await b.close(); srv.close();
})();
