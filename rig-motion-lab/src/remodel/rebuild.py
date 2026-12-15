"""One-stop tool for rebuilding weapon sheets with the remodel pipeline from your OWN clone (see /workspace/repos/remodel/HELPER-BRIEF.md).

  python3 src/remodel/rebuild.py build NN [NN ...]        build into $REBUILD_HOME/work (Blender, headless)
  python3 src/remodel/rebuild.py validate NN [NN ...]     glTF validator on the new builds (must say errors 0)
  python3 src/remodel/rebuild.py render NN [NN ...]       render live (old) and new builds: 34, rear34, side -> $REBUILD_HOME/renders
  python3 src/remodel/rebuild.py compare OUT.png NN ...   old|new pairs for review (34 and side views)
  python3 src/remodel/rebuild.py publish NN [--live]      register, validate, commit "Update model: <name> (rebuild v2, weapons sheet NN)", push
  python3 src/remodel/rebuild.py sync "what changed"      copy this repo's committed tree into <site>/rig-motion-lab/ only, commit, push
  python3 src/remodel/rebuild.py skip NN "reason"         log a kept-live / held-back row in PROGRESS.md

Environment: REBUILD_HOME (default: the folder holding this clone, e.g. /workspace/repos/<botname>), SITE (default $REBUILD_HOME/dstewart3919.github.io),
PREVIEW_PORT (default 8800 + a hash of the bot folder name). Never force-pushes: a rejected push is retried after a fresh pull."""
import sys, os, csv, glob, json, shutil, subprocess, time, fcntl, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(HERE))
HOME = os.environ.get('REBUILD_HOME', os.path.dirname(REPO)); SITE = os.environ.get('SITE', os.path.join(HOME, 'dstewart3919.github.io'))
WORK = os.path.join(HOME, 'work'); RENDERS = os.path.join(HOME, 'renders'); PREVIEW = os.path.join(HOME, 'preview')
SHEETS = os.environ.get('WEAPON_SHEETS_DIR', '/workspace/weapons-library'); TOOLS = '/workspace/repos/tools'; PROGRESS = '/workspace/repos/remodel/PROGRESS.md'
PORT = int(os.environ.get('PREVIEW_PORT', 8800 + zlib.crc32(os.path.basename(HOME).encode()) % 90))
SHOTS = [["34", {"view": "34"}], ["rear34", {"view": "34", "yaw": 3.8416, "pitch": 0.25}], ["side", {"view": "side"}]]
TAG = 'rebuild v2'

