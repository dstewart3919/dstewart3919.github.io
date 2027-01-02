"""Shared parts of the propsB glass pass: wet eyes, glass blisters, glowing throats and organs, sight dots, glow painted into cracks."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from sculpt import *
import _propsB_probe as probe
def turn(prof, segs):
    """Turned shape round +z: rows (z, radius), closed at both ends."""
    th = np.arange(segs) * 2 * np.pi / segs; n = len(prof); i = np.arange(segs); j = (i + 1) % segs
    V = [[0, 0, prof[0][0]]] + [[r * np.cos(t), r * np.sin(t), z] for z, r in prof for t in th] + [[0, 0, prof[-1][0]]]; F = [np.stack([0 * i, 1 + j, 1 + i], 1)]
    for k in range(n - 1): p, q = 1 + k * segs, 1 + (k + 1) * segs; F += [np.stack([p + i, p + j, q + j], 1), np.stack([p + i, q + j, q + i], 1)]
    e = 1 + (n - 1) * segs; F.append(np.stack([0 * i + e + segs, e + i, e + j], 1)); return np.array(V, float), np.vstack(F)
def put(m, prof, segs, at, dir, up=None, squash=(1, 1), mirror=False, roll=0, **kw):
    V, F = turn(prof, segs); s, u, d = m._fr(dir, up); V = V * [squash[0], squash[1], 1]
    if roll: V = V @ rotm('z', roll).T
    V = V @ np.stack([s, u, d]) + np.asarray(at, float); return m._put(V, F, mirror, kw)
def hit(m, o, d, s=None):
    """Point where a ray meets the skin, and the skin's averaged normal there."""
    p = m.ray(o, d, s); assert p is not None, ('no hit', o, d); return p
def near_normal(m, p, r, s=None):
    k = s or m.sel(prim=0); V = m.pts(k); N = np.vstack([q['A']['NORMAL'][z] for q, z in zip(m.P, k)]); w = np.linalg.norm(V - p, axis=1) < r; return unit(N[w].sum(0))
def eye(m, at, dir, r, color, strength=2.0, up=None, squash=(1, 1), slit=.16, lid=(.05, .02, .015), dark=(.02, .004, .003), mirror=True, light=None, bone='weapon', segs=20, sink=.25, roll=0, lidr=1.0):
    """Wet eye: fleshy rim, dark ball, two-tone glowing iris, slit (or round: slit=None) pupil, clear glass cornea."""
    d = unit(dir); at = np.asarray(at, float) - d * r * sink; k = dict(up=up, squash=squash, mirror=mirror, bone=bone, roll=roll); c = np.asarray(color, float); w = dict(wear=0, color=(1, 1, 1))
    z = lambda P: [(a * r, b * r) for a, b in P]; L = 1 + .34 * lidr
    put(m, z([(-.35, 1.0), (.02, L), (.18, L * .97), (.27, 1.08), (.22, .96), (.05, .90)]), segs, at, d, color=lid, rough=.25, metal=0, angle=70, **k)
    put(m, z([(-.1, .95), (.18, .91), (.40, .60)]), segs, at, d, color=dark, rough=.12, metal=0, angle=80, wear=.5, **{q: v for q, v in k.items()})
    deep = c * [.8 if v == c.max() else .35 for v in c]
    put(m, z([(.26, .84), (.43, .56)]), segs, at, d, mat=m.lightmat(deep, strength * .5, light), angle=80, **w, **k)
    put(m, z([(.38, .50), (.47, .32)]), segs, at, d, mat=m.lightmat(c, strength, light), angle=80, **w, **k)
    if slit == 0: pass
    elif slit is not None: put(m, z([(.40, .5), (.49, .42)]), 10, at, d, up=up, squash=(squash[0] * slit / .46, squash[1]), mirror=mirror, bone=bone, roll=roll, color=(.004, .002, .002), rough=.2, metal=0, wear=0)
    else: put(m, z([(.40, .2), (.49, .19), (.50, .1)]), 14, at, d, color=(.004, .002, .002), rough=.2, metal=0, wear=0, **k)
    return put(m, z([(.10, .97), (.30, .93), (.50, .74), (.64, .44), (.70, .05)]), segs, at, d, mat=m.glassmat('glass.window', alpha=.05), angle=85, **w, **k)
