"""Tanks: turret, gun, barrel, hatches, machine gun, antennas that whip, road wheels, and a track that really runs.
The links are separate boxes, all alike: every stretch of the belt (four straights, four bends) is one bone that moves exactly one link and starts again,
which the eye reads as a running track."""
from _vehicles_air import *
from scipy.spatial import ConvexHull
class Tank(Va):
    def setup(k, side, W, F, S, xt, wt, x0, x1, t=.09, pitch=.15):
        """side: Sheet; W: road wheels [(u, row)], F, S: (u, row, r px) of idler and sprocket; xt, wt: centre and width of the track; x0, x1: wheel faces."""
        k.h = h = side; k.rw = W; z, y, s = h.z, h.y, h.s['side']; k.t = t; C = [(z(u), y(r), rr * s) for u, r, rr in W + [F, S]]; k.C = C
        P = []; I = []
        for i, (zz, yy, r) in enumerate(C): a = np.linspace(0, 2 * np.pi, 48, endpoint=False); P.append(np.c_[zz + (r + t / 2) * np.cos(a), yy + (r + t / 2) * np.sin(a)]); I += [i] * 48
        P = np.vstack(P); I = np.array(I); hv = ConvexHull(P).vertices; P, I = P[hv], I[hv]; n = len(P); d = np.r_[0, np.cumsum(np.linalg.norm(np.roll(P, -1, 0) - P, axis=1))]; N = int(round(d[-1] / pitch)); k.p = d[-1] / N; seg = []            # counter-clockwise in (z, y): along the ground towards +z
        i = 0; j0 = next(j for j in range(n) if I[j] != I[j - 1]); o = [(j0 + q) % n for q in range(n)]; cur = None
        for q in range(n):
            a, b = o[q], o[(q + 1) % n]; kind = ('arc', I[a]) if I[a] == I[b] and np.linalg.norm(P[b] - P[a]) < .2 else ('line', q)
            if cur and kind == cur[0]: cur[1].append(b)
            else: cur = (kind, [a, b]); seg.append(cur)
        k.belt = []; lk = k.whole(lambda V: (np.abs(np.abs(V[:, 0]) - xt) < wt * .54 + .01), mats=lambda q: q.startswith('Sculpt'))
        A = [np.zeros(len(p['A']['POSITION']), int) for p in k.P]; cnt = 0; dist = []
        for i, (p, m) in enumerate(zip(k.P, lk)):
            if not m.any() or not len(p['F']): continue
            for l in np.unique(k.L[i][m]):
                f = k.L[i] == l; V = p['A']['POSITION'][f]; c = (V.min(0) + V.max(0)) / 2; q = c[[2, 1]]
                if np.ptp(V, 0)[[1, 2]].max() > .24: continue
                best = None
                for g, (kd, ix) in enumerate(seg):
                    for a, b in zip(ix, ix[1:]): u = np.clip((q - P[a]) @ (P[b] - P[a]) / max(((P[b] - P[a]) ** 2).sum(), 1e-9), 0, 1); e = np.linalg.norm(q - P[a] - (P[b] - P[a]) * u); best = (e, g) if best is None or e < best[0] else best
                if best[0] < t * 1.15: A[i][f] = best[1] + 1 + (100 if c[0] < 0 else 0); cnt += 1
        for g, (kd, ix) in enumerate(seg):
            for sd, off in (('L', 0), ('R', 100)):
                s_ = [a == g + 1 + off for a in A]
                if not k.n(s_): continue
                nm = f'track{g + 1}.{sd}'
                if kd[0] == 'arc': c = C[kd[1]]; k.joint(nm, 'body', [0, c[1], c[0]], X, s_); k.belt.append((nm, sd, 'arc', c[2] + t / 2))
                else: v = unit(P[ix[-1]] - P[ix[0]]); k.joint(nm, 'body', [0, P[ix[0]][1], P[ix[0]][0]], X, s_); k.belt.append((nm, sd, 'line', np.array([0, v[1], v[0]])))
        print(f'   track: {cnt} link pieces on {len(k.belt)} bones, pitch {k.p:.3f} m')
        names = [f'road{i + 1}' for i in range(len(W))] + ['idler', 'sprocket']
        for nm, (zz, yy, r) in zip(names, C):
            for sg, sd in ((1, 'L'), (-1, 'R')): c = np.array([sg * (x0 + x1) / 2, yy, zz]); s_ = k.whole(lambda V: (np.abs(V[:, 0] - c[0]) <= (x1 - x0) / 2 * 1.25 + .03) & (np.hypot(V[:, 1] - yy, V[:, 2] - zz) <= r * (1.2 if nm == 'sprocket' else 1.03))); k.wheel(nm + '.' + sd, c, r, 0, 'body', s=[a & b for a, b in zip(s_, k.on('body'))])
        k.gauge = 2 * xt
    def hull_(k, pivot): k.bone('hull', 'body', pivot); k.rig(k.on('body'), 'hull'); k.parts_.append('hull'); k.piv = np.array(pivot, float)
    def aerial(k, name, box, parent='turret'):
        s = [a & b for a, b in zip(k.inbox(*box), k.on(parent))]; lo, hi = k.bounds(s); b = np.array([(lo[0] + hi[0]) / 2, lo[1] + .12, (lo[2] + hi[2]) / 2]); k.soft(name, s, parent, b, [0, 1, 0], (hi[1] - lo[1]) * .9); k.parts_.append(name); return name
    def lidded(k, name, at_, r, parent='turret', hinge='rear', inner=True):
        """Round hatch: the raised lid opens on a hinge over a dark hole."""
        c = np.array(at_, float); s = [a & b for a, b in zip(k.whole(lambda V: (np.hypot(V[:, 0] - c[0], V[:, 2] - c[2]) < r * .9) & (V[:, 1] > c[1] - .035) & (V[:, 1] < c[1] + .32)), k.on(parent))]; d = {'rear': [0, 0, -1], 'front': [0, 0, 1], 'left': [1, 0, 0], 'right': [-1, 0, 0]}[hinge]; ax = {'rear': -X, 'front': X, 'left': -Z, 'right': Z}[hinge]
        k.joint(name, parent, c + np.array(d) * r * .82, ax, s); k.cyl(c - [0, .03, 0], c + [0, .006, 0], r * .74, bone=parent, segs=16, bev=0, color=(.008, .008, .009), rough=.95, metal=0); k.lathe(c - [0, .03, 0], c + [0, .012, 0], [(0, r * .55), (.9, r * .7), (1, r * .72)], 16, bone=name, color=(.05, .05, .045), rough=.6, metal=.4); return name
    # ---- tracks
    def run(k, sL, sR=None, dur=6.):
        """Belts and wheels for distance functions sL(t), sR(t) in metres (forward positive), sampled so that each link hand-over is a clean cut."""
        sR = sR or sL; out = {}; T = np.linspace(0, dur, int(dur * 240) + 1); key = {}
        for sd, f in (('L', sL), ('R', sR)):
            v = np.asarray(f(T), float).ravel(); n = np.floor(v / k.p + 1e-6); K = []
            grid = set(np.round(np.linspace(0, dur, int(dur * 12) + 1), 5)); j = np.where(np.diff(n) != 0)[0]
            for i in j: edge = max(n[i], n[i + 1]) * k.p; u = (edge - v[i]) / (v[i + 1] - v[i] if v[i + 1] != v[i] else 1); tc = T[i] + (T[i + 1] - T[i]) * np.clip(u, 0, 1); up = v[i + 1] > v[i]; K += [(tc - 1.2e-3, 1. if up else 0.), (tc, 0. if up else 1.)]
            if np.ptp(v) > 1e-6:
                lin_ = np.abs(np.diff(v, 2)).max() < 1e-9
                for t_ in ([0., dur] if lin_ else sorted(grid)):
                    q = np.interp(t_, T, v); m_ = np.floor(q / k.p + 1e-6); K.append((t_, float(np.clip(q / k.p - m_, 0, 1))))
                if abs(v[-1] / k.p - round(v[-1] / k.p)) < 1e-3: K = [q for q in K if q[0] < dur - 2e-3] + [(dur - 1e-3, 1. if v[-1] > v[-2] else K[-1][1]), (dur, 0.)] if v[-1] > v[-2] else K
            else: K = [(0., 0.), (dur, 0.)]
            K = sorted({round(max(a, 0), 5): b for a, b in K}.items()); key[sd] = K
        for nm, sd, kind, a in k.belt:
            K = key[sd]
            if kind == 'line': out[nm] = dict(move=[(t, tuple(-a * k.p * u), 'lin') for t, u in K])
            else: out[nm] = dict(rot=[(t, (np.degrees(k.p / a) * u, 0, 0), 'lin') for t, u in K])
        for b, r in k.wh.items(): f = sL if b.endswith('.L') else sR; out[b] = dict(rot=spin((lambda t, f=f, r=r: np.asarray(f(t), float).ravel() / (2 * np.pi * r) if not k.exact else np.asarray(f(t), float).ravel() / k.exact * round(k.exact / (2 * np.pi * r))), X))
        return out
    exact = None
    def drive(k, dur, v):
        """Distance function at a steady speed near v, a whole number of links and of wheel turns."""
        r = np.median(list(k.wh.values())); D = max(1, round(v * dur / (2 * np.pi * r))) * 2 * np.pi * r; D = round(D / k.p) * k.p; k.exact = D; f = lambda t: np.asarray(t) / dur * D; return f, D / dur
    def rock(k, pos=None, rot=None, about=None): return k.fly(pos, rot, about=about if about is not None else k.piv, bone='hull')
    def bumps(k, s, amp=.03, seed=2, wl=4.4, period=None):
        """Road wheels ride over the ground: the same bump passes under one wheel after the other. s(t): distance."""
        rs = np.random.RandomState(seed); P = period or k.exact; q = [(rs.uniform(.4, 1), rs.uniform(0, 6.28), n) for n in range(2, 9)]; b = lambda x: sum(a * np.sin(2 * np.pi * n * x / P + f) for a, f, n in q) / 3.; out = {}
        for i, (zz, yy, r) in enumerate(k.C[:len(k.rw)]):
            for sd in 'LR': out[f'road{i + 1}.{sd}'] = dict(move=lambda t, zz=zz, sd=sd: (np.maximum(b(np.asarray(s(t)).ravel() + zz + (0 if sd == 'L' else .8)), -.2)[:, None] * amp) * Y)
        zc = np.array([c[0] for c in k.C[:len(k.rw)]]); L = np.ptp(zc); hb = lambda t, w: np.mean([w(z_) * b(np.asarray(s(t)).ravel() + z_ + .4) for z_ in zc], 0)[:, None]
        k.bh = lambda t: hb(t, lambda z_: 1.) * amp * 1.6; k.bp = lambda t: -np.degrees(hb(t, lambda z_: (z_ - zc.mean()) / L * 6) * amp * 2.2 / L); return out
