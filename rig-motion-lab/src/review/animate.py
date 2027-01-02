"""Give a Lab model moving parts and its own clips, in place. Builds on sculpt.py (read its docstring for sel/info/add parts).

    from animate import *
    m = Anim('w20_sentry45')                             # starts from ANIMBASE in git, so a pass can be re-run
    m.info()                                             # parts, bones, clips
    m.slice([0, .1, 0], [0, 1, 0], s)                    # cut triangles along a plane (point, normal), so a part can come off with a clean edge
    m.part('slide', s, pivot=[0, .1, 0], parent='weapon')# new bone; the triangles of s (or of box=/parts=...) become a part of their own, both cut faces are closed
    m.bone('spin', 'weapon', [0, .1, .4])                # a bare bone; then m.rig(s, 'spin') or new parts with bone='spin'
    m.soft('tail', s, 'weapon', pivot, along=[0, 0, -1], length=.2)   # bends instead of hinging: weight grows 0..1 along a direction from the pivot
    m.drop('Inspect'); m.keep('Display')                 # remove clips
    m.play('Fire', 1.2, {'slide': dict(move=[(0, (0, 0, 0)), (.05, (0, 0, -.03)), (.16, (0, 0, 0))]),
                         'weapon': dict(rot=lambda t: spring(t, .03, 6) * X)}, loop=False, sound='shot', soundAt=.03)
    m.check(); m.save()                                  # check() samples every clip: ground contact, loop seam, jerks, reach

A track is dict(rot=, move=, scale=). Each is a function of the time array (seconds) returning n x 3, or keys [(t, (x, y, z)[, ease]), ...].
rot is degrees about the MODEL's axes at rest (x: nose down when positive, y: turns the nose to +X, z: rolls), applied y then x then z; for a wheel
or a rotor use spin(t, turns, axis) as rot (whole turns loop cleanly). move is metres along the model's axes. scale is a factor.
eases: 'io' smooth (default), 'in' speeds up, 'out' slows down, 'lin', 'back' overshoots a little, 'snap' (fast then settles), 'hold' (jump).
Helpers: X, Y, Z unit axes; wave(t, period, amp, phase) loops when the clip is a whole number of periods; noise(t, dur, amp, seed) loops;
spring(t, t0, amp, f=5, d=7) a kick that rings out; ramp(t, a, b) 0..1; pulse(t, a, b, up, down) 0..1..0.
play(..., speed=m/s the ground runs, power=[(t, k)...] engine flames 0..2, glow=[(t, k)...] brightness of every light in the model)."""
from sculpt import *
from sculpt import Model, REPO
ANIMBASE = 'cbd2433'                         # the models after the glass and glow pass
X, Y, Z = np.eye(3)
_c = lambda t: np.asarray(t, float)[:, None]
def wave(t, period, amp=1., phase=0.): return _c(np.sin(2 * np.pi * (np.asarray(t) / period + phase)) * amp)
def noise(t, dur, amp=1., seed=0, n=6):
    r = np.random.RandomState(seed); t = np.asarray(t); return _c(sum(r.uniform(.3, 1) / k ** .7 * np.sin(2 * np.pi * (k * t / dur + r.uniform())) for k in range(1, n + 1)) / 2 * amp)
def spring(t, t0, amp=1., f=5., d=7.): q = np.asarray(t) - t0; return _c(np.where(q > 0, amp * np.exp(-d * np.maximum(q, 0)) * np.sin(2 * np.pi * f * np.maximum(q, 0)) * 1.25, 0))
def _s(u): u = np.clip(u, 0, 1); return u * u * u * (u * (6 * u - 15) + 10)
def ramp(t, a, b): return _c(_s((np.asarray(t) - a) / max(b - a, 1e-9)))
def pulse(t, a, b, up=.2, down=.3): return ramp(t, a, a + up) * (1 - ramp(t, b - down, b))
class spin:
    """Rotation by whole turns about an axis: rot=spin(turns, 'x') over the clip, or spin(fn, axis) with fn(t) in turns."""
    def __init__(s, turns, axis='x'): s.k = turns; s.a = unit({'x': X, 'y': Y, 'z': Z}[axis] if isinstance(axis, str) else axis)
