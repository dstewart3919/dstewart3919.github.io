"""A folder of heavy GLBs in, a folder of light ones out, and one page that shows every model before and after with pass or fail.

    python3 src/reduce/reduce.py batch in/ out/ [--level close|game|far] [--target N] [--crisp] [--pack] [--lods] [--no-pictures] [--again]

out/<name>.glb, out/<name>_reduce.json (what was measured), out/index.html (the page; pictures in out/pictures). Files that are done already are skipped (--again: not).
Pass: every limit held, the file opens again, and no view changed clearly. A model that fails is kept next to its report so you can look; the original is never touched."""
import sys, os, json, glob, subprocess, html, base64, zlib, time, shutil
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..')); W, H, VIEWS = 480, 360, (1, 4, 9, 16)      # front-left, rear, raised, close (sheet positions from 0)

def pictures(pairs, out):
    """Contact sheets of all files, drawn by the Lab itself. pairs: [(key, path)]"""
    over = out + '/pictures/_lab'; os.makedirs(over, exist_ok=True); s = open(os.path.join(REPO, 'viewer.js')).read(); k = s.index('const MODELS = [') + len('const MODELS = ['); e = ''
    for i, p in pairs: K = 'BATCH_' + i.upper(); open(f'{over}/{i}.js', 'w').write(f'window.{K}="{base64.b64encode(zlib.compress(open(p, "rb").read(), 1)).decode()}";\n'); e += f"\n  {{ id: '{i}', name: '{i}', src: '{i}.js', key: '{K}', deflate: true, env: 'studio', view: '34', about: '' }},"
    open(over + '/viewer.js', 'w').write(s[:k] + e + s[k:]); node = os.environ.get('NODE_PATH') or '/opt/npm-tools/node_modules'
    r = subprocess.run(['node', os.path.join(REPO, 'src', 'review', 'shoot.cjs'), out + '/pictures', ','.join(i for i, _ in pairs), '--over', over, '--w', str(W), '--h', str(H)], env={**os.environ, 'NODE_PATH': node}, capture_output=True, text=True); shutil.rmtree(over); return r.stdout + r.stderr[-300:]

def compare(a, b):
    """(share of the model's pixels that changed clearly in the worst view, per cent; picture of 4 views before over after). Half a pixel of shift is not a change."""
    import cv2; A, B = cv2.imread(a), cv2.imread(b); worst = 0; rows = []
    for j in range(20):
        x, y = j % 5 * W, j // 5 * H; p, q = (cv2.GaussianBlur(i[y + 18:y + H, x:x + W], (0, 0), 1.6).astype(np.int16) for i in (A, B)); d = np.abs(p - q).max(2); m = np.abs(p - np.median(p, 1, keepdims=True)).max(2) > 14; worst = max(worst, 100 * (d > 26).sum() / max(4000, m.sum()))
        if j in VIEWS: rows.append(np.vstack([A[y:y + H, x:x + W], B[y:y + H, x:x + W]]))
    return worst, np.hstack(rows)

