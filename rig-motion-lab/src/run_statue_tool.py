"""Run the user's Image to Statue tool (dstewart3919.github.io/image-to-statue) headlessly on one image.
   python3 run_statue_tool.py <image> <out_dir> [key=value ...]     e.g. relief=20 meshRes=384 cut=on
Serves a local checkout of the tool, opens it in Chrome, feeds it the image, waits for the AI depth
(Depth Anything V2, run by the tool's own worker) and saves the tool's relief pack."""
import asyncio, sys, os, zipfile, subprocess, time
from playwright.async_api import async_playwright
TOOL = '/home/claude/ext/site/image-to-statue'; PORT = 8766
img, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); opts = dict(a.split('=', 1) for a in sys.argv[3:])
os.makedirs(out, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=TOOL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1300, 'height': 900}, accept_downloads=True)
        logs = []; pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        await pg.goto('http://localhost:%d/index.html' % PORT)
        await pg.wait_for_selector('#savePack')
        await pg.set_input_files('#file', img)
        t0 = time.time(); last = ''
        while time.time() - t0 < 600:                       # wait for the depth model to finish and the mesh to build
            st = await pg.evaluate("({s: document.getElementById('status').textContent, ai: !document.getElementById('aiNote').hidden, note: document.getElementById('aiNote').textContent, tris: document.getElementById('tris').textContent, dis: document.getElementById('savePack').disabled, tag: document.getElementById('sampleTag') ? !document.getElementById('sampleTag').hidden : false})")
            if st['s'] != last: print('  tool:', st['s'] or '(idle)', st['tris'], flush=True); last = st['s']
            if st['ai']: print('  AI depth failed:', st['note']); break
            if not st['s'] and not st['dis'] and time.time() - t0 > 6 and not st['tag']: break
            await pg.wait_for_timeout(1000)
        for k, v in opts.items():                           # optional settings, by control id
            await pg.evaluate("""([k, v]) => { const e = document.getElementById(k); if (!e) throw new Error('no control ' + k);
                if (e.type === 'checkbox' || e.type === 'radio') { e.checked = v !== 'off'; } else e.value = v;
                e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }""", [k, v])
        if opts: await pg.wait_for_timeout(4000)
        await pg.screenshot(path=os.path.join(out, 'tool.png'))
        async with pg.expect_download(timeout=120000) as d:
            await pg.click('#savePack')
        dl = await d.value; z = os.path.join(out, dl.suggested_filename); await dl.save_as(z)
        zipfile.ZipFile(z).extractall(out)
        print('saved', z, '\n' + open(os.path.join(out, 'README.txt')).read().split('\n\n')[-1])
        if logs: print('\n'.join(logs[:8]))
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
