"""One command: Tripo GLB + spec -> Blender cleanup -> Lab model -> (optional) contact sheet of renders.

    python3 src/tripo/pipeline.py tripo.glb spec.json [--work DIR] [--add] [--shot] [--blender PATH]

  * Blender: --blender, else $BLENDER, else `blender` on PATH, else the bpy Python module (pip install bpy).
  * Writes DIR/<id>_clean.glb, previews, report; then DIR/<id>.js (or into the Lab with --add: viewer.js MODELS + fx.json).
  * Dense files (over 150k triangles, raw Tripo output) are slimmed first (src/reduce): measured, the lost surface detail baked into the
    normal map. Your GLB is never changed. Spec "slim": false turns it off, {"level": "close", "target": 120000, "over": 150000} tunes it.
    After Blender the clean model gets a last pass that takes only triangles nobody can see ("final_reduce": false turns it off).
  * spec "reference": {"front": img, "side": img}: scores the outline against each view (score_sheet.py).
  * --shot: loads the model in the Lab headless (Playwright Chromium) and saves DIR/<id>_sheet.jpg: the rest pose,
    the Blender previews (front, side, top) and one frame of each clip. Needs node + playwright (NODE_PATH).
"""
import sys, os, json, shutil, subprocess, argparse, threading, time

HERE = os.path.dirname(os.path.abspath(__file__))
LAB = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
import specs  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('glb')
ap.add_argument('spec')
ap.add_argument('--work', default='tripo_work')
ap.add_argument('--add', action='store_true')
ap.add_argument('--shot', action='store_true')
ap.add_argument('--blender')
A = ap.parse_args()
REDUCE = os.path.join(LAB, 'src', 'reduce', 'reduce.py')


