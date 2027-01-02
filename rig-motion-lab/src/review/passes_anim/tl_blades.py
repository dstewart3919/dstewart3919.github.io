"""The Tripo energy blades tl053, tl054 (true pairs, made from the one whole copy), tl056 and the knife tl057: python3 tl_blades.py [id ...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _tripo_kit import *
Z0 = lambda t: 0 * np.asarray(t, float); w = lambda t, T, p=0.: np.sin(2 * np.pi * np.asarray(t, float) / T + p)
# grip: height of the hand; cut: from here up the blade of light grows out of the hilt; pair: distance between the two
S = {'tl053_energy_swords_blue_pair': dict(grip=.17, cut=.612, pair=.36), 'tl054_energy_swords_gold_pair': dict(grip=.18, cut=.72, pair=.40), 'tl056_energy_sword_blue': dict(grip=.15, cut=.535), 'tl057_knife_blue_dark_gray': dict(grip=.11)}
def blade(i):
    s = S[i]; m = Tripo(i); p = m.P[0]; A, d = p['A'], s.get('pair', 0) / 2; H = float(A['POSITION'][:, 1].max()); names = ['L', 'R'] if d else ['']
    if d:
        n = len(A['POSITION']); Q = {k: np.vstack([v, v]) for k, v in A.items()}; Q['POSITION'][:n, 0] += d; Q['POSITION'][n:, 0] -= d; p['A'] = Q; p['F'] = np.vstack([p['F'], p['F'] + n]); p['w'] = np.r_[p['w'], p['w'] + p['w'].max() + 1]; m._lab()
    sw = []
    for k in names:
        x = d if k == 'L' else -d; b = 'sword' + ('.' + k if k else ''); sw.append((b, x)); m.bone(b, 'body', (x, s['grip'], 0)); m.rig(m.sel(fn=(lambda P: P[:, 0] * np.sign(x) > 0) if d else None) if d else m.sel(), b)
        if 'cut' in s: m.carve(b.replace('sword', 'light'), b, (x, s['cut'], 0), [((0, s['cut'], 0), (0, 1, 0))], (lambda P: P[:, 0] * np.sign(x) > 0) if d else None, cap=(.5, .8, .9))
    lit = [b for b in m.bones if b.startswith('light')]; G = m.grid; m.keep('Display'); go = lambda n, T, dd, **k: m.play(n, T, m.tracks(dd), **k); up = .05 * H; two = lambda f: {b: f(1 if x >= 0 else -1, k) for k, (b, x) in enumerate(sw)}; Lt = lambda t, v: {b: dict(scale=vec(np.where(np.asarray(v) < .02, .3, 1.) + Z0(t), np.maximum(v, .004) + Z0(t), np.where(np.asarray(v) < .02, .3, 1.) + Z0(t))) for b in lit}
    T = 6.; t = G(T); go('Idle', T, {**two(lambda x, k: dict(move=vec(Z0(t), up + .012 * H * w(t, 3, k * 1.2), Z0(t)), rot=vec(3 * w(t, 6, k), 24 * w(t, 6, k * .8), (-9 * x if d else 6) + 2 * w(t, 3, k)))), **Lt(t, 1 + 0 * t)}, glow=[(0, .85), (1.5, 1.1), (3, .85), (4.5, 1.1), (6, .85)])
    nm = ['Idle']
    if lit: T = 4.; t = G(T); v = (1 - sm(t, .15, .5)) + sm(t, 1.25, 1.75) * (1 + .05 * kick(t, 1.7, 1, 3, 6)); go('Ignite', T, {**two(lambda x, k: dict(move=vec(Z0(t), up * (1 - .35 * hump(t, .1, 1.6, .5, .3)) + .02 * H * kick(t, 1.5, 1, 2, 5), Z0(t)), rot=vec(12 * hump(t, .2, 1.6, .5, .3) - 8 * kick(t, 1.45, 1, 1.4, 4), 0 * t, -9 * x * hump(t, 1.3, 3.9, .5, .9) * (d > 0)))), **Lt(t, np.clip(v, 0, 1.05))}, loop=False, sound='charge', soundAt=1.0, glow=[(0, 1), (.5, .3), (1.25, .5), (1.5, 2.2), (2.2, 1.2), (4, 1)]); nm.append('Ignite')
    T = 2.6; t = G(T); a, c = hump(t, .05, .8, .45, .16), sm(t, .68, .92) * (1 - sm(t, 1.5, 2.3)); go('Slash', T, {**two(lambda x, k: dict(move=vec(-x * (.05 * a + (.10 if d else .3) * c) * H, up + (.08 * a + .20 * c) * H, (-.10 * a - .34 * c) * H), rot=vec(-38 * a + 96 * c, -x * 18 * a + x * 26 * c, x * (-52 * a + 48 * c)))), **Lt(t, 1 + 0 * t)}, loop=False, sound='whoosh', soundAt=.7, glow=[(0, 1), (.6, 1.1), (.8, 1.8), (1.3, 1.2), (2.6, 1)]); nm.append('Slash')
    T = 2.8; t = G(T); h = hump(t, .1, 2.7, .5, .6); r = 720 * sm(t, .3, 2.3); go('Spin', T, {**two(lambda x, k: dict(move=vec(x * .25 * H * h * (d > 0), up + .22 * H * h, .1 * H * h), rot=vec(r, 0 * t, 10 * x * h))), **Lt(t, 1 + 0 * t)}, loop=False, sound='whoosh', soundAt=.4, glow=[(0, 1), (1.2, 1.6), (2.8, 1)]); nm.append('Spin')
    T = 5.; t = G(T); a, c = hump(t, .1, 2.6, .7, .7), hump(t, 2.4, 4.9, .7, .8); go('Inspect', T, {**two(lambda x, k: dict(move=vec(Z0(t), up + .10 * H * (a + c), .10 * H * (a + c)), rot=vec(-18 * a + 20 * c, 150 * a - 60 * c, 62 * a - 48 * c))), **Lt(t, 1 + 0 * t)}, loop=False, sound='servo', soundAt=.2); nm.append('Inspect')
    m.done(nm)
if __name__ == '__main__':
    for i in [x for x in sys.argv[1:] if x[0] != '-'] or S: print(i); blade(i)
