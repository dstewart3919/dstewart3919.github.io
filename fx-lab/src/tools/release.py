#!/usr/bin/env python3
"""One-command release: build, check, fixed test + before/after check, copy to the site repo, branch, commit, push, pull request, merge.
  python3 tools/release.py 77 "what changed, one line" [--no-test] [--no-farm] [--accept] [--force-base] [--files "a b"]
Prints a short summary. Publishing the artifact stays a separate tool call (it is not reachable from the shell).
--accept makes this run's shots the new baseline for ge_diff.py. --files adds extra source files to copy (relative to the build folder)."""
import glob, json, os, re, shutil, subprocess, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SITE = '/home/claude/dstewart3919.github.io'
ATTR = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_019NvjTbkdLRNrDuuosu21Vz'
PR_TAIL = '\U0001F916 Generated with [Claude Code](https://claude.com/claude-code)\n\nhttps://claude.ai/code/session_019NvjTbkdLRNrDuuosu21Vz'
def sh(cmd, cwd=ROOT, check=True, env=None):
    r = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True, env=env)
    if check and r.returncode: print('FAILED:', cmd, '\n', (r.stdout + r.stderr)[-1500:]); sys.exit(1)
    return r.stdout.strip()
def arg(n, d=None):
    a = sys.argv
    return a[a.index(n) + 1] if n in a and a.index(n) + 1 < len(a) else d
ver, msg = sys.argv[1], sys.argv[2]
# 0. Has anyone else released FX Lab since this working copy last took the site's source in? Another session's release must be merged in first:
#    building from here would put this copy's files over theirs. tools/.site_base holds the last commit on the site's main that changed fx-lab/ and is in this copy.
BASE_F = os.path.join(HERE, '.site_base'); sh('git fetch -q origin', cwd=SITE)
site_head = sh('git log -1 --format=%H origin/main -- fx-lab', cwd=SITE); known = open(BASE_F).read().strip() if os.path.exists(BASE_F) else ''
if known and site_head != known and '--force-base' not in sys.argv:
    print('STOP: the site has an FX Lab release this copy has not merged:\n  ' + sh('git log --format="%%h %%ci %%s" %s..origin/main -- fx-lab' % known, cwd=SITE).replace('\n', '\n  ')[:900] + '\nMerge fx-lab/src from origin/main into this copy (git merge-file against the files at %s), then write the new commit into tools/.site_base.' % known[:8]); sys.exit(2)
# 1. build and check (the version number goes into the engine first: the on-screen report shows it)
_p = os.path.join(ROOT, 'engine/core/pe_core.js'); _s = open(_p, encoding='utf-8').read(); open(_p, 'w', encoding='utf-8').write(re.sub(r"const PE_VERSION='[^']*';", "const PE_VERSION='%s';" % ver, _s))
sh('python3 tools/build.py'); sh('node --check split/fxlab-engine.js'); sh('python3 tools/ge_index.py'); sh('node tools/ge_owners.cjs', env=dict(os.environ, NODE_PATH='/opt/npm-tools/node_modules'), check=False)
test_line, diff_lines = 'test skipped', ''
# 2. fixed test and before/after check
if '--no-test' not in sys.argv:
    def up():
        try: urllib.request.urlopen('http://127.0.0.1:8771/index.html', timeout=3); return True
        except Exception: return False
    if not up(): subprocess.Popen('setsid python3 -m http.server 8771 --bind 127.0.0.1 > /tmp/http.log 2>&1', shell=True, cwd=ROOT, start_new_session=True); time.sleep(1.5)
    if os.path.exists('/tmp/ge_test/ge_test.json'): os.remove('/tmp/ge_test/ge_test.json')   # never report an older run's numbers (v188 to v190 did)
    sh('node tools/ge_test.cjs > /tmp/ge_test.log 2>&1', env=dict(os.environ, NODE_PATH='/opt/npm-tools/node_modules'), check=False)
    try:
        R = json.load(open('/tmp/ge_test/ge_test.json'))
        test_line = 'ms/frame ' + ', '.join('%s %d' % (s['name'], s['msPerFrame']) for s in R['shots']) + ' | errors: ' + (' / '.join(R['errors'])[:300] or 'none')
    except Exception as e: test_line = 'test failed: ' + open('/tmp/ge_test.log').read()[-400:]
    if test_line.startswith('test failed'): print('FAILED: the fixed test did not finish:', test_line); sys.exit(1)
    diff_lines = sh('python3 tools/ge_diff.py', check=False)
    if '--accept' in sys.argv: sh('python3 tools/ge_diff.py --accept', check=False)
farm_lines = ''
# 2b. render farm: the standard bookmarked views drawn repeatably, compared pixel for pixel with the baseline
if '--no-test' not in sys.argv and '--no-farm' not in sys.argv:
    sh('node tools/ge_farm.cjs --out /tmp/ge_farm > /tmp/ge_farm.log 2>&1', env=dict(os.environ, NODE_PATH='/opt/npm-tools/node_modules'), check=False)
    if ' 0 batches failed' not in open('/tmp/ge_farm.log').read()[-400:]: print('FAILED: the render farm did not draw every view:', open('/tmp/ge_farm.log').read()[-400:]); sys.exit(1)
    farm_lines = sh('python3 tools/ge_farm_diff.py /tmp/ge_farm', check=False) or open('/tmp/ge_farm.log').read()[-300:]
    sh('python3 tools/ge_farm_diff.py --sheet /tmp/ge_farm', check=False)
    if '--accept' in sys.argv: sh('python3 tools/ge_farm_diff.py --accept /tmp/ge_farm', check=False)