def tris_of(path):
    import struct
    with open(path, 'rb') as f:
        n = struct.unpack('<4sIII4s', f.read(20))[3]
        J = json.loads(f.read(n))
    a = J.get('accessors', [])
    return sum((a[p['indices']]['count'] if 'indices' in p else a[p['attributes']['POSITION']]['count']) // 3 for m in J.get('meshes', []) for p in m['primitives'])


def reduce_glb(src, dst, *opts):
    r = subprocess.run([sys.executable, REDUCE, 'glb', src, dst, *map(str, opts)], capture_output=True, text=True)
    for line in r.stdout.splitlines():
        print('  reduce |', line)
    if r.returncode or not os.path.exists(dst):
        print('  reduce | failed, so the file is used as it is:', (r.stderr or '').strip()[-300:])
        return src
    return dst


spec = specs.load(A.spec)
for w in specs.check(spec):
    print('spec warning:', w)
MID = spec['id']
os.makedirs(A.work, exist_ok=True)
clean = os.path.join(A.work, MID + '_clean.glb')

# ---------- packed input (Tripo's website, gltfpack, Draco): unpack it, Blender can't read every kind ----------
if any(k.encode() in open(A.glb, 'rb').read(400000) for k in ('EXT_meshopt_compression', 'KHR_draco_mesh_compression')):
    up = os.path.join(A.work, MID + '_open.glb')
    if not subprocess.run(['node', os.path.join(os.path.dirname(REDUCE), 'slim_cli.mjs'), '--unpack', A.glb, up]).returncode: A.glb = up

# ---------- dense input: slim it before anything else touches it ----------
slim = spec.get('slim', {})
if slim is not False:
    slim = slim if isinstance(slim, dict) else {}
    n = tris_of(A.glb)
    if n > slim.get('over', 150000):
        print(f'{n} triangles: slimming first')      # (inside faces stay for now: once the model is rigged a joint may open and show them)
        A.glb = reduce_glb(A.glb, os.path.join(A.work, MID + '_slim.glb'), '--level', slim.get('level', 'close'), '--keep-hidden', *(['--target', slim['target']] if slim.get('target') else []))

# ---------- "turn": "auto": face the model the way the reference views do ----------
spec_path = os.path.abspath(A.spec)
if spec.get('turn') == 'auto':
    import facing
    base_dir = os.path.dirname(os.path.abspath(A.spec))
    refs = {v: (r if os.path.isabs(r) else os.path.join(base_dir, r)) for v, r in (spec.get('reference') or {}).items()}
    best, sc = facing.best_turn(A.glb, refs)
    if best is None:
        print('turn auto: no front or side reference, so turn 0')
        best = 0
    else:
        ranked = sorted(sc.values(), reverse=True)
        if len(ranked) > 1 and ranked[0] - ranked[1] < 0.01 and 'side' not in refs:
            print('turn auto: front and back look alike without a side reference')
        print(f'turn auto: {best} degrees (scores {sc})')
    spec['turn'] = best
    spec['reference'] = refs
    spec.pop('template', None)
    spec_path = os.path.join(os.path.abspath(A.work), MID + '_spec_resolved.json')
    json.dump(spec, open(spec_path, 'w'), indent=1)

# ---------- Material Manager materials: "material": "<id or name>" on a part (or for all parts) ----------
LAB_PRESETS = {'chrome', 'mirror', 'glass', 'tinted glass', 'gold', 'silver', 'copper', 'brass', 'bronze', 'aluminium',
               'steel', 'glossy', 'plastic', 'rubber', 'glow'}
need = []
if spec.get('material') and not spec.get('parts'):
    spec['parts'] = [{'name': 'body'}]
for part in spec.get('parts', []) or []:
    m = part.get('material', spec.get('material'))
    if m and not (isinstance(m, str) and m in LAB_PRESETS):
        need.append((part, m if isinstance(m, dict) else {'id': m}))
if need:
    if not spec.get('parts'):
        pass
    for part, m in need:
        d = os.path.join(os.path.abspath(A.work), 'mats', str(m['id']).replace('/', '_').replace(' ', '_'))
        if not os.path.exists(os.path.join(d, 'maps.json')):
            r = subprocess.run(['node', os.path.join(HERE, 'materials', 'ptg_bake.cjs'), m['id'], d, str(m.get('res', 512))], capture_output=True, text=True)
            if r.returncode:
                print('material', m['id'], 'failed:', (r.stderr or r.stdout).strip()[-300:])
                continue
        info = json.load(open(os.path.join(d, 'maps.json')))
        mm = info.get('material') or {}
        part['_maps'] = {'dir': d, 'id': mm.get('id') or info.get('ptg'), 'tile_m': info.get('tile_m', 1), 'depth': info.get('depth', 0.03),
                         'metal': info.get('metal', mm.get('metal', 0)), 'res': info.get('res', 512), 'mode': m.get('mode', 'detail'),
                         'strength': m.get('strength', 0.6), 'scale': m.get('scale', 1.0), 'relief': m.get('relief', 1.0)}
        print(f"material {part['name']}: {part['_maps']['id']} (texture {info.get('ptg') or 'none, flat colour'}, tile {info.get('tile_m', 1)} m)")
if need and spec_path == os.path.abspath(A.spec):
    spec.pop('template', None)
    bd = os.path.dirname(os.path.abspath(A.spec))
    spec['reference'] = {v: (r if os.path.isabs(r) else os.path.join(bd, r)) for v, r in (spec.get('reference') or {}).items()}
    spec_path = os.path.join(os.path.abspath(A.work), MID + '_spec_resolved.json')
if spec_path != os.path.abspath(A.spec):
    json.dump(spec, open(spec_path, 'w'), indent=1)

blender = A.blender or os.environ.get('BLENDER') or shutil.which('blender')
script = os.path.join(HERE, 'bl_tripo.py')
cmd = [blender, '-b', '--factory-startup', '-P', script, '--'] if blender else [sys.executable, script, '--']
t0 = time.time()
r = subprocess.run(cmd + [os.path.abspath(A.glb), spec_path, os.path.abspath(clean)], capture_output=True, text=True)
for line in r.stdout.splitlines():
    if line.startswith('[tripo]'):
        print(line)
if r.returncode or not os.path.exists(clean):
    print(r.stdout[-3000:], r.stderr[-3000:])
    sys.exit('Blender step failed')
print(f'blender step {time.time() - t0:.0f} s')
if spec.get('final_reduce', True) and tris_of(clean) > 4000:
    full = clean[:-4] + '_full.glb'
    os.replace(clean, full)      # full detail stays beside it
    if reduce_glb(full, clean, '--level', 'lossless', '--no-bake', '--strict') == full:
        shutil.copy(full, clean)

# ---------- outline score against the reference views ----------
scores = {}
if spec.get('reference'):
    import score_sheet
    base_dir = os.path.dirname(os.path.abspath(A.spec))
    for view, ref in spec['reference'].items():
        ref = ref if os.path.isabs(ref) else os.path.join(base_dir, ref)
        prev = os.path.join(A.work, f'{MID}_clean_{view}.png')
        if not (os.path.exists(ref) and os.path.exists(prev)):
            print(f'score {view}: missing', ref if not os.path.exists(ref) else prev)
            continue
        scores[view] = score_sheet.score(prev, ref, os.path.join(A.work, f'{MID}_score_{view}.png'))
        print(f"score {view}: {scores[view]['score']:.2f} (proportions {scores[view]['aspect']:.2f}, weakest: {scores[view]['worst_band']})")
    rp = clean.rsplit('.', 1)[0] + '_report.json'
    if os.path.exists(rp):
        rep = json.load(open(rp))
        rep['scores'] = scores
        json.dump(rep, open(rp, 'w'), indent=1)

dest = LAB if A.add else A.work
imp = [sys.executable, os.path.join(HERE, 'lab_import.py'), clean, spec_path, '--dest', dest] + (['--add'] if A.add else [])
r = subprocess.run(imp, capture_output=True, text=True)
print(r.stdout.strip())
if r.returncode:
    print(r.stderr[-3000:])
    sys.exit('import step failed')
if not A.shot:
    sys.exit(0)

# ---------- contact sheet ----------
import http.server, socketserver  # noqa: E402
import numpy as np, cv2  # noqa: E402

work = os.path.abspath(A.work)


class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if path.startswith('/__work/'):
            return os.path.join(work, path[len('/__work/'):].split('?')[0])
        return super().translate_path(path)

    def log_message(self, *a):
        pass


srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), lambda *a, **k: H(*a, directory=LAB, **k))
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
src = (MID + '.js') if A.add else ('__work/' + MID + '.js')
js = os.path.join(work, '_shot.cjs')
open(js, 'w').write("""
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--use-angle=swiftshader', '--disable-gpu-watchdog'] });
  const p = await b.newPage({ viewport: { width: 640, height: 480 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('http://127.0.0.1:%d/index.html'); await p.waitForTimeout(5000);
  const n = await p.evaluate(async (a) => {
    let i = LabHost.MODELS.findIndex(m => m.id === a.id);
    if (i < 0) { LabHost.MODELS.push({ id: a.id, name: a.id, src: a.src, key: a.key, deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34', about: '' }); i = LabHost.MODELS.length - 1; }
    await LabHost.showModel(i); const m = LabHost.S.cache.get(LabHost.MODELS[i].id); return m ? m.anims.length : 0;
  }, { id: %s, src: %s, key: %s });
  await p.waitForTimeout(3000); await p.screenshot({ path: %s + '/_shot_rest.png' });
  for (let c = 0; c < n; c++) {
    await p.evaluate(c => LabHost.playClip(c, { restart: true }), c); await p.waitForTimeout(1600);
    await p.screenshot({ path: %s + '/_shot_clip' + c + '.png' });
  }
  console.log(JSON.stringify({ clips: n, errors: errs.slice(0, 5) })); await b.close();
})();
""" % (port, json.dumps(MID), json.dumps(src), json.dumps(MID.upper() + '_GLB_DEFLATE_B64'), json.dumps(work), json.dumps(work)))
env = dict(os.environ, NODE_PATH=os.environ.get('NODE_PATH', '/opt/npm-tools/node_modules'))
r = subprocess.run(['node', js], capture_output=True, text=True, env=env, timeout=300)
srv.shutdown()
print('viewer:', r.stdout.strip() or r.stderr[-800:])
tiles = []
for f in ['_shot_rest.png'] + sorted(x for x in os.listdir(work) if x.startswith('_shot_clip')):
    im = cv2.imread(os.path.join(work, f))
    if im is not None:
        tiles.append(cv2.resize(im[:330], (480, 248)))