EASE = dict(io=_s, lin=lambda u: u, out=lambda u: 1 - (1 - u) ** 3, back=lambda u: 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, snap=lambda u: 1 - (1 - u) ** 6, hold=lambda u: (u >= 1).astype(float))
EASE['in'] = lambda u: u ** 3
def keys(K, t):
    K = sorted(K, key=lambda k: k[0]); out = np.tile(np.asarray(K[0][1], float), (len(t), 1))
    for a, b in zip(K, K[1:]):
        k = t > a[0] + 1e-9; u = np.clip((t[k] - a[0]) / max(b[0] - a[0], 1e-9), 0, 1); A, B = np.asarray(a[1], float), np.asarray(b[1], float); out[k] = A + (B - A) * EASE[b[2] if len(b) > 2 else 'io'](u)[:, None]
    return out
def qmul(a, b): x, y, z, w = np.moveaxis(a, -1, 0); X_, Y_, Z_, W = np.moveaxis(b, -1, 0); return np.stack([w * X_ + x * W + y * Z_ - z * Y_, w * Y_ - x * Z_ + y * W + z * X_, w * Z_ + x * Y_ - y * X_ + z * W, w * W - x * X_ - y * Y_ - z * Z_], -1)
def qaxis(a, deg): h = np.radians(np.asarray(deg, float)) / 2; return np.c_[np.sin(h)[:, None] * unit(a), np.cos(h)]
def qmat(R):
    from scipy.spatial.transform import Rotation; return Rotation.from_matrix(R).as_quat()
