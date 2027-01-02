"""Helper of the propsA group (fictional alien and energy display props): soft fields, clean cut-outs with a bay behind, small motion words. Builds on animate.py."""
import sys, os, json; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from animate import *
from animate import _s, _c
O = (0, 0, 0)
v3 = lambda *a: np.array(a, float)
def bump(t, a, w): return _c(np.where(np.abs(np.asarray(t) - a) < w, np.cos(np.clip((np.asarray(t) - a) / w, -1, 1) * np.pi / 2) ** 2, 0))      # 0..1..0, centred on a
def pbump(t, T, a, w): q = (np.asarray(t) - a + T / 2) % T - T / 2; return bump(q, 0, w)                                                       # the same, repeating every T
def breath(t, T, ph=0.):                                                                                                                       # in slowly, out faster, a short rest
    u = (np.asarray(t) / T + ph) % 1; return _c(_s(u / .45) * (1 - _s((u - .5) / .38)))
def curve(K): return lambda t: keys([(a[0], (a[1],) * 3) + tuple(a[2:]) for a in K], np.asarray(t))[:, :1]                                      # one number over time -> n x 1
def out(r, deg): r = unit(v3(r[0], r[1], 0)); return v3(-r[1], r[0], 0) * deg                                                                  # turns a forward-pointing piece outwards, away from the bore
def plus(*F): return lambda t: sum(np.asarray(keys(f, t) if isinstance(f, (list, tuple)) else f(t)) for f in F)
def shift(f, d): return lambda t: f(np.asarray(t) - d)
def _dp(P, tol):
    """A closed outline with fewer points (Douglas-Peucker)."""
    n = len(P); far = int(np.linalg.norm(P - P[0], axis=1).argmax()); keep = {0, far}; st = [(0, far), (far, n)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        A, B = P[a], P[b % n]; d = B - A; L = max(d @ d, 1e-18); q = P[a + 1:b] - A; e = np.linalg.norm(q - np.clip((q @ d) / L, 0, 1)[:, None] * d, axis=1); i = int(e.argmax())
        if e[i] > tol: i += a + 1; keep.add(i); st += [(a, i), (i, b)]
    return P[sorted(keep)] if len(keep) > 3 else P
class Prop(Anim):
    def __init__(g, mid, **kw):
        """The burst effect sits on the ORIGIN of the flash bone; the flash piece is bound away from its rest place (bind and rest differ for that bone), so its raw vertices say nothing about where it shows."""
        super().__init__(mid, **kw); g.fp = g.pivot('flash')
    def cyl(g, a, b, r, r2=None, bev=None, segs=None, **kw):
        """As in the kit, with fewer sides on small pins."""
        return super().cyl(a, b, r, r2, bev, segs or (14 if max(r, r2 or 0) < .03 * np.ptp(g.pts(), 0).max() else 22), **kw)
    def field(g, name, parent, pivot, w, s=None):
        """A bone that takes hold of everything (skin, glass, spikes) by a weight function of position, 0..1."""
        if name not in g.bones: g.bone(name, parent, pivot)
        b = g.bones.index(name)
        for p, k in zip(g.P, s or g.sel(fn=lambda V: np.ones(len(V), bool))):
            k = k & ~np.isin(g.bone_of([i for i, q in enumerate(g.P) if q is p][0]), [g.bones.index('flash')])
            if not k.any(): continue
            ww = np.clip(w(p['A']['POSITION'][k]), 0, 1); r = np.where(k)[0][ww > .003]; ww = ww[ww > .003]
            if not len(r): continue
            J_, W_ = p['A']['JOINTS_0'].copy(), p['A']['WEIGHTS_0'].copy().astype(float); W_ /= np.maximum(W_.sum(1, keepdims=True), 1e-9); q = W_[r].argmin(1); lost = W_[r, q]; W_[r, q] = 0; W_[r] *= ((1 - ww) / np.maximum(1 - lost, 1e-9))[:, None]; J_[r, q] = b; W_[r, q] = ww; p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J_, W_
        return name
    def blob(g, name, c, r, parent='weapon', k=1., flat=.45, s=None, x=None, pivot=None):
        """Flesh that swells: full weight in the middle of an ellipsoid, fading to its rim. x: 1 or -1 keeps it to one side; pivot: where it swells from (default the middle)."""
        c, r = np.asarray(c, float), np.asarray(r, float); return g.field(name, parent, c if pivot is None else np.asarray(pivot, float), lambda P: k * _s((1 - np.linalg.norm((P - c) / r, axis=1)) / (1 - flat)) * (1 if x is None else _s((P[:, 0] * x + .01) / .02)), s)
    def bend(g, name, parent, pivot, along, length, side=None, s=None):
        """Bends from a pivot along a direction; side=(axis, from, to): only grows in where that coordinate goes from .. to (an upper or a lower jaw)."""
        d = unit(along); pv = np.asarray(pivot, float)
        def w(P):
            q = _s(((P - pv) @ d) / length)
            if side: a, b, c = side; q = q * _s((P[:, a] - b) / (c - b))
            return q
        return g.field(name, parent, pivot, w, s)
    def loose(g, name, parts, pivot=None, parent='weapon', where='front'):
        """Separate pieces on a bone of their own. pivot None: the root of the piece (where: front/back end, or 'in' nearest the middle plane)."""
        s = g.sel(parts=parts); V = g.pts(s)
        if pivot is None: q = {'front': V[:, 2], 'back': -V[:, 2], 'in': -np.abs(V[:, 0])}[where]; pivot = V[q >= q.max() - .18 * np.ptp(q)].mean(0)
        g.bone(name, parent, np.asarray(pivot, float)); g.rig(s, name); return np.asarray(pivot, float)
    def mid(g, parts): lo, hi = g.bounds(g.sel(parts=parts)); return (lo + hi) / 2
    def within(g, lo, hi, but=()):
        """Numbers of the separate pieces that lie wholly inside a box."""
        out = []
        for i, p in enumerate(g.P):
            for l in np.unique(g.L[i]):
                if l < 0 or l in but: continue
                V = p['A']['POSITION'][g.L[i] == l]
                if (V >= np.asarray(lo) - 1e-6).all() and (V <= np.asarray(hi) + 1e-6).all() and l not in out: out.append(int(l))
        fl = g.bones.index('flash'); return [l for l in out if not any((g.L[i] == l).any() and (g.bone_of(i)[g.L[i] == l] == fl).all() for i in range(len(g.P)))]
    def door(g, name, lo, hi, x, hinge, depth=.018, glow=(1, .5, .2), bars=4, along=1, th=.003, tilt=0.):
        """A side panel (x = 1 left, -1 right) cut from the skin, hinged on 'top' | 'bottom' | 'front' | 'back', with a lit bay behind. swing(deg) opens it."""
        s = g.window(lo, hi, normal=0); V = g.pts(s); xm = np.median(V[:, 0]) * x; c = (np.asarray(lo) + hi) / 2; pv = v3(x * xm, *{'top': (hi[1], c[2]), 'bottom': (lo[1], c[2]), 'front': (c[1], hi[2]), 'back': (c[1], lo[2])}[hinge])
        g.cut(name, s, pv, X * x + Y * tilt, depth, th, glow=glow, bars=bars, along=along); a = {'top': Z * x, 'bottom': -Z * x, 'front': Y * x, 'back': -Y * x}[hinge]; return a
    def cut(g, name, s, pivot, out, depth=.02, th=.004, parent='weapon', color=(.02, .02, .024), glow=None, bars=0, along=0, fill=.7, tol=None, taper=1.):
        """Cut the triangles inside s loose on a new bone, give the piece a back and the hole walls and a floor `depth` deep; bars: glowing strips on that floor."""
        out = unit(out); g.part(name, s, pivot, parent, cap=None); E = {}; pos = {}
        for p, k in zip(g.P, g.sel(bone=name)):
            V = p['A']['POSITION']; f = k[p['F']].all(1) if len(p['F']) else np.zeros(0, bool)
            if not f.any() or p.get('new'): continue
            key = [tuple(np.round(v * 2e4).astype(int)) for v in V]
            for a, b, c in p['F'][f]:
                for i, j in ((a, b), (b, c), (c, a)):
                    if key[i] != key[j]: E[(key[i], key[j])] = 1; pos[key[i]] = V[i]; pos[key[j]] = V[j]
        nx = {}; [nx.setdefault(a, []).append(b) for a, b in E if (b, a) not in E]; n = 0
        while nx:
            a = next(iter(nx)); L = [a]
            while nx.get(L[-1]):
                c = nx[L[-1]].pop(); nx.pop(L[-1]) if not nx[L[-1]] else None
                if c == a: break
                L.append(c)
            else: nx.pop(L[-1], None)
            if len(L) < 6: continue
            P = _dp(np.array([pos[i] for i in L]), tol or getattr(g, "tol", 0) or .0009 * np.ptp(g.pts(), 0).max() ** .5 * .8); m = len(P); i = np.arange(m); j = (i + 1) % m; n += 1; h0 = (P @ out).min(); B = P - out * th; F_ = P - out * ((P @ out) - h0 + depth)[:, None]
            F_ = F_.mean(0) + (F_ - F_.mean(0)) * taper; kw = dict(rough=.6, metal=.5, wear=0, angle=30)
            g.add(np.vstack([P, B, B.mean(0)]), np.vstack([np.stack([j, i, i + m], 1), np.stack([j, i + m, j + m], 1), np.stack([0 * i + 2 * m, j + m, i + m], 1)]), bone=name, color=color, **kw)
            g.add(np.vstack([P, F_, F_.mean(0)]), np.vstack([np.stack([i, j, j + m], 1), np.stack([i, j + m, i + m], 1), np.stack([0 * i + 2 * m, i + m, j + m], 1)]), bone=parent, color=color, **kw)
            if bars and glow is not None and np.sort(np.ptp(F_, axis=0))[1] > .35 * np.sort(np.ptp(g.pts(g.sel(bone=name)), axis=0))[1]:
                lo, hi = F_.min(0), F_.max(0); c = (lo + hi) / 2; e = hi - lo
                for q in range(bars):
                    z = e * .08 + 0; z[along] = e[along] * fill; o = [a for a in range(3) if a != along and a != int(np.argmax(np.abs(out)))][0]; z[o] = e[o] / bars * .42; z[int(np.argmax(np.abs(out)))] = max(depth * .35, .0012); at = c.copy(); at[o] = lo[o] + e[o] * (q + .5) / bars; g.box(at + out * z[int(np.argmax(np.abs(out)))] * .5, z, bone=parent, color=np.clip(glow, 0, 1), glow=glow, wear=0)
        print('  cut', name, n, 'opening(s)'); return name
    def window(g, lo, hi, margin=.012, normal=None):
        """Cut the skin along the sides of a box (not across `normal`'s axis) so that sel(box) has clean edges. Returns the selection."""
        lo, hi = np.asarray(lo, float), np.asarray(hi, float); m = np.full(3, margin)
        if normal is not None: m[normal] = 0
        for a in range(3):
            if a == normal: continue
            for v in (lo[a], hi[a]): p = (lo + hi) / 2; p[a] = v; g.slice(p, np.eye(3)[a], g.sel(box=[lo - m, hi + m], prim=0))
        return g.sel(box=[lo - 1e-6, hi + 1e-6], prim=0)
    def flash(g, times, at, hold=.05):
        """Pops the flash out at a point (or a list of points, one per shot)."""
        c = g.fp; at = np.asarray(at, float); at = np.tile(at, (len(times), 1)) if at.ndim == 1 else at; K = [(0, O)]
        for t, a in zip(times, at): d = tuple(a - c); K += [(t - .001, O), (t, d, 'hold'), (t + hold, d), (t + hold + .001, O, 'hold')]
        return dict(move=K)
    def shot(g, times, back=.03, up=6., f=3., d=7., yaw=0., roll=0.):
        """Recoil of the whole prop, one kick per time."""
        T = list(times); k = lambda t: sum(spring(t, a, 1, f, d) for a in T); q = lambda t: sum(spring(t, a + .03, 1, f * .8, d * .9) * (-1) ** i for i, a in enumerate(T))
        return dict(rot=lambda t: -X * k(t) * up + Y * q(t) * yaw + Z * q(t) * roll, move=lambda t: -Z * k(t) * back + Y * k(t) * back * .25)
    def hover(g, T, a=1., seed=1, size=None):
        """The resting drift of a hand-held prop: slow, layered, tiny."""
        z = size or np.ptp(g.pts(), 0).max(); return dict(rot=lambda t: np.hstack([noise(t, T, .5 * a, seed, 3), noise(t, T, .6 * a, seed + 1, 3), noise(t, T, .5 * a, seed + 2, 3)]), move=lambda t: np.hstack([0 * noise(t, T), noise(t, T, .0035 * a * z, seed + 3, 3), 0 * noise(t, T)]))
    def play(g, name, dur, tracks, loop=True, **kw):
        """As in Anim; a one-shot always settles into the rest pose over its last fifth of a second."""
        if not loop:
            e = lambda t: ramp(t, 0, .08) * (1 - ramp(t, dur - .22, dur)); w = {}
            for b, tr in tracks.items(): w[b] = {p: v if isinstance(v, (spin, list, tuple)) else (lambda t, v=v: 1 + (np.asarray(v(t), float) - 1) * e(t)) if p == 'scale' else (lambda t, v=v: np.asarray(v(t), float) * e(t)) for p, v in tr.items()}
            tracks = w
        return super().play(name, dur, tracks, loop, **kw)
    def done(g, first, parts, left=()):
        n = [x for x in g.clips() if x != 'Display']; g.order('Display', *first); bad = g.check(only=n); g.save(); p = '/tmp/an/reports/propsA.json'; R = json.load(open(p)) if os.path.exists(p) else {}; R[g.id] = dict(parts=list(parts), clips=n, left=list(left)); json.dump(R, open(p, 'w'), indent=1); print('  report ok', 'WARNINGS %d' % bad if bad else '')
def mix(*D):
    """Join tracks of the same bone (rot and move add up)."""
    R = {}
    for d in D:
        for k, v in d.items(): R[k] = plus(R[k], v) if k in R else v
    return R
__all__ = [n for n in globals() if not n.startswith('__')]
