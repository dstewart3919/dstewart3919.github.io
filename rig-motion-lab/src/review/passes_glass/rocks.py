"""Rock set: four new stones in the free places of the rows: an amethyst geode, a smoky quartz cluster, a small emerald cluster and a cyan cluster that glows. New names (geode_1, crystals_1..3), so the scattered scene rocks stay as they are."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('rocks', base=GLASSBASE); J = m.J
class Stone:
    """New node and mesh; everything added inside belongs to it."""
    def __init__(s, name, at): s.at = np.array(at, float); J['nodes'].append(dict(name=name, mesh=len(J['meshes']), translation=[float(v) for v in at])); J['meshes'].append(dict(name=name, primitives=[])); s.n = len(J['nodes']) - 1; J['nodes'][next(i for i, n in enumerate(J['nodes']) if n.get('name') == 'Rocks')]['children'].append(s.n); s.k = len(m.P)
    def done(s):
        T = np.eye(4); T[:3, 3] = s.at
        for p in m.P[s.k:]: p.update(node=s.n, mesh=len(J['meshes']) - 1, W=T); p.pop('new', None)
def lump(at, size, seed, mat, color, n=12):
    """Rough boulder: a noisy ball, squashed on the ground."""
    rs = np.random.RandomState(seed); D = unit(rs.randn(14, 3)); H = rs.uniform(.72, 1.0, 14); A = np.linspace(0, np.pi, n); th = np.arange(n * 2) * np.pi / n; V = [[0, 1, 0]] + [[np.sin(a) * np.cos(t), np.cos(a), np.sin(a) * np.sin(t)] for a in A[1:-1] for t in th] + [[0, -1, 0]]; V = np.array(V); r = np.min(np.where(V @ D.T > .05, H / np.maximum(V @ D.T, .05), 9), 1); r = np.minimum(r, 1.12) * (1 + .035 * np.sin(V[:, 0] * 13 + V[:, 1] * 9 + seed) + .03 * np.sin(V[:, 2] * 17 - V[:, 1] * 11)); V = V * r[:, None]
    m2 = n * 2; i = np.arange(m2); j = (i + 1) % m2; F = [np.stack([0 * i, 1 + j, 1 + i], 1)] + [np.vstack([np.stack([1 + k * m2 + i, 1 + k * m2 + j, 1 + (k + 1) * m2 + j], 1), np.stack([1 + k * m2 + i, 1 + (k + 1) * m2 + j, 1 + (k + 1) * m2 + i], 1)]) for k in range(n - 3)] + [np.stack([0 * i + len(V) - 1, 1 + (n - 3) * m2 + i, 1 + (n - 3) * m2 + j], 1)]
    F = np.vstack(F); V = V * size; V[:, 1] = np.maximum(V[:, 1], -size[1] * .55); m.add(V + at, F, mat=mat, color=color, wear=.5, angle=28)
def cluster(at, n, L, r, mats, seed, spread=.7, rad=.16):
    rs = np.random.RandomState(seed)
    for k in range(n):
        q = (k / n) ** .6; a = k * 2.4 + rs.rand() * .5; d = unit([np.cos(a) * q * spread, 1, np.sin(a) * q * spread]); l = L * (1 - .55 * q) * rs.uniform(.85, 1.15); b = np.array(at) + [np.cos(a) * q * rad, 0, np.sin(a) * q * rad]; crystal(m, b - d * l * .1, b + d * l, r * (1 - .35 * q) * rs.uniform(.85, 1.15), mats[k % len(mats)], seed=seed * 50 + k)
GR = (.55, .54, .56); G = lambda lib, **k: m.glassmat(lib, **k)
# geode: a split stone, the open face to the front, lined with amethyst points
s = Stone('geode_1', [1.85, 0, -6.5]); c = np.array([1.85, .40, -6.5]); d = unit([-.25, .42, 1]); S, U, D = m._fr(d); th = np.linspace(0, 2 * np.pi, 33)[:-1]; wob = 1 + .06 * np.sin(th * 3 + 1) + .045 * np.sin(th * 7); R = lambda k: np.outer(np.cos(th) * wob * k * 1.12, S) + np.outer(np.sin(th) * wob * k * .95, U)
rings = [(.10, .52), (.24, .50), (.40, .44), (.52, .30), (.58, .12), (.60, 0)]; V = [c + D * .0 + R(.50), c + D * .015 + R(.47), c + D * .010 + R(.40), c - D * .10 + R(.36), c - D * .22 + R(.24), c - D * .27 + R(.05)]; X = [c + R(.50)] + [c - D * z + R(k * 1.03) * (1 + .03 * np.sin(z * 40)) for z, k in rings]
def loft(V, flip, **kw):
    V = np.vstack(V); n = 32; i = np.arange(n); j = (i + 1) % n; F = np.vstack([np.vstack([np.stack([k * n + i, k * n + j, (k + 1) * n + j], 1), np.stack([k * n + i, (k + 1) * n + j, (k + 1) * n + i], 1)]) for k in range(len(V) // n - 1)]); m.add(V, F[:, ::-1] if flip else F, **kw)
loft(X, True, mat=0, color=(.62, .58, .55), wear=.6, angle=40); loft(V[:3], False, color=lin(84, 77, 83), rough=.35, metal=0, wear=.4, angle=30); loft(V[2:], False, color=lin(74, 40, 104), rough=.5, metal=0, angle=30)
am = [G('gem.amethyst', name='Amethyst', tint=(.52, .10, .95)), G('gem.amethyst', name='Amethyst pale', tint=(.80, .48, 1)), G('gem.amethyst', name='Amethyst deep', tint=(.34, .05, .72))]; rs = np.random.RandomState(5)
for k in range(44):
    q = np.sqrt((k + .5) / 44); a = k * 2.39996; z = -.27 + .20 * q ** 2.2; b = c + D * (z - .02) + (S * np.cos(a) * 1.10 + U * np.sin(a) * .93) * q * .375; n = unit(D * 1.0 - (S * np.cos(a) + U * np.sin(a)) * q * .85 + rs.randn(3) * .12); crystal(m, b, b + n * rs.uniform(.08, .17), rs.uniform(.030, .052), am[k % 3], seed=k)
m.box(c - D * .25 + [0, -.33, 0], [.62, .16, .42], bev=.05, mat=0, color=(.6, .57, .55), rot=rotm('y', 12)); s.done()
s = Stone('crystals_1', [-2.15, 0, -6.5]); lump([-2.15, .13, -6.5], [.52, .24, .44], 3, 0, (.62, .60, .58)); cluster([-2.15, .26, -6.5], 13, .78, .075, [G('gem.quartz_cluster', name='Smoky quartz', tint=(.62, .50, .40), solid=1), G('gem.diamond', name='Clear quartz', tint=(.92, .93, .95), solid=1)], 2, .75, .20); s.done()
s = Stone('crystals_2', [1.85, 0, -3.9]); lump([1.85, .12, -3.9], [.50, .22, .46], 8, 0, (.34, .35, .38)); at = [1.85, .23, -3.9]; g = G('gem.aquamarine', name='Glow crystal', tint=(.36, .84, .98), solid=0, alpha=.10); st = len(m.P); cluster(at, 12, .72, .070, [g], 6, .8, .19)
rs = np.random.RandomState(6)     # the same points again, thin and lit, as cores inside the glass
lt = m.lightmat((.10, .66, 1), 2.0, dict(mode='breathe', rate=.22, amt=.45))
for k in range(12):
    q = (k / 12) ** .6; a = k * 2.4 + rs.rand() * .5; d_ = unit([np.cos(a) * q * .8, 1, np.sin(a) * q * .8]); l = .72 * (1 - .55 * q) * rs.uniform(.85, 1.15); rr = .070 * (1 - .35 * q) * rs.uniform(.85, 1.15); b = np.array(at) + [np.cos(a) * q * .19, 0, np.sin(a) * q * .19]; crystal(m, b - d_ * l * .05, b + d_ * l * .80, rr * .42, lt, seed=300 + k)
s.done()
s = Stone('crystals_3', [-2.15, 0, -3.9]); lump([-2.15, .13, -3.9], [.48, .25, .42], 11, 2, (.8, .8, .8)); cluster([-2.12, .27, -3.88], 11, .52, .062, [G('gem.emerald', name='Emerald', tint=(.05, .50, .20)), G('gem.emerald', name='Emerald pale', tint=(.22, .72, .42))], 9, .8, .17); s.done()
m.save()