def bead(m, at, dir, r, color, strength=1.8, tint=None, squash=(1, 1), mirror=False, light=None, bone='weapon', segs=10, up=None, sink=.12, h=.75, core=.62, roll=0, alpha=.07):
    """Blister: a glowing drop under a dome of coloured glass, seated in the skin."""
    d = unit(dir); at = np.asarray(at, float) - d * r * sink; c = np.asarray(color, float); k = dict(up=up, squash=squash, mirror=mirror, bone=bone, roll=roll, wear=0, color=(1, 1, 1), angle=85)
    put(m, [(-.1 * r, core * r), (h * .42 * r, core * .6 * r)], segs, at, d, mat=m.lightmat(c, strength, light), **k)
    return put(m, [(-.2 * r, r), (h * .35 * r, .91 * r), (h * .80 * r, .56 * r), (h * r, .06 * r)], segs, at, d, mat=m.glassmat('glass.window', tint=list(tint if tint is not None else .3 + .7 * c / c.max()), alpha=alpha), **k)
def cabochon(m, at, dir, r, lib='gem.amber', tint=None, squash=(1, 1), mirror=False, bone='weapon', segs=20, up=None, sink=.1, h=.5, rim=(.05, .035, .02), roll=0, metal=0.0, rough=.45, glow=None):
    """Solid polished stone in a raised rim. glow: (rgb, strength) lights a small core inside clear-ish glass instead."""
    d = unit(dir); at = np.asarray(at, float) - d * r * sink; k = dict(up=up, squash=squash, mirror=mirror, bone=bone, roll=roll)
    if rim is not None: put(m, [(-.3 * r, 1.05 * r), (.05 * r, 1.26 * r), (.17 * r, 1.2 * r), (.2 * r, 1.04 * r), (.08 * r, .95 * r)], segs, at, d, color=rim, rough=rough, metal=metal, angle=40, **k)
    if glow: put(m, [(.0, .8 * r), (h * .3 * r, .6 * r), (h * .5 * r, .25 * r)], segs, at, d, mat=m.lightmat(glow[0], glow[1], glow[2] if len(glow) > 2 else None), wear=0, color=(1, 1, 1), angle=85, **k)
    g = m.glassmat(lib, tint=tint, solid=0.0 if glow else 1.0); return put(m, [(-.1 * r, r), (h * .35 * r, .92 * r), (h * .72 * r, .66 * r), (h * .94 * r, .32 * r), (h * r, .04 * r)], segs, at, d, mat=g, wear=0, color=(1, 1, 1), angle=85, **k)
def blob(m, c, rad, mat=None, bone='weapon', segs=16, rows=7, noise=0, rot=None, **kw):
    """Ellipsoid at c with radii rad (x, y, z), a little lumpy when noise > 0."""
    t = np.linspace(.12, np.pi - .12, rows); V, F = turn([(-np.cos(a), np.sin(a)) for a in t], segs); V *= 1 + noise * (np.sin(V @ [5.1, 3.7, 4.3]) * np.sin(V @ [-3.1, 6.2, 2.9]))[:, None]
    kw = dict(dict(angle=85, wear=0, color=(1, 1, 1)), **kw); return m._put(m._ori(V * np.asarray(rad, float), F, rot, c), F, False, dict(bone=bone, mat=mat, **kw))
