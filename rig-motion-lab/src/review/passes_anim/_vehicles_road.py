"""Cars and vans: wheels on hubs that steer and travel, a body on springs above them, doors cut out of the real skin (with rim, inner side and a jamb), wipers."""
from _vehicles_kit import *
SM = lambda t, a, b: at(t, [(a, 0), (b, 1)])
class Road(Va):
    def setup(k, W, pivot, scale=1.04):
        """W: [(suffix, centre, r, w, steers)]. Hub bones `hub<suffix>` carry the brakes; the rest of the body goes to `hull`."""
        k.hubs = {}; k.R = W[0][2]
        for sfx, c, r, w, st in W:
            c = np.asarray(c, float); s = k.whole(lambda V: (np.abs(V[:, 0] - c[0]) <= w / 2 + .055) & (np.hypot(V[:, 1] - c[1], V[:, 2] - c[2]) <= r * scale)); hb = k.joint('hub' + sfx, 'body', c, Y, s); cal = k.whole(lambda V: (np.abs(V[:, 0] - c[0]) <= w / 2 + .055) & (np.hypot(V[:, 1] - c[1] , V[:, 2] - c[2]) > r * .12) & (np.hypot(V[:, 1] - c[1], V[:, 2] - c[2]) < r * .75) & ((V[:, 1] - c[1]) > .02) & ((V[:, 2] - c[2]) < -.02), mats=lambda n: k.brake in n) if k.brake else None
            k.wheel('wheel' + sfx, c, r, w, hb, s=k.less(k.on(hb), cal) if cal else k.on(hb)); k.hubs[sfx] = (c, st)
        k.bone('hull', 'body', pivot); k.rig(k.on('body'), 'hull'); k.parts_.append('hull'); k.piv = np.array(pivot, float)
    brake = None
    def pick(k, name, parent, pivot, fn, axis=None, mats=None):
        s = [a & b for a, b in zip(k.whole(fn, mats=mats), k.on(parent))]; k.joint(name, parent, pivot, axis, s) if name not in k.bones else k.rig(s, name); print(f'   {name}: {k.n(s)} tris'); return name
    def rock(k, pos=None, rot=None, about=None): return k.fly(pos, rot, about=k.piv if about is None else about, bone='hull')
    def steer(k, f): return {'hub' + s: dict(rot=lambda t: np.asarray(f(t), float).reshape(-1, 1) * Y) for s, (c, st) in k.hubs.items() if st}
    def ride(k, h):
        """h(t, z, side) = height of the ground under a wheel (>= 0): the hubs follow at once, the body late and softly."""
        out = {}; H = {}
        for s, (c, st) in k.hubs.items(): H[s] = lambda t, c=c: np.asarray(h(np.asarray(t, float), c[2], np.sign(c[0])), float).ravel(); out['hub' + s] = dict(move=lambda t, f=H[s]: f(t)[:, None] * Y)
        soft = lambda f: (lambda t: np.mean([f(np.asarray(t) - d) for d in (.05, .10, .15, .20, .25)], 0)); C = {s: c for s, (c, st) in k.hubs.items()}; av = lambda sel: soft(lambda t: np.mean([H[s](t) for s in C if sel(C[s])], 0)); zm = np.mean([c[2] for c in C.values()]); L = np.ptp([c[2] for c in C.values()]); B = np.ptp([c[0] for c in C.values()])
        f, r, a, b = av(lambda c: c[2] > zm), av(lambda c: c[2] < zm), av(lambda c: c[0] > 0), av(lambda c: c[0] < 0); k.hv = lambda t: ((f(t) + r(t)) / 2)[:, None]; k.pt = lambda t: -np.degrees((f(t) - r(t)) / L)[:, None]; k.rl = lambda t: np.degrees((a(t) - b(t)) / B)[:, None]; return out
    def pane_(k, name, lo, hi):
        """Glass and its chrome frame inside a box go with the door."""
        s = [a & b for a, b in zip(k.inbox(lo, hi), k.on('hull'))]; s = k.less(s, k.tex()); k.rig(s, name); print(f'   {name} takes {k.n(s)} tris more')
    def take(k, name, s, fn):
        """Faces of s whose centre passes fn go to a bone with vertices of their own (after a slice)."""
        S = []
        for p, q in zip(k.P, s):
            V, F = p['A']['POSITION'], p['F']; m = np.zeros(len(V), bool)
            if len(F):
                f = q[F].all(1) & fn(V[F].mean(1))
                if f.any(): w = np.unique(F[f]); c = len(V); p['A'] = {a: np.vstack([x, x[w]]) for a, x in p['A'].items()}; F2 = F.copy(); F2[f] = np.searchsorted(w, F[f]) + c; p['F'] = F2; m = np.zeros(c + len(w), bool); m[c:] = True
            S.append(m)
        k._lab(); k.rig(S, name); print(f'   {name} takes {k.n(S)} faces'); return name
    def panel(k, name, ax, sg, lo, hi, hinge='hi', th=.04, parent='hull', inner=(.03, .03, .032), nmin=.25, deep=.14, jamb=(.02, .02, .021), cells=(6, 5), hole=.035, floor=None, sel=None, window=False, skip=(), back=False):
        """A door out of the skin that faces sg along axis ax (0 = side, 2 = rear). lo, hi: the box in metres (along ax: how deep the skin may lie). hinge: which end of the
        other horizontal axis. The cabin lining behind it goes, the door gets an inner side and a rim, the body a jamb between skin and lining."""
        lo, hi = np.array(lo, float), np.array(hi, float); u = 0 if ax == 2 else 2; o = 3 - ax - u; n0 = k.count(); E3 = np.eye(3); e = 2e-4; lin = lambda i: 'Cabin lining' in k.J['materials'][k.P[i]['mat']].get('name', '')
        def faces(i, s):
            V, F = k.P[i]['A']['POSITION'], k.P[i]['F']
            if not len(F): return np.zeros(0, bool)
            T = V[F]; nn = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]))[:, ax] * sg; return s[F].all(1) & (nn < -.1 if lin(i) else (nn > nmin) | (back & (nn < -.1))) & (T[:, :, ax].min(1) > lo[ax]) & (T[:, :, ax].max(1) < hi[ax])
        def base(): return sel() if sel else [((t | lin(i)) & b) for i, (t, b) in enumerate(zip(k.tex(), k.on(parent)))]
        for a, v in ((u, lo[u]), (u, hi[u]), (o, lo[o]), (o, hi[o])):
            S = []; b = base()
            for i, p in enumerate(k.P):
                f = faces(i, b[i]); m = np.zeros(len(p['A']['POSITION']), bool)
                if len(f): T = p['A']['POSITION'][p['F']]; a2 = 3 - ax - a; f &= (T[:, :, a2].max(1) > lo[a2] - .01) & (T[:, :, a2].min(1) < hi[a2] + .01); m[p['F'][f]] = True
                S.append(m)
            P0 = np.zeros(3); P0[a] = v; k.slice(P0, E3[a], S)
        b = base(); S = []; T = []; LV = []
        for i, p in enumerate(k.P):
            V, F = p['A']['POSITION'], p['F']; m = np.zeros(len(V), bool); f = faces(i, b[i])
            if len(f):
                q = V[F]; f &= (q[:, :, u].min(1) >= lo[u] - e) & (q[:, :, u].max(1) <= hi[u] + e) & (q[:, :, o].min(1) >= lo[o] - e) & (q[:, :, o].max(1) <= hi[o] + e)
                if f.any() and lin(i): LV.append(q[f].reshape(-1, 3)); p['F'] = F[~f]
                elif f.any() and back:                 # the scan's own inner wall goes too
                    d_ = unit(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]))[:, ax] * sg < 0; g_ = f & d_; F = F[~g_]; q = q[~g_]; f = f[~g_]; p['F'] = F
                if f.any() and not lin(i): w = np.unique(F[f]); c = len(V); p['A'] = {a: np.vstack([x, x[w]]) for a, x in p['A'].items()}; F2 = F.copy(); F2[f] = np.searchsorted(w, F[f]) + c; p['F'] = F2; m = np.zeros(c + len(w), bool); m[c:] = True; T.append(q[f])
            S.append(m)
        if not T: print('   !! panel', name, 'found no skin'); return
        k._lab(); T = np.vstack(T); P = T.reshape(-1, 3); LV = np.vstack(LV) if LV else np.zeros((0, 3)); hu = hi[u] if hinge == 'hi' else lo[u]; ed = P[np.abs(P[:, u] - hu) < .03]; piv = np.zeros(3); piv[u] = hu; piv[o] = (lo[o] + hi[o]) / 2; piv[ax] = (ed[:, ax] * sg).max() * sg; out_ = E3[ax] * sg; far = E3[u] * (-1 if hinge == 'hi' else 1); k.bone(name, parent, piv); k.rig(S, name); k.ax[name] = np.cross(far, out_); k.parts_.append(name)
        rn = np.random.RandomState(2); ar_ = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); j_ = rn.choice(len(T), 12000, p=ar_ / ar_.sum()); w_ = rn.rand(12000, 2); w_ = np.where(w_.sum(1)[:, None] > 1, 1 - w_, w_); PS = T[j_, 0] + (T[j_, 1] - T[j_, 0]) * w_[:, :1] + (T[j_, 2] - T[j_, 0]) * w_[:, 1:]; t2 = cKDTree(PS[:, [u, o]]); size_ = np.sqrt(((T[:, :, [u, o]].max(1) - T[:, :, [u, o]].min(1)) ** 2).sum(1)).max(); tv = t2; P_ = PS
        def grid(nu, no, off, bone, col, flip, holes=True):   # a coarse copy of the skin, moved inwards; leaves out what lies over a window
            gu, go = np.meshgrid(np.linspace(lo[u] + .004, hi[u] - .004, nu), np.linspace(lo[o] + .004, hi[o] - .004, no)); q = np.c_[gu.ravel(), go.ravel()]; d_, j_ = tv.query(q, k=6); V = np.zeros((len(q), 3)); V[:, u], V[:, o] = q.T; V[:, ax] = (P_[j_, ax] * sg).max(1) * sg - sg * off; i = np.arange(len(q)).reshape(no, nu); c = [i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]]; Q = np.stack([x.ravel() for x in c], 1)
            if holes: Q = Q[t2.query(V[Q].mean(1)[:, [u, o]])[0] < hole]
            F_ = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); g_ = np.cross(V[F_[:, 1]] - V[F_[:, 0]], V[F_[:, 2]] - V[F_[:, 0]])[:, ax] * sg; F_[(g_ > 0) == flip] = F_[(g_ > 0) == flip][:, ::-1]; k.add(V, F_, bone=bone, color=col, rough=.8, metal=.1, angle=60)
        grid(*cells, th, name, inner, True); grid(*cells, deep, parent, floor, False, False) if floor is not None else None
        def rib(a, c, bone, col):                     # two-sided strip between two curves
            n = len(a); V = np.vstack([a, c]); i = np.arange(n - 1); f = np.vstack([np.stack([i, i + 1, i + n + 1], 1), np.stack([i, i + n + 1, i + n], 1)]); k.add(np.vstack([V, V]), np.vstack([f, f[:, ::-1] + len(V)]), bone=bone, color=col, rough=.8, metal=.1)
        for q, v, ot in ((u, lo[u], o), (u, hi[u], o), (o, lo[o], u), (o, hi[o], u)):
            C = P[np.abs(P[:, q] - v) < 1e-3]
            if len(C) < 2: continue
            x = np.linspace(C[:, ot].min(), C[:, ot].max(), 9); r = np.argsort(C[:, ot]); xs, ys = C[r, ot], C[r, ax] * sg; ys = np.array([ys[np.abs(xs - z) < .035].max() for z in xs]); A = np.zeros((9, 3)); A[:, q] = v; A[:, ot] = x; A[:, ax] = np.interp(x, xs, ys) * sg; rib(A, A - out_ * th, name, inner); B = A.copy(); L_ = LV[np.abs(LV[:, q] - v) < 1e-3] if len(LV) else LV
            if len(L_) > 1: r = np.argsort(L_[:, ot]); B[:, ax] = np.minimum(np.interp(x, L_[r, ot], L_[r, ax]) * sg, A[:, ax] * sg - .01) * sg
            else: B[:, ax] = A[:, ax] - sg * deep
            if (q, v) not in skip and not (window and q == o and v == hi[o]): rib(A, B, parent, jamb)        # under a window there is nothing above the door to carry a jamb
        print(f'   panel {name}: {len(T)} skin faces, lining {len(LV) // 3}, +{k.count() - n0} tris'); return name
    def wiper(k, name, pivot, n, fn, parent='hull', mats=None): k.wn = unit(n); return k.pick(name, parent, pivot, fn, axis=-k.wn, mats=mats)
    def wipe(k, names, f, lift=.012):
        f_ = (lambda t: at(t, f)) if isinstance(f, (list, tuple)) else f; return {n: dict(k.ang(n, f), move=lambda t: np.clip(np.asarray(f_(t), float).reshape(-1, 1) / 12, 0, 1) * lift * k.wn) for n in names}
