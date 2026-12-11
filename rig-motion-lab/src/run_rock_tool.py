"""Run the user's Rock Smasher (dstewart3919.github.io/rock-smasher) headlessly and save its export zips.
   [ATLAS=512] python3 run_rock_tool.py <out_dir> name:type:seed[:stone] ...      e.g. granite_boulder:boulder:7:bgranite   (ATLAS = size of the baked texture sheet)
The page is a local copy of the tool; only the three.js import map is changed (npm instead of the CDN)."""
import asyncio, sys, os, zipfile, subprocess, time, json
from playwright.async_api import async_playwright
out = os.path.abspath(sys.argv[1]); specs = [dict(zip(('name', 'type', 'seed', 'preset'), a.split(':')), atlas=int(os.environ.get('ATLAS', 1024))) for a in sys.argv[2:]]; os.makedirs(out, exist_ok=True)
PORT = 8768; srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd='/home/claude/rocks/tool', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
JS = """async (spec) => { const R = window.__rock, S = R.S, st = () => document.getElementById('status').textContent, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const idle = async () => { for (let i = 0; i < 40 && !st(); i++) await sleep(50); for (let i = 0; i < 1800 && st(); i++) await sleep(100); await sleep(400); };
  R.applyType(spec.type, false); await idle(); S.seed = +spec.seed;
  if (spec.preset && S.preset !== spec.preset) { const row = [...document.querySelectorAll('#p-surface .row')].find((r) => r.querySelector('label') && r.querySelector('label').textContent.trim() === 'Stone');
    const sel = row.querySelector('select'); sel.value = spec.preset; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); await idle(); }
  S.name = spec.name; S.atlas = spec.atlas || 1024; S.pieces = false; S.detail = 44; R.rebuildRock(); await sleep(1500);
  return { preset: S.preset, seed: S.seed, size: S.size, tile: S.tile, depth: S.depth, form: S.form }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1300, 'height': 800}, accept_downloads=True); logs = []; pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        await pg.goto('http://localhost:%d/index.html' % PORT); await pg.wait_for_function('window.__rock', timeout=60000); await pg.wait_for_timeout(4000)
        for sp in specs:
            t0 = time.time(); info = await pg.evaluate(JS, sp); d = os.path.join(out, sp['name']); os.makedirs(d, exist_ok=True)
            if sp is specs[0]: await pg.screenshot(path=os.path.join(out, 'tool.png'))
            async with pg.expect_download(timeout=240000) as dl:
                await pg.evaluate('window.__rock.exportZip()')
            f = await dl.value; z = os.path.join(d, f.suggested_filename); await f.save_as(z); zipfile.ZipFile(z).extractall(d)
            print(sp['name'], json.dumps(info), '%.0f s' % (time.time() - t0), [n for n in zipfile.ZipFile(z).namelist()], flush=True)
        print('\n'.join(logs[:5])); await b.close()
try: asyncio.run(main())
finally: srv.terminate()