def dot(m, at, dir, r, color=(.15, 1, .12), strength=2.0, bone='weapon', segs=14, ring=(.7, .7, .68), mirror=False, up=None):
    """Tritium sight dot: pale ring, small lit tube, clear cap. r is the ring's radius."""
    d = unit(dir); k = dict(bone=bone, mirror=mirror, up=up)
    put(m, [(-.8 * r, r), (.12 * r, r), (.18 * r, .92 * r), (.18 * r, .7 * r)], segs, at, d, color=ring, rough=.5, metal=0, angle=30, wear=0, **k)
    put(m, [(-.1 * r, .62 * r), (.24 * r, .60 * r), (.30 * r, .4 * r)], segs, at, d, mat=m.lightmat(color, strength), color=(1, 1, 1), wear=0, angle=60, **k)
    return put(m, [(.1 * r, .70 * r), (.30 * r, .66 * r), (.46 * r, .40 * r), (.52 * r, .05 * r)], segs, at, d, mat=m.glassmat('glass.window', alpha=.05), color=(1, 1, 1), wear=0, angle=85, **k)
def cover(m, s, h, mat, it=6, fade=None):
    """A glass skin over a selected patch of the surface: the same faces lifted by h along smooth normals, so painted sap or gel sits behind real glass."""
    out = None
    for i, (p, k) in enumerate(zip(list(m.P), s)):
        if not k.any(): continue
        f = k[p['F']].all(1)
        if not f.any(): continue
        u, F = np.unique(p['F'][f], return_inverse=True); V = p['A']['POSITION'][u].copy(); N = p['A']['NORMAL'][u]; w = p['w'][u]; F = F.reshape(-1, 3)
        _, w = np.unique(w, return_inverse=True); n = w.max() + 1; X = np.zeros((n, 3)); X[w] = V; M = np.zeros((n, 3)); np.add.at(M, w, N); M = unit(M); G = w[F]
        e = np.vstack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]); A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); A.data[:] = 1; dg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
        q = np.sort(e, 1); uq, ct = np.unique(q, axis=0, return_counts=True); rim = np.zeros(n, bool); rim[uq[ct == 1].ravel()] = True
        dist = np.where(rim, 0., 99.); 
        for _ in range(12): nb = np.minimum.reduceat(dist[A.indices], A.indptr[:-1]); dist = np.minimum(dist, nb + 1)
        for _ in range(it): M = unit(.4 * M + .6 * (A @ M) / dg); X = np.where(rim[:, None], X, .4 * X + .6 * (A @ X) / dg)
        a = np.clip(dist / 5, 0, 1)[:, None]; X = X + M * h * (np.sin(a * np.pi / 2) - .12 * (1 - a)); b = m.bones[np.bincount(m.bone_of(i)[u]).argmax()]
        out = m.add(X, G, bone=b, mat=mat, color=(1, 1, 1), wear=0, angle=85)
    return out
def region(m, shape, s=None, mat=0): return m.used_mask(shape, mat, s).astype(np.float32)
def paint_glow(m, mask, color, strength=None, mat=0, add=True, light=None, soft=1.2, own=0.0):
    """Light of one colour (sRGB 0..255, RGB) into the skin's emissive map where mask (0..1, size of the colour map). own: mix in the paint's own brightness pattern."""
    a = m.image('base', mat).astype(np.float32); k = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), soft) if soft else mask; u = m.used_mask(a.shape, mat); L = a.mean(2) / max(np.percentile(a.mean(2)[k > .5], 95) if (k > .5).any() else 255, 1)
    e = np.clip(k * ((1 - own) + own * np.clip(L, 0, 1)), 0, 1)[..., None] * np.array(color[::-1], np.float32); M = m.J['materials'][mat]
    if add and m._slot(M, 'emis'): b = m.image('emis', mat).astype(np.float32); e = np.maximum(e, cv2.resize(b, e.shape[1::-1]))
    st = strength or M.get('extensions', {}).get('KHR_materials_emissive_strength', {}).get('emissiveStrength', 1.0); J = m.J
    J['images'].append(dict(_new=cv2.imencode('.webp', np.clip(e, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 85])[1].tobytes(), mimeType='image/webp', name='glow')); t = dict(extensions={'EXT_texture_webp': {'source': len(J['images']) - 1}}); q = J['textures'][m._slot(M, 'base')['index']]; t.update({'sampler': q['sampler']} if 'sampler' in q else {}); J['textures'].append(t); m._ext('EXT_texture_webp')
    M['emissiveTexture'] = {'index': len(J['textures']) - 1}; M['emissiveFactor'] = [1, 1, 1]; M.setdefault('extensions', {})['KHR_materials_emissive_strength'] = {'emissiveStrength': float(st)}; m._ext('KHR_materials_emissive_strength')
    if light: M.setdefault('extras', {})['light'] = light
    print('paint_glow %.2f %% lit' % (100 * (k * u).sum() / max(u.sum(), 1)))