for v in scores:
    im = cv2.imread(os.path.join(work, f'{MID}_score_{v}.png'))
    if im is not None:
        tiles.append(cv2.resize(im, (int(im.shape[1] * 248 / im.shape[0]), 248)))
for v in ('front', 'side', 'top'):
    im = cv2.imread(os.path.join(work, f'{MID}_clean_{v}.png'), cv2.IMREAD_UNCHANGED)
    if im is not None:
        a = im[..., 3:] / 255.0 if im.shape[2] == 4 else 1
        im = (im[..., :3] * a + 70 * (1 - a)).astype(np.uint8)
        tiles.append(cv2.resize(im, (248, 248)))
if tiles:
    rows, row, w = [], [], 0
    for t in tiles:
        if w + t.shape[1] > 1500 and row:
            rows.append(row)
            row, w = [], 0
        row.append(t)
        w += t.shape[1]
    rows.append(row)
    W = max(sum(t.shape[1] for t in r_) for r_ in rows)
    sheet = np.vstack([np.hstack(r_ + [np.full((248, W - sum(t.shape[1] for t in r_), 3), 40, np.uint8)]) for r_ in rows])
    out = os.path.join(work, MID + '_sheet.jpg')
    cv2.imwrite(out, sheet, [cv2.IMWRITE_JPEG_QUALITY, 85])
    print('contact sheet:', out)
