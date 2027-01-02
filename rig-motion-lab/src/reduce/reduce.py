"""Fewer triangles, same picture. Read README.md for the process.

    python3 src/reduce/reduce.py lab <id> [<id2> ...|all] [--level lossless|close|game] [--from COMMIT] [--dry]
    python3 src/reduce/reduce.py glb big.glb small.glb [--target 150000] [--level close] [--crisp] [--lods] [--pack] [--no-bake] [--keep-hidden]
                                                                            [--engine] [--protect head,hand] [--no-move] [--no-mirror] [--no-protect]
    python3 src/reduce/reduce.py batch in/ out/ [same options]            a whole folder, with a before/after page
"""
import sys, os, json, subprocess, tempfile, time, io, contextlib, hashlib
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
# how far the surface may move, as a share of the model's largest side (0.0004: 0.4 pixel when the model fills a 1000 pixel screen)
KEEP = ('xbot',)            # third-party mesh: not ours to change
LEVELS = dict(lossless=.0004, close=.0008, game=.0020)

def groups(A, F, tol, rough=.8):
    """The attributes the engine must respect: (name, columns, weight per tolerance, limit for 95 % and for 99 % of the surface)."""
    V = A['POSITION']; k = float(np.clip(.15 + (rough - .4) / .4 * .85, .15, 1)); G = [('NORMAL', A['NORMAL'], 7. / k, 6. * k, 16. * k)]        # a glossy surface mirrors every bend: tighter shading and paint limits
    if 'TEXCOORD_0' in A:
        U = A['TEXCOORD_0']; a, b, c = V[F].transpose(1, 0, 2); s = np.linalg.norm(np.cross(b - a, c - a), axis=1).sum(); a, b, c = U[F].transpose(1, 0, 2); b, c = b - a, c - a; d = np.abs(b[:, 0] * c[:, 1] - b[:, 1] * c[:, 0]).sum() if len(F) else 0
        if d > 1e-12 and s > 0: G.append(('UV', U * np.sqrt(s / d) / tol, .35, 3., 8., float(np.sqrt(s / d) / tol)))                                  # measured in tolerances of surface
    if 'COLOR_0' in A: G.append(('COLOR', A['COLOR_0'][:, :4], 12. / k ** .5, .04 * k ** .5, .11 * k ** .5))
    if '_DETAIL' in A: G.append(('DETAIL', A['_DETAIL'], 6., .06, .18))
    if '_REGION' in A: G.append(('REGION', A['_REGION'], 6., .06, .18))
    if '_FOLD' in A: x = A['_FOLD']; G.append(('FOLD', np.clip(x / max(np.percentile(np.abs(x), 98), 1e-6), -2, 2), 3., .15, .5))
    if 'JOINTS_0' in A:
        J, W = A['JOINTS_0'].astype(int), A['WEIGHTS_0'].astype(float); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); R = np.random.RandomState(1).normal(size=(J.max() + 1 if len(J) else 1, 6)); R /= np.linalg.norm(R, axis=1, keepdims=True)
        E = (R[J] * W[..., None]).sum(1)
        if np.ptp(E, 0).max() > 1e-4: G.append(('BONES', E, 25., .03, .08))
    return G
def bends(A):
    """Is this mesh skinned softly (weights shared between bones), so its shape changes with the pose?"""
    if 'JOINTS_0' not in A or not len(A['POSITION']): return False
    W = A['WEIGHTS_0']; return bool((W.max(1) < .98 * np.maximum(W.sum(1), 1e-9)).mean() > .002)
def random_poses(A, pivots, n=3, deg=35):
    """No clips to go by: every bone turned by itself about its own pivot."""
    from numpy.random import RandomState; r = RandomState(5); J, W = A['JOINTS_0'].astype(int), A['WEIGHTS_0'].astype(float); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); out = []
    for _ in range(n):
        a = r.normal(size=(len(pivots), 3)); a /= np.linalg.norm(a, axis=1, keepdims=True); t = np.radians(deg) * r.choice([-1, 1], len(pivots)); K = np.zeros((len(pivots), 3, 3)); K[:, 0, 1], K[:, 0, 2], K[:, 1, 0], K[:, 1, 2], K[:, 2, 0], K[:, 2, 1] = -a[:, 2], a[:, 1], a[:, 2], -a[:, 0], -a[:, 1], a[:, 0]; R = np.eye(3) + np.sin(t)[:, None, None] * K + (1 - np.cos(t))[:, None, None] * (K @ K)
        out.append(sum(W[:, k:k + 1] * (np.einsum('nij,nj->ni', R[J[:, k]], A['POSITION'] - pivots[J[:, k]]) + pivots[J[:, k]]) for k in range(J.shape[1])))
    return out
