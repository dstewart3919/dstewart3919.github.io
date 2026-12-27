// Fixed regression run for the Game Engine. Same shots every version, so numbers can be compared.
//   node tools/ge_test.cjs [url] [outDir]      (needs playwright and a Chrome; serves nothing itself: start `python3 -m http.server 8771` in the build folder first)
// Writes <outDir>/ge_test.json and one PNG per shot. Frame time comes from a software renderer when run headless: compare versions with it, do not read it as phone speed.
const { chromium } = require('playwright'); const fs = require('fs');
const URL = process.argv[2] || 'http://127.0.0.1:8771/index.html#game_engine', OUT = process.argv[3] || '/tmp/ge_test';
const BASE = { tier: 'Medium', autoOrbit: 0, sky: 'Skybox (procedural, fast)', camMode: 'Orbit', taa: false, texCompress: false };   // tier pinned: the software renderer would otherwise be picked Extra Low; Medium is the engine's old defaults   // TAA and compressed textures are off here: the software renderer decodes compressed textures slowly, which a GPU does not, so the numbers stay comparable across versions
// GE_SET='{"shafts":"Off"}' merges extra settings into every shot (to price one feature); GE_ONLY=player,fly runs just those shots
Object.assign(BASE, JSON.parse(process.env.GE_SET || '{}'));
const SHOTS = [
  { name: 'overview', set: { camDist: 640, pitch: 34 } },
  { name: 'mid', set: { camDist: 230, pitch: 28, tx: 40, tz: -200, orbit: 2.4 } },
  { name: 'shore', set: { camDist: 30, pitch: 14 }, js: "const P=state.game_engine.fx,G=GameEngine,th=1.9,hs=G.S/2;let r=1;for(;r>.2;r-=.004){if(G.hAt(Math.cos(th)*r*hs,Math.sin(th)*r*hs)>0.3)break;}P.tx=Math.cos(th)*r*hs;P.tz=Math.sin(th)*r*hs;P.orbit=Math.atan2(Math.cos(th),Math.sin(th))+1.25;" },
  { name: 'player', set: { camMode: 'Player · third person' } },
  { name: 'fly', set: { camMode: 'Fly (steer, climbs with pitch)' } },
];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +(process.env.VW || 430), height: +(process.env.VH || 860) } }); const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  const t0 = Date.now(); await p.goto(URL, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(2000);
  await p.evaluate(() => { if (typeof GE !== 'undefined' && GE.debug) GE.debug(true); });   // the read-outs this test reads are kept only with the debug switch on
  await p.evaluate(o => applyPreset(o), { ...BASE, ...SHOTS[0].set });
  // wait until the water has settled and the plants have grown
  for (let i = 0; i < 80; i++) { await p.waitForTimeout(3000); if (await p.evaluate(() => /BAKED/.test(cur.hud()) && !GameEngine.veg.queue.length && GameEngine.mac && GameEngine.mac.ok)) break; }
  const res = { url: URL, readyMs: Date.now() - t0, shots: [], errors };
  for (const s of SHOTS.filter(s => !process.env.GE_ONLY || process.env.GE_ONLY.split(",").includes(s.name))) {
    await p.evaluate(([o, js]) => { applyPreset(o); if (js) eval(js); }, [{ ...BASE, ...s.set }, s.js || '']); await p.waitForTimeout(+(process.env.SETTLE || 10000));
    const a = await p.evaluate(() => [GameEngine.frameN, performance.now()]); await p.waitForTimeout(+(process.env.MEASURE || 20000));
    const r = await p.evaluate(() => { const G = GameEngine, h = cur.hud(), n = re => { const m = h.match(re); return m ? +m[1] : null; }; return { f: G.frameN, t: performance.now(), trees: n(/(\d+) trees/), plantCalls: n(/(\d+) draws/), buckets: n(/buckets (\d+)\/256/), gridCalls: n(/(\d+) grid draws/), objectCalls: n(/in (\d+) calls/), budget: G.budget || null }; });
    await p.screenshot({ path: `${OUT}/${s.name}.png`, timeout: 180000 });
    res.shots.push({ name: s.name, msPerFrame: Math.round((r.t - a[1]) / Math.max(1, r.f - a[0])), trees: r.trees, plantCalls: r.plantCalls, buckets: r.buckets, gridCalls: r.gridCalls, objectCalls: r.objectCalls, budget: r.budget });
    console.log(JSON.stringify(res.shots[res.shots.length - 1]));
  }
  fs.writeFileSync(`${OUT}/ge_test.json`, JSON.stringify(res, null, 1)); console.log('ready in', res.readyMs, 'ms; errors:', errors.length ? errors.join(' | ') : 'none'); await b.close();
})();
