"""Aircraft kit for the vehiclesB passes: clean lofted hulls, wings, fins, canopies, ducts and gear, measured in pixels of the
model's own five-view skin (its clean lower half) and skinned with it. The old meshes were extruded side outlines, so the shells
are laid again; name, length, forward axis, skeleton and clips stay.
    k = Kit(id, L=length m, top=(nose px, tail px, centre row), bot=(...), side=(nose px, tail px, ground row), ground=y)
    k.body(rows, ...)   rows: side px, top row, bottom row, half width in top-view px[, widest fraction, upper power, lower power]"""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
from scipy.interpolate import PchipInterpolator
WH = (.72, .72, .70); DK = (.035, .036, .04); STEEL = (.33, .33, .34); GUN = (.09, .092, .1); RUB = (.018, .018, .02)
def pch(x, y, q): return PchipInterpolator(x, y)(q)
class Sec:                                       # an evaluated loft: section curve at a world z
    pass
class Kit:
    def __init__(k, mid, L, top, bot, side, ground=None, front=None, tex=1.5, sharp=.6, erode=15, zn=None):
        k.m = m = Model(mid); k.L = L; lo, hi = m.bounds(); k.g = float(lo[1]) if ground is None else ground; k.bone = 'body'
        k.zn = L / 2 if zn is None else zn; k.v = dict(top=top, bot=bot, side=side); k.s = {n: L / (v[1] - v[0]) for n, v in k.v.items()}; k.front = front
        a = m.image('base', 0); H, W = a.shape[:2]; b = a.mean(2)[:, ::4]; d = min(range(int(H * .4), int(H * .5) + 8), key=lambda d: np.median(np.abs(b[20:H - d - 60] - b[20 + d:H - 60]))); h = min(d, H - d); k.W, k.H, k.d = W, h, d; k.erode = erode; k.tex = tex; k.sharp = sharp
        k.imgs = {n: m.image(n, 0)[d:d + h].copy() for n in ('base', 'normal')}; k.imgs['height'] = m.image('height', 0)[d:d + h]
        try: k.imgs['emis'] = m.image('emis', 0)[d:d + h]
        except Exception: pass
        m.add = k.plain
        k.parts = []; k.nmat = {q.get('name'): i for i, q in enumerate(m.J['materials'])}
    # ---- pixels to metres
    def z(k, px, v='side'): return k.zn - (np.asarray(px, float) - k.v[v][0]) * k.s[v]
    def y(k, py): return k.g + (k.v['side'][2] - np.asarray(py, float)) * k.s['side']
    def x(k, py, v='top'): return np.abs(np.asarray(py, float) - k.v[v][2]) * k.s[v]
    def uv(k, P, v, X=None):
        """Texel of world points in a view; the upper half of the top and bottom views serves both sides."""
        x, y, z = P.T if X is None else (X, P[:, 1], P[:, 2]); n, t, c = k.v[v][:3]; u = n + (k.zn - z) / k.s[v]
        if len(k.v[v]) > 3: return np.c_[c - np.abs(x) / abs(k.s[v]), u]          # a view drawn nose up or nose down
        return np.c_[u, (c - np.abs(x) / k.s[v]) if v != 'side' else c - (y - k.g) / k.s['side']]
    # ---- parts: triangle soup with a texel at every corner
    def glass(k, rough=.07, metal=0., name='MAT_V02_glass', color=None):
        J = k.m.J['materials']; i = k.nmat.get(name)
        if i is None: q = json.loads(json.dumps(J[0])); q['name'] = name; J.append(q); i = k.nmat[name] = len(J) - 1
        k.m.material(i, rough=rough, metal=metal, color=color, normal=.05, depth=0.); return i
    def soup(k, V, F, UV, mat=0, angle=35, bone=None, col=(1, 1, 1), mirror=False):
        V = np.asarray(V, float); F = np.asarray(F).reshape(-1, 3); C = V[F]; UV = np.asarray(UV, float).reshape(-1, 3, 2); ok = np.linalg.norm(np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]), axis=1) > 1e-9; k.parts.append((C[ok], UV[ok], mat, angle, bone or k.bone, col))
        if mirror: k.parts.append((C[ok][:, ::-1] * [-1, 1, 1], UV[ok][:, ::-1], mat, angle, (bone or k.bone).replace('.L', '.\0').replace('.R', '.L').replace('.\0', '.R'), col))
    def plain(k, V, F, bone='body', color=(.2, .2, .2), mat=None, rough=0.5, metal=0.6, glow=None, angle=35, wear=0.2):
        if mat is None: mat = k.m.newmat('Sculpt r%.2f m%.2f%s' % (rough, metal, ' glow ' + ','.join('%.2f' % v for v in glow) if glow is not None else ''), rough, metal, glow)
        V = np.asarray(V, float); C = V[np.asarray(F).reshape(-1, 3)]; k.parts.append((C, None, mat, angle, bone, np.clip(np.asarray(color, float) * (1 + wear * .4 * np.sin((V @ [1.9, 2.3, .7]).mean())), 0, 1)))
    def planar(k, V, F, views=('top', 'side', 'bot'), bias=(1, 1, 1)):
        C = V[F]; n = unit(np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0])); d = dict(top=n[:, 1], bot=-n[:, 1], side=np.abs(n[:, 0])); W = np.stack([d[v] * b for v, b in zip(views, bias)], 1).argmax(1); out = np.zeros((len(F), 3, 2))
        for i, v in enumerate(views):
            q = W == i
            if q.any(): out[q] = k.uv(C[q].reshape(-1, 3), v).reshape(-1, 3, 2)
        return out
    def body(k, rows, m=90, n=22, mode='arc', cx=0, mat=0, angle=35, caps=(1, 1), crisp=False, views=('top', 'side', 'bot'), bias=(1, 1, 1), mirror=False, zv='side', yoff=0, bow=None, flip=1, uvw=.92, pxy=None, texx=None, texb=None, col=(1, 1, 1), half=None):
        """Superellipse loft. rows as in the module text. mode arc: upper half wrapped with the top view, lower with the bottom view; planar: by facing.
        cx: centre line x in metres. texx: centre x for the texture (metres, default cx). half='up': only the upper sheet."""
        R = [list(r) + [.5, 2, 2][len(r) - 4:] for r in rows]; R = np.array(R, float); R = R[np.argsort(R[:, 0])]; q = R[:, 0] if crisp else np.unique(np.r_[np.linspace(R[0, 0], R[-1, 0], m), R[:, 0]]); I = np.stack([np.interp(q, R[:, 0], R[:, c]) if crisp else pch(R[:, 0], R[:, c], q) for c in range(1, 7)], 1)
        zz = k.z(q, zv); T, B = k.y(I[:, 0]) + yoff, k.y(I[:, 1]) + yoff; hw = np.maximum(I[:, 2] * k.s['top'], 1e-4); yw = B + (T - B) * I[:, 3]
        th = np.linspace(0, np.pi, 240)
        def sheet(up):
            G = np.zeros((len(q), 2 * n + 1, 3)); f = np.linspace(-1, 1, 2 * n + 1)
            for i in range(len(q)):
                e = 2 / I[i, 4 if up else 5]; c, s = np.cos(th), np.sin(th); X = hw[i] * np.sign(c) * np.abs(c) ** e; h = (T[i] - yw[i]) if up else (yw[i] - B[i]); Y = h * np.abs(s) ** e; a = np.r_[0, np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]; a = a / max(a[-1], 1e-9) * 2 - 1
                if bow: X = X + 0; 
                G[i] = np.c_[np.interp(f, a, X) + cx, yw[i] + (1 if up else -1) * np.interp(f, a, Y), np.full(len(f), zz[i])]
            return G, f
        ev = Sec(); ev.z = zz; ev.S = []
        for up in ((True,) if half == 'up' else (True, False)):
            G, f = sheet(up); a, b = G.shape[:2]; ev.S.append(G); ii = np.arange(a * b).reshape(a, b); p, r, s, t = ii[:-1, :-1], ii[:-1, 1:], ii[1:, 1:], ii[1:, :-1]; F = np.vstack([np.stack([p, r, s], -1).reshape(-1, 3), np.stack([p, s, t], -1).reshape(-1, 3)]); V = G.reshape(-1, 3)
            if up: F = F  # x falls with the index, z falls with the row: +y faces out
            C = V[F]; nn = np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]); 
            if (nn[:, 1].sum() < 0) == up: F = F[:, ::-1]
            if mode == 'arc':
                v = 'top' if up else 'bot'; tx = cx if texx is None else texx; tx = tx if up or texb is None else texb; X = tx + (f[None] * hw[:, None] * uvw * -1); UV = k.uv(np.c_[X.ravel(), V[:, 1], V[:, 2]], v)[F]
            elif mode == 'side' and (up or half == 'side2'):            # the side view wrapped over the back (its rows by arc length), bottom view below
                r = I[:, 0:1] + (I[:, 1:2] - I[:, 0:1]) * (1 - I[:, 3:4]) * np.abs(f[None]) if up else I[:, 1:2] - (I[:, 1:2] - I[:, 0:1]) * I[:, 3:4] * np.abs(f[None]); UV = np.stack([np.repeat(k.v['side'][0] + (k.zn - zz)[:, None] / k.s['side'], len(f), 1), r], -1).reshape(-1, 2)[F]
            elif mode == 'side': UV = k.uv(np.c_[((cx if texx is None else texx) + (f[None] * hw[:, None] * -1)).ravel(), V[:, 1], V[:, 2]], 'bot')[F]
            else: UV = k.planar(V, F, views, bias)
            k.soup(V, F, UV, mat, angle, mirror=mirror, col=col)
            for e in (0, 1):
                if caps[e]:
                    r = ii[0 if e == 0 else -1]; c = G[0 if e == 0 else -1].mean(0); c[1] = yw[0 if e == 0 else -1]; W = np.vstack([V[r], c]); fan = np.stack([np.arange(b - 1), np.arange(1, b), np.full(b - 1, b)], 1); 
                    if (np.cross(W[fan[:, 1]] - W[fan[:, 0]], W[fan[:, 2]] - W[fan[:, 0]])[:, 2].sum() < 0) == (e == 0): fan = fan[:, ::-1]
                    k.soup(W, fan, k.uv(W + np.c_[W[:, 0] * 0, W[:, 0] * 0, (1 if e else -1) * np.abs(W[:, 1] - c[1])], 'top' if up else 'bot')[fan], mat, angle, mirror=mirror, col=col)
        ev.at = lambda z: [np.stack([np.array([np.interp(-z, -zz, S[:, j, c]) for c in range(3)]) for j in range(S.shape[1])]) for S in ev.S]
        ev.top = lambda x, z: float(np.interp(x, *(lambda s: (s[:, 0][np.argsort(s[:, 0])], s[:, 1][np.argsort(s[:, 0])]))(ev.at(z)[0]))); ev.bot = lambda x, z: float(np.interp(x, *(lambda s: (s[:, 0][np.argsort(s[:, 0])], s[:, 1][np.argsort(s[:, 0])]))(ev.at(z)[1])))
        return ev
    PROF = ([0, .004, .02, .06, .15, .3, .45, .6, .75, .88, 1], [0, .16, .36, .6, .85, 1, .98, .82, .56, .3, .07])
    def wing(k, st, mirror=True, mat=0, angle=30, sub=5, prof=None, cam=.0, view='top', zv='top', col=(1, 1, 1), smooth=False, views=('top', 'bot'), X=None, tz=None):
        """X: span positions in metres when the plan view is foreshortened (the skin then comes straight from the rows' own pixels). st: rows (row px in the top view, LE px, TE px, centre height m, thickness m) from root to tip; the skin is the plan view, both faces."""
        X_ = X; st = np.array(st, float); c, t = prof or k.PROF; c, t = np.array(c), np.array(t); r = np.arange(len(st)); q = np.unique(np.r_[np.linspace(0, len(st) - 1, (len(st) - 1) * sub + 1)]); I = np.stack([pch(r, st[:, j], q) if smooth else np.interp(q, r, st[:, j]) for j in range(5)], 1); X = np.where(st[0, 0] <= k.v[zv][2], 1, 1) * k.x(I[:, 0], zv); zl, zt = k.z(I[:, 1], zv), k.z(I[:, 2], zv); G = []; raw = None
        if X_ is not None: X = np.interp(q, r, X_); raw = np.stack([I[:, 1:2] + (I[:, 2:3] - I[:, 1:2]) * c[None], np.repeat(I[:, :1], len(c), 1)], -1).reshape(-1, 2)
        for sg in (1, -1): G.append(np.stack([np.repeat(X[:, None], len(c), 1), I[:, 3:4] + cam * np.sin(c * np.pi)[None] * I[:, 4:5] + sg * t[None] * I[:, 4:5] / 2, zl[:, None] + (zt - zl)[:, None] * c[None]], -1))
        a, b = G[0].shape[:2]; ii = np.arange(a * b).reshape(a, b); p, s, u, v = ii[:-1, :-1], ii[1:, :-1], ii[1:, 1:], ii[:-1, 1:]; F = np.vstack([np.stack([p, u, s], -1).reshape(-1, 3), np.stack([p, v, u], -1).reshape(-1, 3)])
        for g, sg, vw in zip(G, (1, -1), views):
            V = g.reshape(-1, 3); C = V[F]; f = F if (np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0])[:, 1].sum() > 0) == (sg > 0) else F[:, ::-1]; k.soup(V, f, (k.uv(V, vw) if raw is None else raw)[f], mat, angle, mirror=mirror, col=col)
        for e in (0, -1):                                     # tip and root walls, and the blunt trailing edge
            V = np.vstack([G[0][e], G[1][e]]); i = np.arange(b - 1); f = np.vstack([np.stack([i, i + 1, i + 1 + b], 1), np.stack([i, i + 1 + b, i + b], 1)]); s = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])[:, 0].sum(); f = f if (s > 0) == (e == -1) else f[:, ::-1]; k.soup(V, f, (k.uv(V, views[0]) if raw is None else np.vstack([raw.reshape(a, b, 2)[e]] * 2))[f], mat, angle, mirror=mirror, col=col)
        V = np.vstack([G[0][:, -1], G[1][:, -1]]); i = np.arange(a - 1); f = np.vstack([np.stack([i, i + 1, i + 1 + a], 1), np.stack([i, i + 1 + a, i + a], 1)]); s = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])[:, 2].sum(); f = f if s < 0 else f[:, ::-1]; k.soup(V, f, (k.uv(V, views[0]) if raw is None else np.vstack([raw.reshape(a, b, 2)[:, -1]] * 2))[f], mat, angle, mirror=mirror, col=col)
        return lambda x, z: None
    def fin(k, st, x0, cant=0, mirror=True, mat=0, angle=30, prof=None, sub=4, toe=0, uvshift=(0, 0), col=(1, 1, 1), skin=None):
        """Upright fin from side-view rows (row px, LE px, TE px, thickness m), base first; leans out by cant degrees about its base at x0. skin: plan-view rows (row, LE, TE) to dress it with when the sheet's own fin is smudged."""
        st = np.array(st, float); c, t = prof or k.PROF; c, t = np.array(c), np.array(t); r = np.arange(len(st)); q = np.linspace(0, len(st) - 1, (len(st) - 1) * sub + 1); I = np.stack([np.interp(q, r, st[:, j]) for j in range(4)], 1); Y = k.y(I[:, 0]); zl, zt = k.z(I[:, 1]), k.z(I[:, 2]); Rr = rotm('z', -cant) @ rotm('y', toe); o = np.array([x0, Y[0], zl[0]]); G = []; U = []
        for sg in (1, -1): g = np.stack([sg * t[None] * I[:, 3:4] / 2 + x0, np.repeat(Y[:, None], len(c), 1), zl[:, None] + (zt - zl)[:, None] * c[None]], -1); sk = None if skin is None else np.array(skin, float); hh = np.linspace(0, 1, len(q)); U.append(k.uv(g.reshape(-1, 3), 'side') + np.array(uvshift) if sk is None else np.stack([(lambda le, te: le[:, None] + (te - le)[:, None] * c[None])(np.interp(hh, np.linspace(0, 1, len(sk)), sk[:, 1]), np.interp(hh, np.linspace(0, 1, len(sk)), sk[:, 2])), np.repeat(np.interp(hh, np.linspace(0, 1, len(sk)), sk[:, 0])[:, None], len(c), 1)], -1).reshape(-1, 2)); G.append((g - o) @ Rr.T + o)
        a, b = G[0].shape[:2]; ii = np.arange(a * b).reshape(a, b); p, s, u, v = ii[:-1, :-1], ii[1:, :-1], ii[1:, 1:], ii[:-1, 1:]; F = np.vstack([np.stack([p, u, s], -1).reshape(-1, 3), np.stack([p, v, u], -1).reshape(-1, 3)]); mr = mirror and abs(x0) > 1e-6
        for g, uvw, sg in zip(G, U, (1, -1)): V = g.reshape(-1, 3); C = V[F]; f = F if (np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0])[:, 0].sum() > 0) == (sg > 0) else F[:, ::-1]; k.soup(V, f, uvw[f], mat, angle, mirror=mr, col=col)
        V = np.vstack([G[0][-1], G[1][-1]]); W = np.vstack([U[0].reshape(a, b, 2)[-1]] * 2); i = np.arange(b - 1); f = np.vstack([np.stack([i, i + 1, i + 1 + b], 1), np.stack([i, i + 1 + b, i + b], 1)]); f = f if np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])[:, 1].sum() > 0 else f[:, ::-1]; k.soup(V, f, W[f], mat, angle, mirror=mr, col=col)
        V = np.vstack([G[0][:, -1], G[1][:, -1]]); W = np.vstack([U[0].reshape(a, b, 2)[:, -1]] * 2); i = np.arange(a - 1); f = np.vstack([np.stack([i, i + 1, i + 1 + a], 1), np.stack([i, i + 1 + a, i + a], 1)]); f = f if np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])[:, 2].sum() < 0 else f[:, ::-1]; k.soup(V, f, W[f], mat, angle, mirror=mr, col=col)
        return lambda h, cc: (np.array([x0, k.y(np.interp(h, r / r[-1], st[:, 0])), k.z(np.interp(h, r / r[-1], st[:, 1])) * (1 - cc) + k.z(np.interp(h, r / r[-1], st[:, 2])) * cc]) - o) @ Rr.T + o
    def blend(k, st, top, bot, hw, tw, y0=None, sub=4, nc=30, p=2.2, mat=0, angle=28, prof=None, le=.0):
        """Blended wing body: plan rows (row px, LE px, TE px) root to tip; top/bot rows (side px, row) of the centre line; hw rows (side px, half width m)
        of the body swell; tw rows (row px, wing thickness m); y0 rows (row px, height m) of the wing plane."""
        st = np.array(st, float); r = np.arange(len(st)); q = np.linspace(0, len(st) - 1, (len(st) - 1) * sub + 1); I = np.stack([np.interp(q, r, st[:, j]) for j in range(3)], 1); X = k.x(I[:, 0]); u = (1 - np.cos(np.linspace(0, np.pi, nc))) / 2; zl, zt = k.z(I[:, 1], 'top'), k.z(I[:, 2], 'top'); Z = zl[:, None] + (zt - zl)[:, None] * u[None]; px = k.v['side'][0] + (k.zn - Z) / k.s['side']; T = lambda R, v: pch(np.array(R, float)[:, 0], np.array(R, float)[:, 1], np.clip(v, R[0][0], R[-1][0])); Y0 = np.interp(-I[:, 0], -np.array(y0, float)[:, 0], np.array(y0, float)[:, 1])[:, None]; W = T(hw, px); c, t = prof or k.PROF; E = np.interp(u, c, t)[None]; tw = np.interp(-I[:, 0], -np.array(tw, float)[:, 0], np.array(tw, float)[:, 1])[:, None]; B = np.exp(-np.abs(X[:, None] / W) ** p); a, b = Z.shape; XX = np.repeat(X[:, None], b, 1); ii = np.arange(a * b).reshape(a, b); g, s, uu, v = ii[:-1, :-1], ii[1:, :-1], ii[1:, 1:], ii[:-1, 1:]; F = np.vstack([np.stack([g, uu, s], -1).reshape(-1, 3), np.stack([g, v, uu], -1).reshape(-1, 3)]); yc = Y0[0, 0]; tap = np.clip(np.minimum(u / .03, 1), 0, 1)[None]; H = {}
        for sg, R, vw in ((1, top, 'top'), (-1, bot, 'bot')):
            Y = Y0 + sg * E * tw / 2 + (k.y(T(R, px)) - yc - sg * E * tw / 2) * B * tap; G = np.stack([XX, Y, Z], -1); H[sg] = Y; V = G.reshape(-1, 3); C = V[F]; f = F if (np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0])[:, 1].sum() > 0) == (sg > 0) else F[:, ::-1]
            V2 = V * [-1, 1, 1]; UV = k.uv(V, vw); k.soup(np.vstack([V, V2]), np.vstack([f, f[:, ::-1] + len(V)]), np.vstack([UV, UV])[np.vstack([f, f[:, ::-1] + len(V)])], mat, angle)
        for (e, ax) in ((-1, 'tip'), (0, 'te')):
            A, Bq = ((np.stack([XX[-1], H[g_][-1], Z[-1]], -1) for g_ in (1, -1)) if ax == 'tip' else (np.stack([XX[:, -1], H[g_][:, -1], Z[:, -1]], -1) for g_ in (1, -1))); n = len(A); V = np.vstack([A, Bq]); i = np.arange(n - 1); f = np.vstack([np.stack([i, i + 1, i + 1 + n], 1), np.stack([i, i + 1 + n, i + n], 1)]); nn = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]).sum(0); f = f if (nn[0] > 0 if ax == 'tip' else nn[2] < 0) else f[:, ::-1]; k.soup(V, f, k.uv(V, 'top')[f], mat, angle, mirror=True)
        from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
        PT = np.c_[XX.ravel(), Z.ravel()]; Li = {g_: (LinearNDInterpolator(PT, H[g_].ravel()), NearestNDInterpolator(PT, H[g_].ravel())) for g_ in (1, -1)}
        def at(x, z, sg=1): v = float(Li[sg][0](abs(x), z)); return v if np.isfinite(v) else float(Li[sg][1](abs(x), z))
        return at
    def sheen(k, i, f):
        """Dielectric reflectance of a material (1 = 4 %): dark matt paint needs less or the studio sun washes it out."""
        k.m.J['materials'][i].setdefault('extensions', {})['KHR_materials_specular'] = {'specularFactor': f}; k.m._ext('KHR_materials_specular')
    def panel(k, surf, z0, z1, w0, w1, hgt, off=0, side=1, mat=0, n=9, inset=.82, angle=20, col=(1, 1, 1), view=None):
        """Raised skin panel following a surface: flat top, sloped rim. Returns its vertices (n rows of 5)."""
        P = np.linspace(z0, z1, n); a = []
        for j, (q, w) in enumerate(zip(P, np.linspace(w0, w1, n))): X = np.array([-w, -w * inset, 0, w * inset, w]); a += [[off + x, surf(off + x, q) + side * (hgt if 0 < i < 4 and 0 < j < n - 1 else -.05), q] for i, x in enumerate(X)]
        i = np.arange((n - 1) * 5).reshape(-1, 5)[:, :4].ravel(); F = np.vstack([np.stack([i, i + 6, i + 1], 1), np.stack([i, i + 5, i + 6], 1)]); V = np.array(a); C = V[F]; F = F if (np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0])[:, 1].sum() > 0) == (side > 0) else F[:, ::-1]; k.soup(V, F, k.uv(V, view or ('top' if side > 0 else 'bot'))[F], mat, angle, mirror=abs(off) > 1e-6, col=col); return V
    def line(k, surf, pts, r=.02, lift=0, color=DK, side=1, n=10, mirror=True, **kw):
        """Bead or seal along plan points (x, z) on a surface."""
        p = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; q = np.linspace(0, t[-1], n); X = np.interp(q, t, p[:, 0]); Z = np.interp(q, t, p[:, 1]); kw = dict(dict(metal=.4, rough=.6, segs=6), **kw); k.m.tube([[x, surf(x, z) + side * lift, z] for x, z in zip(X, Z)], r, color=color, mirror=mirror, bone=k.bone, **kw)
    def pane(k, ev, z0, z1, f0, f1, sheet=0, lift=.02, mat=None, frame=.03, color=DK, nz=5, nf=7, view=None, col=(1, 1, 1), plain=None, mirror=False, f0b=None, f1b=None):
        """A patch of a loft lifted off it (window, hatch, armour plate) with a frame bar round it. f: arc fractions (0 left edge, .5 top centre) at z0 and, if given, at z1."""
        G = np.zeros((nz, nf, 3)); f0b = f0 if f0b is None else f0b; f1b = f1 if f1b is None else f1b
        for i, t in enumerate(np.linspace(0, 1, nz)):
            S = ev.at(z0 + (z1 - z0) * t)[sheet]; u = np.linspace(0, 1, len(S)); q = np.linspace(f0 + (f0b - f0) * t, f1 + (f1b - f1) * t, nf); G[i] = np.stack([np.interp(q, u, S[:, c]) for c in range(3)], 1)
        N = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)); N = unit(N); o = np.array([ev.S[0][0][:, 0].mean(), ev.at((z0 + z1) / 2)[0][:, 1].min(), (z0 + z1) / 2]); s = np.sign((N * (G - o)).sum(-1).mean()); G = G + N * s * lift; V = G.reshape(-1, 3); ii = np.arange(nz * nf).reshape(nz, nf); a, b, c, d = ii[:-1, :-1], ii[1:, :-1], ii[1:, 1:], ii[:-1, 1:]; F = np.vstack([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)]); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]).sum(0); F = F if (fn @ (N * s).reshape(-1, 3).sum(0)) > 0 else F[:, ::-1]
        if plain is not None: k.m._put(V, F, mirror, dict(dict(color=(1, 1, 1), bone=k.bone), **plain))
        else: k.soup(V, F, k.uv(V, view or ('top' if sheet == 0 else 'bot'))[F], 0 if mat is None else mat, 30, mirror=mirror, col=col)
        if frame: k.m.tube(np.vstack([G[0], G[1:, -1], G[-1, ::-1][1:], G[::-1, 0][1:]]), frame, segs=6, color=color, metal=.5, rough=.5, bone=k.bone, mirror=mirror)
        return G
    def patch(k, src, dst):
        """Copy a rectangle x0,y0,x1,y1 of the skin (colour, normal, height, glow) to a corner x, y: to clear what stands in front of a hull in its photo."""
        a, b, c, d = src; x, y = dst
        for n, im in k.imgs.items(): im[y:y + d - b, x:x + c - a] = im[b:d, a:c].copy()
        k.okrect = getattr(k, 'okrect', []) + [(x, y, x + c - a, y + d - b)]
    def vpod(k, cx, cz, rows, rect, segs=30, mat=0, mirror=True, angle=30):
        """Turned part about an upright axis: rows (height m, radius m) top down, skinned with a skin rectangle folded round it."""
        R = np.array(rows, float); n = len(R); th = np.linspace(0, 2 * np.pi, segs + 1); u = np.abs(((th / np.pi) % 2) - 1); x0, y0, x1, y1 = rect; V = np.concatenate([np.c_[cx + r * np.cos(th), np.full(segs + 1, h), cz + r * np.sin(th)] for h, r in R]); U = np.concatenate([np.c_[x0 + (x1 - x0) * u, np.full(segs + 1, y0 + (y1 - y0) * (R[0, 0] - h) / (R[0, 0] - R[-1, 0]))] for h, r in R]); ii = np.arange(n * (segs + 1)).reshape(n, -1); a, b, c, d = ii[:-1, :-1], ii[1:, :-1], ii[1:, 1:], ii[:-1, 1:]; F = np.vstack([np.stack([a, c, b], -1).reshape(-1, 3), np.stack([a, d, c], -1).reshape(-1, 3)]); C = V[F]; w = (np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]) * (C.mean(1) - [cx, 0, cz]) * [1, 0, 1]).sum(); k.soup(V, F if w > 0 else F[:, ::-1], U[F if w > 0 else F[:, ::-1]], mat, angle, mirror=mirror)
    def shard(k, A, B, r, p0, p1, hp, mat=0, flat=.55, segs=6, prof=None, up=(0, 1, 0), mirror=True, t0=0., t1=1., caps=True):
        """Faceted crystal from A to B skinned with its own picture, whose axis runs p0 to p1 (px) with half width hp."""
        A, B = np.asarray(A, float), np.asarray(B, float); d = B - A; t = unit(d); v = unit(np.asarray(up, float) - t * (np.asarray(up, float) @ t)); w = np.cross(t, v); pr = np.array(prof or [(0, .1), (.12, .5), (.4, 1), (.62, .95), (.85, .45), (1, .02)]); th = (np.arange(segs + 1)) * 2 * np.pi / segs; V = []; U = []; p0, p1 = np.array(p0, float), np.array(p1, float); e = unit(p1 - p0); q = np.array([-e[1], e[0]])
        for a, h in pr: tt = t0 + (t1 - t0) * a; V += list(A + d * tt + r * h * (np.outer(np.cos(th), v) + flat * np.outer(np.sin(th), w))); U += list(p0 + (p1 - p0) * tt * .96 + q * (hp * h * -np.cos(th))[:, None])
        V, U = np.array(V), np.array(U); n = len(pr); ii = np.arange(n * (segs + 1)).reshape(n, -1); a, b, c, g = ii[:-1, :-1], ii[1:, :-1], ii[1:, 1:], ii[:-1, 1:]; F = np.vstack([np.stack([a, c, b], -1).reshape(-1, 3), np.stack([a, g, c], -1).reshape(-1, 3)]); C = V[F]; m0 = C.mean(1); ax = A + ((m0 - A) @ t)[:, None] * t; s = (np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]) * (m0 - ax)).sum(); F = F if s > 0 else F[:, ::-1]; k.soup(V, F, U[F], mat, 12, mirror=mirror and abs(A[0]) + abs(B[0]) > 1e-6)
    def greeble(k, surf, z0, z1, xs, n, seed=1, side=-1, size=(.12, .5), h=.12, cols=((.05, .05, .052), (.1, .1, .1), (.16, .15, .14)), mirror=True):
        """Seated machinery blocks on a surface: random but repeatable."""
        R = np.random.RandomState(seed)
        for i in range(n):
            x = R.uniform(*xs); z = R.uniform(z0, z1); a, b = R.uniform(*size, 2); q = R.uniform(.5, 1) * h; y = surf(x, z); s = (surf(x + .05, z) - surf(x - .05, z)) / .1; k.m.box([x, y + side * q * .25, z], [a, q * 1.5, b * 1.5], bev=.02, rot=rotm('z', np.degrees(np.arctan(np.clip(s, -1.5, 1.5)))), color=cols[R.randint(len(cols))], metal=.6, rough=.5, mirror=mirror and x > .1, bone=k.bone)
    def scoop(k, surf, off, z0, z1, w, hgt, side=1, mat=0, lip=.035, mouth=(.005, .005, .006), w1=None, bars=3, edge=(.02, .021, .023), n=9, back=.25):
        """Intake scoop on a surface function surf(x, z): full height at its open mouth z0, fairing back into the skin at z1; black throat, lip and splitter bars."""
        w1 = w1 or w * .55; t = np.linspace(0, 1, n); A = []; vw = 'top' if side > 0 else 'bot'
        for u in t:
            z = z0 + (z1 - z0) * u; ww = w + (w1 - w) * u; h = hgt * (1 - u) ** .8 * (1 - .15 * u); X = np.array([-1.12, -1, -.86, 0, .86, 1, 1.12]) * ww / 2; H = [-.04, h * .35, h, h * 1.03, h, h * .35, -.04]; A += [[off + x, surf(off + x, z) + side * q, z] for x, q in zip(X, H)]
        V = np.array(A); b = 7; i = np.arange((n - 1) * b).reshape(-1, b)[:, :-1].ravel(); F = np.vstack([np.stack([i, i + b + 1, i + 1], 1), np.stack([i, i + b, i + b + 1], 1)]); C = V[F]; F = F if (np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0])[:, 1].sum() > 0) == (side > 0) else F[:, ::-1]; mr = abs(off) > 1e-6; k.soup(V, F, k.uv(V, vw)[F], mat, 25, mirror=mr)
        d = np.sign(z1 - z0); M = V[:b].copy(); In = M.copy(); In[:, 2] += d * back * hgt; In = In.mean(0) + (In - In.mean(0)) * .9; W = np.vstack([In, In.mean(0)]); f = np.array([[j, (j + 1) % b, b] for j in range(b)]); q = np.cross(W[f[:, 1]] - W[f[:, 0]], W[f[:, 2]] - W[f[:, 0]])[:, 2].sum(); f = f if (q > 0) == (d < 0) else f[:, ::-1]; k.m._put(W, f, mr, dict(color=mouth, metal=0, rough=.95, bone=k.bone))
        R = np.vstack([M, In]); j = np.arange(b - 1); f = np.vstack([np.stack([j, j + 1, j + 1 + b], 1), np.stack([j, j + 1 + b, j + b], 1)]); f = f if (np.cross(R[f[:, 1]] - R[f[:, 0]], R[f[:, 2]] - R[f[:, 0]])[:, 1].sum() > 0) != (side > 0) else f[:, ::-1]; k.m._put(R, f, mr, dict(color=edge, metal=.4, rough=.6, bone=k.bone)); k.m.tube(M, lip, segs=6, color=edge, metal=.5, rough=.5, mirror=mr, bone=k.bone)
        for o in np.linspace(-.6, .6, bars): x = off + o * w / 2; y = surf(x, z0); k.m.tube([[x, y, z0 + d * hgt * .12], [x, y + side * hgt * .98, z0 + d * hgt * .12]], lip * .5, segs=5, color=edge, mirror=mr, bone=k.bone)
    def flap(k, st, r0, r1, u, colr, zv='top', sides=(1, -1), gap=.012, X=None, **kw):
        """Control surface plates let into a wing given by its rows, chord fraction u to the trailing edge."""
        S = np.array(st, float); I = lambda r, c: np.interp(-r, -S[:, 0], S[:, c]); pt = lambda r, w: np.array([k.x(r, zv), I(r, 3), k.z(I(r, 1) + (I(r, 2) - I(r, 1)) * w, zv)]); th = lambda r, w: I(r, 4) / 2 * np.interp(w, *k.PROF)
        for sd in sides: O = [pt(r, w) + [0, sd * (th(r, min(w, .97)) + gap), 0] for r, w in ((r0, u), (r1, u), (r1, .998), (r0, .998))]; k.m.plate(O if sd < 0 else O[::-1], .03, color=colr, mirror=True, bone=k.bone, **dict(dict(metal=.15, rough=.55), **kw))
        return pt
    # ---- plain hardware (vertex colour metal), through Model's own builders
    def ring(k, c, prof, segs=32, **kw):
        """Open turned part along z at centre c: prof rows (z offset, radius); follow the outline outside then back inside for a real wall."""
        c = np.asarray(c, float); pr = np.array(prof, float); th = np.arange(segs) * 2 * np.pi / segs; el = kw.pop('ell', 1.); V = np.concatenate([np.c_[c[0] + r * np.cos(th), c[1] + r * el * np.sin(th), np.full(segs, c[2] + z)] for z, r in pr]); n = len(pr); i = np.arange(segs); j = (i + 1) % segs; F = []
        for a in range(n - 1): p, q = a * segs, (a + 1) * segs; F += [np.stack([p + i, p + j, q + j], 1), np.stack([p + i, q + j, q + i], 1)]
        F = np.vstack(F); C = V[F]; f = kw.pop('flip', False); w = np.r_[pr[:, 0]]; F = F if f else F[:, ::-1]; mirror = kw.pop('mirror', False); return k.m._put(V, F, mirror, dict(dict(bone=k.bone), **kw))
    def nozzle(k, x, y, z, r, ln, mirror=True, color=(.12, .115, .11), petals=16, glow=None, gs=3, r0=None, ell=1., deep=1.6):
        """Jet pipe: petalled outer shell from z back to z-ln, a dark throat, flame-holder disc. r at the lip, r0 at the root."""
        r0 = r0 or r * 1.14; kw = dict(mirror=mirror and abs(x) > 1e-6, ell=ell, metal=.85, rough=.42); k.ring([x, y, z], [(0, r0), (-ln * .28, r0 * 1.0), (-ln * .3, r0 * .97), (-ln * .34, r0 * .985), (-ln, r), (-ln, r * .9), (-ln * .35, r0 * .8), (ln * deep * .3, r0 * .62)], segs=petals * 2, color=color, angle=20, **kw)
        k.ring([x, y, z], [(ln * deep * .25, r0 * .75), (ln * deep * .25, .001)], segs=petals * 2, color=(.02, .02, .022) if glow is None else (1, 1, 1), mirror=kw['mirror'], ell=ell, metal=.3, rough=.8, flip=False, glow=None if glow is None else [v * gs for v in glow])
        for a in np.arange(petals) * 2 * np.pi / petals:
            c, s = np.cos(a), np.sin(a); d = np.array([c, s * ell, 0]); A = np.array([x, y, z - ln * .36]) + d * r0 * .985; B = np.array([x, y, z - ln * .97]) + d * r * 1.005; k.m.tube([A, B], [r * .035, r * .02], segs=5, mirror=kw['mirror'], color=tuple(np.array(color) * .55), metal=.8, rough=.5, bone=k.bone)
        if glow is None:
            for a in np.arange(12) * np.pi / 6: d = np.array([np.cos(a), np.sin(a) * ell, 0]); k.m.tube([np.array([x, y, z + ln * deep * .22]) + d * r0 * .1, np.array([x, y, z + ln * deep * .22]) + d * r0 * .7], r * .025, segs=5, mirror=kw['mirror'], color=STEEL, metal=.8, rough=.5, bone=k.bone)
    def mouth(k, x, y, z, w, h, depth, n=5, facing=1, lip=.04, color=DK, inner=(.02, .02, .022), back=(.004, .004, .005), rake=0, mirror=True, taper=.85, vanes=0, segs=40, glow=None):
        """Open duct of w x h (superellipse power n) at z: rounded lip, real inner walls and a dark back. facing 1 = opens forward. rake: metres the upper lip leads."""
        th = np.arange(segs) * 2 * np.pi / segs; e = 2 / n; X = w / 2 * np.sign(np.cos(th)) * np.abs(np.cos(th)) ** e; Y = h / 2 * np.sign(np.sin(th)) * np.abs(np.sin(th)) ** e; L = np.c_[x + X, y + Y, z + facing * rake * Y / h]; In = np.c_[x + X * taper, y + Y * taper, np.full(segs, z - facing * depth)]; mr = mirror and abs(x) > 1e-6; i = np.arange(segs); j = (i + 1) % segs; F = np.vstack([np.stack([i, j, j + segs], 1), np.stack([i, j + segs, i + segs], 1)]); F = F if facing > 0 else F[:, ::-1]; k.m._put(np.vstack([L, In]), F[:, ::-1] if False else F, mr, dict(color=inner, metal=.4, rough=.7, bone=k.bone)); W = np.vstack([In, In.mean(0)]); B = np.stack([i, j, np.full(segs, segs)], 1); k.m._put(W, B if facing > 0 else B[:, ::-1], mr, dict(color=back if glow is None else (1, 1, 1), metal=0, rough=.95, bone=k.bone, glow=glow)); k.m.tube(np.vstack([L, L[:1]]), lip, segs=7, color=color, metal=.5, rough=.45, mirror=mr, bone=k.bone)
        for o in np.linspace(-1, 1, vanes + 2)[1:-1]: k.m.box([x + o * w / 2, y, z - facing * depth * .3], [lip * .6, h * .92, depth * .4], bev=lip * .2, color=inner, mirror=mr, bone=k.bone)
    def fan(k, x, y, z, r, blades=18, mirror=True, color=(.16, .16, .17), spin=(.5, .5, .5), facing=1):
        """Compressor face at z looking along +z: hub cone and pitched blades over a dark disc."""
        kw = dict(mirror=mirror and abs(x) > 1e-6, bone=k.bone); k.ring([x, y, z - .02 * facing], [(0, r), (0, .001)], color=(.012, .012, .014), metal=.2, rough=.9, flip=facing > 0, **kw); k.m.lathe([x, y, z - .02], [x, y, z + r * .55 * facing], [(0, r * .3), (.35, r * .27), (.75, r * .14), (1, r * .02)], segs=18, color=spin, metal=.6, rough=.4, **kw)
        for a in np.arange(blades) * 2 * np.pi / blades:
            d = np.array([np.cos(a), np.sin(a), 0]); t = np.array([-np.sin(a), np.cos(a), 0]); w = r * 2.2 / blades; o = np.array([x, y, z + .03 * r * facing]); P = [o + d * r * .26 - t * w * .7 + [0, 0, .05 * r], o + d * r * .98 - t * w * 1.2 + [0, 0, .08 * r], o + d * r * .98 + t * w * 1.2 - [0, 0, .06 * r], o + d * r * .26 + t * w * .7 - [0, 0, .04 * r]]; P = P if facing > 0 else P[::-1]; k.m.plate(P, r * .02, bev=0, color=color, metal=.8, rough=.35, **kw)
    def wheel(k, c, r, w, mirror=True, hub=(.5, .5, .5), color=RUB):
        c = np.asarray(c, float); A, B = c - [w / 2, 0, 0], c + [w / 2, 0, 0]; kw = dict(mirror=mirror and abs(c[0]) > w * .6, bone=k.bone); k.m.lathe(A, B, [(0, r * .6), (.04, r * .82), (.16, r * .96), (.32, r), (.4, r), (.42, r * .97), (.46, r * .97), (.48, r), (.52, r), (.54, r * .97), (.58, r * .97), (.6, r), (.68, r), (.84, r * .96), (.96, r * .82), (1, r * .6)], segs=30, color=color, metal=0, rough=.85, **kw); k.m.lathe(A - [w * .02, 0, 0], B + [w * .02, 0, 0], [(0, r * .2), (0.03, r * .3), (.08, r * .52), (.1, r * .6), (.9, r * .6), (.92, r * .52), (.97, r * .3), (1, r * .2)], segs=20, color=hub, metal=.6, rough=.45, **kw)
    def gear(k, x, z, ytop, r, w, twin=0, mirror=True, lean=0, color=(.55, .56, .55), strut=None, bogie=0, brace=1, door=None, doorcol=(.3, .3, .3), dz=.0):
        """Landing gear leg standing on the ground: strut, piston, torque links, drag brace, wheels; twin = gap between a wheel pair; bogie = fore-aft axle spacing."""
        g = k.g; s = strut or r * .24; mr = mirror and abs(x) > 1e-6; kw = dict(mirror=mr, bone=k.bone, metal=.55, rough=.4); hub = np.array([x, g + r, z]); T = np.array([x - lean, ytop, z + dz]); d = T - hub; M = hub + d * .45
        ax = hub if not bogie else hub + [0, r * .1, 0]; k.m.cyl(T, M, s * 1.25, segs=16, color=color, **kw); k.m.cyl(M + d * .02, ax, s * .8, segs=14, color=(.75, .75, .76), **dict(kw, metal=.95, rough=.2)); k.m.cyl(M + d * .03, M - d * .03, s * 1.5, segs=16, color=tuple(np.array(color) * .7), **kw)
        off = [-(twin + w) / 2, (twin + w) / 2] if twin else [0 if w < 0 else (w / 2 + s * 1.1)]; ft = [0] if not bogie else [-bogie / 2, bogie / 2]
        if not twin and abs(x) < 1e-6: off = [0]
        if bogie: k.m.cyl(ax + [0, 0, -bogie / 2 - r * .1], ax + [0, 0, bogie / 2 + r * .1], s * .9, segs=12, color=color, **kw)
        for f in ft:
            c = hub + [0, 0, f]; k.m.cyl(c + [off[0] - w * .3, 0, 0], c + [off[-1] + w * .3, 0, 0], s * .55, segs=10, color=GUN, **kw)
            for o in off: q = c + [o, 0, 0]; k.wheel(q, r, w, mirror=mr)
        if off == [0]:
            for sx in (-1, 1): k.m.tube([hub + [sx * (w / 2 + s * .5), 0, 0], hub + [sx * (w / 2 + s * .5), r * .9, 0], hub + [sx * s * .3, r * 1.35, 0]], s * .5, segs=8, color=color, **kw)
        if brace: k.m.tube([M + d * .05, T + [0, 0, brace * abs(d[1]) * .75]], s * .5, segs=8, color=color, **kw); k.m.tube([M + d * .1 + [0, 0, s], M + [0, 0, s * 3.2], ax + d * .12 + [0, 0, s * .8]], s * .35, segs=6, color=GUN, **kw)
        k.m.tube([T + [s * 1.3, 0, 0], M + [s * 1.5, 0, 0], ax + [s * 1.1, r * .3, 0]], s * .14, segs=5, color=RUB, **dict(kw, metal=0., rough=.7))
        if door: dw, dh, dt = door; k.m.box(T + [s * 2.2 + (abs(off[-1]) if twin else 0), -dh / 2, 0], [dt, dh, dw], color=doorcol, **kw)
    def bow(k, ev, z, r=.03, lift=0, color=DK, a=(.05, .95), zz=0, **kw):
        """A frame bar across a loft at z (canopy arch)."""
        S = ev.at(z)[0]; n = len(S); S = S[int(a[0] * (n - 1)):int(a[1] * (n - 1)) + 1] + [0, lift, zz]; k.m.tube(S, r, segs=6, color=color, metal=.5, rough=.45, bone=k.bone, **kw)
    def rail(k, ev, z0, z1, f, r=.03, color=DK, n=14, sheet=0, mirror=True, **kw):
        """A bar along a loft at arc fraction f (0 = left edge, .5 = top)."""
        P = []
        for z in np.linspace(z0, z1, n): S = ev.at(z)[sheet]; P.append(S[int(round(f * (len(S) - 1)))])
        k.m.tube(P, r, segs=6, color=color, metal=.5, rough=.45, bone=k.bone, mirror=mirror and abs(f - .5) > .02, **kw)
    # ---- finish: skins, normals, merge, save
    def skins(k, dark=1.):
        h, W = k.H, k.W; a = k.imgs['base'].astype(np.float32); g = cv2.cvtColor(k.imgs['base'], cv2.COLOR_BGR2GRAY).astype(np.float32); e = cv2.GaussianBlur(np.abs(cv2.Laplacian(cv2.GaussianBlur(g, (0, 0), .8), cv2.CV_32F)), (0, 0), 2); K = ((e > 1.6) | (g < 95)).astype(np.uint8); K = cv2.morphologyEx(K, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); K = cv2.morphologyEx(K, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); cn, _ = cv2.findContours(K, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(K, [c for c in cn if cv2.contourArea(c) > 1500], -1, 1, -1)
        ok = cv2.erode(K, np.ones((k.erode, k.erode), np.uint8)) > 0; use = np.zeros((h, W), np.uint8)
        for C, UV, *_ in k.parts:
            if UV is None: continue
            for t in UV.round().astype(np.int32): cv2.fillConvexPoly(use, t, 1)
        bgd = np.median(a[:, :12]); ok &= ~((cv2.GaussianBlur(g, (0, 0), 1.5) > bgd - 45) & (e < 2.2) & (a.max(2) - a.min(2) < 14)) if bgd - np.median(g[ok & (use > 0)]) > 60 else True
        for x0, y0, x1, y1 in getattr(k, 'okrect', []): ok[y0 + 3:y1 - 3, x0 + 3:x1 - 3] = True
        k.okmask = ok; lv = []; c, w = a * ok[..., None], ok.astype(np.float32)
        while min(w.shape) > 6: lv.append((c, w)); c, w = cv2.pyrDown(c), cv2.pyrDown(w)
        f = c / np.maximum(w, 1e-6)[..., None]
        for c, w in reversed(lv): u = cv2.resize(f, w.shape[::-1]); q = np.clip(w * 4, 0, 1)[..., None]; f = c / np.maximum(w, 1e-6)[..., None] * q + u * (1 - q)
        s = cv2.GaussianBlur(ok.astype(np.float32), (0, 0), 1.2)[..., None]; s = np.where(ok[..., None], np.clip(s * 2 - 1, 0, 1), 0); rs = np.random.RandomState(5); gr = cv2.GaussianBlur(rs.randn(h, W).astype(np.float32), (0, 0), .8) * 5; a = a * s + (f + gr[..., None]) * (1 - s); print('skin repaired on', round(100 * ((use > 0) & ~ok).sum() / use.sum(), 1), '% of the used texels')
        z = k.tex; sz = (int(W * z), int(h * z)); a = cv2.resize(a, sz, interpolation=cv2.INTER_CUBIC); a = a + (a - cv2.GaussianBlur(a, (0, 0), 1.6)) * k.sharp; k.m.set_image('base', a * dark, 0, q=86)
        n = k.imgs['normal'].astype(np.float32); s1 = cv2.erode(ok.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32); s1 = cv2.GaussianBlur(s1, (0, 0), 1.5)[..., None]; k.m.set_image('normal', n * s1 + np.array([255, 128, 128.]) * (1 - s1), 0, q=86); H = k.imgs['height'].astype(np.float32); hm = np.median(H[ok]); k.m.set_image('height', H * s1 + hm * (1 - s1), 0, q=80)
        if 'emis' in k.imgs: k.m.set_image('emis', k.imgs['emis'].astype(np.float32) * s, 0, q=86)
    def save(k, dark=1., depth=None, check=None, psheen=None):
        m = k.m; [k.sheen(i, psheen) for i, q in enumerate(m.J['materials']) if psheen and q.get('name', '').startswith('Sculpt') and q['pbrMetallicRoughness']['metallicFactor'] <= .45]; k.skins(dark); G = {}
        for C, UV, mat, ang, bone, col in k.parts: G.setdefault((mat, ang), []).append((C, UV, bone, col))
        nd = m.P[0]['node']; me = m.P[0]['mesh']; MW = m.P[0]['W']; m.P = []; new = []
        for (mat, ang), L in G.items():
            N = []
            for C, UV, bone, col in L:      # each part keeps its own smoothing
                V = C.reshape(-1, 3); n = len(V); w = np.unique(np.round(V * 2e4).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); fn = np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]); un = unit(fn); fc = np.repeat(np.arange(len(C)), 3); o = np.argsort(w, kind='stable'); sw = w[o]; st = np.searchsorted(sw, w); en = np.searchsorted(sw, w, 'right'); ca = np.cos(np.radians(ang)); out = np.zeros((n, 3))
                for j in range(int((en - st).max())): q = st + j < en; ff = fc[o[np.minimum(st + j, n - 1)]]; good = q & ((un[ff] * un[fc]).sum(1) >= ca); out[good] += fn[ff[good]]
                N.append(unit(out))
            V = np.vstack([c.reshape(-1, 3) for c, *_ in L]); pl = L[0][1] is None; U = np.zeros((len(V), 2)) if pl else np.vstack([u.reshape(-1, 2) for _, u, *_ in L]) / [k.W, k.H]; N = np.vstack(N); J = np.concatenate([np.full(len(c) * 3, m.bones.index(b)) for c, _, b, _ in L]); co = np.vstack([np.tile(np.array(q, float), (len(c) * 3, 1)) for c, _, _, q in L]); key = np.c_[np.round(V * 1e4), np.round(U * 2e4), np.round(N * 100), J].astype(np.int64); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); q = len(fi); jj = np.zeros((q, 4), np.uint8); jj[:, 0] = J[fi]; ww = np.zeros((q, 4)); ww[:, 0] = 1; new.append((mat, dict(POSITION=np.round(V[fi] * 2048) / 2048, NORMAL=N[fi], COLOR_0=np.c_[co[fi], np.ones(q)], JOINTS_0=jj, WEIGHTS_0=ww, TEXCOORD_0=U[fi]), inv.reshape(-1, 3)))
        PL = {q[0] for q in new if not len(q[1]['TEXCOORD_0']) or not q[1]['TEXCOORD_0'].any()}; T = dict(POSITION=(5126, False), NORMAL=(5120, True), COLOR_0=(5121, True), JOINTS_0=(5121, False), WEIGHTS_0=(5121, True), TEXCOORD_0=(5123, True)); by = {}
        for mat, A, F in new:
            if mat in by: a, f = by[mat]; by[mat] = ({x: np.vstack([a[x], A[x]]) for x in a}, np.vstack([f, F + len(a['POSITION'])]))
            else: by[mat] = (A, F)
        for mat, (A, F) in by.items(): m.P.append(dict(node=nd, mesh=me, pi=None, mat=mat, W=MW, A={a: v for a, v in A.items() if a != 'TEXCOORD_0' or mat not in PL}, F=F, T=dict(T, NORMAL=(5122, True)) if m.J['materials'][mat]['pbrMetallicRoughness'].get('roughnessFactor', 1) < .2 else dict(T)))
        if depth is not None:
            for i in by: m.material(i, depth=depth) if i not in PL else None
        m.P = [p for p in m.P if len(p['F'])]; m._lab(); lo, hi = m.bounds(); print('bounds', lo.round(2), hi.round(2)); m.save()
