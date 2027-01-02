"""Helpers of the vehicles animation pass: wheels, gear legs with a bay and doors, control surfaces cut along a hinge line, canopies, turrets,
and clips put together from the parts. Every point is measured (metres, model space). Angles of hinged parts use the bone's own axis:
a surface is positive trailing edge down (rudder: to the model's left), a gear leg positive when it folds, a door, hatch or canopy positive when it opens."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from animate import *
DARKM = dict(color=(.022, .023, .025), rough=.85, metal=.15, wear=.1)
def at(t, K): return keys([(k[0], (k[1], 0, 0)) + tuple(k[2:]) for k in K], np.asarray(t, float))[:, :1]     # scalar keys -> n x 1
class Va(Anim):
    def __init__(g, mid, keep=('Display',)):
        super().__init__(mid); g.keep(*keep); g.ax = {}; g.gears = {}; g.wh = {}; g.size = float(np.ptp(g.pts(), 0).max()); g.tr0 = g.count(); g.parts_ = []
    def count(g): return sum(len(p['F']) for p in g.P)
    def _new(g, v): v = np.asarray(v, np.float64); return super()._new(np.round(v * 16384) / 16384)          # short mantissas: the key tables pack to a third
    def play(g, name, dur, tracks, *a, **k): k.setdefault('fps', 24); return super().play(name, dur, tracks, *a, **k)
    # ---- selections
    def whole(g, fn, glass=None, mats=None):
        """Every connected part that lies completely where fn(V) is true."""
        out = []
        for i, p in enumerate(g.P):
            V = p['A']['POSITION']
            if not len(V) or not len(p['F']): out.append(np.zeros(len(V), bool)); continue
            n = g.J['materials'][p['mat']].get('name', '')
            if mats is not None and not mats(n): out.append(np.zeros(len(V), bool)); continue
            l = g.L[i] - g.L[i].min(); bad = np.bincount(l, weights=~fn(V)); out.append(bad[l] == 0)
        return out
    def inbox(g, lo, hi, **k): lo, hi = np.minimum(lo, hi), np.maximum(lo, hi); return g.whole(lambda V: ((V >= lo) & (V <= hi)).all(1), **k)
    def both(g, *S): return [np.any([s[i] for s in S], 0) for i in range(len(g.P))]
    def less(g, a, b): return [x & ~y for x, y in zip(a, b)]
    def on(g, *bones): return g.sel(bone=list(bones))
    def tex(g): return [np.full(len(p['A']['POSITION']), bool(g._slot(g.J['materials'][p['mat']], 'base'))) for p in g.P]
    def n(g, s): return sum(int(k[p['F']].all(1).sum()) for p, k in zip(g.P, s))
    def show(g, s, rows=40):
        for i, (p, k) in enumerate(zip(g.P, s)):
            for l in np.unique(g.L[i][k]): V = p['A']['POSITION'][g.L[i] == l]; print('   ', l, g.J['materials'][p['mat']]['name'][:30], int((g.L[i][p['F'][:, 0]] == l).sum()), np.round((V.min(0) + V.max(0)) / 2, 2).tolist(), np.round(np.ptp(V, 0), 2).tolist())
    def cube(g, c, size, rot=None, **kw):
        V = np.array([[a, b, d] for a in (-.5, .5) for b in (-.5, .5) for d in (-.5, .5)]) * np.asarray(size, float); kw.setdefault('angle', 20); return g.add((V if rot is None else V @ np.asarray(rot).T) + c, [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]], **kw)
    # ---- bones
    def joint(g, name, parent, pivot, axis=None, s=None):
        if name not in g.bones: g.bone(name, parent, pivot)
        if axis is not None: g.ax[name] = unit(axis)
        if s is not None:
            if not g.n(s): print('   !!', name, 'has no triangles')
            g.rig(s, name)
        g.parts_.append(name); return name
    def wheel(g, name, c, r, w, parent='body', pad=1.05, s=None):
        """A wheel on its axle: every part that fits inside its cylinder."""
        c = np.asarray(c, float); s = s or g.whole(lambda V: (np.abs(V[:, 0] - c[0]) <= w / 2 * 1.25 + .01) & (np.hypot(V[:, 1] - c[1], V[:, 2] - c[2]) <= r * pad)); g.joint(name, parent, c, X, s); g.wh[name] = r; return name
    # ---- cutting
    def near(g, lo, hi, fr=None, s=None):
        """Vertices of all triangles that touch a box given in a local frame fr = (origin, 3x3 rows)."""
        o, R = fr or (np.zeros(3), np.eye(3)); out = []; s = s or g.sel()
        for p, k in zip(g.P, s):
            V = (p['A']['POSITION'] - o) @ R.T; m = np.zeros(len(V), bool)
            if len(p['F']): T = V[p['F']]; f = ((T.max(1) >= lo) & (T.min(1) <= hi)).all(1) & k[p['F']].all(1); m[p['F'][f]] = True
            out.append(m)
        return out
    def surf(g, name, A, B, chord, tn=.35, parent='body', col=None, back=0., only=None, cap=True):
        """Control surface: hinge from A (inner) to B (outer), `chord` = vector from the hinge back past the trailing edge. Cuts it out of the skin along the hinge line
        and both ends, closes flap and wing, takes along whatever sits on it. tn: half thickness that belongs to it."""
        A, B, chord = (np.asarray(v, float) for v in (A, B, chord)); c = unit(chord); L = np.linalg.norm(chord); sd = B - A; sd = unit(sd - sd @ c * c); nr = np.cross(sd, c); S = (B - A) @ sd; k = ((B - A) @ c) / S; R = np.stack([sd, nr, c]); hn = unit(c - sd * k); en = X * np.sign(sd[0]) if abs(nr[1]) > .7 else sd; tol = 1.5e-4 * max(1, g.size / 15)
        base = (lambda: g.sel(fn=only)) if callable(only) else (lambda: g.sel())
        lo = [-.02, -tn, min(0, k * S) - .02]; hi = [S + .02, tn, L + max(0, k * S) + .02]
        for P0, N in ((A, hn), (A, en), (B, en)): g.slice(P0, N, g.near(lo, hi, (A, R), base()))
        def reg(V, e=tol): q = (V - A) @ R.T; return ((V - A) @ en >= -e) & ((V - B) @ en <= e) & (np.abs(q[:, 1]) <= tn) & ((V - A) @ hn >= -e) & (q[:, 2] <= L + max(0, k * S) + .05)
        s = [m & reg(p['A']['POSITION']) for p, m in zip(g.P, base())]; ax = unit(B - A); ax = ax if (np.cross(ax, c)[1] < 0 if abs(nr[1]) > .7 else np.cross(ax, c)[0] > 0) else -ax
        PT = np.vstack([np.c_[p['A']['POSITION'][m], p['A']['NORMAL'][m]] for p, m, t in zip(g.P, s, g.tex()) if t[:1].any() and m.any()] or [np.zeros((0, 6))]); n0 = g.n(s)
        if name not in g.bones: g.bone(name, parent, (A + B) / 2)
        g.part(name, s, (A + B) / 2, parent, cap=None); g.ax[name] = ax; g.parts_.append(name)
        if not n0: print('   !!', name, 'has no triangles'); return name
        if cap and len(PT):
            kw = dict(DARKM); kw.update(dict(color=col) if col is not None else {})
            for P0, N, d in ((A, hn, unit(B - A)), (A, en, c), (B, en, c)):
                q = PT[np.abs((PT[:, :3] - P0) @ N) < tol * 1.6]
                if len(q) < 4: continue
                a = (q[:, :3] - P0) @ d; h = (q[:, :3] - P0) @ nr; up = q[:, 3:] @ nr > 0; env = []
                if up.sum() < 2 or (~up).sum() < 2: continue
                x = np.linspace(a.min(), a.max(), 5)
                for m, f in ((up, max), (~up, min)): o = np.argsort(a[m]); env.append(np.interp(x, a[m][o], h[m][o]))
                hi_, lo_ = np.maximum(env[0], env[1]), np.minimum(env[0], env[1]); d2 = d - d @ N * N; base_ = P0 + x[:, None] * d - ((x[:, None] * d) @ N)[:, None] * N; U, D = base_ + hi_[:, None] * nr, base_ + lo_[:, None] * nr; V = np.vstack([U, D]); i = np.arange(4); F = np.vstack([np.stack([i, i + 1, i + 6], 1), np.stack([i, i + 6, i + 5], 1)]); f = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]]) @ N
                inw = N if np.allclose(P0, A) else -N                      # points into the moving part
                F = F if f > 0 else F[:, ::-1]; Fi = F if np.allclose(P0, A) else F[:, ::-1]; g.add(V, Fi, bone=parent, **kw); g.add(V, Fi[:, ::-1], bone=name, **kw)
        return name
    def pair(g, name, A, B, chord, **k):
        """The same surface on both sides: name.L (+X) and name.R."""
        f = np.array([-1, 1, 1]); par = k.pop('parent', 'body'); pr = (par + '.L', par + '.R') if par + '.L' in g.bones else (par, par); g.surf(name + '.L', A, B, chord, parent=pr[0], **k); on = k.pop('only', None); g.surf(name + '.R', np.array(A) * f, np.array(B) * f, np.array(chord) * f, parent=pr[1], **(dict(k, only=lambda V: on(V * f)) if on else k)); return [name + '.L', name + '.R']
    def bay(g, name, x0, x1, z0, z1, depth, ylim=None, parent='body', split=True, side=1, sel=None, ny=-.15, inner=(.05, .052, .05), ribs=3, hinge='x', th=.025):
        """Opening in the belly between x0..x1 and z0..z1 with doors made of the skin itself (name.a hinged at x1, name.b at x0) and a dark lined bay `depth` metres deep.
        split=False: one door hinged at x1 (side=1) or x0 (side=-1). Returns the door bones."""
        x0, x1 = sorted((x0, x1)); z0, z1 = sorted((z0, z1)); xm = (x0 + x1) / 2; ylim = -1e9 if ylim is None else ylim; yl = ylim if np.ndim(ylim) else (ylim, 1e9) if ylim > -1e8 else (-1e9, 1e9); base = sel or (lambda: [a & b for a, b in zip(g.tex(), g.on(parent))])
        def down(s):                                      # only faces that look down
            out = []
            for p, k in zip(g.P, s):
                V = p['A']['POSITION']; F = p['F']; m = np.zeros(len(V), bool)
                if len(F): nn = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); f = k[F].all(1) & (nn[:, 1] < ny) & (V[F][:, :, 1].min(1) > yl[0]) & (V[F][:, :, 1].max(1) < yl[1]); m[F[f]] = True
                out.append(m)
            return out
        for P0, N in (((x0, 0, 0), X), ((x1, 0, 0), X), ((0, 0, z0), Z), ((0, 0, z1), Z)) + ((((xm, 0, 0), X),) if split else ()): g.slice(P0, N, g.near([x0, -1e3, z0], [x1, 1e3, z1], s=down(base())))
        e = 2e-4
        # faces, not vertices: a face belongs to the door when its centre is inside
        def door(a, b, nm, hx):
            ys = []; hit = 0; s = []
            for p, k in zip(g.P, down(base())):
                V = p['A']['POSITION']; F = p['F']; m = np.zeros(len(V), bool)
                if len(F): T = V[F]; nn = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); f = k[F].all(1) & (nn[:, 1] < ny) & (T[:, :, 0].min(1) >= a - e) & (T[:, :, 0].max(1) <= b + e) & (T[:, :, 2].min(1) >= z0 - e) & (T[:, :, 2].max(1) <= z1 + e); u = np.unique(F[f]); n0 = len(V)
                if len(F) and f.any():                     # own copies of the vertices, so the part's cut edges are exactly these faces
                    p['A'] = {q: np.vstack([x, x[u]]) for q, x in p['A'].items()}; F2 = F.copy(); F2[f] = np.searchsorted(u, F[f]) + n0; p['F'] = F2; m = np.zeros(n0 + len(u), bool); m[n0:] = True; ys.append(V[u])
                s.append(m)
            if not ys: print('   !! bay', nm, 'found no skin'); return None, None
            P = np.vstack(ys); q = P[np.abs(P[:, 0] - hx) < max(.02, (b - a) * .25)]; g._lab(); tris = [p['A']['POSITION'][p['F'][k[p['F']].all(1)]] for p, k in zip(g.P, s)]; T = np.vstack(tris); g.bone(nm, parent, [hx, q[:, 1].mean() if len(q) else P[:, 1].mean(), (z0 + z1) / 2]); g.rig(s, nm); g.ax[nm] = Z if hx > (a + b) / 2 else -Z; g.parts_.append(nm)
            V = T.reshape(-1, 3); nz = 6; gx, gz = np.meshgrid(np.linspace(a + .012, b - .012, 3), np.linspace(z0 + .01, z1 - .01, nz)); q_ = np.c_[gx.ravel(), gz.ravel()]; d_, j_ = cKDTree(V[:, [0, 2]]).query(q_, k=3); gy = np.max(V[:, 1][j_], 1) + th; i_ = np.arange(nz * 3).reshape(nz, 3); p_, r_, s_, t_ = i_[:-1, :-1], i_[:-1, 1:], i_[1:, 1:], i_[1:, :-1]; F = np.vstack([np.stack([p_, s_, r_], -1).reshape(-1, 3), np.stack([p_, t_, s_], -1).reshape(-1, 3)]); g.add(np.c_[q_[:, 0], gy, q_[:, 1]], F, bone=nm, color=np.array(inner) * 1.6, rough=.7, metal=.3); return nm, T
        D = []; TT = []
        for a, b, sfx, hx in ([(xm, x1, '.a', x1), (x0, xm, '.b', x0)] if split else [(x0, x1, '', x1 if side > 0 else x0)]):
            nm, T = door(a, b, name + sfx, hx)
            if nm: D.append(nm); TT.append(T)
        if not D: return D
        T = np.vstack(TT); top = T[..., 1].min() + depth; P = T.reshape(-1, 3); V = []; F = []; cc = np.array([xm, 0, (z0 + z1) / 2])
        for ax_, v_, n_ in ((0, x0, 7), (0, x1, 7), (2, z0, 4), (2, z1, 4)):
            q = P[np.abs(P[:, ax_] - v_) < 1e-3]; o_ = 2 - ax_
            if len(q) < 2: continue
            o = np.argsort(q[:, o_]); u = np.linspace(q[:, o_].min(), q[:, o_].max(), n_); y_ = np.interp(u, q[o, o_], q[o, 1]); lo_ = np.zeros((n_, 3)); lo_[:, ax_] = v_; lo_[:, o_] = u; lo_[:, 1] = y_; hi_ = lo_.copy(); hi_[:, 1] = np.maximum(top, y_ + .02); i = np.arange(n_ - 1); f = np.vstack([np.stack([i, i + 1, i + 1 + n_], 1), np.stack([i, i + 1 + n_, i + n_], 1)]); W_ = np.vstack([lo_, hi_]); nn = np.cross(W_[f[0, 1]] - W_[f[0, 0]], W_[f[0, 2]] - W_[f[0, 0]]); d_ = cc - W_[f[0]].mean(0); d_[1] = 0; f = f if nn @ d_ > 0 else f[:, ::-1]; k_ = sum(len(v) for v in V); V.append(W_); F.append(f + k_)
        g.add(np.vstack(V), np.vstack(F), bone=parent, color=inner, rough=.8, metal=.2)
        g.add([[x0, top, z0], [x1, top, z0], [x1, top, z1], [x0, top, z1]], [[0, 1, 2], [0, 2, 3]], bone=parent, color=np.array(inner) * .7, rough=.85, metal=.2)
        for i in range(ribs): zz = z0 + (z1 - z0) * (i + 1) / (ribs + 1); g.cube([xm, top - .03, zz], [(x1 - x0) * .96, .05, .05], bone=parent, color=np.array(inner) * 2.2, rough=.6, metal=.4)
        return D
    def lid(g, name, x0, x1, z0, z1, ylim, up=True, hinge='front', depth=.14, parent='body', inner=(.05, .05, .052), sel=None, th=.02):
        """A flap of the skin itself (airbrake, hatch, access panel) hinged at its front, rear, left or right edge, over a shallow dark well. ylim: heights of the skin."""
        s = 1 if up else -1; base = sel or (lambda: [a & b for a, b in zip(g.tex(), g.on(parent))])
        def side(q):
            out = []
            for p, k in zip(g.P, q):
                V, F = p['A']['POSITION'], p['F']; m = np.zeros(len(V), bool)
                if len(F): nn = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); f = k[F].all(1) & (nn[:, 1] * s > .12) & (V[F][:, :, 1].min(1) > ylim[0]) & (V[F][:, :, 1].max(1) < ylim[1]); m[F[f]] = True
                out.append(m)
            return out
        for P0, N in (((x0, 0, 0), X), ((x1, 0, 0), X), ((0, 0, z0), Z), ((0, 0, z1), Z)): g.slice(P0, N, g.near([x0, ylim[0] - .5, z0], [x1, ylim[1] + .5, z1], s=side(base())))
        e = 2e-4; ys = []; S = []; T = []
        for p, k in zip(g.P, side(base())):
            V, F = p['A']['POSITION'], p['F']; m = np.zeros(len(V), bool)
            if len(F):
                q = V[F]; nn = unit(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])); f = k[F].all(1) & (nn[:, 1] * s > .12) & (q[:, :, 0].min(1) >= x0 - e) & (q[:, :, 0].max(1) <= x1 + e) & (q[:, :, 2].min(1) >= z0 - e) & (q[:, :, 2].max(1) <= z1 + e)
                if f.any(): u = np.unique(F[f]); n0 = len(V); p['A'] = {a: np.vstack([x, x[u]]) for a, x in p['A'].items()}; F2 = F.copy(); F2[f] = np.searchsorted(u, F[f]) + n0; p['F'] = F2; m = np.zeros(n0 + len(u), bool); m[n0:] = True; T.append(V[F[f]])
            S.append(m)
        if not T: print('   !! lid', name, 'found no skin'); return
        T = np.vstack(T); P = T.reshape(-1, 3); c = P.mean(0); piv, ax = {'front': ([c[0], 0, z1], X * s), 'rear': ([c[0], 0, z0], -X * s), 'left': ([x1, 0, c[2]], -Z * s), 'right': ([x0, 0, c[2]], Z * s)}[hinge]; w_ = 2 if hinge in ('front', 'rear') else 0; piv[1] = P[np.abs(P[:, w_] - piv[w_]) < .02][:, 1].mean(); g._lab(); g.bone(name, parent, piv); g.rig(S, name); g.ax[name] = ax; g.parts_.append(name)
        w, F = np.unique(np.round(P, 4), axis=0, return_inverse=True); F = F.reshape(-1, 3); q = c + (w - c) * [.985, 1, .99] - [0, s * th, 0]; g.add(q, F[:, ::-1], bone=name, color=np.array(inner) * 1.8, rough=.7, metal=.3); q = w - [0, s * depth, 0]; g.add(q, F, bone=parent, color=np.array(inner) * .6, rough=.85, metal=.1)
        E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); _, inv, cnt = np.unique(np.sort(E, 1), axis=0, return_inverse=True, return_counts=True); E = E[cnt[inv.ravel()] == 1]; a, b = w[E[:, 0]], w[E[:, 1]]; n = len(E); V = np.vstack([a, b, a - [0, s * depth, 0], b - [0, s * depth, 0]]); i = np.arange(n); F = np.vstack([np.stack([i, i + n, i + 3 * n], 1), np.stack([i, i + 3 * n, i + 2 * n], 1)]); N = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); d = c - V[F].mean(1); d[:, 1] = 0; f = (N * d).sum(1) < 0; F[f] = F[f][:, ::-1]; g.add(V, F, bone=parent, color=inner, rough=.8, metal=.2); return name
    def gear(g, name, box, pivot, wheels, fold=95, axis=-X, doors=(), steer=None, tuck=(0, 0, 0), parent='body', extra=None, shrink=.85, minus=None):
        """Landing gear leg: every part inside box = (lo, hi) hangs on a bone at `pivot` and folds `fold` degrees about axis; wheels: [(c, r, w), ...].
        steer: height below which the leg turns with the wheel. doors: bones of its bay. tuck: metres it slides while folding, shrink: how much smaller it packs."""
        lo, hi = np.minimum(*box), np.maximum(*box); tx = g.tex(); s = [a & ~b for a, b in zip(g.less(g.inbox(lo, hi), g.inbox([lo[0], pivot[1] - .1, lo[2]], hi + .5)), tx)]; s = g.both(s, extra) if extra else s; s = g.less(s, minus) if minus else s; s = [a & b for a, b in zip(s, g.on(parent))]; g.joint(name, parent, pivot, axis, s); top = name
        if steer is not None: c = np.array(wheels[0][0], float); c[0] = np.mean([w[0][0] for w in wheels]); st = [a & b for a, b in zip(g.whole(lambda V: V[:, 1] <= steer), g.on(name))]; top = g.joint('steer' + name[4:], name, [c[0], steer, c[2]], Y, st)
        W = [g.wheel('wheel' + name[4:] + ('' if len(wheels) == 1 else str(i + 1)), c, r, w, top, s=[a & b for a, b in zip(g.whole(lambda V: (np.abs(V[:, 0] - c[0]) <= w / 2 * 1.25 + .01) & (np.hypot(V[:, 1] - c[1], V[:, 2] - c[2]) <= r * 1.05)), g.on(top))]) for i, (c, r, w) in enumerate(wheels)]
        g.gears[name] = dict(fold=fold, doors=list(doors), wheels=W, tuck=np.asarray(tuck, float), shrink=shrink, steer=('steer' + name[4:]) if steer is not None else None, open=88); return name
    def gearpair(g, name, box, pivot, wheels, axis=-X, tuck=(0, 0, 0), doors=((), ()), **k):
        f = np.array([-1, 1, 1]); wheels = [(np.asarray(c, float), r, w) for c, r, w in wheels]; axis = np.asarray(axis, float); g.gear(name + '.L', box, pivot, wheels, axis=axis, tuck=tuck, doors=doors[0], **k); return [name + '.L', g.gear(name + '.R', (np.array(box[0]) * f, np.array(box[1]) * f), np.array(pivot) * f, [(c * f, r, w) for c, r, w in wheels], axis=axis * [1, -1, -1], tuck=np.array(tuck) * f, doors=doors[1], **k)]
    def canopy(g, box, hinge, axis=-X, cut=None, tol=.09, name='canopy', parent='body', extra=None, also=None):
        """Cockpit glass inside box with its bows and rail. cut: z where the fixed windscreen ends."""
        lo, hi = np.minimum(*box), np.maximum(*box); gl = lambda n: ('Pane' in n and 'HUD' not in n); inb = lambda V: ((V >= lo) & (V <= hi)).all(1)
        if cut is not None: g.slice([0, 0, cut], Z, [m & np.full(len(m), gl(g.J['materials'][p['mat']].get('name', ''))) for m, p in zip(g.near(lo, hi), g.P)]); hi = hi.copy(); hi[2] = cut + 1e-3
        G = [m & np.full(len(m), gl(g.J['materials'][p['mat']].get('name', ''))) & inb(p['A']['POSITION']) for m, p in zip(g.on(parent), g.P)]; T = np.vstack([p['A']['POSITION'][p['F'][k[p['F']].all(1)]] for p, k in zip(g.P, G)])
        if not len(T): print('   !! no canopy glass in the box'); return
        Q = [T.reshape(-1, 3)]; r = np.random.RandomState(1)
        ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); j = r.choice(len(T), 9000, p=ar / ar.sum()); u = r.rand(9000, 2); u = np.where(u.sum(1)[:, None] > 1, 1 - u, u); Q.append(T[j, 0] + (T[j, 1] - T[j, 0]) * u[:, :1] + (T[j, 2] - T[j, 0]) * u[:, 1:]); t = cKDTree(np.vstack(Q)); hz = hi[2] + (.06 if cut is not None else 0)
        def close(V):
            k = ((V >= lo - .15) & (V <= [hi[0] + .15, hi[1] + .15, hz])).all(1); k[k] = t.query(V[k])[0] < tol; return k
        s = g.whole(close, mats=lambda n: 'HUD' not in n and 'MAT_V01' not in n); s = g.both(s, G); s = g.both(s, extra) if extra else s; s = [a & b for a, b in zip(s, g.on(parent))]
        g.part(name, s, hinge, parent, cap=None); g.ax[name] = unit(axis); g.parts_.append(name)
        # inside of the opening frame: a dark sill where the canopy sat is already there (the tub), so nothing else is needed
        return name
    def reparent(g, name, parent):
        """Hang a bone (rest pose unchanged) under another one."""
        N = g.J['nodes']; i, p = g.node(name), g.node(parent); q = g.par[i]; N[q]['children'].remove(i); N[p].setdefault('children', []).append(i); L = np.linalg.inv(g.W[p]) @ g.W[i]; N[i]['translation'] = L[:3, 3].tolist(); N[i]['rotation'] = qmat(L[:3, :3]).tolist(); g.world()
    def turret(g, name, s, pivot, parent='hull'): return g.joint(name, parent, pivot, Y, s)
    # ---- tracks
    def ang(g, bone, f):
        """rot track of a hinged part: f(t) or keys in degrees about its axis."""
        if np.isscalar(f): return dict(rot=spin(lambda t: np.full(len(t), f / 360.), g.ax[bone]))
        return dict(rot=spin((lambda t: at(t, f).ravel() / 360) if isinstance(f, (list, tuple)) else (lambda t: np.asarray(f(t), float).ravel() / 360), g.ax[bone]))
    def merge(g, *D):
        out = {}
        for d in D:
            for b, tr in d.items(): out.setdefault(b, {}).update(tr)
        return out
    def hinge(g, **k):
        """name=fn/keys; `ail`, `elev`... that exist as .L/.R pairs: both move together; a tuple (left, right) moves them apart."""
        out = {}
        for b, f in k.items():
            b = b.replace('__', '.')
            if b in g.bones: out[b] = g.ang(b, f)
            elif b + '.L' in g.bones: l, r = f if isinstance(f, tuple) else (f, f); out[b + '.L'] = g.ang(b + '.L', l); out[b + '.R'] = g.ang(b + '.R', r)
            elif b + '1.L' in g.bones: [out.update(g.hinge(**{q[:-2].replace('.', '__'): f})) for q in g.bones if re.match(re.escape(b) + r'\d+\.L$', q)]
        return out
    def legs(g, ev, only=None, doorfirst=.25, up0=False):
        """Gear sequence. ev: [(t0, t1, 'up' | 'down'), ...] in order; doors open, the leg folds, doors close. up0: the clip starts with the gear in. ev=[] with up0: gear in all the time."""
        out = {}
        for i, (nm, q) in enumerate((k, v) for k, v in g.gears.items() if only is None or k in only):
            f0 = 1. if up0 else 0.; F = [(0, f0)]; D = [(0, 0.)]; H = [(0, f0)]
            for t0, t1, w in ev:
                lag = .06 * (t1 - t0) * i; a, b = t0 + lag, t1 + lag - .12 * (t1 - t0); d = (b - a) * doorfirst; D += [(a, 0.), (a + d, 1.), (b - d, 1.), (b, 0.)]; m0, m1 = a + d * .7, b - d * .8
                if w == 'up': F += [(m0, 0.), (m1, 1.)]; H += [(b, 0.), (b + .01, 1.)]
                else: H += [(a, 1.), (a + .01, 0.)]; F += [(m0, 1.), (m1, 0.)]
            tk = q['tuck']; fa = lambda t, F=F: at(t, F); h = lambda t, H=H: at(t, [(a, b, 'lin') for a, b in H])
            out[nm] = dict(g.ang(nm, lambda t, fa=fa, q=q: fa(t) * q['fold']), move=lambda t, fa=fa, tk=tk: fa(t) * tk, scale=lambda t, fa=fa, h=h, q=q: np.repeat((1 - (1 - q['shrink']) * fa(t)) * (1 - .985 * h(t)), 3, 1))
            if not q['doors'] and not q.get('keep'): out[nm]['scale'] = lambda t, fa=fa, h=h, q=q: np.repeat((1 - (1 - q['shrink']) * fa(t)) * (1 - .985 * np.clip((fa(t) - .8) / .2, 0, 1)), 3, 1)
            if q.get('keep'): out[nm]['scale'] = lambda t, fa=fa, q=q: np.repeat(1 - (1 - q['shrink']) * fa(t), 3, 1)
            if q.get('twist'): out[q['steer']] = dict(rot=lambda t, fa=fa, q=q: fa(t) * q['twist'] * Y)
            if q.get('bogie'): out[q['bogie']] = g.ang(q['bogie'], lambda t, fa=fa, q=q: -fa(t) * q['fold'])
            for d in q['doors']: out[d] = g.ang(d, lambda t, D=D, q=q: at(t, D) * q['open'])
        return out
    def roll(g, dist, only=None):
        """Wheels turned by distance: dist metres over the clip (rounded to whole turns) or dist(t)."""
        out = {}
        for b, r in g.wh.items():
            if only and b not in only: continue
            out[b] = dict(rot=spin((lambda t, r=r: np.asarray(dist(t), float).ravel() / (2 * np.pi * r)) if callable(dist) else round(dist / (2 * np.pi * r)), X))
        return out
    def pace(g, v, lo=4., hi=8., only=None):
        """Clip length and speed near v so that all wheels make (nearly) whole turns."""
        R = sorted({round(r, 4) for b, r in g.wh.items() if not only or b in only}, reverse=True); best = None
        for d in np.arange(lo, hi, 1 / 15):
            n = max(1, round(v * d / (2 * np.pi * R[0]))); D = n * 2 * np.pi * R[0]; e = sum(abs(D / (2 * np.pi * r) - round(D / (2 * np.pi * r))) / (D / (2 * np.pi * r)) for r in R[1:]) + abs(D / d / v - 1) * .3
            if best is None or e < best[0]: best = (e, d, D)
        return float(best[1]), float(best[2] / best[1]), float(best[2])
    def fly(g, pos=None, rot=None, about=None, bone='body'):
        """Whole craft: pos(t) metres, rot(t) degrees (x nose down, y left, z right wing down), turned about a point other than the bone's own pivot."""
        o = g.pivot(bone); a = o if about is None else np.asarray(about, float); z0 = lambda t: np.zeros((len(t), 3)); rot = rot or z0; pos = pos or z0
        bc = lambda v, t: np.broadcast_to(v, (len(t), 3)) if np.ndim(v) < 2 or np.shape(v)[1] == 1 else v
        def mv(t): q = rmat(rotq(np.asarray(bc(rot(t), t), float))); return bc(pos(t), t) + (a - o) + np.einsum('nij,j->ni', q, o - a)
        return {bone: dict(rot=lambda t: bc(rot(t), t), move=mv)}
    def display(g): return g
    def finish(g, *order):
        g.order('Display', *order); g.check(); g.save(); n = g.count(); print(f'  triangles {g.tr0} -> {n} (+{n - g.tr0})'); note(g)