def sh(c, cwd=REPO, check=True):
    r = subprocess.run(c, shell=True, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode: raise SystemExit('FAILED: %s\n%s%s' % (c, r.stdout[-2000:], r.stderr[-2000:]))
    return r.stdout.strip()

def row(i): return {r['id'].zfill(2): r for r in csv.DictReader(open(SHEETS + '/prompts.csv'))}[i]
def new_js(i):
    g = glob.glob(WORK + '/w%s_*.js' % i)
    if not g: raise SystemExit('no build for sheet %s in %s: run build first' % (i, WORK))
    return g[0]
def mid_of(i): return os.path.basename(new_js(i))[:-3]
def validate_file(p): return sh('node validate.mjs %s' % p, cwd=TOOLS)

def log_row(cells):
    with open(PROGRESS, 'a') as f:                                   # shared, append-only: one locked append per row
        fcntl.flock(f, fcntl.LOCK_EX); f.write('| ' + ' | '.join(str(c) for c in cells) + ' |\n'); fcntl.flock(f, fcntl.LOCK_UN)

def register(mid, name, key, about, repo=REPO):
    v = open(repo + '/viewer.js').read()
    entry = "  { id: %s, name: %s, src: %s, key: %s, deflate: true, env: 'studio', headZ: 0, lift: 0, view: '34',\n    about: %s }," % tuple(
        json.dumps(x).replace('"', "'") if "'" not in x else json.dumps(x) for x in (mid, name, mid + '.js', key + '_GLB_DEFLATE_B64', about))
    lines = v.split('\n'); pat = "  { id: '%s'," % mid
    if pat in v: k = next(k for k, l in enumerate(lines) if l.startswith(pat)); lines[k:k + 2] = entry.split('\n')
    else:
        s = next(k for k, l in enumerate(lines) if l.startswith('const MODELS = ['))
        e = next(k for k in range(s, len(lines)) if lines[k].startswith('];')); lines[e:e] = entry.split('\n')
    open(repo + '/viewer.js', 'w').write('\n'.join(lines))

def preview_up():
    if not os.path.exists(PREVIEW + '/viewer.js'): shutil.copytree(REPO, PREVIEW, ignore=shutil.ignore_patterns('.git', 'src'), dirs_exist_ok=True)
    if subprocess.run('curl -s -o /dev/null http://localhost:%d/index.html' % PORT, shell=True).returncode:
        subprocess.Popen(['python3', '-m', 'http.server', str(PORT)], cwd=PREVIEW, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.5)

def shoot(mid, out):
    r = subprocess.run(['node', 'render_cam.mjs', str(PORT), mid, out, json.dumps(SHOTS)], cwd=TOOLS, capture_output=True, text=True)
    if 'done' not in r.stdout: raise SystemExit('render failed for %s: %s %s' % (mid, r.stdout[-500:], r.stderr[-500:]))

def cmd_build(ids):
    env = dict(os.environ, REMODEL_WORK=WORK); os.makedirs(WORK, exist_ok=True)
    r = subprocess.run(['python3', HERE + '/build.py'] + ids, env=env, capture_output=True, text=True)
    for l in (r.stdout + r.stderr).split('\n'):
        if l[:3].strip().isdigit() or 'Error' in l or 'manifold' in l or l.startswith('pbr'): print(l[:300])
    if r.returncode: raise SystemExit('build failed')

def cmd_validate(ids):
    for i in ids: print(validate_file(new_js(i)))

def cmd_render(ids):
    os.makedirs(RENDERS, exist_ok=True); preview_up()
    for i in ids:
        mid = mid_of(i); live = os.path.join(REPO, mid + '.js'); name = row(i)['name']
        if os.path.exists(live):                                     # the live (old) model first, from your up-to-date clone
            shutil.copy(live, PREVIEW + '/' + mid + '.js'); register(mid, name, mid.upper(), 'live', PREVIEW); shoot(mid, RENDERS + '/' + mid + '_old')
        shutil.copy(new_js(i), PREVIEW + '/' + mid + '.js'); register(mid, name, mid.upper(), 'rebuild preview', PREVIEW); shoot(mid, RENDERS + '/' + mid + '_new')
        print('rendered', mid)

def cmd_compare(out, ids):
    import cv2, numpy as np
    def cr(x): h, w = x.shape[:2]; x = x[int(h * .12):int(h * .88), int(w * .08):int(w * .92)]; return cv2.resize(x, (420, int(420 * x.shape[0] / x.shape[1])))
    rows = []
    for i in ids:
        mid = mid_of(i); t = []
        for v in ('34', 'side'):
            o = RENDERS + '/%s_old_%s.png' % (mid, v); n = RENDERS + '/%s_new_%s.png' % (mid, v)
            a = cr(cv2.imread(o)) if os.path.exists(o) else None; b = cr(cv2.imread(n)); t += [a if a is not None else np.zeros_like(b), b]
        r_ = np.hstack(t); cv2.putText(r_, '%s %s   old | new   (34, side)' % (i, mid), (6, 22), 0, 0.6, (0, 255, 255), 2); rows.append(r_)
    cv2.imwrite(out, np.vstack(rows)); print(out)

def fresh(repo):
    if subprocess.run('git config user.email', shell=True, cwd=repo, capture_output=True).returncode:      # local clones don't inherit an identity
        sh('git config user.name "David Stewart"', repo); sh('git config user.email "187223865+dstewart3919@users.noreply.github.com"', repo)
    st = sh('git status --porcelain', repo)
    if st: raise SystemExit('%s has uncommitted changes; commit or stash them first:\n%s' % (repo, st))
    sh('git pull -q --rebase', repo)

def cmd_publish(i, live):
    r_ = row(i); js = new_js(i); mid = mid_of(i); key = mid.upper()
    v = validate_file(js); print(v)
    if ' errors 0 ' not in v: raise SystemExit('validator errors: not publishing')
    if os.path.getsize(js) > 5.2e6: raise SystemExit('model file over 5.2 MB')
    about = ('A %s %s (%s), rebuilt in code (rebuild v2) against weapon sheet %s: round sections lathed, hard-surface slabs bevelled with weighted normals, '
             'organic shapes sculpted from a smoothed visual hull; faces painted only by the sheet view that faces them. Clips: Display, Fire, Inspect.') % (r_['style'], r_['type'], r_['palette'], i)
    msg = 'Update model: %s (%s, weapons sheet %s)' % (r_['name'], TAG, i)
    for attempt in range(5):
        fresh(REPO)
        tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', mid + '.js'], cwd=REPO, capture_output=True).returncode == 0
        if not tracked: msg = 'Add model: %s (%s, weapons sheet %s)' % (r_['name'], TAG, i)
        shutil.copy(js, REPO + '/' + mid + '.js'); register(mid, r_['name'], key, about); extra = ''
        if os.path.exists(js[:-3] + '.materials.json'):                   # pbr side-car (REMODEL_PBR=1 builds): material notes + texture files
            shutil.copy(js[:-3] + '.materials.json', REPO + '/' + mid + '.materials.json'); extra = ' %s.materials.json' % mid
            if os.path.isdir(WORK + '/textures/' + mid): shutil.copytree(WORK + '/textures/' + mid, REPO + '/textures/' + mid, dirs_exist_ok=True); extra += ' textures/' + mid
        sh('git add %s.js viewer.js%s' % (mid, extra)); subprocess.run(['git', 'commit', '-q', '-m', msg], cwd=REPO, check=True)
        if subprocess.run('git push -q origin HEAD', shell=True, cwd=REPO).returncode == 0: break
        print('push rejected (someone pushed first): dropping my unpushed commit and redoing it on top of theirs')
        sh('git reset -q --hard HEAD~1')                               # only my own unpushed commit; the model is re-copied from WORK next round
    else: raise SystemExit('could not push after 5 attempts')
    sha = sh('git rev-parse HEAD'); print('published', sha[:7], msg)
    log_row([i, r_['name'], 'updated (%s)' % TAG if tracked else 'added (%s)' % TAG, sha[:7], v.split(' tris ')[-1].strip() + ' tris'])
    if live: cmd_sync('%s %s' % (TAG, r_['name']))

def cmd_sync(what):
    fresh(REPO)
    if sh('git rev-parse HEAD') != sh('git rev-parse @{u}'): raise SystemExit('rig-motion-lab clone is not equal to origin/main; push or pull first')
    sha = sh('git rev-parse --short HEAD')
    for attempt in range(5):
        fresh(SITE); tmp = os.path.join(HOME, '.sync_tmp'); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
        sh('git archive HEAD | tar -x -C %s' % tmp)
        subprocess.run(['cp', '-a', tmp + '/.', SITE + '/rig-motion-lab/'], check=True); shutil.rmtree(tmp)
        sh('git add rig-motion-lab', SITE); staged = [f for f in sh('git diff --cached --name-only', SITE).split('\n') if f]
        bad = [f for f in staged if not f.startswith('rig-motion-lab/')]
        if bad: sh('git reset -q', SITE); raise SystemExit('refusing: files outside rig-motion-lab/ staged: %s' % bad)
        if not staged: print('nothing to sync'); return
        subprocess.run(['git', 'commit', '-q', '-m', 'Rig & Motion Lab: sync from rig-motion-lab@%s (%s)' % (sha, what)], cwd=SITE, check=True)
        if subprocess.run('git push -q origin HEAD', shell=True, cwd=SITE).returncode == 0: print('live', sh('git rev-parse HEAD', SITE)); return
        print('site push rejected: dropping my unpushed sync commit and redoing it'); sh('git reset -q --hard HEAD~1', SITE)
    raise SystemExit('could not push the site after 5 attempts')

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(0)
    c, rest = a[0], a[1:]; ids = [x.zfill(2) for x in rest if not x.startswith('--')]
    if c == 'build': cmd_build(ids)
    elif c == 'validate': cmd_validate(ids)
    elif c == 'render': cmd_render(ids)
    elif c == 'compare': cmd_compare(rest[0], [x.zfill(2) for x in rest[1:]])
    elif c == 'publish': cmd_publish(ids[0], '--live' in rest)
    elif c == 'sync': cmd_sync(rest[0] if rest else 'rebuild v2')
    elif c == 'skip': r_ = row(rest[0].zfill(2)); log_row([rest[0].zfill(2), r_['name'], rest[1], '-', '-'])
    else: print(__doc__)