def main(src, dst, flags, opt):
    av = sys.argv; os.makedirs(dst + '/pictures', exist_ok=True); files = sorted(f for f in glob.glob(os.path.join(src, '*')) if f.lower().endswith('.glb')); assert files, 'no .glb files in ' + src; R = []; t0 = time.time()
    for n, f in enumerate(files):
        name = os.path.splitext(os.path.basename(f))[0]; o = os.path.join(dst, name + '.glb'); j = os.path.join(dst, name + '_reduce.json'); r = dict(name=name, src=f, out=o)
        if '--again' in av or not (os.path.exists(o) and os.path.exists(j) and os.path.getmtime(o) >= os.path.getmtime(f)):
            q = subprocess.run(['node', '--max-old-space-size=6000', os.path.join(HERE, 'slim_cli.mjs'), f, o, json.dumps(flags)], capture_output=True, text=True); r['error'] = (q.stderr.strip().splitlines() or ['stopped'])[-1] if q.returncode else None
        if not r.get('error'): r.update(json.load(open(j)))
        R.append(r); print(f"[{n + 1}/{len(files)}] {name}:", r['error'] if r.get('error') else f"{r['triangles'][0]:,} -> {r['triangles'][2]:,} triangles, {r['mb'][0]} -> {r['mb'][1]} MB, {r['seconds']} s", flush=True)
    if '--no-pictures' not in av:
        todo = [(i, r) for i, r in enumerate(R) if not r.get('error')]
        for a in range(0, len(todo), 4):
            part = todo[a:a + 4]; log = pictures([x for i, r in part for x in ((f'b{i}a', r['src']), (f'b{i}b', r['out']))], dst)
            for i, r in part:
                p = [f'{dst}/pictures/b{i}{k}.jpg' for k in 'ab']
                if not all(map(os.path.exists, p)): r['error'] = 'could not be drawn'; print(log); continue
                import cv2; r['change'], im = compare(*p); r['pic'] = f"pictures/{r['name']}.jpg"; cv2.imwrite(os.path.join(dst, r['pic']), im, [cv2.IMWRITE_JPEG_QUALITY, 84]); [os.remove(x) for x in p + [x[:-3] + 'json' for x in p] if os.path.exists(x)]
            print(f'pictures: {min(a + 4, len(todo))} of {len(todo)}', flush=True)
    for r in R:
        why = [r['error']] if r.get('error') else []
        if not why and not r['safe']: why.append('a limit could not be held')
        if r.get('change', 0) > 6: why.append(f"{r['change']:.0f} % of the picture changed clearly in the worst view")
        r['why'] = why
    ok = [r for r in R if not r['why']]; page(R, ok, dst); json.dump([{k: v for k, v in r.items() if k != 'meshes'} for r in R], open(dst + '/batch.json', 'w'), indent=1); print(f"{len(ok)} of {len(R)} passed, {(time.time() - t0) / 60:.1f} min: {dst}/index.html")
    for r in R:
        if r['why']: print('  look at', r['name'] + ':', '; '.join(r['why']))

def page(R, ok, dst):
    e = html.escape; g = [r for r in R if not r.get('error')]; T = lambda k, i: sum(r[k][i] for r in g); rows = ''
    for r in sorted(R, key=lambda r: (not r['why'], r['name'])):
        t = r.get('triangles'); rows += f"<section class={'bad' if r['why'] else 'ok'}><header><h2>{e(r['name'])}</h2><strong>{'Look at this' if r['why'] else 'Pass'}</strong></header>" + (f"<p>{t[0]:,} → <b>{t[2]:,}</b> triangles (−{100 - 100 * t[2] / t[0]:.0f} %) · {r['mb'][0]} → <b>{r['mb'][1]}</b> MB · shape moved at most {100 * r['moved']:.2f} % · {r['seconds']:.0f} s" + (f" · {r['hidden']:,} hidden triangles removed" if r['hidden'] else '') + (f" · picture change {r['change']:.1f} %" if 'change' in r else '') + '</p>' if t else '') + ''.join(f'<p class=why>{e(w)}</p>' for w in r['why']) + ''.join(f'<p class=note>{e(x)}</p>' for x in r.get('notes', [])) + (f"<img loading=lazy src='{e(r['pic'])}' alt='{e(r['name'])}: four views before (top) and after (bottom)'>" if r.get('pic') else '') + '</section>'
    open(dst + '/index.html', 'w').write(f"""<!DOCTYPE html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Slimmed models</title><style>
:root{{--bg:#f6f5f1;--ink:#1d211e;--dim:#666c62;--line:#d9d8cf;--ok:#2e6b3f;--bad:#a4460f}}@media(prefers-color-scheme:dark){{:root{{--bg:#121512;--ink:#e6e3d8;--dim:#949a8c;--line:#2c332d;--ok:#7fc190;--bad:#f0a060}}}}body{{margin:0 auto;max-width:1100px;padding:24px 16px 60px;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}}h1{{font-size:26px;margin:0 0 4px}}h2{{font-size:18px;margin:0;overflow-wrap:anywhere}}section{{border-top:1px solid var(--line);padding:18px 0}}header{{display:flex;justify-content:space-between;gap:12px;align-items:baseline}}p{{margin:4px 0;color:var(--dim);font-variant-numeric:tabular-nums}}p b{{color:var(--ink)}}img{{width:100%;margin-top:10px;border-radius:4px;display:block}}.ok strong{{color:var(--ok)}}.bad strong,.why{{color:var(--bad)}}</style>
<h1>{len(ok)} of {len(R)} models passed</h1><p>{T('triangles', 0):,} → <b>{T('triangles', 2):,}</b> triangles, {T('mb', 0):.0f} → <b>{T('mb', 1):.0f}</b> MB. Pictures: before on top, after below. The ones to look at come first.</p>{rows}</html>""")
