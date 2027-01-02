"""Rigs for one-piece Tripo models. The mesh is one skin, so bones are laid by hand and every point follows the bone that is nearest THROUGH the body
(distance walked inside a voxel copy of it): an arm does not take the wing beside it along. `k` is the width of the bend: small for armour, wide for flesh.
Legs are placed by where the foot has to be (two-bone solve in the walking plane), so feet stay put on the ground."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from animate import *
from scipy.sparse.csgraph import dijkstra
v3 = lambda x=0, y=0, z=0: np.array([x, y, z], float)
wv = lambda t, T, a=1., p=0.: a * np.sin(2 * np.pi * (np.asarray(t, float) / T + p))
vec = lambda x=0, y=0, z=0: np.stack(np.broadcast_arrays(*[np.asarray(q, float) for q in (x, y, z)]), 1) if any(np.ndim(q) for q in (x, y, z)) else np.array([[x, y, z]], float)
sm = lambda t, a, b: _q(np.clip((np.asarray(t, float) - a) / max(b - a, 1e-9), 0, 1)); _q = lambda u: u * u * u * (u * (6 * u - 15) + 10)
hump = lambda t, a, b, up=.3, down=.4: sm(t, a, a + up) * (1 - sm(t, b - down, b))
kick = lambda t, t0, a=1., f=4., d=6.: np.where(np.asarray(t) > t0, a * np.exp(-d * np.maximum(np.asarray(t) - t0, 0)) * np.sin(2 * np.pi * f * np.maximum(np.asarray(t) - t0, 0)) * 1.25, 0)
class Tripo(Anim):
    def __init__(g, mid, folder='/tmp/f/full'):
        import sculpt; old = sculpt.REPO; sculpt.REPO = folder
        try: Anim.__init__(g, mid, None)
        finally: sculpt.REPO = old
        g.finished = None; g.J['asset'].setdefault('extras', {}).pop('finished', None); g.size = float(np.ptp(np.vstack([p['A']['POSITION'] for p in g.P]), 0).max()); g.piv = {}; g.feet = {}
    def turn(g):
        """the model looks the other way"""
        for p in g.P:
            for a in ('POSITION', 'NORMAL'): p['A'][a] = p['A'][a] * [-1, 1, -1]
        g._lab()
    def lay(g, bones, k=.012, res=150, keep=('root', 'body')):
        """bones: name -> (parent, pivot, [end or list of polylines][, reach]); polylines run from the pivot. reach > 0 (metres): this bone wins ground from its neighbours."""
        V = np.vstack([p['A']['POSITION'] for p in g.P]); lo, h = V.min(0) - 1e-6, g.size / res; T = np.vstack([p['A']['POSITION'][p['F']].reshape(-1, 9) for p in g.P]).reshape(-1, 3, 3); n = np.ceil(np.ptp(V, 0) / h).astype(int) + 4; G = np.zeros(n, bool)
        ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); m = np.ceil(np.sqrt(ar) / h * 1.6).astype(int) + 1
        for q in np.unique(np.minimum(m, 24)):
            w = np.minimum(m, 24) == q; a, b = np.meshgrid(np.arange(q + 1) / q, np.arange(q + 1) / q); o = (a + b) <= 1 + 1e-9; a, b = a[o], b[o]; X = T[w][:, None, 0] * (1 - a - b)[None, :, None] + T[w][:, None, 1] * a[None, :, None] + T[w][:, None, 2] * b[None, :, None]; i = ((X.reshape(-1, 3) - lo) / h).astype(int) + 2; G[i[:, 0], i[:, 1], i[:, 2]] = True
        from scipy import ndimage; G = ndimage.binary_fill_holes(G); idx = -np.ones(n, int); C = np.argwhere(G); idx[G] = np.arange(len(C)); P = (C - 1.5) * h + lo; r, c, d = [], [], []
        for o in [(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if (x, y, z) > (0, 0, 0)]: q = C + o; j = idx[q[:, 0], q[:, 1], q[:, 2]]; w = j >= 0; r.append(np.where(w)[0]); c.append(j[w]); d.append(np.full(w.sum(), np.linalg.norm(o) * h))
        M = coo_matrix((np.concatenate(d), (np.concatenate(r), np.concatenate(c))), (len(C),) * 2).tocsr(); tr = cKDTree(P); D = []; names = list(bones)
        for name in names:
            pa, pv, ends = bones[name][:3]; ends = ends if isinstance(ends, list) else [ends]; S = []
            for e in ends:
                e = np.atleast_2d(np.asarray(e, float)); L = np.vstack([pv, e]) if len(e) == 1 or not np.allclose(e[0], pv) else e
                for a, b in zip(L, L[1:]): S.append(a + (b - a) * np.linspace(0.04, 1, max(2, int(np.linalg.norm(b - a) / h * 1.5)))[:, None])
            s = np.unique(tr.query(np.vstack(S))[1]); D.append(dijkstra(M, False, s, min_only=True) - (bones[name][3] if len(bones[name]) > 3 else 0))
        D = np.array(D).T; near = tr.query(V)[1]; D = D[near]; D = np.where(np.isfinite(D), D, 1e3); D -= D.min(1, keepdims=True); w = np.exp(-(D / (k * g.size)) ** 1.5); w[w < .04] = 0; o = np.argsort(-w, 1)[:, :4]; W = np.take_along_axis(w, o, 1); W /= W.sum(1, keepdims=True); short = 4 - W.shape[1]; W, o = np.pad(W, ((0, 0), (0, short))), np.pad(o, ((0, 0), (0, short)))
        for name in names: pa, pv = bones[name][:2]; g.bone(name, pa if pa in g.bones else 'body' if 'body' in g.bones else g.bones[0], np.asarray(pv, float)); g.piv[name] = np.asarray(pv, float)
        at = np.array([g.bones.index(b) for b in names]); i = 0
        for p in g.P: q = len(p['A']['POSITION']); p['A']['JOINTS_0'] = np.where(W[i:i + q] > 0, at[o[i:i + q]], 0); p['A']['WEIGHTS_0'] = W[i:i + q].copy(); i += q
        g.soup = (V, at[o[:, 0]]); g.part_ways({n: bones[n][0] for n in names}); return dict(zip(names, np.bincount(o[:, 0], minlength=len(names))))
    flesh = False
    def part_ways(g, up):
        """Limbs that only touch (a hand on the skirt, a wing on an arm) grew together in Tripo's skin: the bridge goes, both sides are closed, and no point listens to both."""
        J = g.bones; n = len(J); core = {'hips', 'spine', 'chest', 'neck', 'head', 'tail1', 'tail2', 'tail3', 'tail4'}; near = np.eye(n, dtype=bool)
        for a in up:
            for b in up:
                if up[a] == b or up[b] == a or (up[a] == up[b] and not {a[:5], b[:5]} == {'thigh'}) or ({a, b} <= core and (up.get(up[a]) == b or up.get(up[b]) == a)) or (g.flesh and (up.get(up[a]) == b or up.get(up[b]) == a or up[a] == up.get(up[b]) or up[b] == up.get(up[a]) or {a, b} <= {'chest', 'neck', 'head', 'jaw', 'spine'})) and not (getattr(g, 'apart', None) and {a[:3], b[:3]} & {'arm', 'for', 'han'} and {a, b} & {'spine', 'hips'}): near[J.index(a), J.index(b)] = near[J.index(b), J.index(a)] = True
        p = g.P[0]; assert len(g.P) == 1; V = p['A']['POSITION']; _, W = np.unique(np.round(V / g.size * 1e5).astype(np.int64), axis=0, return_inverse=True); W = W.ravel(); JN, WT = p['A']['JOINTS_0'].astype(int), p['A']['WEIGHTS_0'].astype(float); dom = JN[np.arange(len(V)), WT.argmax(1)]; WT = np.where(near[dom[:, None], JN], WT, 0); p['A']['WEIGHTS_0'] = WT / WT.sum(1, keepdims=True)
        F = p['F']; q = dom[F]; bad = ~(near[q[:, 0], q[:, 1]] & near[q[:, 1], q[:, 2]] & near[q[:, 0], q[:, 2]]); g.cut = int(bad.sum())
        if not bad.any(): return
        E0 = {tuple(e) for e in np.vstack([W[F[bad]][:, [0, 1]], W[F[bad]][:, [1, 2]], W[F[bad]][:, [2, 0]]]).tolist()}; F = F[~bad]; Q = W[F]; E = np.vstack([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]); C = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); has = set(map(tuple, E.tolist())); nx = {}
        for (a, b), (ca, cb) in zip(E.tolist(), C.tolist()):
            if (b, a) in E0 and (b, a) not in has: nx.setdefault(b, []).append((a, cb, ca))
        new = []; shut = 0
        while nx:
            s0 = next(iter(nx)); path = []; v = s0
            while v in nx and len(path) < 400: a, c, _ = nx[v].pop(); (nx.pop(v) if not nx[v] else None); path.append(c); v = a
            if v == s0 and len(path) > 2:
                P = V[path]; c = P.mean(0); k = int(np.linalg.norm(P - c, axis=1).argmin()); path = path[k:] + path[:k]
                for i in range(1, len(path) - 1):
                    t = (path[0], path[i], path[i + 1]); d = dom[list(t)]
                    if near[d[0], d[1]] and near[d[1], d[2]] and near[d[0], d[2]]: new.append(t)
                shut += 1
        F0, F = p['F'], np.vstack([F, np.array(new, int).reshape(-1, 3)]); N = W.max() + 1; co = lambda T: connected_components(coo_matrix((np.ones(len(T) * 2), (np.r_[W[T[:, 0]], W[T[:, 1]]], np.r_[W[T[:, 1]], W[T[:, 2]]])), (N, N)), False)[1]
        l0, l = co(F0), co(F); n0, n1 = np.bincount(l0[W[F0[:, 0]]], minlength=N)[l0], np.bincount(l[W[F[:, 0]]], minlength=N)[l]; crumb = (n1 < 90) & (n0 > 90); F = F[~crumb[W[F[:, 0]]]]            # crumbs of the bridge that hang in the air now
        p['F'] = F; g._lab(); print('  parted: %d triangles out, %d openings closed with %d' % (g.cut, shut, len(new)))
    def picture(g, out, px=620):
        """who follows whom, in colours: front, left, right"""
        V, b = g.soup; r = np.random.RandomState(4); col = r.randint(60, 255, (200, 3)); L = []; s = px / g.size
        for h, d, sg in ((0, 2, 1), (2, 0, 1), (2, 0, -1)):
            x = V[:, h] * (-1 if (h == 2 and sg > 0) else 1); lo = x.min(); H = int(np.ptp(V[:, 1]) * s) + 8; im = np.zeros((H, int(np.ptp(x) * s) + 8, 3), np.uint8); o = np.argsort(V[:, d] * sg); X = ((x - lo) * s).astype(int) + 3; Y = H - 4 - (V[:, 1] * s - V[:, 1].min() * s).astype(int)
            for i, j in ((0, 0), (1, 0), (0, 1), (1, 1)): im[np.clip(Y[o] + j, 0, H - 1), np.clip(X[o] + i, 0, im.shape[1] - 1)] = col[b[o]]
            for n, p in g.piv.items(): q = (int((p[h] * (-1 if (h == 2 and sg > 0) else 1) - lo) * s) + 3, int(H - 4 - (p[1] - V[:, 1].min()) * s)); cv2.circle(im, q, 3, (255, 255, 255), -1)
            L.append(im)
        cv2.imwrite(out, np.hstack(L))
    def carve(g, name, parent, pivot, planes, fn=None, cap=(.02, .02, .022), near=.05, **kw):
        """A piece of a one-piece mesh becomes a part of its own: everything on the inner side of all planes [(point, normal into the piece), ...] and inside fn(points). Cut clean along
        the planes, jagged only where fn decides; both cut faces closed."""
        pl = [(np.asarray(a, float), unit(np.asarray(b, float))) for a, b in planes]; e = 2e-6 * g.size
        for i, (a, n) in enumerate(pl):
            def sel(P):
                k = np.ones(len(P), bool)
                for j, (c, q) in enumerate(pl): k &= ((P - c) @ q > -near * g.size) if j != i else True
                return k & (fn(P) if fn and kw.get('tight') else True)
            g.slice(a, n, g.sel(fn=sel))
        def inside(P):
            k = np.ones(len(P), bool)
            for c, q in pl: k &= (P - c) @ q > -e
            return k & (fn(P) if fn else True)
        s = g.sel(fn=inside); assert any(k.any() for k in s), name + ': nothing there'; g.part(name, s, np.asarray(pivot, float), parent, cap=cap, rough=.55, metal=.4); g.piv[name] = np.asarray(pivot, float); return name
    def flash(g, at, inside): g.bone('flash', 'weapon' if 'weapon' in g.bones else 'body', inside); g.reach = np.asarray(at, float) - np.asarray(inside, float); return g.reach
    def pops(g, times, hold=.05):
        K = [(0, (0, 0, 0))]
        for t in times: K += [(t - .001, (0, 0, 0)), (t, tuple(g.reach), 'hold'), (t + hold, tuple(g.reach)), (t + hold + .001, (0, 0, 0), 'hold')]
        return K
    # ---- legs
    def leg(g, name, hip, knee, ankle, toe, parent, x_shin=None, reach=(0, 0, 0)):
        """bones thigh.<name>, shin.<name>, foot.<name> for lay(); x_shin: points the shin passes (a hock)"""
        hip, knee, ankle, toe = (np.asarray(q, float) for q in (hip, knee, ankle, toe)); g.feet[name] = (hip, knee, ankle, toe); sh = [np.vstack([knee] + [np.asarray(q, float) for q in (x_shin or [])] + [ankle])]
        return {'thigh.' + name: (parent, hip, knee, reach[0]), 'shin.' + name: ('thigh.' + name, knee, sh, reach[1]), 'foot.' + name: ('shin.' + name, ankle, toe, reach[2])}
    def step(g, name, dz, dy, pitch=0., hipmove=0.):
        """tracks that put the ankle dz, dy away from where it stands (arrays over time), while the hip itself has moved by hipmove = (z, y) arrays; pitch: foot, toe down positive, degrees"""
        H, K, A, _ = g.feet[name]; hz, hy = hipmove if isinstance(hipmove, tuple) else (0., 0.); a, b = K[[2, 1]] - H[[2, 1]], A[[2, 1]] - K[[2, 1]]; l1, l2 = np.linalg.norm(a), np.linalg.norm(b); r = A[[2, 1]] - H[[2, 1]]; tz, ty = r[0] + dz - hz, r[1] + dy - hy
        L = np.hypot(tz, ty); q = np.clip(L, abs(l1 - l2) + 1e-6, (l1 + l2) * .9995); sg = np.sign(a[0] * r[1] - a[1] * r[0]) or 1.; ang = lambda z, y: np.arctan2(z, -y); base = ang(tz, ty); u = np.arccos(np.clip((l1 * l1 + q * q - l2 * l2) / (2 * l1 * q), -1, 1))
        # side of the bend as in the rest pose
        r0 = ang(*r); s0 = np.sign(np.sin(ang(*a) - r0)) or 1.; th = base + s0 * u; kz, ky = l1 * np.sin(th), -l1 * np.cos(th); e = q / np.maximum(L, 1e-9); sh = ang(tz * e - kz, ty * e - ky); un = lambda x: np.degrees((x + np.pi) % (2 * np.pi) - np.pi); d1, d2 = un(th - ang(*a)), un(sh - ang(*b))
        return {'thigh.' + name: dict(rot=(-d1)), 'shin.' + name: dict(rot=(-(d2 - d1))), 'foot.' + name: dict(rot=(d2 + pitch))}
    def tracks(g, d):
        """arrays of degrees about X (or n x 3) to functions for play()"""
        return {b: {p: a if isinstance(a, (list, spin)) or callable(a) else g._at(a) for p, a in tr.items()} for b, tr in d.items()}
    def _at(g, a):
        a = np.asarray(a, float); a = vec(a) if a.ndim < 2 else a; T = g._t
        return lambda t: a if len(t) == len(a) else np.repeat(a, len(t), 0) if len(a) == 1 else np.stack([np.interp(t, T, a[:, k]) for k in range(3)], 1)
    def grid(g, dur, fps=30): g._t = np.linspace(0, dur, max(2, int(round(dur * fps)) + 1)); return g._t
    def gait(g, T, order, stride, lift, duty=.62, drop=0., bob=0., centre=None, sway=0.):
        """a walk: order: leg -> phase 0..1. Returns (time, tracks of legs, hips move arrays, speed)."""
        t = g.grid(T); y = -drop + bob * np.cos(4 * np.pi * t / T); out = {}
        for n, ph in order.items():
            u = (t / T + ph) % 1; st = u < duty; s = np.where(st, .5 - u / duty, 0); w = np.clip((u - duty) / (1 - duty), 0, 1); s = np.where(st, s, -.5 + _q(w)); up = np.where(st, 0, np.sin(np.pi * w) ** 1.3) * lift; pit = np.where(st, 14 * sm(u, duty * .72, duty), 14 * (1 - sm(w, 0, .35)) - 12 * hump(w, .5, 1.01, .3, .15)); c = (centre or {}).get(n, 0.)
            H_, K_, A_, T_ = g.feet[n]; up = up + np.sin(np.radians(np.maximum(pit, 0))) * (T_[2] - A_[2]) * 1.35; out.update(g.step(n, c + s * stride, up, pit, (0., y)))
        return t, out, y, stride / (duty * T)
    heel = 0.
    def stretch(g, n=10):
        """skin pulled between two parts that touch at rest: per clip, how many edges grow by more than 1.5 % of the model's size, and between which bones"""
        from collections import Counter; R = [p['A']['POSITION'] for p in g.P]; out = {}
        for a in g.J['animations']:
            dur = max(g._val(s['input']).max() for s in a['samplers']); c = Counter(); w = 0
            for t in np.linspace(0, dur, n, endpoint=False):
                for p, r, q in zip(g.P, R, g.points(a, t)):
                    F = p['F']; E = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); d = np.linalg.norm(q[E[:, 0]] - q[E[:, 1]], axis=1) - np.linalg.norm(r[E[:, 0]] - r[E[:, 1]], axis=1); b = d > .015 * g.size; w = max(w, d.max() / g.size)
                    if b.any(): J_, W_ = p['A']['JOINTS_0'].astype(int), p['A']['WEIGHTS_0']; k = J_[np.arange(len(J_)), W_.argmax(1)]; c.update(tuple(sorted((g.bones[x], g.bones[y]))) for x, y in zip(k[E[b, 0]], k[E[b, 1]]))
            out[a['name']] = (round(float(w), 3), sum(c.values()), c.most_common(2)); print('   stretch', a['name'], out[a['name']]) if sum(c.values()) > 20 else None
        return out
    def engines(g, power=0.):
        """clips that say nothing about the engines keep them at this level"""
        for a in g.J['animations']: e = a.setdefault('extras', {}); d = float(max(g._val(s['input']).max() for s in a['samplers'])); e.setdefault('power', [(0, power), (d, power)])
    def done(g, names, out='/tmp/f/rig'):
        g.order(*names, 'Display'); g.check(); g.stretch(); os.makedirs(out, exist_ok=True); g.save(out)
