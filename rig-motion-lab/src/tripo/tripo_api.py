"""Run Tripo from the command line (Tripo v3 API): images in, GLB files out. Standard library only.

    export TRIPO_API_KEY=tsk_...            (from developers.tripo3d.ai)
    python3 tripo_api.py make front.png --out scout                       # one image
    python3 tripo_api.py make front.png left.png back.png right.png --out scout   # multi-view (front, left, back, right)
    python3 tripo_api.py make front.png --out scout --segment             # + parts (robots, vehicles)
    python3 tripo_api.py make front.png --out scout --rig                 # + auto-rig (people, creatures; T-pose)
    python3 tripo_api.py import model.glb --out scout --segment --rig     # a GLB you already have
    python3 tripo_api.py status <task_id>

Writes scout.glb (the model), scout_parts.glb (segmented), scout_rigged.glb (rigged, Mixamo bone names, which
the biped template's bone_map already knows), and scout_tripo.json (task ids, credits used). Each step costs credits.
Endpoints and fields follow Tripo's v2 -> v3 migration notes (Dec 2026). If Tripo changes them, adjust ENDPOINTS.
Use --base https://openapi.tripo3d.com/v3 for the China region.
"""
import os, sys, json, time, uuid, argparse, mimetypes, urllib.request, urllib.error

ENDPOINTS = {'upload': '/files', 'image': '/generation/image-to-model', 'multiview': '/generation/multiview-to-model',
             'import': '/models/import', 'segment': '/mesh/segment', 'rigcheck': '/animations/rig-check',
             'rig': '/animations/rig', 'task': '/tasks/{}'}

ap = argparse.ArgumentParser()
ap.add_argument('cmd', choices=['make', 'import', 'status'])
ap.add_argument('inputs', nargs='+', help='1 image, or 2-4 images in order front, left, back, right; a GLB for import; a task id for status')
ap.add_argument('--out', default='tripo_model')
ap.add_argument('--model', default='v3.1-20260211', help='generation model version (v3.5-20261108, v3.1-20260211, P2-20260801 ...)')
ap.add_argument('--segment', action='store_true')
ap.add_argument('--rig', action='store_true')
ap.add_argument('--rig-version', default='v2.5-20260210')
ap.add_argument('--rig-spec', default='mixamo', choices=['mixamo', 'tripo'])
ap.add_argument('--quad', action='store_true', help='quad mesh output')
ap.add_argument('--face-limit', type=int)
ap.add_argument('--base', default=os.environ.get('TRIPO_BASE', 'https://openapi.tripo3d.ai/v3'))
ap.add_argument('--poll', type=float, default=4.0)
A = ap.parse_args()
KEY = os.environ.get('TRIPO_API_KEY')
if not KEY:
    sys.exit('Set TRIPO_API_KEY first (create a key at developers.tripo3d.ai).')
LOG = {'tasks': {}, 'credits': 0}


def call(method, path, body=None, raw=None, ctype=None):
    req = urllib.request.Request(A.base + path, method=method, data=raw if raw is not None else (json.dumps(body).encode() if body is not None else None))
    req.add_header('Authorization', 'Bearer ' + KEY)
    if body is not None:
        req.add_header('Content-Type', 'application/json')
    if ctype:
        req.add_header('Content-Type', ctype)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            out = json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f'{method} {path}: HTTP {e.code}: {e.read()[:500].decode(errors="replace")}')
    if out.get('code', 0) != 0:
        sys.exit(f'{method} {path}: Tripo error {out.get("code")}: {out.get("message") or out}')
    return out.get('data', out)


def upload(path):
    b = uuid.uuid4().hex
    mt = mimetypes.guess_type(path)[0] or 'application/octet-stream'
    raw = (f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="{os.path.basename(path)}"\r\nContent-Type: {mt}\r\n\r\n').encode()
    raw += open(path, 'rb').read() + f'\r\n--{b}--\r\n'.encode()
    tok = call('POST', ENDPOINTS['upload'], raw=raw, ctype='multipart/form-data; boundary=' + b)['file_token']
    print('uploaded', os.path.basename(path))
    return tok


def wait(task_id, what):
    t0 = time.time()
    while True:
        d = call('GET', ENDPOINTS['task'].format(task_id))
        st = d.get('status')
        print(f'\r{what}: {st} {d.get("progress", "")}%   ', end='', flush=True)
        if st == 'success':
            print(f'({time.time() - t0:.0f} s)')
            LOG['credits'] += d.get('credits_consumed', 0) or 0
            return d
        if st in ('failed', 'cancelled', 'banned', 'expired', 'unknown'):
            print()
            sys.exit(f'{what} {st}: {d.get("error_code", "")} {d.get("error_message", "")}')
        time.sleep(A.poll)


def start(endpoint, body, what):
    tid = call('POST', ENDPOINTS[endpoint], body)['task_id']
    LOG['tasks'][what] = tid
    return wait(tid, what)


def download(d, path):
    url = (d.get('output') or {}).get('model_url')
    if not url:
        sys.exit('no model_url in the result: ' + json.dumps(d.get('output'))[:300])
    with urllib.request.urlopen(url, timeout=300) as r, open(path, 'wb') as f:
        f.write(r.read())
    print('saved', path, f'{os.path.getsize(path) / 1e6:.1f} MB')


if A.cmd == 'status':
    print(json.dumps(call('GET', ENDPOINTS['task'].format(A.inputs[0])), indent=1))
    sys.exit()

if A.cmd == 'make':
    toks = [upload(p) for p in A.inputs]
    extra = {k: v for k, v in (('quad', A.quad or None), ('face_limit', A.face_limit)) if v}
    if len(toks) == 1:
        d = start('image', dict({'input': toks[0], 'model': A.model, 'texture': True, 'pbr': True, 'texture_quality': 'detailed'}, **extra), 'model')
    else:
        files = [{'type': os.path.splitext(p)[1].lstrip('.').lower().replace('jpeg', 'jpg'), 'file_token': t} for p, t in zip(A.inputs, toks)]
        files += [{}] * (4 - len(files))
        d = start('multiview', dict({'files': files, 'model': A.model, 'texture': True, 'pbr': True, 'texture_quality': 'detailed'}, **extra), 'model')
else:
    d = start('import', {'model': 'default', 'input': upload(A.inputs[0])}, 'model')
base_task = LOG['tasks']['model']
download(d, A.out + '.glb')
if A.segment:
    download(start('segment', {'original_model_task_id': base_task}, 'segment'), A.out + '_parts.glb')
if A.rig:
    chk = start('rigcheck', {'original_model_task_id': base_task}, 'rig check')
    out = chk.get('output') or {}
    if out.get('riggable') is False:
        print('Tripo says this model cannot be rigged (try a T-pose image).')
    else:
        body = {'original_model_task_id': base_task, 'model_version': A.rig_version, 'out_format': 'glb', 'spec': A.rig_spec}
        if out.get('rig_type'):
            body['rig_type'] = out['rig_type']
        download(start('rig', body, 'rig'), A.out + '_rigged.glb')
json.dump(LOG, open(A.out + '_tripo.json', 'w'), indent=1)
print('credits used:', LOG['credits'])