phone_lines = ''
# 2c. the page loaded the way a phone loads it (debug off, the tier picked from the device, the shipped sky): is the land drawn, is anything recorded?
if '--no-test' not in sys.argv:
    phone_lines = sh('node tools/ge_phone.cjs', env=dict(os.environ, NODE_PATH='/opt/npm-tools/node_modules'), check=False)
# 3. site repo: branch, copy, commit, push, PR, merge
br = 'fx-lab-v' + ver
sh('git fetch -q origin && git checkout -q main && git reset -q --hard origin/main && (git branch -D %s >/dev/null 2>&1 || true) && git checkout -q -b %s' % (br, br), cwd=SITE)
for f in ['index.html', 'fxlab-lib.js', 'fxlab-engine.js', 'fxlab-engine-gpu.js']: shutil.copy(os.path.join(ROOT, 'split', f), os.path.join(SITE, 'fx-lab', f))   # the split build (see build.py)
# which split files changed since the last artifact publish: only those need publishing
import hashlib
PUB = os.path.join(HERE, '.published.json'); last = json.load(open(PUB)) if os.path.exists(PUB) else {}
now = {f: hashlib.md5(open(os.path.join(ROOT, 'split', f), 'rb').read()).hexdigest() for f in ['index.html', 'fxlab-lib.js', 'fxlab-engine.js', 'fxlab-engine-gpu.js']}
changed = [f for f in now if last.get(f) != now[f]]; json.dump(now, open(PUB, 'w'))
for d in ['fx-lab/src/engine', 'fx-lab/src/tools']: os.makedirs(os.path.join(SITE, d), exist_ok=True)
shutil.rmtree(os.path.join(SITE, 'fx-lab/src/engine'), ignore_errors=True); shutil.copytree(os.path.join(ROOT, 'engine'), os.path.join(SITE, 'fx-lab/src/engine'))
shutil.rmtree(os.path.join(SITE, 'fx-lab/src/engine-gpu'), ignore_errors=True); shutil.copytree(os.path.join(ROOT, 'engine-gpu'), os.path.join(SITE, 'fx-lab/src/engine-gpu'))   # v178: the WebGPU engine   # one folder per system since v99
if os.path.exists(os.path.join(SITE, 'fx-lab/src/new_effects67.js')): os.remove(os.path.join(SITE, 'fx-lab/src/new_effects67.js'))   # the play layer now lives in the system folders
for f in ['new_effects66.js', 'new_effects67.js', 'new_effects68.js', 'fxr_lib.js'] + (arg('--files', '') or '').split():
    if os.path.exists(os.path.join(ROOT, f)): shutil.copy(os.path.join(ROOT, f), os.path.join(SITE, 'fx-lab/src', os.path.basename(f)))
for f in ['build.py', 'ge_index.py', 'ge_test.cjs', 'ge_server.cjs', 'ge.py', 'ge_diff.py', 'ge_find.py', 'release.py', 'ge_api.md', 'ge_farm.cjs', 'ge_farm_diff.py', 'ge_owners.cjs', 'ge_passes.cjs', 'ge_phone.cjs', 'mk_ocean.py', 'ocean_surface.tail.js', 'sea_wake.tail.js']:
    if os.path.exists(os.path.join(HERE, f)): shutil.copy(os.path.join(HERE, f), os.path.join(SITE, 'fx-lab/src/tools'))
# asset packs added since the last release (cv/ is large, so only files the site does not have yet are copied)
for f in glob.glob(os.path.join(ROOT, 'cv', '**', '*'), recursive=True):
    rel = os.path.relpath(f, ROOT); dst = os.path.join(SITE, 'fx-lab', rel)
    if os.path.isfile(f) and not os.path.exists(dst): os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy(f, dst)
sh('git add -A fx-lab', cwd=SITE)
if not sh('git status --porcelain', cwd=SITE): print('nothing changed on the site'); sys.exit()
open('/tmp/commit_msg', 'w').write('FX Lab v%s: %s\n\n%s\n' % (ver, msg, ATTR))
sh('git commit -q -F /tmp/commit_msg && git push -q -u origin %s' % br, cwd=SITE)
body = '%s\n\nFixed test (headless): %s\n\nRender farm (pixel compare with the last accepted run): %s\n\n%s' % (msg, test_line, (farm_lines.strip().splitlines() or ['skipped'])[-1] + ('\n\nPhone-conditions check:\n' + phone_lines if phone_lines else ''), PR_TAIL)
open('/tmp/pr_body', 'w').write(body)
pr = sh('gh api repos/dstewart3919/dstewart3919.github.io/pulls -f title="FX Lab v%s: %s" -f head=%s -f base=main -F body=@/tmp/pr_body --jq .number' % (ver, msg[:70].replace('"', "'"), br), cwd=SITE)
merged = sh('gh api -X PUT repos/dstewart3919/dstewart3919.github.io/pulls/%s/merge -f merge_method=squash --jq .merged' % pr, cwd=SITE, check=False)
sh('git fetch -q origin', cwd=SITE); open(BASE_F, 'w').write(sh('git log -1 --format=%H origin/main -- fx-lab', cwd=SITE))   # this copy now holds what the site holds
print('v%s | PR #%s merged=%s | %s' % (ver, pr, merged, test_line))
print('publish to the artifact:', ' '.join('split/' + f for f in changed) or 'nothing')
if diff_lines: print(diff_lines)
if farm_lines: print('render farm:\n' + farm_lines)
if phone_lines: print('phone-conditions check (look at /tmp/ge_phone/*.png):\n' + phone_lines)
