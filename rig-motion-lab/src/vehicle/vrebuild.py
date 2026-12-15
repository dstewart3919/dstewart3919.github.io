"""Vehicle counterpart of src/remodel/rebuild.py (which it reuses for previews, validation and the site sync). Run from your own clone:
  python3 src/vehicle/vrebuild.py build v001 [v002 ...]      build into $REBUILD_HOME/work (venv python, Blender headless)
  python3 src/vehicle/vrebuild.py validate v001 ...           glTF validator (must say errors 0)
  python3 src/vehicle/vrebuild.py render v001 ...             34, rear34, side, front34 renders -> $REBUILD_HOME/renders/<id>_*.png
  python3 src/vehicle/vrebuild.py contact OUT.jpg v001 ...    contact sheet: sheet | 34 | rear34 | side per row
  python3 src/vehicle/vrebuild.py publish v001 [--live]       validate, copy model + <id>.materials.json, register in viewer.js, commit "Add model: <name> (from vehicle sheet <id>)", push
  python3 src/vehicle/vrebuild.py sync "what"                 = rebuild.py sync (rig-motion-lab/ of the site only)
  python3 src/vehicle/vrebuild.py skip v001 "reason"          log a held-back row
Never force-pushes; never overwrites a model already in the repo. Log: /workspace/repos/remodel/VEHICLES-PROGRESS.md"""
import sys, os, json, glob, shutil, subprocess, fcntl
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'remodel'))
import rebuild as RB
PY = os.environ.get('VEHICLE_PY', '/workspace/repos/venv/bin/python'); WORK = RB.WORK; LOG = '/workspace/repos/remodel/VEHICLES-PROGRESS.md'
SHOTS = [["34", {"view": "34"}], ["rear34", {"view": "34", "yaw": 3.8416, "pitch": 0.25}], ["side", {"view": "side"}], ["front34", {"view": "34", "yaw": -0.66, "pitch": 0.3}]]

def info(v):
    g = glob.glob(WORK + '/%s_*.info.json' % v)
    if not g: raise SystemExit('no build for %s: run build first' % v)
    return json.load(open(g[0]))
def log_row(cells):
    new = not os.path.exists(LOG)
    with open(LOG, 'a') as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        if new: f.write('# Vehicle models (sheets in /workspace/models-library/vehicles)\n\n| id | name | status | sha7 | site sync | tris | notes |\n|---|---|---|---|---|---|---|\n')
        f.write('| ' + ' | '.join(str(c) for c in cells) + ' |\n'); fcntl.flock(f, fcntl.LOCK_UN)

def about(I):
    return ('%s (%s), built in code from vehicle sheet %s with the %s procedural template: crisp bevelled hard-surface parts measured off the sheet (exact booleans, weighted normals, closed meshes), '
            'lathed round parts; sheet colour only on faces a view sees squarely, flat part colours elsewhere; material slots %s with height (parallax), normal and emissive maps; notes in %s.materials.json. Clips: Display, Idle.') % (
            I['name'], I['category'], I['id'], I.get('template', 'vehicle'), ', '.join(sorted(I['slots'])), I['mid'])

def cmd_build(ids):
    env = dict(os.environ, VEHICLE_WORK=WORK); os.makedirs(WORK, exist_ok=True)
    for v in ids:
        r = subprocess.run([PY, HERE + '/tbuild.py', v], env=env, capture_output=True, text=True); out = r.stdout + r.stderr
        for l in out.split('\n'):
            if l.startswith(('v', 'STATS', 'tubes', 'tris', 'built', 'Traceback', 'parallax')) or 'Error' in l: print(l[:300])
        if r.returncode: print(out[-2500:]); raise SystemExit('build failed: ' + v)

def cmd_validate(ids):
    for v in ids: print(RB.validate_file(WORK + '/%s.js' % info(v)['mid']))

def cmd_render(ids):
    os.makedirs(RB.RENDERS, exist_ok=True); RB.preview_up(); RB.SHOTS[:] = SHOTS
    for v in ids:
        I = info(v); shutil.copy(WORK + '/%s.js' % I['mid'], RB.PREVIEW + '/%s.js' % I['mid']); RB.register(I['mid'], I['name'], I['key'], 'preview', RB.PREVIEW)
        RB.shoot(I['mid'], RB.RENDERS + '/' + I['mid']); print('rendered', I['mid'])

