"""Pipeline tests on fake Tripo models (no Tripo, no network). Used by .github/workflows/tripo-pipeline.yml.

    python3 src/tripo/tests/run_tests.py [--shot] [--work DIR]

Makes fused, segmented and car GLBs with make_test_robot.py, runs pipeline.py on each with its spec, checks every
model's clips, bones and triangles, scores an outline against itself, and runs tripo_api.py against a local mock.
Exits 1 on any failure.
"""
import os, sys, json, struct, zlib, base64, re, subprocess, argparse, threading, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
T = os.path.dirname(HERE)
ap = argparse.ArgumentParser()
ap.add_argument('--shot', action='store_true')
ap.add_argument('--work', default=os.path.join(tempfile.gettempdir(), 'tripo_tests'))
A = ap.parse_args()
A.work = os.path.abspath(A.work)
os.makedirs(A.work, exist_ok=True)
PY = sys.executable
fails = []


def run(cmd, what):
    t0 = time.time()
    r = subprocess.run(cmd, capture_output=True, text=True)
    ok = r.returncode == 0 and 'Traceback' not in r.stdout + r.stderr
    print(f"{'ok  ' if ok else 'FAIL'} {what} ({time.time() - t0:.0f} s)")
    if not ok:
        print(r.stdout[-2500:], r.stderr[-2500:])
        fails.append(what)
    return r.stdout


def glb_of(js):
    s = open(js).read()
    b = zlib.decompress(base64.b64decode(re.search(r'"([A-Za-z0-9+/=]+)"', s).group(1)))
    n = struct.unpack_from('<I', b, 12)[0]
    return json.loads(b[20:20 + n])


def expect(js, clips, min_nodes=2, extra=None):
    if not os.path.exists(js):
        fails.append(js + ' missing')
        print('FAIL', js, 'missing')
        return
    J = glb_of(js)
    names = [a['name'] for a in J.get('animations', [])]
    miss = [c for c in clips if c not in names]
    bad = miss or len(J['nodes']) < min_nodes or (extra and not extra(J))
    print(f"{'FAIL' if bad else 'ok  '} {os.path.basename(js)}: clips {names}, {len(J['nodes'])} nodes" + (f', missing {miss}' if miss else ''))
    if bad:
        fails.append(js)


for mode in ('fused', 'separate', 'car', 'ship'):
    run([PY, os.path.join(T, 'make_test_robot.py'), '--', os.path.join(A.work, f't_{mode}.glb'), mode], f'make {mode} test model')
shot = ['--shot'] if A.shot else []
W = A.work
run([PY, os.path.join(T, 'pipeline.py'), f'{W}/t_fused.glb', os.path.join(T, 'spec_example.json'), '--work', f'{W}/ex'] + shot, 'pipeline: rigid robot (example spec)')
expect(f'{W}/ex/t01_testbot.js', ['Idle', 'Joint Test', 'Walk', 'Wave'],
       extra=lambda J: any('lod' in (m.get('extras') or {}) for m in J['meshes']) and len(J['images']) <= 6)
out = run([PY, os.path.join(T, 'spec_from_glb.py'), f'{W}/t_separate.glb', '--id', 't03_segbot', '--metres', '2.0'], 'spec_from_glb: segmented model')
open(f'{W}/seg.json', 'w').write(out)
run([PY, os.path.join(T, 'specs.py'), f'{W}/seg.json'], 'specs: check drafted spec')
run([PY, os.path.join(T, 'pipeline.py'), f'{W}/t_separate.glb', f'{W}/seg.json', '--work', f'{W}/seg'] + shot, 'pipeline: segmented robot')
expect(f'{W}/seg/t03_segbot.js', ['Idle', 'Joint Test'])
run([PY, os.path.join(T, 'pipeline.py'), f'{W}/t_car.glb', os.path.join(HERE, 'car.json'), '--work', f'{W}/car'] + shot, 'pipeline: car (vehicle4 template)')
expect(f'{W}/car/t04_testcar.js', ['Idle', 'Drive'], extra=lambda J: any((m.get('extras') or {}).get('preset') == 'tinted glass' for m in J['materials']))
run([PY, os.path.join(T, 'pipeline.py'), f'{W}/t_fused.glb', os.path.join(HERE, 'biped_retarget.json'), '--work', f'{W}/bip'] + shot, 'pipeline: skinned biped + X Bot retarget')
expect(f'{W}/bip/t07_retarget.js', ['Idle', 'Walk', 'Run'], extra=lambda J: len(J.get('skins', [])) == 1)
rp = f'{W}/bip/t07_retarget_clean_report.json'
pose = json.load(open(rp)).get('pose', {}).get('pose') if os.path.exists(rp) else None
print(f"{'ok  ' if pose == 'arms down' else 'FAIL'} pose check on the arms-down test body: {pose}")
if pose != 'arms down':
    fails.append('pose check')