def gloss(J, i):
    m = J['materials'][i] if i is not None else {}; r = m.get('pbrMetallicRoughness', {}).get('roughnessFactor', 1.); e = m.get('extensions', {}).get('KHR_materials_clearcoat', {}); return .2 if e.get('clearcoatFactor', 0) > .3 or 'glass' in (m.get('extras') or {}) else r
def locks(A, F):
    """Never touch a triangle that hangs between two rigid parts: its corners keep their place."""
    L = np.zeros(len(A['POSITION']), np.uint8)
    if 'JOINTS_0' in A and len(F):
        W = A['WEIGHTS_0']; b = A['JOINTS_0'][np.arange(len(W)), W.argmax(1)].astype(int); rigid = W.max(1) > .995 * np.maximum(W.sum(1), 1e-9); t = F[((b[F[:, 0]] != b[F[:, 1]]) | (b[F[:, 1]] != b[F[:, 2]])) & rigid[F].any(1)]; L[t.ravel()] = 1
    return L
def run(prims, size, level='lossless', target=None, start=2.5, flags=(), samples=24000, loose=False, rough=None, lit=None, waive=None, poses=None, bent=(2.5, 13., 32.), tear=0, move=True, mirror=True):
    """prims: [(attributes, faces)]. Returns [(faces, report)]. The corners keep their numbers (unused ones can be dropped); where the engine moved some, dress(A, report) gives their new attributes."""
    tol = size * (LEVELS[level] if isinstance(level, str) else level); T = sum(len(F) for _, F in prims); blob = []; at = 0; jp = []
    def put(x, dt):
        nonlocal at; b = np.ascontiguousarray(x, dt).tobytes(); r = [at, len(b) // np.dtype(dt).itemsize]; b += b'\0' * (-len(b) % 4); blob.append(b); at += len(b); return r
    for n, (A, F) in enumerate(prims):
        G = groups(A, F, tol, rough[n] if rough else .8) if len(F) else []; G = [(q[0], q[1], *bent) if waive and waive[n] and q[0] == 'NORMAL' else q for q in G]; o = 0; g = []; X = []
        if len(F) and poses and poses[n]:                             # the mesh as its clips bend it: two poses steer the reduction, all are measured
            for i, Q in enumerate(poses[n]): G.append((f'POSE{i}' if i < 2 else f'pose{i}', (Q - Q.mean(0)) / tol, .4, 1.2, 3.))
        for nm, x, w, p95, p99, *sc in G: x = np.asarray(x, np.float32).reshape(len(A['POSITION']), -1); g.append(dict(sim=not nm.startswith('pose'), name=nm, at=o, dim=x.shape[1], w=w, p95=p95, p99=p99, scale=sc[0] if sc else 1.)); o += x.shape[1]; X.append(x)
        jp.append(dict(V=put(A['POSITION'], np.float32), I=put(F.ravel(), np.uint32), X=put(np.hstack(X) if X else np.zeros((0, 1)), np.float32), L=put(locks(A, F), np.uint8), **(dict(R=put((A['WEIGHTS_0'].max(1) > .995 * A['WEIGHTS_0'].sum(1)).astype(np.uint8), np.uint8)) if 'JOINTS_0' in A else {}), stride=max(o, 1), groups=g, tol=tol, keep=bool(lit and lit[n]), start=start, loose=loose, tear=tear, move=bool(move), mirror=bool(mirror), target=int(target * len(F) / T) if target else 0))
    with tempfile.TemporaryDirectory() as d:
        open(d + '/j.bin', 'wb').write(b''.join(blob)); json.dump(dict(bin=d + '/j.bin', out=d + '/o.json', prims=jp, weld=size * 1e-6, flags=list(flags), samples=samples), open(d + '/j.json', 'w')); r = subprocess.run(['node', '--max-old-space-size=8000', '--stack-size=4000', os.path.join(HERE, 'core.mjs'), d + '/j.json'], capture_output=True, text=True)
        if r.returncode: raise RuntimeError(r.stderr[-1500:])
        O = json.load(open(d + '/o.json')); B = np.fromfile(d + '/o.json.bin', np.uint32)
        for o, j in zip(O, jp):
            m = o.get('moved')
            if m: o['moved'] = dict(groups=j['groups'], **{k: (B[a // 4:a // 4 + n] if k in ('id', 'from') else B[a // 4:a // 4 + n].view(np.float32)).copy() for k, (a, n) in m.items()})
        return [(B[o['at'] // 4:o['at'] // 4 + o['n']].astype(np.int64).reshape(-1, 3), o) for o in O]

def dress(A, rep):
    """the attributes with the moved corners filled in: shading, texture place and paint from the engine's best fit, bone weights read off the full mesh there"""
    m = rep.get('moved'); B = dict(A)
    if not m or not len(m['id']): return B
    i = m['id'].astype(int); X = m['X'].reshape(len(i), -1); B['POSITION'] = A['POSITION'].copy(); B['POSITION'][i] = m['V'].reshape(-1, 3); fr, w = m['from'].reshape(-1, 3).astype(int), m['w'].reshape(-1, 3)
    for g in m['groups']:
        k = dict(NORMAL='NORMAL', UV='TEXCOORD_0', COLOR='COLOR_0').get(g['name'])
        if k: x = X[:, g['at']:g['at'] + g['dim']] / g['scale']; B[k] = A[k].copy(); B[k][i, :x.shape[1]] = np.clip(x, 0, max(1., A[k].max())) if k == 'COLOR_0' else x
    if 'JOINTS_0' in A:
        J, W = A['JOINTS_0'][fr].reshape(len(i), -1).astype(int), A['WEIGHTS_0'].astype(float); W = ((W / np.maximum(W.sum(1, keepdims=True), 1e-9))[fr] * w[..., None]).reshape(len(i), -1); nb = J.max() + 1 if len(J) else 1; S = np.zeros((len(i), nb))
        for c in range(J.shape[1]): np.add.at(S, (np.arange(len(i)), J[:, c]), W[:, c])
        o = np.argsort(-S, 1, kind='stable')[:, :4]; o = np.pad(o, ((0, 0), (0, 4 - o.shape[1]))) if o.shape[1] < 4 else o; q = np.take_along_axis(S, o, 1); q[:, min(4, nb):] = 0; q /= np.maximum(q.sum(1, keepdims=True), 1e-9); B['JOINTS_0'] = A['JOINTS_0'].copy(); B['WEIGHTS_0'] = A['WEIGHTS_0'].copy(); s = A['WEIGHTS_0'].sum(1).max() if len(A['WEIGHTS_0']) else 1; B['JOINTS_0'][i] = np.where(q > 0, o, 0); B['WEIGHTS_0'][i] = q * (s if s > 1.5 else 1)
    return B
# ---- Lab models
def clip_poses(m, n=5):
    """The most different poses the model's own clips reach (rest pose left out): posed vertices per mesh, only for soft meshes."""
    st = max(1, sum(len(p['A']['POSITION']) for p in m.P) // 3000); rest = np.vstack([p['A']['POSITION'][::st] for p in m.P]); C = []
    for a in m.J['animations']:
        if a.get('name') == 'Display': continue
        d = max(m._val(s['input']).max() for s in a['samplers']); C += [(a, d * k) for k in (.15, .4, .65, .9)]
    if not C: return None
    # compare shapes, not places: distances from a set of the model's own points
    q = np.random.RandomState(2).choice(len(rest), min(24, len(rest)), False); sig = lambda V: np.linalg.norm(V[:, None] - V[q][None], axis=2); S = [sig(np.vstack(m.points(a, t, st))) for a, t in C]; near = np.array([np.abs(x - sig(rest)).mean() for x in S]); pick = []
    while len(pick) < min(n, len(C)) and near.max() > 1e-6: i = int(near.argmax()); pick.append(C[i]); near = np.minimum(near, [np.abs(x - S[i]).mean() for x in S]); near[i] = 0
    if not pick: return None
    Q = [m.points(a, t) for a, t in pick]; return [[x[i] for x in Q] if bends(p['A']) else None for i, p in enumerate(m.P)]
def lab(mid, level='lossless', src=None, dry=False, **kw):
    """Reduce one model in place. It always starts from full detail: the commit it was last reduced from (kept in the file), or --from, or the file itself."""
    sys.path.insert(0, os.path.join(REPO, 'src', 'review')); import animate as an; t0 = time.time()
    with contextlib.redirect_stdout(io.StringIO()): m = an.Anim(mid, src)
    done = (m.J.get('asset', {}).get('extras') or {}).get('reduced')
    if done and not src: raise SystemExit(f"{mid} is already reduced ({done['from']} -> {done['to']}, full detail in commit {done.get('commit')}): use --from {done.get('commit')} so errors never add up")
    P = [(p['A'], p['F']) for p in m.P]; V = np.vstack([A['POSITION'] for A, F in P]); size = float(np.ptp(V, 0).max()); R = run(P, size, level, poses=clip_poses(m) if any(bends(A) for A, _ in P) else None, rough=[gloss(m.J, p['mat']) for p in m.P], lit=[p['mat'] is not None and max(m.J['materials'][p['mat']].get('emissiveFactor', [0])) > 0 and 'emissiveTexture' not in m.J['materials'][p['mat']] for p in m.P], **kw); a, b = sum(o['from'] for _, o in R), sum(o['to'] for _, o in R)
    for p, (F, o) in zip(m.P, R): p['F'] = F; p['A'] = dress(p['A'], o)
    rep = dict(id=mid, **{'from': int(a), 'to': int(b)}, level=level, kept=sum(not o['ok'] for _, o in R), worst=round(max([o['check']['d99'] for _, o in R if o['check']] or [0]), 2), s=round(time.time() - t0, 1), prims=[dict(n=o['from'], to=o['to'], tries=o['tries'], check=o['check']) for _, o in R])
    if not dry and b < a:
        com = src or subprocess.run(['git', '-C', REPO, 'log', '-1', '--format=%h', '--', m.src], capture_output=True, text=True).stdout.strip(); com = subprocess.run(['git', '-C', REPO, 'rev-parse', '--short', com], capture_output=True, text=True).stdout.strip()
        m.J.setdefault('asset', {}).setdefault('extras', {})['reduced'] = {'from': int(a), 'to': int(b), 'level': level, 'commit': com}
        path = os.path.join(REPO, m.src); old = open(path, 'rb').read()
        with contextlib.redirect_stdout(io.StringIO()): m.save()
        grow = os.path.getsize(path) / len(old)
        if b > .96 * a and grow > .99 or grow > 1.05: open(path, 'wb').write(old); rep.update(to=int(a), note='too little to gain: left as it was')
    return rep
def _one(a):
    try: return lab(*a[:1], **a[1])
    except (Exception, SystemExit) as e: return dict(id=a[0], error=str(e)[:400])

if __name__ == '__main__':
    av = sys.argv[1:]; opt = lambda n, d=None: av[av.index(n) + 1] if n in av else d
    if not av or av[0] not in ('lab', 'glb', 'batch'): raise SystemExit(__doc__)
    if av[0] == 'lab':
        import re; ids = []
        for x in av[1:]:
            if x.startswith('--'): break
            ids.append(x)
        if ids == ['all']: s = open(os.path.join(REPO, 'viewer.js')).read(); s = s[s.index('const MODELS = ['):]; ids = [i for i in re.findall(r"\{ id: ['\"]([^'\"]+)['\"],[^\n]*?key:", s) if i not in KEEP]
        from concurrent.futures import ProcessPoolExecutor, as_completed; log = opt('--log'); allr = []; kw = dict(level=opt('--level', 'lossless'), src=opt('--from'), dry='--dry' in av)
        with ProcessPoolExecutor(int(opt('--jobs', os.cpu_count() or 2))) as ex:
            for f in as_completed([ex.submit(_one, (i, kw)) for i in ids]):
                r = f.result(); allr.append(r); print(r['id'], r.get('error') or f"{r['from']} -> {r['to']}  -{100 - 100 * r['to'] / max(1, r['from']):.0f} %  surface moved at most {r['worst']} x tolerance (99 %)  meshes kept {r['kept']}/{len(r['prims'])}  {r['s']} s {r.get('note', '')}", flush=True)
        if log: json.dump(allr, open(log, 'w'))
        g = [r for r in allr if 'to' in r]; print(f"{len(g)} models: {sum(r['from'] for r in g)} -> {sum(r['to'] for r in g)} triangles, {len(allr) - len(g)} failed")
    else:
        flags = {k: v for k, v in (('level', opt('--level')), ('target', opt('--target')), ('map', opt('--map')), ('crisp', '--crisp' in av), ('strict', '--strict' in av), ('lods', '--lods' in av), ('pack', '--pack' in av), ('protect', opt('--protect')), ('engine', '--engine' in av)) if v}; flags.update({k: False for k in ('move', 'mirror', 'protect') if '--no-' + k in av}); flags['bake'] = '--no-bake' not in av; flags['hidden'] = '--keep-hidden' not in av
        try: flags['level'] = float(flags['level'])
        except (KeyError, ValueError): pass
        if av[0] == 'glb': raise SystemExit(subprocess.run(['node', '--max-old-space-size=8000', os.path.join(HERE, 'slim_cli.mjs'), av[1], av[2], json.dumps(flags)]).returncode)
        import batch; batch.main(av[1], av[2], flags, opt)