for _n in ('surf', 'lid', 'bay', 'canopy', 'gear'):                 # what each step costs
    def _w(f, n):
        def h(g, *a, **k): c = g.count(); r = f(g, *a, **k); print(f'   {n} {a[0] if isinstance(a[0], str) else ""}: +{g.count() - c} tris'); return r
        return h
    setattr(Va, _n, _w(getattr(Va, _n), _n))
def vec(x=0., y=0., z=0.):
    """x, y, z each a number, keys or fn(t) -> fn(t) n x 3."""
    def one(f, t): return np.full((len(t), 1), float(f)) if np.isscalar(f) else at(t, f) if isinstance(f, (list, tuple)) else np.asarray(f(t), float).reshape(-1, 1)
    return lambda t: np.hstack([one(f, t) for f in (x, y, z)])
def plus(*F): return lambda t: sum(np.asarray(f(t), float) for f in F)
def note(g, left=None):
    f = '/tmp/an/reports/vehicles.json'; os.makedirs(os.path.dirname(f), exist_ok=True); d = json.load(open(f)) if os.path.exists(f) else {}; d[g.id] = dict(parts=list(dict.fromkeys(g.parts_)), clips=g.clips(), left=getattr(g, 'left', left or [])); json.dump(d, open(f, 'w'), indent=1)