def rotq(v): return qmul(qmul(qaxis(Y, v[:, 1]), qaxis(X, v[:, 0])), qaxis(Z, v[:, 2]))
def rmat(q): x, y, z, w = np.moveaxis(q, -1, 0); return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(q.shape[:-1] + (3, 3))
def _tpose():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'motion'); p in sys.path or sys.path.append(p); import tpose; return tpose
class Anim(Model):
    def __init__(g, mid, base=ANIMBASE): super().__init__(mid, base); g.J.setdefault('animations', []); g.S = None; ex = (g.J.get('skins') or [{}])[0].get('extras') or {}; ex.get('bound') == 'sculpt' and _tpose().lay(g)
    # ---- moving parts
    def bone(g, name, parent, pivot):
        """New bone at a point (model metres), child of parent. Its rest axes are the model's axes."""
        assert g.joints, 'this model has no skin: use node(name) tracks'; assert name not in g.bones, name + ' exists'
        N = g.J['nodes']; pi = g.joints[g.bones.index(parent)]; T = np.eye(4); T[:3, 3] = pivot; L = np.linalg.inv(g.W[pi]) @ T; sc = np.linalg.norm(L[:3, :3], axis=0)
        N.append(dict(name=name, translation=L[:3, 3].tolist(), rotation=qmat(L[:3, :3] / sc).tolist(), **({'scale': sc.tolist()} if np.abs(sc - 1).max() > 1e-6 else {}))); i = len(N) - 1; N[pi].setdefault('children', []).append(i)
        used = {n['skin'] for n in N if 'skin' in n}
        for k, sk in enumerate(g.J['skins']):
            if k not in used and k: continue
            I = g.acc(sk['inverseBindMatrices'], raw=True) if '_new' not in g.J['accessors'][sk['inverseBindMatrices']] else g.J['accessors'][sk['inverseBindMatrices']]['_new']
            M = g.W[sk['joints'][0]] @ np.asarray(I[0], float).reshape(4, 4).T                 # bind space -> model space (usually identity)
            sk['joints'].append(i); I = np.vstack([I, (np.linalg.inv(T) @ M).T.reshape(1, 16)]).astype(np.float32); g.J['accessors'].append(dict(_new=I, componentType=5126, count=len(I), type='MAT4')); sk['inverseBindMatrices'] = len(g.J['accessors']) - 1
        g.world(); g.joints = g.J['skins'][0]['joints']; g.bones = [N[j].get('name', str(j)) for j in g.joints]; return name
    def rig(g, s, bone):
        """These vertices follow one bone, rigidly."""
        for p, k in zip(g.P, s):
            if k.any(): p['A']['JOINTS_0'] = p['A']['JOINTS_0'].copy(); p['A']['JOINTS_0'][k] = 0; p['A']['JOINTS_0'][k, 0] = g.bones.index(bone); p['A']['WEIGHTS_0'][k] = [1, 0, 0, 0]
    def soft(g, name, s, parent, pivot, along, length, start=0.):
        """New bone that bends a region: the weight goes 0 to 1 over `length` along a direction, measured from the pivot (+start)."""
        if name not in g.bones: g.bone(name, parent, pivot)
        d = unit(along); b = g.bones.index(name)
        for p, k in zip(g.P, s):
            if not k.any(): continue
            w = _s(((p['A']['POSITION'][k] - pivot) @ d - start) / length); J_, W_ = p['A']['JOINTS_0'].copy(), p['A']['WEIGHTS_0'].copy().astype(float); W_ /= np.maximum(W_.sum(1, keepdims=True), 1e-9); r = np.where(k)[0]; q = W_[r].argmin(1); lost = W_[r, q]; W_[r, q] = 0; W_[r] *= ((1 - w) / np.maximum(1 - lost, 1e-9))[:, None]; J_[r, q] = b; W_[r, q] = w; p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J_, W_
    def slice(g, point, normal, s=None):
        """Cut every selected triangle along a plane. Selections made before are stale."""
        n = unit(normal); s = s or g.sel()
        for p, k in zip(g.P, s):
            V, F = p['A']['POSITION'], p['F']; d = (V - np.asarray(point, float)) @ n; eps = 1e-6 * max(np.ptp(V, 0).max(), 1e-9) if len(V) else 0; d = np.where(np.abs(d) < eps, 0, d); q = d[F]; hit = (q.max(1) > 0) & (q.min(1) < 0) & k[F].all(1)
            if not hit.any(): continue
            H = F[hit]; E = np.sort(np.vstack([H[:, [0, 1]], H[:, [1, 2]], H[:, [2, 0]]]), 1); E = E[d[E[:, 0]] * d[E[:, 1]] < 0]; E = np.unique(E, axis=0); u = d[E[:, 0]] / (d[E[:, 0]] - d[E[:, 1]]); base = len(V); idx = {(a, b): base + i for i, (a, b) in enumerate(map(tuple, E))}
            for a in list(p['A']):
                x = p['A'][a]; y = x[np.where(u < .5, E[:, 0], E[:, 1])] if a == 'JOINTS_0' or a == 'WEIGHTS_0' else x[E[:, 0]] + (x[E[:, 1]] - x[E[:, 0]]) * u[:, None]; p['A'][a] = np.vstack([x, unit(y) if a == 'NORMAL' else y]).astype(x.dtype if a == 'JOINTS_0' else float)
            out = []
            for tri in H:
                sg = np.sign(d[tri]).astype(int); poly = []
                for i in range(3):
                    a, b = tri[i], tri[(i + 1) % 3]; poly.append((a, sg[i]))
                    if sg[i] * sg[(i + 1) % 3] < 0: poly.append((idx[(min(a, b), max(a, b))], 0))
                for side in (1, -1): r = [v for v, z in poly if z != -side]; out += [[r[0], r[i], r[i + 1]] for i in range(1, len(r) - 1)]
            p['F'] = np.vstack([F[~hit], np.array(out, np.int64)])
        g._lab()
    def part(g, name, s, pivot, parent=None, cap=(.03, .03, .035), rough=.6, metal=.5, inside=0.):
        """Make the triangles inside selection s a part of their own on a new bone (an existing one if name is a bone). The hole it leaves and its own open side
        are closed with dark faces (cap=None: leave open). inside: the hole's cover is sunk this far (metres), so it doesn't flicker against the part's own cover."""
        parent = parent or ('weapon' if 'weapon' in g.bones else 'body' if 'body' in g.bones else g.bones[0])
        if name not in g.bones: g.bone(name, parent, pivot)
        loops = []; b = g.bones.index(name); w = {}; wid = lambda v: w.setdefault(tuple(np.round(v * 2e4).astype(int)), len(w)); pos = {}; inn, outn = set(), set()
        for p, k in zip(g.P, s):
            f = k[p['F']].all(1)
            V = p['A']['POSITION']; ids = np.array([wid(v) for v in V]) if len(V) else np.zeros(0, int); [pos.setdefault(i, v) for i, v in zip(ids, V)]
            for tri, q in zip(ids[p['F']], f): (inn if q else outn).update(((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])))
            if not f.any(): continue
            u, F2 = np.unique(p['F'][f], return_inverse=True); n = len(V); p['A'] = {a: np.vstack([x, x[u]]) for a, x in p['A'].items()}; F = p['F'].copy(); F[f] = F2.reshape(-1, 3) + n; p['F'] = F; J_, W_ = p['A']['JOINTS_0'].copy(), p['A']['WEIGHTS_0'].copy(); J_[n:] = 0; J_[n:, 0] = b; W_[n:] = [1, 0, 0, 0]; p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J_, W_
        rim = {e for e in inn if (e[1], e[0]) not in inn and (e[1], e[0]) in outn}; nx = {}
        for a, c in rim: nx.setdefault(a, []).append(c)
        while nx:
            a = next(iter(nx)); L = [a]
            while nx.get(L[-1]):
                c = nx[L[-1]].pop(); nx.pop(L[-1]) if not nx[L[-1]] else None
                if c == a: break
                L.append(c)
            else: nx.pop(L[-1], None)
            if len(L) > 2: loops.append(np.array([pos[i] for i in L]))
        g._lab(); print(name, 'part:', sum(int(k[p['F']].all(1).sum()) if len(k) == len(p['A']['POSITION']) else 0 for p, k in zip(g.P, g.sel(bone=name))), 'triangles,', len(loops), 'cut loop(s)')
        if cap is not None:
            for L in loops:
                c = L.mean(0); n = len(L); nr = unit(sum(np.cross(L[i] - c, L[(i + 1) % n] - c) for i in range(n))); fan = [[n, i, (i + 1) % n] for i in range(n)]      # the loop runs along the part's own edge: reversed for its own cover
                kw = dict(color=cap, rough=rough, metal=metal, wear=0); g.add(np.vstack([L, c]), [[a, c_, b_] for a, b_, c_ in fan], bone=name, **kw); g.add(np.vstack([L, c]) + nr * inside * 1., fan, bone=parent, **kw)
        return name
    # ---- clips
    def drop(g, *names): g.J['animations'] = [a for a in g.J['animations'] if a.get('name') not in names]
    def keep(g, *names): g.J['animations'] = [a for a in g.J['animations'] if a.get('name') in names]
    def clips(g): return [a.get('name') for a in g.J['animations']]
    def order(g, *names): g.J['animations'].sort(key=lambda a: names.index(a['name']) if a['name'] in names else 99)
    def node(g, name): return g.joints[g.bones.index(name)] if name in g.bones else next(i for i, n in enumerate(g.J['nodes']) if n.get('name') == name)
    def _new(g, v): v = np.asarray(v, np.float32); g.J['accessors'].append(dict(_new=v, componentType=5126, count=len(v), type=TN[v.shape[1]], min=1)); return len(g.J['accessors']) - 1
    def play(g, name, dur, tracks, loop=True, speed=0., sound=None, soundAt=0., power=None, glow=None, fps=30, extend=False):
        """New clip (replaces one of the same name). extend=True: keep the clip's other channels and only add or replace these."""
        t = np.linspace(0, dur, max(2, int(round(dur * fps)) + 1)); old = next((a for a in g.J['animations'] if a.get('name') == name), None); N = g.J['nodes']
        A = old if extend and old else dict(name=name, channels=[], samplers=[]); A['extras'] = {**(A.get('extras') or {}), 'loop': bool(loop), 'speed': float(speed)}
        for k, v in (('sound', sound), ('power', power), ('glow', glow)): A['extras'].update({k: v}) if v is not None else None
        if sound: A['extras']['soundAt'] = float(soundAt)
        ex = []
        for K in [v for tr in tracks.values() for v in tr.values() if isinstance(v, (list, tuple))]: ex += [float(k[0]) for k in K]
        t = np.unique(np.round(np.r_[t, [e for e in ex if 0 <= e <= dur]], 5))
        for b, tr in tracks.items():
            ni = g.node(b); n = N[ni]; Wp = g.W[g.par[ni]][:3, :3] if ni in g.par else np.eye(3); sc = np.linalg.norm(Wp, axis=0); Q = qmat(Wp / sc); Qi = Q * [-1, -1, -1, 1]
            for path, v in tr.items():
                if isinstance(v, spin): u = np.asarray(v.k(t) if callable(v.k) else v.k * t / dur, float).ravel(); D = qaxis(v.a, u * 360)
                else:
                    x = keys(v, t) if isinstance(v, (list, tuple)) else np.asarray(v(t), float); x = np.broadcast_to(x, (len(t), 3)) if x.ndim < 2 or x.shape[1] == 1 else x; D = rotq(x) if path == 'rot' else x
                if path == 'rot': q = qmul(qmul(qmul(np.broadcast_to(Qi, D.shape), D), np.broadcast_to(Q, D.shape)), np.broadcast_to(np.array(n.get('rotation', [0, 0, 0, 1]), float), D.shape)); f = np.cumprod(np.r_[1, np.where((q[1:] * q[:-1]).sum(1) < 0, -1, 1)]); out, pt = q * f[:, None], 'rotation'
                elif path == 'move': out, pt = np.array(n.get('translation', [0, 0, 0]), float) + D @ np.linalg.inv(Wp).T, 'translation'
                elif path == 'scale': out, pt = np.array(n.get('scale', [1, 1, 1]), float) * D, 'scale'
                else: raise KeyError(path)
                assert np.isfinite(out).all(), f'{name}/{b}/{path}'
                T, O = _thin(t, out, 2e-4 if pt == 'rotation' else 2e-4 * max(1e-3, np.ptp(out, 0).max())); A['channels'] = [c for c in A['channels'] if not (c['target'].get('node') == ni and c['target']['path'] == pt)]
                A['samplers'].append(dict(input=g._new(T[:, None]), output=g._new(O), interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=ni, path=pt)))
        # a clip must last its full length even if every track was thinned
        if old is None: g.J['animations'].append(A)
        elif old is not A: g.J['animations'][g.J['animations'].index(old)] = A
        return A
    def _val(g, i): a = g.J['accessors'][i]; return np.asarray(a['_new'], float) if '_new' in a else np.asarray(g.acc(i), float)
    def pose(g, clip, t):
        """World matrices of all nodes at a time of a clip (as the viewer plays it)."""
        N = g.J['nodes']; T = {}
        for c in clip['channels']:
            s = clip['samplers'][c['sampler']]; q, v = g._val(s['input']).ravel(), g._val(s['output']); i = int(np.clip(np.searchsorted(q, t, 'right') - 1, 0, max(len(q) - 2, 0)))
            if s.get('interpolation') == 'CUBICSPLINE': v = v[1::3]
            j = min(i + 1, len(q) - 1); u = np.clip((t - q[i]) / max(q[j] - q[i], 1e-9), 0, 1); a, b = v[i], v[j]
            if c['target']['path'] == 'rotation' and a @ b < 0: b = -b
            r = a + (b - a) * u; T[(c['target']['node'], c['target']['path'])] = unit(r) if c['target']['path'] == 'rotation' else r
        W = {}
        def f(i):
            if i in W: return W[i]
            n = N[i]; M = np.eye(4); M[:3, :3] = rmat(np.asarray(T.get((i, 'rotation'), n.get('rotation', [0, 0, 0, 1])), float)) * np.asarray(T.get((i, 'scale'), n.get('scale', [1, 1, 1])), float); M[:3, 3] = T.get((i, 'translation'), n.get('translation', [0, 0, 0]))
            if 'matrix' in n: M = np.array(n['matrix'], float).reshape(4, 4).T
            W[i] = f(g.par[i]) @ M if i in g.par else M; return W[i]
        for i in range(len(N)): f(i)
        return W
    def points(g, clip, t, step=1):
        """Vertices at a time of a clip: list per primitive."""
        W = g.pose(clip, t); out = []
        if g.joints: B = np.stack([W[j] @ np.linalg.inv(g.W[j]) for j in g.joints])
        for p in g.P:
            V = p['A']['POSITION'][::step]; H = np.c_[V, np.ones(len(V))]
            if 'JOINTS_0' in p['A'] and g.joints and len(V): j, w = p['A']['JOINTS_0'][::step].astype(int), p['A']['WEIGHTS_0'][::step].astype(float); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); out.append(np.einsum('nk,nkij,nj->ni', w, B[j], H)[:, :3])
            else: M = W[p['node']] @ np.linalg.inv(g.W[p['node']]) if len(V) else np.eye(4); out.append((H @ M.T)[:, :3])
        return out
    def check(g, only=None, n=24):
        """Table per clip: lowest point against the rest pose (negative = through the ground), highest reach, loop seam (jump between the last and the first frame, compared with a normal frame step), and the biggest single-frame move."""
        st = max(1, sum(len(p['A']['POSITION']) for p in g.P) // 6000); R = np.vstack([p['A']['POSITION'][::st] for p in g.P]); y0 = R[:, 1].min(); size = np.ptp(R, 0).max(); bad = 0
        for a in g.J['animations']:
            if only and a['name'] not in only: continue
            dur = max(g._val(s['input']).max() for s in a['samplers']); T = np.linspace(0, dur, n, endpoint=False); P = [np.vstack(g.points(a, t, st)) for t in T]; low = min(p[:, 1].min() for p in P) - y0; far = max(np.linalg.norm(p - R.mean(0), axis=1).max() for p in P) / size; e = min(1 / 60, dur / 50)
            seam = np.linalg.norm(np.vstack(g.points(a, dur, st)) - P[0], axis=1).max() / size; vin = (np.vstack(g.points(a, dur, st)) - np.vstack(g.points(a, dur - e, st))) / e; vout = (np.vstack(g.points(a, e, st)) - P[0]) / e; kink = np.linalg.norm(vin - vout, axis=1).max() / size; mv = max(np.linalg.norm(p - P[0], axis=1).max() for p in P) / size
            w = []; loop = (a.get('extras') or {}).get('loop', True)
            if low < -.02 * size: w.append('THROUGH THE GROUND')
            if loop and seam > .004: w.append('LOOP JUMPS')
            if loop and kink > .5: w.append('loop kink')
            if mv < .002: w.append('barely moves')
            print(f"  {a['name'][:24]:24s} {dur:5.2f}s {'loop' if loop else 'once'} low {low:+.3f} m  reach {far:.2f}  moves {mv:.3f}  seam {seam:.4f} kink {kink:.2f} {' '.join(w)}"); bad += bool(w)
        return bad
    def save(g, out=None):
        for a in g.J['animations']:                                   # drop samplers no channel uses
            u = sorted({c['sampler'] for c in a['channels']}); a['samplers'] = [a['samplers'][i] for i in u]; [c.update(sampler=u.index(c['sampler'])) for c in a['channels']]
        if g.S: _tpose().settle(g)      # T-pose skeleton, skin bound as sculpted (src/motion/tpose.py)
        super().save(out); g.S and _tpose().lay_again(g); print('  clips', ', '.join(g.clips()), '| bones', len(g.bones))
def _thin(t, v, eps):
    """Drop keys that a straight line between their neighbours already gives (Douglas-Peucker on the time axis)."""
    keep = np.zeros(len(t), bool); keep[[0, -1]] = True; st = [(0, len(t) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        u = ((t[a + 1:b] - t[a]) / (t[b] - t[a]))[:, None]; e = np.abs(v[a] + (v[b] - v[a]) * u - v[a + 1:b]).max(1); i = int(e.argmax())
        if e[i] > eps: i += a + 1; keep[i] = True; st += [(a, i), (i, b)]
    return t[keep], v[keep]
if __name__ == '__main__': q = Anim(sys.argv[1], None if '--now' in sys.argv else ANIMBASE); q.info(rows=60); q.check()
