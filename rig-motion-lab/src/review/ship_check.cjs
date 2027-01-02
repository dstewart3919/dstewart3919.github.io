/* Do the aircraft and spaceships keep the rules of SHIP-RULES.md? Measures every model on the Aircraft and Spaceships shelves of library.js.
     NODE_PATH=<playwright> node src/review/ship_check.cjs [ids | all] [--json out.json] [--over dir]
   A row a model; a rule that is broken is named. Exit code 1 when an id that was asked for by name breaks a MUST rule. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const av = process.argv.slice(2), opt = k => { const i = av.indexOf('--' + k); return i < 0 ? '' : av[i + 1]; }, want = av[0] && !av[0].startsWith('--') ? av[0] : 'all', repo = path.join(__dirname, '..', '..'), over = opt('over');
global.window = {}; require(path.join(repo, 'library.js')); const LIB = window.LAB_LIBRARY, shelf = {}; for (const [g, , sh] of LIB.groups) if (g === 'aircraft' || g === 'space') for (const [s, v] of Object.entries(sh)) for (const k of v.split(' ')) shelf[k] = [g, s];
const NOFLAME = /apache|v040_|v042_|v033_|v034_/;                                     // propellers, rotors, airliner-type fans: nothing burns behind them
const fx = JSON.parse(fs.readFileSync(path.join(repo, 'fx.json'))), of = id => shelf[id] || shelf[id.split('_')[0]];
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(repo, u); if (over && fs.existsSync(path.join(over, u)) && u !== '/') f = path.join(over, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--use-angle=swiftshader', '--disable-gpu-watchdog'] }); let p;
  const open = async () => { if (p) await p.close(); p = await b.newPage({ viewport: { width: 200, height: 200 }, reducedMotion: 'reduce' }); await p.addInitScript(() => { window.requestAnimationFrame = () => 1; }); await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => window.LabHost && LabHost.S.model, null, { timeout: 60000, polling: 200 }); };
  await open(); const all = await p.evaluate(() => LabHost.MODELS.map((m, i) => [i, m.id])); const list = all.filter(([, id]) => of(id) && (want === 'all' || want.split(',').includes(id))); const out = []; let n = 0, bad = 0;
  for (const [i, id] of list) {
    if (n && n % 14 === 0) await open(); n++;
    const r = await p.evaluate(async i => {
      const L = LabHost, S = L.S; await L.showModel(i); await new Promise(r => setTimeout(r, 300)); const m = S.model, a = m.anims.find(a => /^idle$/i.test(a.name)), o = { tris: Math.round(m.tris), clips: m.anims.map(a => a.name), bones: m.nodes.map(n => n.name).filter(Boolean) };
      const mats = new Set(); for (const ms of m.meshes) for (const q of ms) mats.add(q.mat); const M = [...mats]; o.glass = M.some(x => x.glass); o.clear = M.some(x => x.glass && x.glass.solid < .5); o.light = M.some(x => x.tEmis || (x.emissive || []).some(v => v > .02)); o.lod = !!(m.lods || []).some(Boolean); o.maps = M.some(x => x.tNormal || x.tMR);
      if (a) { // what turns, grows or slides in Idle, in the bones' own frames
        const J = m.nodes, first = L.copyPose ? null : null; const P = { t: new Float32Array(J.length * 3), r: new Float32Array(J.length * 4), s: new Float32Array(J.length * 3) }; let A = null; const mx = J.map(() => [0, 0, 0]);
        for (let k = 0; k <= 32; k++) { L.sampleClip(m, a, a.dur * k / 32 * .999, P); if (!A) { A = { t: P.t.slice(), r: P.r.slice(), s: P.s.slice() }; continue; }
          for (let j = 0; j < J.length; j++) { let d = 0; for (let c = 0; c < 4; c++) d += P.r[j * 4 + c] * A.r[j * 4 + c]; mx[j][0] = Math.max(mx[j][0], 2 * Math.acos(Math.min(1, Math.abs(d))) * 57.3); mx[j][1] = Math.max(mx[j][1], Math.hypot(P.t[j * 3] - A.t[j * 3], P.t[j * 3 + 1] - A.t[j * 3 + 1], P.t[j * 3 + 2] - A.t[j * 3 + 2])); mx[j][2] = Math.max(mx[j][2], Math.abs(P.s[j * 3] - A.s[j * 3]) + Math.abs(P.s[j * 3 + 1] - A.s[j * 3 + 1]) + Math.abs(P.s[j * 3 + 2] - A.s[j * 3 + 2])); } }
        o.idle = J.map((q, j) => [q.name, ...mx[j]]).filter(q => q[1] > .05 || q[2] > 1e-3 || q[3] > .002); o.size = 2 * m.radius; const g = a.extras && a.extras.glow || a.glow; if (Array.isArray(g)) { const v = g.map(x => x[1]); o.glow = Math.max(...v) - Math.min(...v); } }
      o.fx = L.MODELS[i].fx || null; return o;
    }, i);
    const ALIVE = /young|jaw|leg|feeler|thumb|pincer|claw|sail|rib|tentacle|plate|feather|nose/i, MACH = { test: (n, d) => d > 120 || (!ALIVE.test(n) && (d > 25 || /fan|wheel|rotor|prop|radar|turret|spin(?!e)|dish|flash|craft|shuttle|\.gun/i.test(n))) }, w = [], flex = (r.idle || []).filter(q => !/^(root|body|hull|ship)$/i.test(q[0]) && !MACH.test(q[0], q[1])), whole = (r.idle || []).filter(q => /^(root|body|hull|ship)$/i.test(q[0]));
    if (flex.length) w.push('IDLE FLEXES ' + flex.sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => q[0] + ' ' + (q[1] > .05 ? q[1].toFixed(1) + '°' : q[3] > .002 ? 'size' : 'slides')).join(', '));
    if (whole.some(q => q[1] > 1.2 || q[2] > .02 * r.size || q[3] > .002)) w.push('IDLE SWAYS ' + whole.map(q => q[1].toFixed(1) + '° ' + (100 * q[2] / r.size).toFixed(1) + '%').join(' / ')); if (r.glow > .12) w.push('LIGHTS BREATHE');
    if (!r.bones.some(x => /gear|skid|leg/i.test(x)) || !r.clips.some(c => /landing gear|take ?off|land/i.test(c))) w.push('no landing gear'); else if (!r.clips.some(c => /landing gear/i.test(c))) w.push('no Landing Gear clip');
    if (!NOFLAME.test(id) && !(r.fx || fx[id] || []).some(q => q.type === 'thruster')) w.push('no engine particles'); if (!r.glass) w.push('no glass'); else if (!r.clear) w.push('dark glass'); if (of(id)[0] === 'space' && !r.light) w.push('NO LIGHTS'); if (!r.maps) w.push('no maps'); if (r.tris > 1e5) w.push('over 100k');
    out.push({ id, shelf: of(id).join(' / '), ...r, broken: w }); if (w.some(x => /^[A-Z]{2}/.test(x))) bad++; console.log(id.padEnd(40), w.join('; ') || 'ok');
  }
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out)); const c = {}; for (const o of out) for (const q of o.broken) { const k = q.split(' ').slice(0, 2).join(' '); c[k] = (c[k] || 0) + 1; } console.log(out.length, 'checked', JSON.stringify(c)); await b.close(); srv.close(); if (want !== 'all' && bad) process.exitCode = 1;
})();
