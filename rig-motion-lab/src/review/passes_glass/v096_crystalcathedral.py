"""Crystal Cathedral: every crystal is solid gem glass with light rising inside it (a gradient along each facet), warm lancet windows in the nave, lit bells."""
from _ships_lib import *

s = Ship('v096_crystalcathedral'); m = s.m; CY = (.18, .8, 1.)
s.beacons(CY); s.clear(); s.engines((.10, .72, 1.), hot=(.5, .9, 1.)); s.strips(CY, 1.5)
# inner light: bright in the middle of a facet and at the root, thin veils and flaws inside, darker rims
W, H = 64, 160; atlas = [];  u, v = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H); rs = s.rs; 
for gain, pw in ((1., 1.4), (.62, 2.2), (.36, 3.), (.14, 1.5)):                    # four kinds of facet, from bright to almost clear
  k = gain * (.05 + .95 * np.sin(np.pi * u) ** pw) * (.06 + .94 * (1 - v) ** 1.4) + .30 * np.exp(-(np.minimum(u, 1 - u) / .035) ** 2) * (1 - .5 * v)
  for _ in range(5): a, b, w, q = rs.uniform(-.6, .6), rs.uniform(.1, 1.), rs.uniform(.008, .03), rs.uniform(.12, .4); k += gain * q * np.exp(-((v - b - a * (u - .5)) / w) ** 2) * np.sin(np.pi * u) * (1 - .6 * v)
  atlas.append(k)
img = np.clip(.13 + .87 * np.hstack(atlas), 0, 1)[..., None] ** .8 * A([255., 214., 90.])                     # BGR
def gem(old, name, tint, strength, light):
    i = m.glassmat('gem.aquamarine', name=name, tint=tint, solid=.92, depth=1.25, rough=.05); s.emis(i, img, strength, light, 90); o = [j for j, x in enumerate(m.J['materials']) if x.get('name') == old][0]; n = 0
    for p in list(m.P):
        if p['mat'] != o or not len(p['F']): continue
        F = p['F']; A_ = p['A']; X = {a: [] for a in ('POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0')}; U = []; G = []; j = 0; c = 0
        while j < len(F):
            quad = j + 1 < len(F) and F[j][0] == F[j + 1][0] and F[j][2] == F[j + 1][1]; q = [F[j][0], F[j][1], F[j][2]] + ([F[j + 1][2]] if quad else [])
            P = A_['POSITION'][q]
            if quad:                                                       # the corners may start anywhere: the shorter pair of edges is the root
                best = [[0, 0], [1, 0], [1, .6], [0, .6]]; U += best
            else: e = [np.linalg.norm(P[(z + 1) % 3] - P[(z + 2) % 3]) for z in range(3)]; t = int(np.argmin(e)); w = [None] * 3; w[t] = [.5, 1]; w[(t + 1) % 3] = [0, .6]; w[(t + 2) % 3] = [1, .6]; U += w
            for a in X: X[a].append(A_[a][q])
            G += [[c, c + 1, c + 2]] + ([[c, c + 2, c + 3]] if quad else []); c += len(q); j += 2 if quad else 1; n += 1; at = rs.choice(4, p=(.22, .28, .28, .22)); U[-len(q):] = [[(at + .06 + .88 * a) / 4, b] for a, b in U[-len(q):]]
        d = dict(p); d.pop('w', None); d.update(new=2, mat=i, pi=None, F=A(G), A={a: np.vstack(x) for a, x in X.items()}); d['A']['COLOR_0'][:] = 1; d['A']['TEXCOORD_0'] = A(U, float); d['T'] = {**p['T'], 'TEXCOORD_0': (5126, False)}; p['F'] = p['F'][:0]; m.P.append(d)
    m._lab(); print(name, n, 'facets')
gem('Crystal', 'Crystal glass', [.10, .62, .90], 2.3, dict(mode='breathe', rate=.16, amt=.25)); gem('Crystal heart', 'Crystal heart glass', [.14, .70, .92], 1.6, dict(mode='breathe', rate=.16, amt=.35, phase=.4)); s.maps = {}
s.windows([('+x -x', [[-16, 20.6, -20], [16, 25, 10]], 1, dict(deck=1.4)), ('+x -x', [[-16, 5, -32], [16, 20, 34]], .75, dict(deck=1.7))], w=.26, h=.7, pitch=.62, color=(1., .74, .48), strength=1.5, bed=(.2, .2, .2), clear=False, cap=420)
s.navs(14.4, -4, r=.4, stern=(0, 13, 0))
s.flood([(2.2, 24), (3.8, 14), (4.6, 1), (4.6, -9), (3.4, -20)], warm=(.55, .92, 1.), k=.08, R=8, r=.42)
s.done()
