"""Run the user's Parallax Texture Generator (dstewart3919.github.io/parallax-texture-generator) headlessly.
   python3 run_parallax_tool.py <out_dir> preset=<id> [res=1024] [seed=..]        library material
   python3 run_parallax_tool.py <out_dir> photo=<image> [height=<image>] [res=2048] ["Fine detail=0.8" ...]   photo (and height) -> material
Saves the tool's own "All maps" zip (albedo, 16-bit height, normal, AO, roughness) and unpacks it.
The page is a local copy of the tool's index.html; only the three.js import path is changed (npm instead of the CDN)."""
import asyncio, sys, os, zipfile, subprocess, time
from playwright.async_api import async_playwright
out = os.path.abspath(sys.argv[1]); o = dict(a.split('=', 1) for a in sys.argv[2:]); os.makedirs(out, exist_ok=True)
PORT = int(os.environ.get("PTOOL_PORT", "8779")); srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=os.environ.get("PTOOL_DIR", "/workspace/repos/weapon-work/ptool"), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        logs = []; pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        await pg.goto('http://localhost:%d/index.html' % PORT); await pg.wait_for_selector('#dlall'); await pg.wait_for_timeout(2500)
        await pg.select_option('#res', o.pop('res', '1024'))
        if 'photo' in o:
            await pg.set_input_files('#f_alb', os.path.abspath(o.pop('photo')))
            if 'height' in o: await pg.wait_for_timeout(1500); await pg.set_input_files('#f_hgt', os.path.abspath(o.pop('height')))      # a real height map instead of one guessed from the photo
        else:
            pid = o.pop('preset')
            await pg.evaluate("(id) => { const s = document.getElementById('biome'); for (const op of s.options) { s.value = op.value; s.dispatchEvent(new Event('change', {bubbles: true})); const c = document.querySelector('.pre[data-id=\"' + id + '\"]'); if (c) { c.click(); return; } } throw new Error('no preset ' + id); }", pid)
        await pg.wait_for_timeout(2500)
        for k, v in o.items():            # sliders and choices by their label text
            await pg.evaluate("""([k, v]) => { for (const row of document.querySelectorAll('#params .sl, #params .seg, #pctl .sl')) { if (row.querySelector('span').textContent.trim() !== k) continue;
                const inp = row.querySelector('input'); if (inp) { inp.value = v; inp.dispatchEvent(new Event('input', {bubbles: true})); return; }
                const bt = [...row.querySelectorAll('button')].find(x => x.dataset.v === v || x.textContent === v); if (bt) { bt.click(); return; } } throw new Error('no control ' + k); }""", [k, v])
        await pg.wait_for_timeout(9000)
        await pg.screenshot(path=os.path.join(out, 'tool.png'))
        async with pg.expect_download(timeout=180000) as d:
            await pg.click('#dlall')
        dl = await d.value; z = os.path.join(out, dl.suggested_filename); await dl.save_as(z); zipfile.ZipFile(z).extractall(out)
        print('saved', z, [n for n in zipfile.ZipFile(z).namelist()]); print('\n'.join(logs[:5]))
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