TRACE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_vehicles_traces', '')
class Foil:
    """A wing or fin given by sections (LE, TE, thickness), root to tip; at(s, u): point at span position s (its x, or y for a fin) and chord fraction u."""
    def __init__(f, secs, fin=None): f.S = secs; A, B = np.array(secs[0][0]), np.array(secs[-1][0]); f.k = int(abs(B[1] - A[1]) > abs(B[0] - A[0]) if fin is None else fin); f.p = np.array([s[0][f.k] for s in secs])
    def pt(f, s, u):
        o = np.argsort(f.p); L = np.array([np.interp(s, f.p[o], np.array([q[0][i] for q in f.S])[o]) for i in range(3)]); T = np.array([np.interp(s, f.p[o], np.array([(q[1] if len(q[1]) else q[0])[i] for q in f.S])[o]) for i in range(3)]); return L + (T - L) * u
    def th(f, s): o = np.argsort(f.p); return float(np.interp(s, f.p[o], np.array([q[2] for q in f.S])[o]))
    def cut(f, s0, s1, u, k=1.15, u1=None): A, B = f.pt(s0, u), f.pt(s1, u if u1 is None else u1); c = max(np.linalg.norm(f.pt(s0, 1) - A), np.linalg.norm(f.pt(s1, 1) - B)); return A, B, unit(f.pt((s0 + s1) / 2, 1) - f.pt((s0 + s1) / 2, u)) * c * k
