"""Shared helper of the vehicles glass pass: true holes in the hull, cockpits under canopies, cabins behind windows, navigation lights, burners.
All cuts split triangles exactly along a field (value < 0 = inside), so openings have clean edges."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
from matplotlib.path import Path
RED, GREEN, WHITE, WARM, AMBER, CYAN = (1, .03, .02), (.03, 1, .15), (1, .95, .85), (1, .72, .36), (1, .42, .05), (.1, .75, 1)
TUB = (.022, .023, .025); COAL = (.012, .012, .013)
class Rays:
    """Many rays against a fixed triangle soup."""
    def __init__(g, m, s, box=None):
        T = np.vstack([p['A']['POSITION'][p['F'][k[p['F']].all(1)]] for p, k in zip(m.P, s)])
        if box is not None: T = T[((T.max(1) >= box[0]) & (T.min(1) <= box[1])).all(1)]
        g.a, g.e1, g.e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    def __call__(g, O, D):
        """Distance to the first hit per ray (inf: free)."""
        O = np.atleast_2d(O).astype(float); D = unit(np.broadcast_to(np.atleast_2d(D), O.shape)); out = np.full(len(O), np.inf)
        for i in range(0, len(O), 64):
            o, d = O[i:i + 64, None], D[i:i + 64, None]; h = np.cross(d, g.e2[None]); det = (g.e1 * h).sum(2); ok = np.abs(det) > 1e-14; iv = 1 / np.where(ok, det, 1); t0 = o - g.a; u = (t0 * h).sum(2) * iv; q = np.cross(t0, g.e1[None]); v = (q * d).sum(2) * iv; t = (g.e2 * q).sum(2) * iv
            t = np.where(ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-6), t, np.inf); out[i:i + 64] = t.min(1)
        return out
def split(p, idx, f, fresh=None):
    """Split faces idx of a primitive along f = 0 (f per vertex). Returns (inside faces, outside faces, cut edges) as index arrays; new vertices are appended."""
    F = p['F'][idx]; n0 = len(f); f = np.where(np.abs(f) < 1e-7, 1e-7, f); s = f[F] < 0; c = s.sum(1); In, Out = [F[c == 3]], [F[c == 0]]; new = {}; add = []; E = []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in new: new[k] = n0 + len(add); t = f[k[0]] / (f[k[0]] - f[k[1]]); add.append((k[0], k[1], t))
        return new[k]
    for t, ss in zip(F[(c > 0) & (c < 3)], s[(c > 0) & (c < 3)]):
        lone = ss.sum() == 1; r = int(np.where(ss == lone)[0][0]); a, b, d = np.roll(t, -r); x, y = mid(a, b), mid(a, d); A, B = [[a, x, y]], [[x, b, d], [x, d, y]]; (In if lone else Out).append(np.array(A)); (Out if lone else In).append(np.array(B)); E.append((x, y))
    if add:
        i, j, t = (np.array(v) for v in zip(*add)); t = t[:, None]
        for a in p['A']: x = p['A'][a]; y = np.where(t < .5, x[i], x[j]) if a in ('JOINTS_0', 'WEIGHTS_0') else x[i] * (1 - t) + x[j] * t; p['A'][a] = np.vstack([x, (unit(y) if a == 'NORMAL' else y).astype(x.dtype)])
    return np.vstack(In).astype(np.int64), np.vstack(Out).astype(np.int64), np.array(E, np.int64).reshape(-1, 2)
class Veh(Model):
    def __init__(v, mid): super().__init__(mid, base=GLASSBASE); v.last = []; v.crease = 80; v.t0 = sum(len(p['F']) for p in v.P); v.len = np.ptp(v.pts()[:, 2])
    def hullsel(v): return [np.full(len(p['A']['POSITION']), bool(v._slot(v.J['materials'][p['mat']], 'base')) and 'V02' not in v.J['materials'][p['mat']]['name']) for p in v.P]
    def cut(v, s, fields):
        """Remove the part of the selected faces where every field is < 0. Returns the edges left by each field (as point pairs) that bound the hole."""
        ED = [[] for _ in fields]
        for i, (p, k) in enumerate(zip(v.P, s)):
            sel = np.where(k[p['F']].all(1))[0]
            if not len(sel): continue
            keep = [np.delete(p['F'], sel, 0)]; ins = p['F'][sel]
            # faces far away are not touched
            V = p['A']['POSITION']; far = np.zeros(len(ins), bool)
            for fn in fields: far |= (fn(V)[ins] >= 0).all(1)
            keep.append(ins[far]); ins = ins[~far]
            if not len(ins): continue
            for j, fn in enumerate(fields):
                q = dict(p, F=ins); I, O, E = split(q, np.arange(len(ins)), fn(p['A']['POSITION'])); keep.append(O); ins = I; ED[j].append(E)
                if not len(ins): break
            P = p['A']['POSITION']
            for j, fn in enumerate(fields):
                if ED[j] and isinstance(ED[j][-1], np.ndarray) and ED[j][-1].dtype == np.int64: E = P[ED[j].pop()]; ok = np.ones(len(E), bool); [ok.__iand__(g(E.mean(1)) < 1e-6) for h, g in enumerate(fields) if h != j]; ED[j].append(E[ok])
            p['F'] = np.vstack(keep); v._pad(i)
        v._lab(); return [np.vstack(e) if e else np.zeros((0, 2, 3)) for e in ED]
    def _pad(v, i): pass
    def refine(v, s, box, e):
        """Subdivide selected hull faces inside a box until their edges are shorter than e (few rounds)."""
        for _ in range(4):
            q = []; any_ = False; box = np.asarray(box, float)
            for p, k in zip(v.P, v._again(s)):
                P = p['A']['POSITION']; T = P[p['F']]; L = np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1); f = k[p['F']].all(1) & (L > e) & ((T.max(1) > box[0]) & (T.min(1) < box[1])).all(1); m_ = np.zeros(len(P), bool); m_[p['F'][f]] = True; q.append(m_); any_ |= f.any()
            if not any_: break
            v.subdivide(q)
    def _again(v, s): return s() if callable(s) else s
    def quads(v, E, y, mat=None, inward=None, **kw):
        """Drop a wall from every cut edge down to height y."""
        if not len(E): return
        n = len(E); a, b = E[:, 0], E[:, 1]; A, B = a.copy(), b.copy(); d_ = kw.pop('drop', None); A[:, 1] = np.minimum(y, a[:, 1]) if d_ is None else a[:, 1] - d_; B[:, 1] = np.minimum(y, b[:, 1]) if d_ is None else b[:, 1] - d_; V = np.vstack([a, b, A, B]); i = np.arange(n); F = np.vstack([np.stack([i, i + n, i + 3 * n], 1), np.stack([i, i + 3 * n, i + 2 * n], 1)]); N = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); c = np.asarray(inward, float) - V[F].mean(1) if inward is not None else V[F].mean(1) - V.mean(0); c[:, 1] = 0; w = (N * c).sum(1) < 0; F[w] = F[w][:, ::-1]; v.add(V, F, bone=kw.pop('bone', 'body'), **dict(dict(color=TUB, rough=.85, metal=.1, angle=50, wear=.1), **kw))
    # ---- canopy
    def canopy(v, parts, lib='glass.window', tint=None, alpha=.05, seats=1, at=None, depth=None, s=None, rail=.02, railcol=(.05, .05, .055), pilot=True, suit=(.028, .032, .022), helmet=(.36, .36, .34), visor=(.12, .07, .02), glow=(.1, .9, .45), accent=(1, .5, .08), inset=.05, trim=0, hud=True, skirt=.1, consoles=True, lip=.03, nmin=-.05, coat=None, dark=TUB, zmin=None, zmax=None, extra=(), e=.5):
        """Open the hull under a canopy (glass parts), build tub, seats, panel and crew, and turn the canopy into real glass. seats: number in tandem (or side by side with seats=-2)."""
        gs = v.sel(parts=parts); lo, hi = v.bounds(gs); H = v.hullsel(); R = Rays(v, H, (lo - .3, hi + [.3, 3, .3])); vis = []
        P = np.vstack([p['A']['POSITION'][p['F'][k[p['F']].all(1)]] for p, k in zip(v.P, gs)]); N = unit(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])); C = P.mean(1); up = np.array([0, 1., 0]); ok = np.zeros(len(C), bool); cy = (lo + hi) / 2; N = np.where(((C - [0, lo[1], cy[2]]) * N).sum(1)[:, None] < 0, -N, N)
        for d in (N, unit(N + up * .7), unit(N * [1, .2, .2] + up * .25), np.tile(up, (len(C), 1))): ok |= np.isinf(R(C + N * .004, d)) & (N[:, 1] > nmin)
        Q = P[ok]; q = Q.reshape(-1, 3); zs = np.linspace(q[:, 2].min(), q[:, 2].max(), 44); w = np.zeros(len(zs)); sy = np.zeros(len(zs)); ty = np.zeros(len(zs)); dz = zs[1] - zs[0]
        for i, z in enumerate(zs):
            b = q[np.abs(q[:, 2] - z) <= dz * 1.6]
            if not len(b): w[i] = np.nan; continue
            w[i] = np.abs(b[:, 0]).max(); sy[i] = b[np.abs(b[:, 0]) > w[i] * .93][:, 1].min(); ty[i] = b[:, 1].max()
        g_ = ~np.isnan(w); w, sy, ty = (np.interp(zs, zs[g_], a[g_]) for a in (w, sy, ty)); med = lambda a: np.median(np.stack([np.roll(np.pad(a, 2, 'edge'), r)[2:-2] for r in (-2, -1, 0, 1, 2)]), 0); w, sy = med(w), med(sy); k3 = np.array([.25, .5, .25]); sm = lambda a: np.convolve(np.pad(a, 1, 'edge'), k3, 'valid'); w, sy = sm(sm(w)), sm(sm(sy))
        v.zs, v.w, v.sy, v.ty = zs, w, sy, ty; W = lambda z: np.interp(z, zs, w); S = lambda z: np.interp(z, zs, sy); T = lambda z: np.interp(z, zs, ty)
        z0, z1 = zs[0] if zmin is None else zmin, zs[-1] if zmax is None else zmax; n = abs(seats); pos = at or ([zs[np.argmax(ty)]] if n == 0 else [z1 - (z1 - z0) * .5] if n == 1 or seats < 0 else [z1 - (z1 - z0) * f for f in ((.40, .72) if n == 2 else (.3, .55, .8))])
        if s is None: s = float(np.clip(min((T(pos[0]) - S(pos[0]) - .05) / .62, W(pos[0]) * 2 * .86 / (.70 if seats > 0 else 1.25)), .45, 2.6))
        v.s = s; ym = float(np.median(sy)); head = [T(z) - .07 * s for z in pos]; pan = [h - .93 * s for h in head]; bel = Rays(v, H, None); belly = max(np.max([bel([[0, -50, z]], [[0, 1, 0]])[0] - 50 for z in np.linspace(z0 + .2, z1 - .2, 7) if True] or [-9]), -9); fl = depth and ym - depth or max(min(pan) - .28 * s, belly + .12); pan = [max(p_, fl + .1 * s) for p_ in pan]
        print(f'canopy z {z0:.2f}..{z1:.2f} w {w.max():.2f} sill {ym:.2f} top {ty.max():.2f} s {s:.2f} floor {fl:.2f} belly {belly:.2f} seats', np.round(pos, 2).tolist())
        poly = np.array([[W(z) - inset, z] for z in np.linspace(z0 + inset * 1.5, z1 - inset * 1.5, 34)]); poly[:, 0] = np.maximum(poly[:, 0], .01); poly = np.vstack([poly, poly[::-1] * [-1, 1]]); path = Path(poly)
        def foot(P):
            X = P[:, [0, 2]]; near = (np.abs(X[:, 0]) < w.max() + 1) & (X[:, 1] > z0 - 1) & (X[:, 1] < z1 + 1); d = np.full(len(X), 9.); Y = X[near]
            if len(Y): a, b = poly, np.roll(poly, -1, 0); e_ = b - a; t = np.clip((((Y[:, None] - a) * e_).sum(2)) / np.maximum((e_ ** 2).sum(1), 1e-12), 0, 1); q_ = np.linalg.norm(Y[:, None] - (a + e_ * t[..., None]), axis=2).min(1); d[near] = np.where(path.contains_points(Y), -q_, q_)
            return d
        v.foot = foot; box = np.array([[-w.max(), fl - .05, z0], [w.max(), hi[1] + .05, z1]]); v.refine(v.hullsel, box, e); hs = v.hullsel(); top = lambda P: P[:, 1] - (T(P[:, 2]) + .25); E1 = v.cut(hs, [lambda P: S(P[:, 2]) + lip * v.s - P[:, 1], top, lambda P: foot(P) - inset * .97]); hs = v.hullsel(); E = v.cut(hs, [lambda P: fl - P[:, 1], top, foot]); c = [0, 0, (z0 + z1) / 2]; v.quads(E[2], fl, inward=c, color=dark); v.quads(E1[2], ym - .3 * s, inward=c, color=dark)
        z_ = np.linspace(z0 + inset * 1.5, z1 - inset * 1.5, 24); Vf = np.vstack([[[-max(W(z) - inset, .01), fl + .004, z], [max(W(z) - inset, .01), fl + .004, z]] for z in z_]); i = np.arange(len(z_) - 1) * 2; v.add(Vf, np.vstack([np.stack([i, i + 2, i + 3], 1), np.stack([i, i + 3, i + 1], 1)]), bone='body', color=np.array(dark) * .6, rough=.9, metal=0)
        a_ = [0, ym + .15 * s, (z0 + z1) / 2]; v.eye = [(a_, (z1 - z0) * 1.25 + s, .75, .35), (a_, (z1 - z0) * 1.1 + s, 1.5, .2), (a_, (z1 - z0) * 1.1 + s, 3.6, .7)]
        for j, (z, y, h) in enumerate(zip(pos, pan, head)):
            for x in ([0] if seats > 0 else [-W(z) * .45, W(z) * .45]): v.seat([x, y, z], s, h, pilot, suit, helmet, visor)
            zp = min(z + .74 * s, z1 - .12 * s) if j == 0 or seats < 0 else z + .7 * s; yp = min(S(zp) + .06 * s, T(zp) - .16 * s); wp = max(min(W(zp), W(zp + .2 * s), W(zp - .1 * s)) - inset - .03, .06) * 2; v.panel([0, yp, zp], wp, s, glow, accent, fl, hud=hud and T(zp - .1 * s) - yp > .16 * s, side=j)
        for z in () if not consoles else pos[:1] if seats < 0 else pos:                # side consoles
            for x in (-1, 1): zc = z + .18 * s; cw = min(.14 * s, max((W(zc) - inset) - .26 * s, .05)); xc = x * (min(W(zc - .3 * s), W(zc + .3 * s)) - inset - cw / 2 - .01); yc = S(zc) - .17 * s; v.box([xc, (yc + fl) / 2, zc], [cw, yc - fl, .7 * s], bev=.012 * s, bone='body', color=np.array(dark) * 1.4, rough=.7, metal=.2); v.dots([xc, yc + .004, zc], cw * .7, .5 * s, s, glow, accent, 7)
        # glass
        for p, k in zip(v.P, gs := v.sel(parts=v._find(P))):
            f = np.where(k[p['F']].all(1))[0]
            if not len(f): continue
            wd = p['w'][p['F'][f]]; okv = np.zeros(p['w'].max() + 1, bool); okv[wd[ok].ravel()] = True; keep = okv[wd].any(1) if len(f) == len(ok) else np.ones(len(f), bool); p['F'] = np.delete(p['F'], f[~keep], 0)
        v._lab(); v.last.append((P[ok], v.glassmat(lib, tint=tint, alpha=alpha, coat=coat)))
        if skirt: j_ = np.arange(1, len(zs) - 1); O = np.vstack([np.c_[w - .005, sy, zs][j_], (np.c_[-w + .005, sy, zs][j_])[::-1]]); E_ = np.stack([O, np.roll(O, -1, 0)], 1); [v.quads(E_, None, inward=q, color=col_, drop=skirt * s) for q, col_ in (([0, 0, (z0 + z1) / 2], dark), (None, railcol))]
        if rail: r = rail * max(s, .8); L = np.c_[w + r * .1, sy + r * .3, zs]; L = L[1:-1]; L = np.vstack([L, L[::-1] * [-1, 1, 1], L[:1]]); v.tube(L, r, 8, bone='body', color=railcol, rough=.5, metal=.6)
        return v
    def _find(v, P):
        """Part numbers of the pieces that hold these triangles now."""
        c = P.mean(1); r = []
        for i, p in enumerate(v.P):
            if len(p['F']): d, j = cKDTree(p['A']['POSITION'][p['F']].mean(1)).query(c); j = j[d < 1e-5]; r += np.unique(v.L[i][p['F'][j, 0]]).tolist() if len(j) else []
        return r
    def seat(v, at, s, head, pilot=True, suit=(.028, .032, .022), helmet=(.36, .36, .34), visor=(.12, .07, .02), bone='body', eject=True, col=(.03, .032, .03)):
        """Seat with its base at `at` (pan height), and a helmeted crew shape whose head top is at `head`."""
        x, y, z = at; k = dict(bone=bone, rough=.8, metal=.1); R = rotm('x', -12); b = lambda d, sz, c=col, rot=None, bev=.02, **q: v.box(np.array([x, y, z]) + np.array(d) * s, np.array(sz) * s, bev=bev * s, rot=rot, color=c, **dict(k, **q)); hy = (head - y) / s
        b([0, -.03, .06], [.46, .12, .48]); b([0, .36, -.24], [.46, .78, .11], rot=R); b([0, min(hy - .12, .8), -.33], [.28, .24, .1], c=np.array(col) * 1.7, rot=R)
        if eject: [b([o, .42, -.36], [.05, .95, .07], c=(.09, .09, .095), rot=R, metal=.7, rough=.4, bev=.01) for o in (-.17, .17)]; b([0, hy - .02, -.38], [.36, .06, .1], c=(.09, .09, .095), metal=.6)
        if not pilot:
            [b([o, .36, -.165], [.05, .6, .012], c=(.09, .085, .06), rot=R, bev=.004) for o in (-.1, .1)]; return
        q = lambda *d: np.array([x, y, z]) + np.array(d) * s; hx = q(0, hy - .15, -.05); sm = dict(bone=bone, color=suit, rough=.85, metal=0)
        v.lathe(q(0, .02, -.1), q(0, hy - .29, -.13), [(0, .15 * s), (.25, .17 * s), (.72, .19 * s), (.9, .13 * s), (1, .06 * s)], 14, angle=60, **sm)
        for o in (-1, 1):
            sh = q(o * .2, hy - .4, -.12); el = q(o * .25, .22, .08); ha = q(o * .14, .2, .32); v.tube([sh, (sh + el) / 2 + [o * .02 * s, 0, 0], el, ha], np.array([.075, .062, .055, .04]) * s, 8, **sm); v.tube([q(o * .1, .07, -.02), q(o * .13, .13, .36), q(o * .12, -.12, .62)], np.array([.09, .08, .06]) * s, 8, **sm); v.lathe(ha - [0, .03 * s, 0], ha + [0, .05 * s, .03 * s], [(0, .03 * s), (.5, .05 * s), (1, .03 * s)], 8, bone=bone, color=(.03, .03, .03), rough=.8, metal=0, angle=70)
            v.box(q(o * .09, hy - .55, .035), np.array([.045, .34, .02]) * s, bev=.006 * s, rot=rotm('x', -8), bone=bone, color=(.02, .02, .02), rough=.8, metal=0)
        r = .135 * s; a = np.linspace(-1, 1, 11); v.lathe(hx - [0, r * 1.0, 0], hx + [0, r * 1.05, 0], [((t + 1) / 2, r * np.sqrt(max(1 - t * t, .004)) * (1.0 if t > 0 else .97)) for t in a], 18, bone=bone, color=helmet, rough=.35, metal=.05, angle=70, wear=.1)
        th = np.linspace(-1.15, 1.15, 11); G = []
        for e_, rr in ((-.35, 1.03), (-.1, 1.1), (.18, 1.1), (.46, 1.03)): G += [hx + r * rr * np.array([np.sin(t) * np.cos(e_), np.sin(e_), np.cos(t) * np.cos(e_)]) for t in th]
        F = [[a_ * 11 + i, a_ * 11 + i + 1, (a_ + 1) * 11 + i + 1, (a_ + 1) * 11 + i] for a_ in range(3) for i in range(10)]; F = np.array([[f[0], f[1], f[2]] for f in F] + [[f[0], f[2], f[3]] for f in F]); v.add(np.array(G), F, bone=bone, color=visor, rough=.05, metal=.85, angle=80, wear=0)
        v.lathe(hx + [0, -r * .55, r * .75], hx + [0, -r * .75, r * 1.25], [(0, r * .42), (.6, r * .38), (1, r * .25)], 10, bone=bone, color=(.02, .02, .02), rough=.6, metal=.1)
        v.tube([hx + [0, -r * .75, r * 1.2], hx + [r * .5, -r * 1.7, r * 1.1], q(.16, .3, .06)], .018 * s, 6, bone=bone, color=(.02, .02, .02), rough=.7, metal=0)
    def panel(v, at, w, s, glow, accent, fl, hud=True, side=0, bone='body', strength=1.3):
        """Instrument panel facing the crew (-Z): coaming, three lit screens, warning lamps, head-up glass."""
        x, y, z = at; k = dict(bone=bone); h = min(.34 * s, y - fl - .02); R = rotm('x', -14); w = min(w, 1.25 * s); v.box([x, y - .012 * s, z + .06 * s], [w, .05 * s, .34 * s], bev=.018 * s, color=COAL, rough=.9, metal=0, **k); v.box([x, y - .03 * s - h / 2, z], [w * .94, h, .06 * s], bev=.012 * s, rot=R, color=TUB, rough=.6, metal=.3, **k); D = R @ [0, 0, -1.]; U = R @ [0, 1., 0]; c = np.array([x, y - .03 * s - h / 2, z]) + D * .031 * s; n = 3 if w > .5 * s else 2; sw = w * .94 / n * .74; sh = min(h * .62, sw * 1.0)
        for i in range(n): X = (i - (n - 1) / 2) * w * .94 / n; v.screen(c + U * h * .1 + [X, 0, 0], [sw, sh], D, U, glow if i != n // 2 else tuple(.5 * a + .5 * b for a, b in zip(glow, (.2, .5, 1))), s, strength, bone)
        for i in range(5): v.cube(c - U * h * .38 + [(i - 2) * w * .13, 0, 0], np.array([.03, .018, .012]) * s, rot=R, mat=v.lightmat(accent if i % 2 else glow, 1.8), color=(1, 1, 1), wear=0, **k)
        if hud: v.box([x, y + .05 * s, z + .05 * s], np.array([.13, .07, .16]) * s, bev=.015 * s, color=COAL, rough=.6, metal=.3, **k); v.cube([x, y + .16 * s, z + .02 * s], np.array([.16, .15, .008]) * s, bev=.002 * s, rot=rotm('x', 28), mat=v.glassmat('glass.window', tint=(.55, .95, .7), alpha=.10, name='Pane HUD'), color=(1, 1, 1), wear=0, **k); [v.cube([x + o * .083 * s, y + .14 * s, z + .02 * s], np.array([.01, .17, .02]) * s, rot=rotm('x', 28), color=COAL, **k) for o in (-1, 1)]
    def cube(v, at, size, bev=None, rot=None, mirror=False, **kw):
        """Plain 12-triangle box for small fittings."""
        c = np.array([[a, b, d] for a in (-.5, .5) for b in (-.5, .5) for d in (-.5, .5)]) * np.asarray(size, float); F = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]); kw.setdefault('angle', 20); return v._put(v._ori(c, F, rot, at), F, mirror, kw)
    def screen(v, c, size, D, U, col, s=1, strength=1.2, bone='body', frame=True, rows=3):
        """Small lit display: bezel, dim ground, brighter lines."""
        D, U = np.asarray(D, float), np.asarray(U, float); S_ = np.cross(U, D); R = np.stack([S_, U, D], 1); w, h = size; c = np.asarray(c, float); t = min(w, h) * .05
        if frame: v.cube(c, [w * 1.12, h * 1.14, t * 1.2], bev=t * .4, rot=R, bone=bone, color=COAL, rough=.5, metal=.3)
        v.cube(c + D * t * .7, [w, h, t * .4], bev=t * .1, rot=R, bone=bone, mat=v.lightmat(col, strength * .30), color=(1, 1, 1), wear=0); m_ = v.lightmat(col, strength * 1.3)
        for i in range(rows): q = .75 - .22 * ((i * 7) % 3); v.cube(c + D * t * 1.0 + U * h * (.3 - .6 * i / max(rows - 1, 1)) - S_ * w * (.85 - q) / 2, [w * q, h * .07, t * .3], bev=t * .05, rot=R, bone=bone, mat=m_, color=(1, 1, 1), wear=0)
    def dots(v, at, w, l, s, glow, accent, n=6, bone='body'):
        """Rows of tiny lit switches on a console top."""
        rs = np.random.RandomState(int(abs(at[2]) * 97) % 9999); mats = [v.lightmat(glow, 1.6), v.lightmat(accent, 1.7)]
        for i in range(n): v.cube(np.asarray(at) + [(rs.rand() - .5) * w, 0, l * (i / (n - 1) - .5)], np.array([.024, .012, .03]) * s, bev=.002, bone=bone, mat=mats[int(rs.rand() < .35)], color=(1, 1, 1), wear=0)
    # ---- cabins behind windows
    def tri(v, parts):
        k = v.sel(parts=parts); return np.vstack([p['A']['POSITION'][p['F'][q[p['F']].all(1)]] for p, q in zip(v.P, k)])
    def outline(v, parts, axis):
        """Outline of a pane seen along an axis (0 x, 1 y, 2 z): its open rim in order, or the convex hull of a closed slab."""
        T = v.tri(parts); o = [i for i in range(3) if i != axis]; X = T.reshape(-1, 3); u, w = np.unique(np.round(X, 5), axis=0, return_inverse=True); F = w.reshape(-1, 3); e = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); q, c = np.unique(e, axis=0, return_counts=True); b = q[c == 1]
        if len(b) > 6:
            nb = {}; [nb.setdefault(int(i), []).append(int(j)) or nb.setdefault(int(j), []).append(int(i)) for i, j in b]; L = [int(b[0, 0])]; seen = {L[0]}
            while True:
                n = [j for j in nb[L[-1]] if j not in seen]
                if not n: break
                L.append(n[0]); seen.add(n[0])
            if len(L) > .7 * len(nb): return u[L][:, o], X
        from scipy.spatial import ConvexHull
        P = X[:, o]; return P[ConvexHull(P).vertices], X
    def polyfield(v, poly, o, grow=0.0):
        path = Path(poly); a, b = poly, np.roll(poly, -1, 0); e_ = b - a; lo, hi = poly.min(0) - .6, poly.max(0) + .6
        def f(P):
            X = P[:, o]; near = ((X > lo) & (X < hi)).all(1); d = np.full(len(X), 9.); Y = X[near]
            if len(Y): t = np.clip((((Y[:, None] - a) * e_).sum(2)) / np.maximum((e_ ** 2).sum(1), 1e-12), 0, 1); q = np.linalg.norm(Y[:, None] - (a + e_ * t[..., None]), axis=2).min(1); d[near] = np.where(path.contains_points(Y), -q, q) - grow
            return d
        return f
    def hole(v, parts, axis, sel, inset=.012, depth=.2, k=.7):
        """Cut the opening of a pane (a flat or curved skin or slab) through the selected faces behind it."""
        poly, X = v.outline(parts, axis); o = [i for i in range(3) if i != axis]; f = v.polyfield(poly, o, -inset); t = cKDTree(X[:, o])
        def near(P): _, i = t.query(P[:, o]); return np.abs(P[:, axis] - X[i, axis]) - depth
        if len(v.tri(parts)) <= 48:                       # a flat slab: cut along the straight lines of its rim, exact at any mesh size
            from scipy.spatial import ConvexHull
            H = poly[ConvexHull(poly).vertices]; keep = [i for i in range(len(H)) if np.linalg.norm(H[i] - H[i - 1]) > .02]; H = H[keep]; c = H.mean(0); L = [lambda P: X[:, axis].min() - depth - P[:, axis], lambda P: P[:, axis] - X[:, axis].max() - depth]
            for a, b in zip(H, np.roll(H, -1, 0)): n = unit(np.array([(b - a)[1], -(b - a)[0]])); n = n if n @ (a - c) > 0 else -n; L.append(lambda P, n=n, a=a: (P[:, o] - a) @ n + inset)
            v.cut(v.shell(sel) if isinstance(sel, int) else sel, L); return
        w = np.ptp(poly, 0).min(); lo, hi = X.min(0) - .01, X.max(0) + .01; lo[axis] -= depth; hi[axis] += depth; v.refine(lambda: v.shell(sel) if isinstance(sel, int) else sel, (lo, hi), max(w * k, .06)) if isinstance(sel, int) else None; v.cut(v.shell(sel) if isinstance(sel, int) else sel, [f, near])
    def pane(v, parts, lib='car.windscreen', tint=None, alpha=.05, coat=None): v.last.append((v.tri(parts), v.glassmat(lib, tint=tint, alpha=alpha, coat=coat)))
    def cabin(v, z0, z1, y0, n=14, m=6, off=.04, col=(.05, .05, .052), ceil=(.12, .12, .115), floor=(.02, .02, .022), glow=None, rough=.9, wmax=None, ymax=None, x_at=None):
        """Lining of the room inside a body between two stations: it follows the outside skin a little further in. The body inside it is taken out. Returns the lining's material index."""
        R = Rays(v, v.sel()); zz = np.linspace(z0, z1, n); G = []; top = R(np.array([[.02, 60, z] for z in zz]), [[0, -1, 0]]); top = 60 - top - off * 1.1; top = np.minimum(top, ymax) if ymax else top
        for z, t in zip(zz, top):
            t = max(t, y0 + .05); ys = y0 + (t - y0) * np.linspace(0, .97, m); x = 60 - R(np.array([[60, y, z] for y in ys]), [[-1, 0, 0]]) - off; x = np.minimum(x, wmax) if wmax else x; x = np.clip(np.where(np.isfinite(x), x, 0), .05, None); x = np.minimum(x, x.max()); G.append(np.array([[0, y0]] + [[a, b] for a, b in zip(x, ys)] + [[x[-1] * .8, t], [0, t]]))
        G = np.array(G); k = G.shape[1]; v.cab = (zz, G, y0)
        ring = np.concatenate([G, (G[:, 1:-1] * [-1, 1])[:, ::-1]], 1); N = ring.shape[1]; V = np.dstack([ring, np.repeat(zz[:, None], N, 1)]).reshape(-1, 3); i = np.arange(N); j = (i + 1) % N; F = []
        for a in range(n - 1): p_, q_ = a * N, (a + 1) * N; F += [np.stack([p_ + i, q_ + j, p_ + j], 1), np.stack([p_ + i, q_ + i, q_ + j], 1)]
        V = np.vstack([V, [[0, y0 + (G[0][-1, 1] - y0) / 2, z0]], [[0, y0 + (G[-1][-1, 1] - y0) / 2, z1]]]); F += [np.stack([0 * i + n * N, i, j], 1), np.stack([0 * i + n * N + 1, (n - 1) * N + j, (n - 1) * N + i], 1)]; F = np.vstack(F); c = V[F].mean(1); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); cen = np.c_[0 * c[:, 0], np.interp(c[:, 2], zz, (G[:, -1, 1] + y0) / 2), np.clip(c[:, 2], z0 + .05, z1 - .05)]; w = (fn * (cen - c)).sum(1) < 0; F[w] = F[w][:, ::-1]
        C = np.where((V[:, 1] > np.interp(V[:, 2], zz, G[:, -1, 1]) - .06)[:, None], ceil, np.where((V[:, 1] < y0 + .02)[:, None], floor, col)); im = v.newmat('Cabin lining', rough, 0.0, glow)
        def xw(P): # half width of the room at a point
            a = np.clip((P[:, 2] - z0) / (z1 - z0) * (n - 1), 0, n - 1 - 1e-6); i0 = a.astype(int); f = a - i0; r = np.zeros(len(P))
            for h in (0, 1):
                g = G[i0 + h]; hy = np.clip((P[:, 1] - y0) / np.maximum(g[:, -1, 1] - y0, .01) / .97 * (m - 1), 0, m - 1 - 1e-6); b = hy.astype(int); u = hy - b; ii = np.arange(len(P)); r += (g[ii, 1 + b, 0] * (1 - u) + g[ii, 2 + b, 0] * u) * (f if h else 1 - f)
            return r
        e = .012; v.cut(v.hullsel(), [lambda P: z0 + e - P[:, 2], lambda P: P[:, 2] - z1 + e, lambda P: y0 + e - P[:, 1], lambda P: P[:, 1] - np.interp(P[:, 2], zz, G[:, -1, 1]) + .03, lambda P: np.abs(P[:, 0]) - xw(P) + .012]); v.add(V, F, bone='body', color=C, mat=im, wear=.1, angle=40); return im
    def shell(v, im): h = v.hullsel(); return [np.full(len(k), True) if p['mat'] == im else k for p, k in zip(v.P, h)]
    def chair(v, at, s=1.0, col=(.035, .03, .028), w=.5, bone='body', stripe=None, wide=None):
        """Car or helm seat facing +Z; `at` = middle of the cushion's underside."""
        x, y, z = at; R = rotm('x', -14); W = wide or w; k = dict(bone=bone, rough=.75, metal=0); q = np.array([x, y, z], float); v.box(q + [0, .07 * s, 0], np.array([W, .14, .5]) * s, bev=.04 * s, color=col, **k); v.box(q + [0, .40 * s, -.27 * s], np.array([W * .96, .62, .13]) * s, bev=.05 * s, rot=R, color=col, **k)
        for o in ((-.5, .5) if wide else (0,)): v.box(q + [o * W * .55 * s, .78 * s, -.37 * s], np.array([.26, .17, .09]) * s, bev=.03 * s, rot=R, color=col, **k)
        if stripe: v.box(q + [0, .42 * s, -.205 * s], np.array([W * .4, .5, .012]) * s, bev=.004, rot=R, color=stripe, **k)
    def wheel_(v, at, r=.18, tilt=65, col=(.015, .015, .016), rim=.016, bone='body'):
        """Steering wheel facing back at the driver."""
        c = np.asarray(at, float); R = rotm('x', -(90 - tilt)); a = np.linspace(0, 2 * np.pi, 21); v.tube([c + R @ [r * np.cos(t), r * np.sin(t), 0] for t in a], rim, 6, bone=bone, color=col, rough=.6, metal=.1); [v.cube(c + R @ [r * .5 * np.cos(t), r * .5 * np.sin(t), 0], [r, .03, .012], rot=R @ rotm('z', np.degrees(t)), bone=bone, color=(.12, .12, .125), rough=.4, metal=.6) for t in (0, np.pi, -np.pi / 2)]; v.cyl(c + R @ [0, 0, -.02], c + R @ [0, 0, .16], .03, segs=10, bone=bone, color=col, rough=.6, metal=.2)
    # ---- outside lights
    def nav(v, at, r, col, axis=(0, 0, 1), long=3.2, strength=2.4, light=None, bone='body', mirror=False):
        """Streamlined lamp: lit core in a tinted glass drop, half sunk in whatever it sits on."""
        a = unit(axis); at = np.asarray(at, float); L = r * long / 2; k = dict(bone=bone, mirror=mirror, segs=12); v.lathe(at - a * L * .72, at + a * L * .72, [(0, r * .15), (.3, r * .5), (.65, r * .55), (1, r * .2)], mat=v.lightmat(col, strength, light), color=(1, 1, 1), wear=0, angle=70, **k); t = [.3 + .7 * c / max(col) for c in col]; v.lathe(at - a * L, at + a * L, [(0, r * .1), (.12, r * .5), (.4, r * .92), (.65, r), (.88, r * .7), (1, r * .15)], mat=v.glassmat('glass.window', tint=t, alpha=.10), color=(1, 1, 1), wear=0, angle=80, **k)
    def tip(v, side=1, s=None, y=None):
        """The outermost point of the hull on one side (wing tip): middle of the tip edge."""
        P = v.pts(s or v.sel()); X = P[:, 0] * side; q = P[X > X.max() - .02 * max(np.ptp(P[:, 0]), 1) * .25]; return np.array([side * X.max(), q[:, 1].mean(), q[:, 2].min() * .35 + q[:, 2].max() * .65])
    def navs(v, r=None, L=None, R=None, strength=3.):
        """Red on the model's left (+X), green on the right."""
        r = r or .0075 * v.len; a = v.tip(1) if L is None else np.array(L, float); b = v.tip(-1) if R is None else np.array(R, float); v.nav(a, r, RED, strength=strength); v.nav(b, r, GREEN, strength=strength); print('nav', np.round(a, 2).tolist(), np.round(b, 2).tolist())
    def on(v, o, d, sink=0.0, s=None):
        """Point and direction: where a ray from o along d meets the hull (moved in by sink)."""
        o = np.asarray(o, float); h = v.ray(o, d, s); assert h is not None, f'no hit {o} {d}'; return h + unit(d) * sink
    def fnormal(v, h, d):
        """Face normal at a hit, facing the ray."""
        a = v._basis(d); q = [v.ray(np.asarray(h) - unit(d) * .5 + o * .03, d) for o in (a[0], a[1] * 1.0, -a[0])]; 
        if any(x is None for x in q): return -unit(d)
        n = unit(np.cross(q[1] - q[0], q[2] - q[0])); return n if n @ np.asarray(d, float) < 0 else -n
    def _basis(v, d): d = unit(d); u = unit(np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])); return u, np.cross(d, u)
    def strip(v, side, z0, z1, y, w=.05, col=(.55, 1, .35), strength=.7, light=None, glass=True, both=True):
        """Formation light strip laid on the fuselage side between two stations at height y."""
        for sd in ((1, -1) if both else (side,)):
            a, b = (v.on([sd * 30, y, z], [-sd, 0, 0]) for z in (z0, z1)); c = v.on([sd * 30, y, (z0 + z1) / 2], [-sd, 0, 0])
            if max(abs(a[0] - b[0]), 0) > .6 * abs(z1 - z0) or abs(c[0] - (a[0] + b[0]) / 2) > .15: print('strip skipped, uneven', a, b, c); continue
            n = v.fnormal(c, [-sd, 0, 0]); off = max((c - (a + b) / 2) @ n, 0) + w * .02; v.lightbar(a + n * off, b + n * off, w, col, strength, dir=n, bone='body', light=light, glass=glass)
    def lamp(v, o, d, r, col=WHITE, strength=3.5, out=None, light=None, tint=None, mirror=False, sink=.25, coat=None, s=None):
        """A lit lens seated where the ray meets the hull; faces `out` (default the surface normal)."""
        h = v.on(o, d, s=s); n = unit(out) if out is not None else v.fnormal(h, d); v.lens(h - n * r * sink, n, r, bone='body', light=(col, strength) + ((light,) if light else ()), tint=tint, mirror=mirror, coat=coat, segs=20); return h, n
    def fintip(v, r=None, col=WHITE, light=None, top=True):
        """White lamp on the trailing edge at the top of each fin."""
        r = r or .005 * v.len; P = v.pts(v.hullsel()); q = P[P[:, 1] > P[:, 1].max() - .03 * v.len]; a = q[np.argmin(q[:, 2])]; tw = abs(a[0]) > .02 * v.len
        for sd in ((1, -1) if tw else (1,)): v.nav([a[0] * sd if tw else 0, a[1] - r * .4, a[2] + r * .8], r, col, strength=2.6, light=light)
    def beacon(v, z, up=True, r=None, col=RED, x=0, mirror=False):
        """Red anti-collision strobe on the back or belly."""
        r = r or .0055 * v.len; h = v.on([x, 60 if up else -60, z], [0, -1 if up else 1, 0]); u = 1 if up else -1; k = dict(bone='body', mirror=mirror, wear=0, segs=14); v.lathe(h - [0, u * r * .4, 0], h + [0, u * r * .35, 0], [(0, r * 1.25), (.7, r * 1.25), (1, r * 1.05)], color=COAL, **dict(k, rough=.5, metal=.5)); v.lathe(h + [0, u * r * .3, 0], h + [0, u * r * 1.0, 0], [(0, r * .55), (.7, r * .5), (1, r * .2)], mat=v.lightmat(col, 3.2, dict(mode='strobe', rate=.8, amt=.8)), color=(1, 1, 1), **k); v.lathe(h + [0, u * r * .3, 0], h + [0, u * r * 1.3, 0], [(0, r), (.5, r * .95), (.85, r * .6), (1, r * .1)], mat=v.glassmat('glass.window', tint=[.3 + .7 * c / max(col) for c in col], alpha=.10), color=(1, 1, 1), angle=80, **k)
    def landing(v, y=1.3, r=None, x=0, strength=4):
        """Landing lamp clamped on the nose leg (or whatever the ray from ahead meets at that height)."""
        r = r or .006 * v.len; h = v.on([x, y, 60], [0, 0, -1]); print('landing lamp at', np.round(h, 2).tolist()); v.lens(h + [0, 0, r * .5], [0, -.06, 1], r, bone='body', light=(WHITE, strength), segs=20)
    def chin(v, z, r=None, x=0, strength=4, tilt=.45, mirror=False):
        """Landing lamp let into the belly, looking ahead and down."""
        r = r or .007 * v.len; h = v.on([x, -60, z], [0, 1, 0]); v.lens(h + [0, r * .1, 0], [0, -tilt, 1], r, bone='body', light=(WHITE, strength), segs=20, mirror=mirror)
    def throat(v, x, y, span=1.0, step=.05):
        """The turbine face seen up a nozzle from behind: its centre and radius."""
        a = np.arange(-span, span + 1e-6, step); O = np.array([[x + i, y + j, -60] for i in a for j in a]); t = Rays(v, v.sel())(O, [[0, 0, 1]]) - 60; z = t[len(t) // 2]; m_ = (np.abs(t - z) < .12).reshape(len(a), len(a)).astype(np.uint8); n, lb = cv2.connectedComponents(m_, connectivity=4); k = np.argwhere(lb == lb[len(a) // 2, len(a) // 2]); lo, hi = a[k.min(0)], a[k.max(0)]; c = [x + (lo[0] + hi[0]) / 2, y + (lo[1] + hi[1]) / 2, z]; r = min(hi - lo) / 2; print('throat', np.round(c, 2).tolist(), 'r', round(float(r), 2)); return c, r
    def burner(v, c, r, col=(1, .35, .06), core=(1, .62, .25), strength=4.5, rings=2, d=(0, 0, -1), mirror=False, dz=.03):
        """Afterburner: hot core and flame-holder rings on the turbine face at c, facing d."""
        c = np.asarray(c, float); d = unit(d); k = dict(bone='body', mirror=mirror, wear=0, color=(1, 1, 1)); v.lathe(c + d * dz, c + d * (dz + r * .35), [(0, r * .30), (.5, r * .24), (1, r * .04)], 16, mat=v.lightmat(core, strength), angle=60, **k)
        for i in range(rings): q = r * (.52 + .32 * i); u, w = v._basis(d); a = np.linspace(0, 2 * np.pi, 19); v.tube([c + d * (dz + .02) + q * (np.cos(t) * u + np.sin(t) * w) for t in a], r * .045, 5, mat=v.lightmat(col, strength * .5), **k)
    def look(v, *T):
        """Close-up cameras for the check pictures: (at, distance, yaw, pitch)."""
        json.dump([dict(at=[float(c) for c in a], d=float(d), y=y, p=p) for a, d, y, p in T], open('/tmp/gl/w_veh/tgt/' + v.id + '.json', 'w')) if os.path.isdir('/tmp/gl/w_veh/tgt') else None
    def gone(v, parts): v.delete(v.sel(parts=parts)); v._lab()
    def slim(v):
        """New parts: positions to a quarter millimetre, normals to 1/127 in shorts, so the file packs well."""
        for p in v.P:
            for a, q in (('POSITION', 2048), ('TEXCOORD_0', 16384)):
                if a in p['A'] and p['T'][a][0] == 5126: p['A'][a] = np.round(p['A'][a] * q) / q
            if p['T']['NORMAL'][0] == 5126: p['T']['NORMAL'] = (5122, True)
            if p.get('new'):
                p['A']['NORMAL'] = np.round(unit(p['A']['NORMAL']) * 100) / 100; p['T']['NORMAL'] = (5120, True); p['A']['COLOR_0'] = np.round(p['A']['COLOR_0'] * 85) / 85 if p['A']['COLOR_0'].max() > .3 else p['A']['COLOR_0']
    def sort(v, mats):
        """Panes blend in the order of their triangles: far side (-x), then near side, back to front, so a canopy never shows a patchwork."""
        for p in v.P:
            if p['mat'] in mats: C = p['A']['POSITION'][p['F']].mean(1); p['F'] = p['F'][np.lexsort((C[:, 2], C[:, 0] > 0))]
    def save(v, out=None, views=None):
        v.look(*(views or getattr(v, 'eye', ())))
        for q_, mat in v.last: g_ = v.reassign(v.sel(parts=v._find(q_)), mat); v.normals(g_, v.crease)
        ng = [p for p in v.P if not v.J['materials'][p['mat']].get('extras', {}).get('glass')]; gl = [p for p in v.P if v.J['materials'][p['mat']].get('extras', {}).get('glass')]; big = {m_ for _, m_ in v.last}; v.P = ng + [p for p in gl if p['mat'] not in big] + [p for p in gl if p['mat'] in big]; v._lab(); v.sort(big); v.slim(); n = sum(len(p['F']) for p in v.P); print('triangles', v.t0, '->', n, '+%d' % (n - v.t0)); super().save(out)