run([PY, os.path.join(T, 'pipeline.py'), f'{W}/t_ship.glb', os.path.join(HERE, 'ship.json'), '--work', f'{W}/ship'] + shot, 'pipeline: ship with fx auto')
expect(f'{W}/ship/t10_ship.js', ['Idle'], extra=lambda J: len(J.get('extras', {}).get('fx', [])) == 2 and all(e['dir'][2] == -1 for e in J['extras']['fx']))
# auto-facing: the car's own previews as references, the side one mirrored (as if the car faced the other way)
import cv2  # noqa: E402
sp = f'{W}/car/t04_testcar_clean_side.png'
if os.path.exists(sp):
    cv2.imwrite(f'{W}/car_side_flipped.png', cv2.imread(sp, cv2.IMREAD_UNCHANGED)[:, ::-1])
    car = json.load(open(os.path.join(HERE, 'car.json')))
    car.update({'id': 't11_facing', 'turn': 'auto', 'reference': {'front': f'{W}/car/t04_testcar_clean_front.png', 'side': f'{W}/car_side_flipped.png'}})
    json.dump(car, open(f'{W}/facing.json', 'w'))
    out = run([PY, os.path.join(T, 'pipeline.py'), f'{W}/t_car.glb', f'{W}/facing.json', '--work', f'{W}/facing'], 'pipeline: turn auto')
    ok = 'turn auto: 180' in out
    print(f"{'ok  ' if ok else 'FAIL'} auto-facing picked 180 degrees for a reversed side view")
    if not ok:
        print([l for l in out.splitlines() if 'turn' in l or 'score' in l])
        fails.append('auto-facing')
run([PY, os.path.join(T, 'pipeline.py'), f'{W}/t_fused.glb', os.path.join(HERE, 'matbot.json'), '--work', f'{W}/mat'] + shot, 'pipeline: Material Manager materials on parts')
expect(f'{W}/mat/t12_matbot.js', ['Idle', 'Wave'], extra=lambda J: sum(1 for m in J['materials'] if 'Material Manager' in str((m.get('extras') or {}).get('parallax', {}).get('source', ''))) >= 3)
out = run([PY, os.path.join(T, 'materials', 'find.py'), 'rusty', 'metal', '-n', '3'], 'materials/find.py')
if 'metal.rust' not in out:
    print('FAIL find.py did not find metal.rust')
    fails.append('find.py')
out = run([PY, os.path.join(T, 'make_brief.py'), 'scout robot, 2.4 m tall, cyan glowing visor', '--id', 'r01_scout', '--out', f'{W}/briefs'], 'make_brief')
bs = f'{W}/briefs/r01_scout/spec.json'
ok = os.path.exists(bs) and json.load(open(bs)).get('template') == 'mech' and os.path.exists(f'{W}/briefs/r01_scout/brief.md')
print(f"{'ok  ' if ok else 'FAIL'} make_brief wrote a mech spec and brief")
if not ok:
    fails.append('make_brief')
sys.path.insert(0, T)
import score_sheet  # noqa: E402
fp = f'{W}/ex/t01_testbot_clean_front.png'
if os.path.exists(fp):
    sc = score_sheet.score(fp, fp)['score']
    print(f"{'ok  ' if sc > 0.97 else 'FAIL'} score_sheet self-score {sc}")
    if sc <= 0.97:
        fails.append('score_sheet')
# tripo_api against a local mock of the v3 API
import http.server  # noqa: E402
tasks = {}


class Mock(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, obj=None, raw=None):
        b = raw if raw is not None else json.dumps(obj).encode()
        self.send_response(200)
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if self.path == '/v3/files':
            return self.reply({'code': 0, 'data': {'file_token': 'file_x'}})
        tid = f't{len(tasks)}'
        out = {'riggable': True, 'rig_type': 'biped'} if 'rig-check' in self.path else {'model_url': f'http://127.0.0.1:{self.server.server_port}/dl'}
        tasks[tid] = {'status': 'success', 'progress': 100, 'output': out, 'credits_consumed': 1, 'body': json.loads(body)}
        self.reply({'code': 0, 'data': {'task_id': tid}})

    def do_GET(self):
        if self.path.startswith('/v3/tasks/'):
            return self.reply({'code': 0, 'data': tasks[self.path.rsplit('/', 1)[1]]})
        self.reply(raw=open(f'{W}/t_fused.glb', 'rb').read())


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Mock)
threading.Thread(target=srv.serve_forever, daemon=True).start()
img = f'{W}/ex/t01_testbot_clean_front.png'
env = dict(os.environ, TRIPO_API_KEY='tsk_test')
r = subprocess.run([PY, os.path.join(T, 'tripo_api.py'), 'make', img, img, '--out', f'{W}/api', '--segment', '--rig',
                    '--base', f'http://127.0.0.1:{srv.server_address[1]}/v3', '--poll', '0.05'], capture_output=True, text=True, env=env)
ok = r.returncode == 0 and all(os.path.exists(f'{W}/api{s}.glb') for s in ('', '_parts', '_rigged'))
print(f"{'ok  ' if ok else 'FAIL'} tripo_api against a mock (make, segment, rig)")
if not ok:
    print(r.stdout[-1500:], r.stderr[-1500:])
    fails.append('tripo_api')
srv.shutdown()
print('\n' + ('all tests passed' if not fails else f'{len(fails)} failed: {fails}'))
sys.exit(1 if fails else 0)