def cmd_contact(out, ids):
    import cv2, numpy as np
    sys.path.insert(0, HERE); import vbuild
    def fit(x, w=400): return cv2.resize(x, (w, int(w * x.shape[0] / x.shape[1])))
    def cr(x): h, w = x.shape[:2]; return fit(x[int(h * .1):int(h * .9), int(w * .05):int(w * .95)])
    rows = []
    for v in ids:
        I = info(v); t = [fit(cv2.imread(vbuild.sheet_of(v)))]
        for s in ('34', 'rear34', 'side', 'front34'):
            p = RB.RENDERS + '/%s_%s.png' % (I['mid'], s); im = cv2.imread(p); t.append(cr(im) if im is not None else np.zeros((300, 400, 3), np.uint8))
        hh = max(x.shape[0] for x in t); t = [np.vstack([x, np.zeros((hh - x.shape[0], x.shape[1], 3), np.uint8)]) for x in t]
        r_ = np.hstack(t); cv2.putText(r_, '%s %s  %d tris' % (v, I['name'], I['tris']), (8, 24), 0, 0.7, (0, 200, 255), 2); rows.append(r_)
    cv2.imwrite(out, np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 85]); print(out)

def cmd_publish(v, live):
    I = info(v); mid = I['mid']; js = WORK + '/%s.js' % mid; notes = WORK + '/%s.materials.json' % mid
    val = RB.validate_file(js); print(val)
    if ' errors 0 ' not in val: raise SystemExit('validator errors: not publishing')
    if os.path.getsize(js) > 5.2e6: raise SystemExit('model file over 5.2 MB')
    msg = 'Add model: %s (from vehicle sheet %s)' % (I['name'], v)
    for attempt in range(5):
        RB.fresh(RB.REPO)
        if subprocess.run(['git', 'ls-files', '--error-unmatch', mid + '.js'], cwd=RB.REPO, capture_output=True).returncode == 0: raise SystemExit('%s.js already exists in the repo: not overwriting' % mid)
        shutil.copy(js, RB.REPO + '/' + mid + '.js'); shutil.copy(notes, RB.REPO + '/' + mid + '.materials.json'); RB.register(mid, I['name'], I['key'], about(I)); extra = ''
        if os.path.isdir(WORK + '/textures/' + mid): shutil.rmtree(RB.REPO + '/textures/' + mid, ignore_errors=True); shutil.copytree(WORK + '/textures/' + mid, RB.REPO + '/textures/' + mid); extra = ' textures/' + mid
        RB.sh('git add %s.js %s.materials.json viewer.js%s' % (mid, mid, extra)); subprocess.run(['git', 'commit', '-q', '-m', msg], cwd=RB.REPO, check=True)
        if subprocess.run('git push -q origin HEAD', shell=True, cwd=RB.REPO).returncode == 0: break
        print('push rejected: dropping my unpushed commit and redoing it on top'); RB.sh('git reset -q --hard HEAD~1')
    else: raise SystemExit('could not push after 5 attempts')
    sha = RB.sh('git rev-parse HEAD'); print('published', sha[:7], msg)
    log_row([v, I['name'], 'published', sha[:7], '(next sync)', I['tris'], 'slots %s' % {k: n for k, n in I['slots'].items() if n}])
    if live: cmd_sync('vehicles: %s' % I['name'])

def cmd_sync(what):
    RB.cmd_sync(what); s = RB.sh('git rev-parse HEAD', RB.SITE); log_row(['sync', what, 'site synced', '-', s[:7], '-', '-'])

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(0)
    c, rest = a[0], a[1:]; ids = [x for x in rest if not x.startswith('--')]
    if c == 'build': cmd_build(ids)
    elif c == 'validate': cmd_validate(ids)
    elif c == 'render': cmd_render(ids)
    elif c == 'contact': cmd_contact(rest[0], rest[1:])
    elif c == 'publish': cmd_publish(ids[0], '--live' in rest)
    elif c == 'sync': cmd_sync(rest[0] if rest else 'vehicles')
    elif c == 'skip': I = info(rest[0]); log_row([rest[0], I['name'], 'held back: ' + rest[1], '-', '-', I['tris'], '-'])
    else: print(__doc__)
