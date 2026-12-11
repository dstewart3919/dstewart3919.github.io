// node shot.cjs <url> <out.png> [waitExpr] [timeoutMs] [evalAfter] [settleMs]
const { chromium } = require('playwright');
(async () => {
  const [url, out, waitExpr, tmo, evalAfter, settle] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', m => { const t = m.text(); if (/error|uncaught|fail/i.test(t) && !/GPU stall/.test(t)) console.log('console:', t.slice(0, 300)); });
  p.on('pageerror', e => console.log('pageerror:', String(e).slice(0, 300)));
  await p.goto(url, { waitUntil: 'load', timeout: 120000 });
  const T = +(tmo || 60000);
  if (waitExpr) { try { await p.waitForFunction(waitExpr, null, { timeout: T, polling: 500 }); } catch (e) { console.log('wait timeout:', waitExpr); } }
  if (evalAfter) { try { console.log('eval:', JSON.stringify(await p.evaluate(evalAfter)).slice(0, +(process.env.EVLEN||300))); } catch (e) { console.log('eval error', String(e).slice(0, 200)); } }
  if (process.env.SHOTS) { let last = 0; for (const ms of process.env.SHOTS.split(',').map(Number)) { await p.waitForTimeout(ms - last); last = ms; await p.screenshot({ path: out.replace(/\.png$/, `_${ms}.png`) }); } }
  else { await p.waitForTimeout(+(settle || 1500)); await p.screenshot({ path: out }); }
  await b.close();
})();
