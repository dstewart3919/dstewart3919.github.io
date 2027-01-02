"""Helpers of the propsA glass pass: gridded flat views for placement, clusters of painted light, glass domes that follow the skin."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
def facecol(m, k='base'):
    """Mean colour per face (BGR 0..255) of every primitive: texture at the centroid times vertex colour."""
    out = []
    for p in m.P:
        F = p['F']; c = np.full((len(F), 3), 120.); mt = m.J['materials'][p['mat']]
        if m._slot(mt, k) and 'TEXCOORD_0' in p['A']:
            a = m.image(k, p['mat']); uv = p['A']['TEXCOORD_0'][F].mean(1) % 1; c = a[np.clip((uv[:, 1] * a.shape[0]).astype(int), 0, a.shape[0] - 1), np.clip((uv[:, 0] * a.shape[1]).astype(int), 0, a.shape[1] - 1)].astype(float)
        elif k == 'emis': c[:] = 0
        elif 'COLOR_0' in p['A']: c = 255 * np.clip(p['A']['COLOR_0'][F][:, :, :3].mean(1)[:, ::-1], 0, 1) ** .45
        out.append(c)
    return out
def flat(m, out, S=1500):
    """Side (+X), top and front views with a 5 cm grid and metre labels, to read positions from."""
    base, em = facecol(m), facecol(m, 'emis'); lo, hi = m.bounds(); V = [('side +X', 2, 1, 0), ('top', 2, 0, 1), ('front', 0, 1, 2)]; sc = S / (hi[2] - lo[2]) * .97; ims = []
    for name, a, b, d in V:
        W, H = int((hi[a] - lo[a]) * sc) + 40, int((hi[b] - lo[b]) * sc) + 40; im = np.full((H, W, 3), 60, np.uint8); T, C, D = [], [], []; fl = -1 if name == 'side +X' else 1
        for p, c, e in zip(m.P, base, em):
            X = p['A']['POSITION'][p['F']]; n = unit(p['A']['NORMAL'][p['F']].mean(1)); f = n[:, d] > 0; x = (X[..., a] - lo[a]) * sc + 20; x = W - x if fl < 0 else x; y = H - 20 - (X[..., b] - lo[b]) * sc; T.append(np.stack([x, y], -1)[f]); C.append((np.clip(c * (.35 + .65 * n[:, d:d + 1]) + e * .9, 0, 255))[f]); D.append(X[f][..., d].max(1))
        T, C, D = np.vstack(T), np.vstack(C), np.concatenate(D)
        for i in np.argsort(D): cv2.fillConvexPoly(im, (T[i] * 16).astype(np.int32), C[i].tolist(), 8, 4)
        for ax, L, flip in ((a, W, fl < 0), (b, H, True)):
            for v in np.arange(np.ceil(lo[ax] / .05) * .05, hi[ax], .05):
                q = (v - lo[ax]) * sc + 20; q = int(L - q) if flip else int(q); big = abs(v * 10 - round(v * 10)) < 1e-6; col = (255, 255, 255) if big else (150, 150, 150)
                if ax == a: im[::2, q] = col; cv2.putText(im, '%.2f' % v, (q + 1, 10), 0, .35, (0, 255, 255), 1)
                else: im[q, ::2] = col; cv2.putText(im, '%.2f' % v, (0, q - 1), 0, .35, (0, 255, 255), 1)
        cv2.putText(im, m.id + ' ' + name, (60, 25), 0, .5, (0, 255, 0), 1); ims.append(im)
    W = max(i.shape[1] for i in ims); cv2.imwrite(out, np.vstack([np.pad(i, ((0, 6), (0, W - i.shape[1]), (0, 0))) for i in ims]), [1, 88])
def dome(m, c, dir, size, rise, mat, up=None, bone=None, n=2.0, rings=4, segs=24, sink=.0015, gap=.0012, mirror=False, skin=None, reach=.05, color=(1, 1, 1), prof=.5, clear=True):
    """A glass blister that follows the skin: a superellipse outline (n=2 oval, 4 rounded box) of size (width, height) around c seen along dir is dropped onto the
    surface, smoothed and lifted by rise in the middle; its rim is sunk into the skin. clear: never let the skin poke through."""
    S, U, D = m._fr(dir, up); c = np.asarray(c, float); w, h = np.asarray(size, float) / 2; sk = skin or m.sel(prim=0); V = [p['A']['POSITION'] for p in m.P]
    near = [k & (np.linalg.norm(v - c, axis=1) < max(w, h) * 1.6 + .03) for k, v in zip(sk, V)]; th = np.arange(segs) * 2 * np.pi / segs; co, si = np.cos(th), np.sin(th); q = np.maximum(np.abs(co) ** n + np.abs(si) ** n, 1e-9) ** (-1 / n); ex = q * co * w; ey = q * si * h
    rs = np.r_[0, np.linspace(0, 1, rings + 1)[1:] ** .8]; G = np.array([[r * ex, r * ey] for r in rs]).transpose(0, 2, 1); Z = np.full(G.shape[:2], np.nan)
    def hit(x, y): p = m.ray(c + S * x + U * y + D * reach, -D, near); return np.nan if p is None else (p - c) @ D
    Z[0, :] = hit(0, 0)
    for i in range(1, len(rs)):
        for j in range(segs): Z[i, j] = hit(*G[i, j])
    ok = np.isfinite(Z); med = np.nanmedian(Z); Z[~ok] = med; Z = np.clip(Z, med - reach * .5, None); rim = Z[-1].copy()
    for _ in range(2): rim = .5 * rim + .25 * (np.roll(rim, 1) + np.roll(rim, -1))
    rim = np.minimum(rim, Z[-1]); mid = rim.mean() * np.ones_like(Z); r = rs[:, None]; H = rim * r ** 2 + mid * (1 - r ** 2); H = H + rise * np.maximum(1 - r ** 2, 0) ** prof - sink * r ** 6
    if clear: lift = np.maximum(Z + gap - H, 0) * (r < .99); lf = lift.max(1, keepdims=True); H = H + np.maximum(lift, .5 * lf)
    H[0] = H[0].mean(); P = [c + D * H[0, 0]] + [c + S * G[i, j, 0] + U * G[i, j, 1] + D * H[i, j] for i in range(1, len(rs)) for j in range(segs)]; i = np.arange(segs); j = (i + 1) % segs; F = [np.stack([0 * i, 1 + i, 1 + j], 1)]
    for k in range(rings - 1): p, q_ = 1 + k * segs, 1 + (k + 1) * segs; F += [np.stack([p + i, q_ + i, q_ + j], 1), np.stack([p + i, q_ + j, p + j], 1)]
    P, F = np.array(P), np.vstack(F); t = P[F[0]]
    if np.cross(t[1] - t[0], t[2] - t[0]) @ D < 0: F = F[:, ::-1]
    return m._put(P, F, mirror, dict(bone=bone or 'weapon', mat=mat, color=color, wear=0, angle=89))
def spots(m, thr=70, link=.012, top=30, minarea=1e-4):
    """Clusters of painted light on the skin: centre, mean outward direction, extents."""
    e = facecol(m, 'emis')[0].max(1); p = m.P[0]; X = p['A']['POSITION'][p['F']]; k = e > thr; X = X[k]; n = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]) / 2; ar = np.linalg.norm(n, axis=1); n = p['A']['NORMAL'][p['F']].mean(1)[k] * ar[:, None]; C = X.mean(1)
    if not len(C): print('no light'); return []
    pr = cKDTree(C).query_pairs(link, output_type='ndarray'); _, l = connected_components(coo_matrix((np.ones(len(pr)), (pr[:, 0], pr[:, 1])), shape=(len(C), len(C))), directed=False); R = []
    for i in np.unique(l):
        q = l == i; A = ar[q].sum()
        if A > minarea: R.append((A, (C[q] * ar[q, None]).sum(0) / A, unit(n[q].sum(0)), np.ptp(C[q], 0)))
    for A, c, d, s in sorted(R, key=lambda r: -r[0])[:top]: print('  %.1f cm2 at %s dir %s ext %s' % (A * 1e4, np.round(c, 3).tolist(), np.round(d, 2).tolist(), np.round(s, 3).tolist()))
    return R
def at(m, y, z, dir=(1, 0, 0), x=0, skin=None):
    """The skin seen from outside along dir, through the point (x, y, z)."""
    d = unit(dir); p = m.ray(np.array([x, y, z], float) + d * 2, -d, skin or m.sel(prim=0)); assert p is not None, 'nothing at %s %s' % (y, z); return p
def sac(m, y, z, w, h, rise, mat, dir=(1, 0, 0), up=None, core=None, mirror=True, x=0, **kw):
    """Glass blister on the side at (y, z), w long and h high, both sides. core=(rgb, strength, share of the size[, moving light]): a lit body inside."""
    c = at(m, y, z, dir, x)
    if core: dome(m, c, dir, (w * core[2], h * core[2]), rise * .35, m.lightmat(core[0], core[1], core[3] if len(core) > 3 else None), up, mirror=mirror, rings=2, segs=16, **{k: v for k, v in kw.items() if k in ('n', 'reach')})
    return dome(m, c, dir, (w, h), rise, mat, up, mirror=mirror, **kw)
def cells(m, y, z, w, h, n, mat_tint, rgb, strength, light=None, up=None):
    """Charge read-out, both sides: a deep bezel, a dark recess, n lit cells that fade towards the rear (each a dim body with a bright heart), glass in front."""
    c = at(m, y, z); m.window(c, (w, h), (1, 0, 0), up=up, bone='weapon', tint=mat_tint, lib='glass.window', mirror=True, frame=.16, deep=1.3); S, U, D = m._fr((1, 0, 0), up); q = h * .16 * 1.3; R = np.stack([S, U, D], 1); p = w / n
    for i in range(n):
        k = strength * (.30 + .70 * (i + 1) / n); o = c + S * (w * ((i + .5) / n - .5))                # S points to the front end
        for a_, b_, t, g in ((.76, .70, .22, .38), (.52, .34, .34, 1.0)): m.box(o + D * q * t, (p * a_, h * b_, q * .16), bev=q * .05, rot=R, mat=m.lightmat(rgb, round(k * g, 2), light), color=(1, 1, 1), wear=0, bone='weapon', mirror=True)
def tilt(deg): t = np.radians(deg); return (0, np.cos(t), np.sin(t))      # up vector: + leans the front end of a side blister down
def breathe(m, mat=0, rate=.35, amt=.35, mode='breathe', gain=1.15):
    """The painted light starts to move; its strength goes up so that the average, seen through the glass, stays what it was."""
    x = m.J['materials'][mat]; e = x['extensions']['KHR_materials_emissive_strength']; e['emissiveStrength'] = round(e['emissiveStrength'] * gain / (1 - amt * .5), 2); x.setdefault('extras', {})['light'] = dict(mode=mode, rate=rate, amt=amt)
def boost(m, k=1.6):
    """The lit cores that were there before burn brighter, to make up for the glass now in front of them."""
    for x in m.J['materials']:
        if ' glow ' in x.get('name', ''): e = x['extensions']['KHR_materials_emissive_strength']; e['emissiveStrength'] = round(e['emissiveStrength'] * k, 2)
def eyeglass(m, c, r, rise, mat, dir=(0, 0, 1), segs=28, **kw):
    """Free-standing domed pane, e.g. over a lit core deep in a muzzle."""
    c = np.asarray(c, float); d = unit(dir); return m.lathe(c, c + d * rise, [(0, r), (.35, r * .93), (.68, r * .72), (.9, r * .4), (1, r * .05)], segs=segs, mat=mat, color=(1, 1, 1), wear=0, angle=80, bone='weapon', **kw)
if __name__ == '__main__':
    for i in sys.argv[1:]: m = Model(i, base=GLASSBASE); flat(m, '/tmp/gl/propsA/f_%s.jpg' % i); print('==', i); spots(m, top=14)
