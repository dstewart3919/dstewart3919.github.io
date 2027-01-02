"""Shared helpers of the "heroes" group for the glass and glow pass: wet eyes, cut gems, crystal points, small instruments."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
W = (1, 1, 1)
class Model(Model):
    """Model with tags: m.tag(a=[part numbers] or selection) once at the start, m.t('a') any time later, however many parts were added or cut since."""
    def tag(g, **kw):
        for p in g.P: p['A']['_t'] = np.zeros((len(p['A']['POSITION']), 1))
        g.tags = {}
        for i, (n, s) in enumerate(kw.items()):
            g.tags[n] = i + 1
            for p, k in zip(g.P, s if len(s) and isinstance(s[0], np.ndarray) else g.sel(parts=list(s))): p['A']['_t'][k] = i + 1
    def t(g, *n): q = [g.tags[x] for x in n]; return [np.isin(p['A']['_t'][:, 0], q) if '_t' in p['A'] else np.zeros(len(p['A']['POSITION']), bool) for p in g.P]
    def save(g, *a):
        for p in g.P: p['A'].pop('_t', None)
        size(g); super().save(*a)
def _frame(d, up=None):
    d = unit(d); u = np.asarray(up if up is not None else ([0, 1, 0] if abs(d[1]) < .95 else [0, 0, 1]), float); u = unit(u - d * (u @ d)); return np.cross(u, d), u, d
def dome(m, c, dir, r, a0, a1, rows, color, seg=32, scale=(1, 1, 1), up=None, disp=None, mirror=False, **kw):
    """Part of a sphere round dir from angle a0 to a1 (degrees). color(a in degrees, th) -> rgb rows or one rgb; disp(a) -> radius factor."""
    S, U, D = _frame(dir, up); A = np.radians(np.linspace(a0, a1, rows)); th = np.arange(seg) * 2 * np.pi / seg; V, C = [], []
    for a in A:
        q = r * (disp(np.degrees(a)) if disp else 1); V.append(np.outer(q * np.sin(a) * np.cos(th) * scale[0], S) + np.outer(q * np.sin(a) * np.sin(th) * scale[1], U) + D * q * np.cos(a) * scale[2]); C.append(color(np.degrees(a), th) if callable(color) else np.tile(color, (seg, 1)))
    V = np.vstack(V) + np.asarray(c, float); C = np.vstack(C); i = np.arange(seg); j = (i + 1) % seg; F = np.vstack([np.vstack([np.stack([k * seg + i, (k + 1) * seg + i, (k + 1) * seg + j], 1), np.stack([k * seg + i, (k + 1) * seg + j, k * seg + j], 1)]) for k in range(rows - 1)]); kw.setdefault('angle', 80); kw.setdefault('wear', 0)
    f = m.add(V, F, color=C, **kw)
    if mirror: k = dict(kw); k['bone'] = re.sub(r'([._])L$', r'\1R', kw['bone']); m.add(V * [-1, 1, 1], F[:, ::-1], color=C, **k)
    return f
def eye(m, c, dir, r, bone, iris, rim, ball, ia=34, pup=.38, slit=1.0, up=None, mirror=True, cornea=1.05, tint=(.97, .99, 1.0), bulge=.10, rough=.35, seg=32):
    """A wet eye: ball, a sunk iris with fibres and a pupil (slit < 1: narrower), and a clear glass cornea that bulges over it."""
    iris, rim, ball = (np.asarray(x, float) for x in (iris, rim, ball)); 
    def col(a, th):
        t = a / ia; pr = pup / np.sqrt((np.cos(th) / slit) ** 2 + np.sin(th) ** 2); f = (.72 + .28 * np.sin(th * 13 + np.sin(th * 5) * 2))[:, None]
        p = np.clip((t - pr) / .10 + .5, 0, 1)[:, None]; o = .002 + (iris * f * (1.25 - .5 * abs(t - .6)) - .002) * p; o = np.where((t > .86), rim, o) if t <= 1.0 else np.tile(ball * (1 - .35 * np.clip((a - 60) / 50, 0, 1)), (len(th), 1)); return o
    dome(m, c, dir, r, .5, ia, 12, col, seg, up=up, disp=lambda a: 1 - .10 * (1 - (a / ia) ** 2), bone=bone, mirror=mirror, rough=rough, metal=0)
    dome(m, c, dir, r, ia, 140, 6, col, seg, up=up, bone=bone, mirror=mirror, rough=rough, metal=0)
    g = m.glassmat('glass.window', name='Cornea', tint=tint, alpha=.02, rough=.03)
    dome(m, c, dir, r, .5, 95, 10, W, seg, up=up, disp=lambda a: cornea + bulge * np.clip(1 - (a / (ia * 1.35)) ** 2, 0, 1) ** 1.5, bone=bone, mirror=mirror, mat=g)
def gem(m, c, dir, r, h, bone, mat, seg=8, up=None, mirror=False):
    """Brilliant cut set in a surface: girdle, crown facets and a table."""
    return m.lathe(np.asarray(c, float) - unit(dir) * h * .5, np.asarray(c, float) + unit(dir) * h, [(0, r * .55), (.34, r), (.42, r), (.8, r * .68), (1, r * .5)], segs=seg, mat=mat, color=W, wear=0, angle=8, bone=bone, mirror=mirror)
def crystal(m, a, b, r, mat, bone=None, seg=6, tip=.72, base=.85, seed=0):
    """Crystal point: hexagonal prism with an uneven tip."""
    a, b = np.asarray(a, float), np.asarray(b, float); rs = np.random.RandomState(seed); S, U, D = _frame(b - a); L = np.linalg.norm(b - a); th = np.arange(seg) * 2 * np.pi / seg + rs.rand() * .5; k = 1 + (rs.rand(seg) - .5) * .28; ring = lambda z, q, t=0: np.array([a + D * (L * z + (t * r * (rs.rand() - .5))) + (S * np.cos(x) + U * np.sin(x)) * r * q * e for x, e in zip(th, k)])
    V = np.vstack([ring(0, base), ring(tip, 1, .7), [a], [b + (S * (rs.rand() - .5) + U * (rs.rand() - .5)) * r * .5]]); i = np.arange(seg); j = (i + 1) % seg; F = np.vstack([np.stack([i, j, seg + j], 1), np.stack([i, seg + j, seg + i], 1), np.stack([seg + i, seg + j, 0 * i + 2 * seg + 1], 1), np.stack([j, i, 0 * i + 2 * seg], 1)]); return m.add(V, F, bone=bone, color=W, mat=mat, wear=0, angle=8)
def size(m, base=None):
    print('tris', sum(len(p['F']) for p in m.P))
def shell(m, s, grow, mat, bone=None, thick=None):
    """A copy of the selected faces pushed out by grow metres, in another material: a glass cover that follows a lit part."""
    out = []
    for i, (p, k) in enumerate(zip(list(m.P), s)):
        f = k[p['F']].all(1)
        if not f.any(): continue
        V = p['A']['POSITION']; w = p['w']; F = p['F'][f]; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros((w.max() + 1, 3)); 
        for c in range(3): np.add.at(N, w[F[:, c]], unit(fn) * 1.0)
        u, G = np.unique(F, return_inverse=True); b = bone or m.bones[np.bincount(m.bone_of(i)[u]).argmax()]; out.append((V[u] + unit(N[w[u]]) * grow, G.reshape(-1, 3), b))
    for V, F, b in out: m.add(V, F, bone=b, mat=mat, color=W, wear=0, angle=30)
def pbox(m, l):
    """Bounds of one numbered part."""
    return m.bounds(m.sel(parts=[l]))
def near(m, c, size, tol=.004, bone=None):
    """Number of the part whose centre and size are these: part numbers move when parts are added, places do not."""
    for i, p in enumerate(m.P):
        for l in np.unique(m.L[i]):
            v = p['A']['POSITION'][m.L[i] == l]; lo, hi = v.min(0), v.max(0)
            if np.abs((lo + hi) / 2 - c).max() < tol and np.abs(hi - lo - size).max() < tol: return int(l)
    raise KeyError((c, size))
def pick(m, cam, px, W_=480, H_=360, s=None):
    """Point of the model under a pixel of a test view: cam = (yaw degrees, pitch, distance, target)."""
    y, p, d, t = np.radians(cam[0]), cam[1], cam[2], np.asarray(cam[3], float); f = np.array([np.sin(y) * np.cos(p), np.sin(p), np.cos(y) * np.cos(p)]); o = t + f * d; r = np.array([np.cos(y), 0, -np.sin(y)]); u = np.cross(f, r); k = .645 / H_; return m.ray(o, -f + r * (px[0] - W_ / 2) * k + u * (H_ / 2 - px[1]) * k, s)
def skin(m, pts, out, lift, rings=3, sub=3, **kw):
    """A patch that follows the hull inside an outline of surface points: rays along -out. Returns the lifted outline."""
    P = np.asarray(pts, float); n = len(P); O = np.vstack([P[i] + (P[(i + 1) % n] - P[i]) * j / sub for i in range(n) for j in range(sub)]); c = O.mean(0); N = len(O); out = unit(out); base = kw.pop('base', None); V = []
    for q in [c] + [c + (o - c) * r / rings for r in range(1, rings + 1) for o in O]: h = m.ray(q + out * .6, -out, base); V.append((h if h is not None else q) + out * lift)
    i = np.arange(N); j = (i + 1) % N; F = [np.stack([0 * i, 1 + i, 1 + j], 1)] + [np.vstack([np.stack([1 + (r - 1) * N + i, 1 + r * N + i, 1 + r * N + j], 1), np.stack([1 + (r - 1) * N + i, 1 + r * N + j, 1 + (r - 1) * N + j], 1)]) for r in range(1, rings)]; V, F = np.array(V), np.vstack(F)
    if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]).sum(0) @ out) < 0: F = F[:, ::-1]
    m.add(V, F, **kw); return V[-N:]
def cabin(m, can, body, z0, z1, bone, wmax, n=18, lift=.008, color=(.010, .011, .013)):
    """Dark tub lining under a glass canopy: follows the body skin wherever the glass stands above it. can, body: tag names."""
    up = lambda x, z, t: m.ray([x, 9, z], [0, -1, 0], m.t(t)); Z = np.linspace(z0, z1, n); rows = []
    for z in Z:
        w = max([x for x in np.linspace(0, wmax, 40) if (h := up(x, z, can)) is not None and h[1] > up(x, z, body)[1] + lift * 1.5] or [.02]); rows += [[x, up(abs(x), z, body)[1] + lift, z] for x in np.linspace(-w, w, 13)]
    F = [t for r in range(n - 1) for c in range(12) for t in ([r * 13 + c, (r + 1) * 13 + c, (r + 1) * 13 + c + 1], [r * 13 + c, (r + 1) * 13 + c + 1, r * 13 + c + 1])]; m.add(np.array(rows), F, bone=bone, color=color, rough=.85, metal=0)
def torus(m, c, d, R, r, bone, n=28, **kw):
    S, U, D = _frame(d); th = np.linspace(0, 2 * np.pi, n + 1); m.tube(np.asarray(c, float) + R * (np.outer(np.cos(th), S) + np.outer(np.sin(th), U)), r, segs=8, bone=bone, **kw)
def seat(m, x, y, z, k, bone, col, acc, deep=.14):
    """Low sports seat: base, tilted back, bolsters, headrest. y = floor under it, k = scale."""
    kw = dict(bone=bone, rough=.8, metal=0); R = rotm('x', -22); m.box([x, y + .03 * k, z + .16 * k], [.34 * k, .07 * k, .36 * k], bev=.02 * k, color=col, **kw)
    m.box([x, y + deep * k, z - .05 * k], [.34 * k, .30 * k, .07 * k], bev=.025 * k, rot=R, color=col, **kw); m.box([x, y + (deep + .15) * k, z - .125 * k], [.18 * k, .09 * k, .06 * k], bev=.02 * k, rot=R, color=col, **kw)
    for s in (-1, 1): m.box([x + s * .16 * k, y + deep * k, z - .02 * k], [.045 * k, .28 * k, .09 * k], bev=.015 * k, rot=R, color=acc, **kw)