def hsv(m, mat=0): a = cv2.cvtColor(m.image('base', mat).astype(np.float32) / 255, cv2.COLOR_BGR2HSV); return a[..., 0], a[..., 1], a[..., 2]
def spots(m, test, link, least=12, dens=1.5e6, box=None):
    """Places on the skin whose paint passes test(H, S, V): clusters in space, as rows (centre, normal, radius, n points), largest first."""
    P, C, N = probe.cloud(m, dens, skin=True); h = cv2.cvtColor((C[None] / 255).astype(np.float32), cv2.COLOR_BGR2HSV)[0]; k = test(h[:, 0], h[:, 1], h[:, 2])
    if box is not None: k &= ((P >= np.array(box[0])) & (P <= np.array(box[1]))).all(1)
    P, N = P[k], N[k]; pr = cKDTree(P).query_pairs(link, output_type='ndarray'); n, l = connected_components(coo_matrix((np.ones(len(pr)), (pr[:, 0], pr[:, 1])), shape=(len(P), len(P))), directed=False); R = []
    for j in np.where(np.bincount(l) >= least)[0]: q = l == j; c = P[q].mean(0); R.append((c, unit(N[q].sum(0)), np.sqrt(((P[q] - c) ** 2).sum(1).mean()) * 1.41, int(q.sum())))
    return sorted(R, key=lambda r: -r[3])
def vhsv(m, prim=0):
    """Colour of the skin at each vertex: hue, saturation, value."""
    p = m.P[prim]; im = m.image('base', p['mat']); uv = p['A']['TEXCOORD_0'] % 1; c = cv2.blur(im, (5, 5))[(uv[:, 1] * (im.shape[0] - 1)).astype(int), (uv[:, 0] * (im.shape[1] - 1)).astype(int)]; h = cv2.cvtColor((c[None] / 255).astype(np.float32), cv2.COLOR_BGR2HSV)[0]; return h[:, 0], h[:, 1], h[:, 2]
def skin(m, k, grow=0, prim=0):
    """Selection of skin vertices from a mask, closed over neighbours (grow > 0 swells it, then the same amount is taken back)."""
    p = m.P[prim]; w = p['w']; A, _ = m._nb(p); x = np.zeros(w.max() + 1, bool); x[w[k]] = True
    for _ in range(grow): x |= (A @ x.astype(float)) > 0
    for _ in range(grow): x &= ~((A @ (~x).astype(float)) > 0)
    s = [np.zeros(len(q['A']['POSITION']), bool) for q in m.P]; s[prim] = x[w]; return s
def seat(m, o, d, r):
    """Hit point of a ray on the skin and the skin's mean normal within r."""
    s = m.sel(mat=0); p = hit(m, o, d, s); return p, near_normal(m, p, r, s)
def side(m, y, z, r, lean=(0, 0, 0)):
    """Seat on the left flank (+X) at height y, length z."""
    p, n = seat(m, [2, y, z], [-1, 0, 0], r); return p, unit(n + np.asarray(lean, float))
