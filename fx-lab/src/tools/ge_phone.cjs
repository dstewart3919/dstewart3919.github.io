// Phone-conditions check: loads the page the way a phone does and looks at what a person would see. The render farm pins the scene and needs the debug switch on,
// so it cannot catch a break that only shows on a normal load; this does: fresh storage, debug off, the tier picked from the device, the shipped sky, TAA and
// texture compression, a phone-sized touch screen, and a phone GPU's name reported (a software renderer would otherwise be sent down the Extra Low path).
//   GE_NOEXT=OES_texture_float_linear node tools/ge_phone.cjs    the same, on a GPU that cannot smooth float textures (most iPhones)
//   node tools/ge_phone.cjs [url] [outDir]     writes <outDir>/phone_<case>.png and prints one line per case; exit code 1 when the land or the sea is not drawn or an error was recorded
// Cases: a phone that picks Medium, one that picks Low (small texture limit), and the software path (Extra Low). It is still desktop Chrome underneath: it does not
// run Safari's own WebGL, so the on-screen Report (engine/pe_log.js) is the check on a real iPhone.
const { chromium } = require('playwright'); const fs = require('fs');
const URL = process.argv[2] || 'http://127.0.0.1:8771/split/index.html#game_engine', OUT = process.argv[3] || '/tmp/ge_phone';
const CASES = [{ name: 'medium', gpu: 'Apple GPU', maxTex: 0 }, { name: 'no_float_smoothing', gpu: 'Apple GPU', maxTex: 0, noext: ['OES_texture_float_linear'] }, { name: 'low', gpu: 'Apple GPU', maxTex: 4096 }, { name: 'extra_low', gpu: null, maxTex: 0 }];
// no_float_smoothing: a GPU without OES_texture_float_linear (many phones and tablets). On one, a 32-bit float texture read with smoothing is black: v88-v92 drew no land there.
(async () => { fs.mkdirSync(OUT, { recursive: true }); let bad = 0;
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const c of CASES.filter(c => !process.env.GE_ONLY || process.env.GE_ONLY.split(',').includes(c.name))) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
    // GE_NOEXT=OES_texture_float_linear,KHR_parallel_shader_compile : pretend the GPU lacks these extensions (a phone often does), to see what breaks without them
    const noext = (process.env.GE_NOEXT ? process.env.GE_NOEXT.split(',') : []).concat(c.noext || []);
    if (noext.length) await p.addInitScript(names => { const P = WebGL2RenderingContext.prototype, ge = P.getExtension, gs = P.getSupportedExtensions; P.getExtension = function (n) { return names.includes(n) ? null : ge.call(this, n); }; P.getSupportedExtensions = function () { return (gs.call(this) || []).filter(n => !names.includes(n)); }; }, noext);
    if (c.gpu) await p.addInitScript(g => { const P = WebGL2RenderingContext.prototype, gp = P.getParameter; P.getParameter = function (k) { if (k === 0x9246 || k === 0x1F01) return g[0]; if (k === 0x0D33 && g[1]) return g[1]; return gp.call(this, k); }; }, [c.gpu, c.maxTex]);
    await p.goto(URL, { waitUntil: 'load', timeout: 120000 });
    for (let i = 0; i < 40; i++) { await p.waitForTimeout(3000); if (await p.evaluate(() => typeof GameEngine !== 'undefined' && GameEngine.busy && GameEngine.frameN > 5 && !GameEngine.busy().length)) break; }
    await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/phone_${c.name}.png` });
    const r = await p.evaluate(async () => { GE.report(); await new Promise(q => setTimeout(q, 2500));
      // the picture itself: draw one frame by hand and count near-black pixels, and how much of the lower half (where the land is) is lit
      FXHost.hold(true); FXHost.step(1 / 30); const px = FXHost.grab(), [w, h] = FXHost.size(); FXHost.hold(false); let dark = 0, n = 0, lowLit = 0, lowN = 0; for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) { const i = (y * w + x) * 4, s = px[i] + px[i + 1] + px[i + 2]; n++; if (s < 36) dark++; if (y < h / 2) { lowN++; if (s > 90) lowLit++; } }
      const t = GE.report(), num = re => { const m = t.match(re); return m ? [+m[1], +m[2]] : [0, 0]; };
      return { dark: Math.round(100 * dark / n), lowLit: Math.round(100 * lowLit / lowN), tier: GameEngine.tierNow, debug: PE_DEBUG, land: num(/terrain, plants, objects: (\d+) \/ (\d+)/), sea: num(/water, effect object: (\d+) \/ (\d+)/), geo: /geometry on/.test(t), glErr: (t.match(/GL ERROR[^\n]*/g) || []).length, recorded: GE.crashes().map(e => e.kind + ': ' + e.msg.slice(0, 80)), err: document.getElementById('err').textContent.slice(0, 160), busy: GameEngine.busy() }; });
    const ok = r.dark < 15 && r.lowLit > 60 && r.geo && r.land[1] > 1000 && r.sea[1] > 100 && !r.glErr && !r.recorded.length && !r.err && !errors.length && !r.debug; if (!ok) bad++;
    console.log(`${ok ? 'ok ' : 'BAD'} ${c.name.padEnd(18)} tier ${String(r.tier).padEnd(9)} picture ${r.dark}% black, lower half ${r.lowLit}% lit | land ${r.land[0]} calls / ${r.land[1]} tris | sea ${r.sea[0]} / ${r.sea[1]} | GL errors ${r.glErr} | recorded ${r.recorded.length ? r.recorded.join('; ') : 'none'}${r.err ? ' | error box: ' + r.err : ''}${errors.length ? ' | page: ' + errors.join('; ') : ''}${r.busy.length ? ' | still building: ' + r.busy.join(', ') : ''}`);
    await ctx.close(); }
  await b.close(); process.exit(bad ? 1 : 0); })();
