"""Rock set: the two arches looked like croissants on their points. They stand on broad buttressed feet now, with a flat broken crown, ledges cut
along the strata, uneven legs and fallen blocks at the feet. The hoodoos and spires get the same ledges so they are less like pine cones."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('rocks'); names = [m.J['nodes'][p['node']].get('name') for p in m.P]
hsh = lambda q: (np.sin(q @ np.array([127.1, 311.7, 74.7])) * 43758.5453) % 1
def ledges(P, c, h, amp, seed):                                    # hard strata: each layer sticks out by its own amount
    y = P[:, 1] + .035 * np.sin(P[:, 0] * 3.1 + seed) + .03 * np.sin(P[:, 2] * 4.3 + seed * 2); L = np.floor(y / h); f = y / h - L; k = np.array([np.sin(l * 12.9898 + seed) * 43758.5453 % 1 for l in L]); k2 = np.array([np.sin((l + 1) * 12.9898 + seed) * 43758.5453 % 1 for l in L]); s = np.clip((f - .78) / .22, 0, 1); a = (k * (1 - s) + k2 * s - .5) * 2 * amp; return a
for i, n in enumerate(names):
    s = [np.full(len(p['A']['POSITION']), j == i) for j, p in enumerate(m.P)]
    if n.startswith('arch'):
        m.subdivide(s); s = [np.full(len(p['A']['POSITION']), j == i) for j, p in enumerate(m.P)]; m.normals(s, 30); s = [np.full(len(p['A']['POSITION']), j == i) for j, p in enumerate(m.P)]; V = m.P[i]['A']['POSITION']; lo, hi = V.min(0), V.max(0); c = (lo + hi) / 2; H = hi[1] - lo[1]; sd = 1.7 if n[-1] == '1' else 4.1
        T_ = np.linspace(0, .6, 9); lg = {}                          # each leg's centre line and radius by height: the tips were points
        for g in (-1, 1):
            q = V[np.sign(V[:, 0] - c[0]) == g]; h = (q[:, 1] - lo[1]) / H; cr = []
            for t_ in T_: near_ = np.argsort(np.abs(h - t_))[:40]; r_ = q[near_]; e = (r_.min(0) + r_.max(0)) / 2; cr.append([e[0], e[2], max(np.ptp(r_[:, 0]), np.ptp(r_[:, 2])) / 2])
            lg[g] = np.array(cr)
        def arch(P):
            x, y, z = P.T.copy(); t = (y - lo[1]) / H; g = np.where(x > c[0], 1, -1); L = lambda k: np.where(g > 0, np.interp(t, T_, lg[1][:, k]), np.interp(t, T_, lg[-1][:, k])); lx, lz, lr = L(0), L(1), L(2); f = np.clip(1 - t / .62, 0, 1); big = np.where(g > 0, 1.0, 1.25) if n[-1] == '1' else np.where(g > 0, 1.3, .95)
            tgt = (.22 + .22 * f ** 1.6) * big; k_ = 1 + (np.maximum(tgt / np.maximum(lr, .03), 1) - 1) * np.clip(f * 3, 0, 1); base = np.where(g > 0, lg[1][4, 0], lg[-1][4, 0]); x = lx + (x - lx) * k_ + (base - lx) * .35 * f; z = lz + (z - lz) * k_ * .92; z = c[2] + (z - c[2]) * (1 + .18 * (1 - f))
            y = y - .06 * f; top = np.clip((t - .80) / .2, 0, 1); y = y - .07 * top ** 2 * H * .6 + .045 * top * np.sin(x * 5.2 + sd) + .03 * top * np.sin(x * 11 + sd)
            a = ledges(np.stack([x, y, z], 1), c, .155, .055, sd); ox = np.where(f > 0, (x - lx), 0); r = np.stack([np.where(t < .62, x - lx, 0), 0 * x, np.where(t < .62, z - lz, z - c[2])], 1); r = r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), .05); q = np.stack([x, y, z], 1) + r * a[:, None]; cell = np.floor(q / .28); q += (np.stack([hsh(cell + k) for k in (0, 9, 23)], 1) - .5) * np.array([.05, .03, .06]); return q
        m.warp(s, arch, normals=None); V = m.P[i]['A']['POSITION']; V[:, 1] = np.maximum(V[:, 1], -.05)
    elif n.startswith(('hoodoo', 'spire')):
        V = m.P[i]['A']['POSITION']; c = (V.min(0) + V.max(0)) / 2; sd = i * 1.3
        def led(P): r = P - c; r[:, 1] = 0; d = np.linalg.norm(r, axis=1, keepdims=True); u = r / np.maximum(d, .02); lean = .07 * np.sin(P[:, 1] * 1.6 + sd); return P + u * (np.minimum(d[:, 0], .3) / .3 * ledges(P, c, .17, .05 if n[0] == 'h' else .035, sd))[:, None] + np.c_[lean, 0 * lean, lean * .6]
        m.warp(s, led)
    s = [np.full(len(p['A']['POSITION']), j == i) for j, p in enumerate(m.P)]
    if n.startswith(('arch', 'hoodoo', 'spire')): m.normals(s, 34)
# hoodoos and spires reached 12 cm lower than the rest, so the ground sat under them and everything else hovered: one common base
for p in m.P: p['A']['POSITION'][:, 1] = np.maximum(p['A']['POSITION'][:, 1], -.05)
# fallen blocks at the arch feet: copies of the boulder shapes, small, sunk a little, same stone (part of the arch pieces)
rs = np.random.default_rng(8); src = m.P[names.index('boulder_5')]
def simp(V, F, n):                                                 # vertex clustering to about n triangles
    lo = V.min(0); e = np.ptp(V, 0).max() / np.sqrt(n / 3.2); k, inv = np.unique(np.round((V - lo) / e).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); W = np.stack([np.bincount(inv, V[:, a]) for a in range(3)], 1) / np.bincount(inv)[:, None]; G = inv[F]; G = G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 2] != G[:, 0])]; return W, G
W0, G0 = simp(src['A']['POSITION'], src['F'], 150); c0 = (W0.min(0) + W0.max(0)) / 2; W0 = W0 - c0
for i, n in enumerate(names):
    if not n.startswith('arch'): continue
    p = m.P[i]; V = p['A']['POSITION']; low = V[V[:, 1] < .12]; col = np.median(p['A']['COLOR_0'], 0)
    for b in range(7):
        a = low[rs.integers(len(low))]; d = unit(np.array([a[0] - (V[:, 0].min() + V[:, 0].max()) / 2 + rs.normal() * .2, 0, a[2] - (V[:, 2].min() + V[:, 2].max()) / 2 + rs.normal() * .25])); sc = rs.uniform(.12, .34); R = rotm('y', rs.uniform(0, 360)) @ rotm('x', rs.uniform(-40, 40)); W = W0 * sc * rs.uniform(.75, 1.2, 3) @ R.T + a * [1, 0, 1] + d * rs.uniform(.05, .30) + [0, sc * .26, 0]; W[:, 1] = np.maximum(W[:, 1], -.05); k = len(p['A']['POSITION']); p['A'] = {'POSITION': np.vstack([p['A']['POSITION'], W]), 'NORMAL': np.vstack([p['A']['NORMAL'], np.tile([0, 1., 0], (len(W), 1))]), 'COLOR_0': np.vstack([p['A']['COLOR_0'], np.tile(col, (len(W), 1)) * np.r_[np.full(3, rs.uniform(.8, 1.05)), 1]])}; p['F'] = np.vstack([p['F'], G0 + k])
    m._lab(); m.normals([np.full(len(q['A']['POSITION']), j == i) for j, q in enumerate(m.P)], 32)
m.save()