def front(m, x, y, r, lean=(0, 0, 0)): p, n = seat(m, [x, y, 3], [0, 0, -1], r); return p, unit(n + np.asarray(lean, float))
def organ(m, c, rad, color, strength=1.6, flesh=(.16, .008, .006), light=None, veins=7, r=None, tint=None, noise=.08, seed=1, face=None, bone='weapon', segs=18, rows=9):
    """Wet organ: dark flesh, glowing veins that wander over it, a clear skin. face: keep only veins looking that way."""
    rad = np.asarray(rad, float); c = np.asarray(c, float); r = r or rad.min() * .11; rs = np.random.RandomState(seed); blob(m, c, rad, None, noise=noise, color=flesh, rough=.18, metal=0, wear=1.2, bone=bone, segs=segs, rows=rows); lm = m.lightmat(color, strength, light); lum = lambda u: 1 + noise * np.sin(u @ [5.1, 3.7, 4.3]) * np.sin(u @ [-3.1, 6.2, 2.9])
    for i in range(veins):
        u = unit(rs.randn(3) + (0 if face is None else 1.6 * np.asarray(face, float))); t = unit(np.cross(u, rs.randn(3))); P = []
        for j in range(9): P.append(c + u * rad * lum(u) * 1.005); t = unit(t + rs.randn(3) * .55); t = unit(t - u * (t @ u)); u = unit(u + t * .17)
        m.tube(P, np.linspace(1, .25, 9) * r, segs=5, mat=lm, bone=bone, color=(1, 1, 1), wear=0)
    g = m.glassmat('glass.window', tint=list(tint if tint is not None else .45 + .55 * np.asarray(color, float)), alpha=.06); return blob(m, c, rad + min(rad.min() * .16, .004), g, noise=noise, bone=bone, segs=segs, rows=rows)
def lamp(m, at, r, ring=False, bone='weapon', segs=24):
    """Weapon light facing +z: a softly lit reflector with a ring in it, a small bright bulb, clear glass."""
    at = np.asarray(at, float); d = [0, 0, 1]; k = dict(bone=bone, wear=0, color=(1, 1, 1)); W = (1, .84, .56)
    if ring: put(m, [(-.6 * r, r), (-.3 * r, 1.16 * r), (.34 * r, 1.16 * r), (.42 * r, 1.08 * r), (.42 * r, .95 * r), (.0, .93 * r)], segs, at, d, bone=bone, color=(.03, .03, .035), rough=.42, metal=.8, angle=28)
    put(m, [(.0, .95 * r), (.06 * r, .92 * r)], segs, at, d, mat=m.lightmat(W, .16), **k); put(m, [(.05 * r, .66 * r), (.10 * r, .60 * r)], segs, at, d, mat=m.lightmat(W, .42), **k)
    put(m, [(.09 * r, .30 * r), (.24 * r, .22 * r)], 14, at, d, mat=m.lightmat(W, 1.6), **k); return put(m, [(.12 * r, .95 * r), (.30 * r, .86 * r), (.42 * r, .52 * r), (.47 * r, .05 * r)], segs, at, d, mat=m.glassmat('glass.window', alpha=.05), angle=85, **k)
def field(m, shape, fn, mat=0):
    """A soft mask in the colour map: fn(points) 0..1 taken at each skin triangle's middle."""
    M = np.zeros(shape[:2], np.float32)
    for p in m.P:
        if p['mat'] != mat or 'TEXCOORD_0' not in p['A']: continue
        w = fn(p['A']['POSITION'][p['F']].mean(1)); T = (p['A']['TEXCOORD_0'][p['F']] * [shape[1], shape[0]]).round().astype(np.int32)
        for t, v in zip(T[w > .004], w[w > .004]): cv2.fillConvexPoly(M, t, float(v))
    return M
