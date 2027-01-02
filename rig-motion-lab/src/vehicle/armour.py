"""Clean armour paint and modelled add-on armour for the three sheet-built tanks (Iron Warden, Ridgeback, Steelhound). Used by src/vig/crew.py before it opens the hull.
Their hull roofs and turrets wore one picture projected from above, which ran out into streaks on every slope. Those faces now carry a paint tile laid on from the side each face
looks to: the Material Manager's tank paint (as the VIG system bakes it), camouflage in the tank's own colours, plate seams and weld lines with their own normals. Armour blocks sit on the
real slopes of turret and glacis, with bolts. Skirts, running gear, nose and tail keep their picture, which fits them."""
import sys, os; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H_, '..', x) for x in ('review', 'wheels')]
from sculpt import *
from fit import put as put_
SZ, METRES = 1024, 2.6                   # the tile: pixels and size on the tank

def soft(seed, scale, n=SZ, k=1.6):
    """smooth noise that repeats at the tile's edges, 0..1 by rank"""
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((n, n))); fy, fx = np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(n)[None] * n; w = np.hypot(fx, fy); q = np.fft.irfft2(f * np.exp(-(w / scale) ** 2) / np.maximum(w, 1) ** (k - 1), (n, n)); o = q.argsort(axis=None).argsort().reshape(n, n); return o / o.size
def seams(seed, n=SZ):
    """plate edges: a rectangle cut again and again; gives groove depth (0..1) and bolt places"""
    r = np.random.default_rng(seed); g = np.zeros((n, n), np.float32); B = []
    def cut(x0, y0, x1, y1, d):
        w, h = x1 - x0, y1 - y0
        if d == 0 or max(w, h) < 300: return
        t = r.uniform(.34, .66)
        if w > h: x = int(x0 + w * t); g[y0:y1, x - 2:x + 2] = 1; B.extend((x + s * 14, y) for y in range(y0 + 26, y1 - 10, 74) for s in (1,)); cut(x0, y0, x, y1, d - 1); cut(x, y0, x1, y1, d - 1)
        else: y = int(y0 + h * t); g[y - 2:y + 2, x0:x1] = 1; B.extend((x, y + s * 14) for x in range(x0 + 26, x1 - 10, 74) for s in (1,)); cut(x0, y0, x1, y, d - 1); cut(x0, y, x1, y1, d - 1)
    g[:2] = g[-2:] = 1; g[:, :2] = g[:, -2:] = 1; cut(0, 0, n, n, 3); return g, B
def paint(cols, cuts, seed, detail, nrm, rust=None, chip=(.30, .285, .26), wear=.012):
    """cols: camouflage colours (sRGB 0..1), cuts: how much of the tile each later colour takes; detail, nrm: 512 px tile of the paint itself"""
    big = lambda a: np.tile(a, (2, 2, 1)); dt = big(detail).astype(float); dt = dt / dt.mean((0, 1)); dt = 1 + (dt.mean(2, keepdims=True) - 1) * .8; im = np.ones((SZ, SZ, 3)) * np.array(cols[0])
    for i, (c, k) in enumerate(zip(cols[1:], cuts)): a = np.clip((soft(seed + i * 7, 5.5, k=2.2) * .94 + soft(seed + 50 + i, 60) * .06 - (1 - k)) * 90, 0, 1)[..., None]; im = im * (1 - a) + np.array(c) * a
    im *= dt * (.90 + .2 * soft(seed + 90, 9)[..., None]); g, B = seams(seed + 3); G = cv2.GaussianBlur(g, (0, 0), 1.1); near = cv2.GaussianBlur(g, (0, 0), 9); near /= near.max()
    if rust is not None: a = np.clip((soft(seed + 120, 40) - .72) * 5, 0, 1) * (.25 + .75 * near); im = im * (1 - a[..., None] * .75) + np.array(rust) * a[..., None] * .75
    ch = (soft(seed + 130, 110, k=1.) + near * .05 > 1 - wear * .35) & (soft(seed + 140, 14) > .55); im[ch] = np.array(chip); im *= (1 - .62 * np.clip(G * 1.4, 0, 1))[..., None]; hgt = -G * 2.2 - cv2.GaussianBlur(ch.astype(np.float32), (0, 0), .8) * .5
    for x, y in B:
        x, y = x % SZ, y % SZ; cv2.circle(im, (x, y), 5, tuple((im[y, x] * .55).tolist()), 1, cv2.LINE_AA); b = np.zeros((SZ, SZ), np.float32); lo = (max(x - 9, 0), max(y - 9, 0)); yy, xx = np.mgrid[lo[1]:min(y + 9, SZ), lo[0]:min(x + 9, SZ)]; hgt[lo[1]:min(y + 9, SZ), lo[0]:min(x + 9, SZ)] += 1.5 * np.clip(1.3 - np.hypot(xx - x, yy - y) / 4.2, 0, 1) ** .5
    gx, gy = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / 2, (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) / 2; N = big(nrm)[:, :, ::-1].astype(float) / 127.5 - 1; N[..., 0] = N[..., 0] * .7 - gx; N[..., 1] = N[..., 1] * .7 + gy; N /= np.linalg.norm(N, axis=2, keepdims=True); return np.clip(im * 255, 0, 255)[:, :, ::-1], (N[:, :, ::-1] + 1) * 127.5
def material(m, name, base, nrm, rough):
    J = m.J
    def tex(im, q): J['images'].append(dict(name=name, mimeType='image/webp', _new=cv2.imencode('.webp', np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes())); J['textures'].append(dict(extensions=dict(EXT_texture_webp=dict(source=len(J['images']) - 1)))); m._ext('EXT_texture_webp'); return len(J['textures']) - 1
    J['materials'].append(dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], baseColorTexture=dict(index=tex(base, 86)), metallicFactor=.05, roughnessFactor=rough), normalTexture=dict(index=tex(nrm, 82), scale=1.))); return len(J['materials']) - 1
def boxuv(P, N):
    """texture places in metres / tile from the side a face looks to (per corner: P, N are n x 3 x 3 and n x 3)"""
    a = np.abs(N).argmax(1); U = np.empty((len(P), 3, 2)); s = np.where(N[np.arange(len(N)), a] < 0, -1, 1)[:, None]
    for k, (u, v) in enumerate(((2, 1), (0, 2), (0, 1))): q = a == k; U[q] = np.stack([P[q][:, :, u] * (s[q] if k != 1 else 1), -P[q][:, :, v]], -1)
    return U / METRES
def recoat(m, mat, test, bones=('hull', 'turret'), src='MAT_V01_hull_paint'):
    """these faces leave the projected picture and take the tile, each from the side it looks to; shading normals stay"""
    n = 0
    for p in list(m.P):
        if m.J['materials'][p['mat']]['name'] != src or not len(p['F']): continue
        V, F = p['A']['POSITION'], p['F']; T = V[F]; g = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); U = p['A']['TEXCOORD_0'][F]; e1, e2, u1, u2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0], U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; det = u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]; a, b = (e1 * u2[:, 1:2] - e2 * u1[:, 1:2]) / det, (e2 * u1[:, :1] - e1 * u2[:, :1]) / det; q = (a ** 2).sum(1), (a * b).sum(1), (b ** 2).sum(1); st = np.sqrt((q[0] + q[2] + np.sqrt((q[0] - q[2]) ** 2 + 4 * q[1] ** 2)) / 2); st /= np.median(st)
        for bn in bones:
            k = (p['A']['JOINTS_0'][F[:, 0], 0] == m.bones.index(bn)) & test(T.mean(1), g, st, bn)
            if not k.any(): continue
            put_(m, bn, T[k].reshape(-1, 3), p['A']['NORMAL'][F[k]].reshape(-1, 3), np.arange(3 * k.sum()).reshape(-1, 3), mat, (1, 1, 1), boxuv(T[k], g[k]).reshape(-1, 2)); p['F'] = p['F'][~k]; F = p['F']; T = V[F]; g = g[~k]; st = st[~k]; n += int(k.sum())
    m._lab(); return n

def bevel(size, b):
    h = np.asarray(size, float) / 2; from scipy.spatial import ConvexHull
    V = np.array([s * (h - np.eye(3)[i] * 0 - b * (1 - np.eye(3)[i])) for s in np.array(np.meshgrid([-1, 1], [-1, 1], [-1, 1])).T.reshape(-1, 3) for i in range(3)]); H = ConvexHull(V); F = H.simplices.copy(); f = (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * V[F].mean(1)).sum(1) < 0; F[f] = F[f][:, ::-1]; return V, F
def block(m, mat, at, n, up, size, bone, bolts=2, steel=None):
    """an armour block lying on a slope: its face looks along n"""
    n = unit(n); r = unit(np.cross(up, n)); u = np.cross(n, r); R = np.stack([r, u, n], 1); V, F = bevel(size, min(size) * .22); P = (V @ R.T + np.asarray(at, float) + n * size[2] * .42)[F]; g = unit(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])); big = np.abs(g @ np.stack([r, u, n], 1)).max(1) > .99; put_(m, bone, P.reshape(-1, 3), np.repeat(g, 3, 0), np.arange(3 * len(P)).reshape(-1, 3), mat, (1, 1, 1), boxuv(P, np.where(np.abs(g @ n)[:, None] > .5, n[None], g)).reshape(-1, 2))
    for s in np.linspace(-1, 1, bolts) if bolts > 1 else [0]:
        for t in (-1, 1): c = np.asarray(at, float) + r * s * (size[0] / 2 - .045) + u * t * (size[1] / 2 - .035) + n * size[2] * .92; m.cyl(c - n * .004, c + n * .009, .013, bev=.003, segs=6, bone=bone, color=(.05, .05, .048), rough=.45, metal=.7, wear=0)
def skin(m, S_): return np.vstack([p['A']['POSITION'][p['F'][k[p['F']].all(1)]] for p, k in zip(m.P, S_) if len(p['F'])])
def shot(T, o, d):
    a, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; h = np.cross(d, e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-14; iv = 1 / np.where(ok, det, 1); t0 = o - a; u = (t0 * h).sum(1) * iv; q = np.cross(t0, e1); v = (q @ d) * iv; t = (e2 * q).sum(1) * iv; ok &= (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-9); return o + d * t[ok].min() if ok.any() else None
def slope(T, o, d, e=.05):
    """where a ray meets the skin and how the skin lies there"""
    d = unit(d); a = unit(np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])); b = np.cross(d, a); h = [shot(T, np.asarray(o, float) + a * i * e + b * j * e, d) for i, j in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]
    if any(q is None for q in h): return None
    n = unit(np.cross(h[1] - h[2], h[3] - h[4])); n = -n if n @ d > 0 else n; flat = max(abs((q - h[0]) @ n) for q in h[1:]); return (h[0], n) if flat < e * .35 else None

LOOK = dict(  # camouflage (sRGB), shares, seed, rust, wear, roughness
 v001_ironwarden=dict(cols=[(.475, .39, .265), (.285, .215, .155)], cuts=[.36], seed=11, rust=None, wear=.010, rough=.72),
 v002_ridgeback=dict(cols=[(.150, .195, .150), (.095, .125, .100), (.200, .230, .185)], cuts=[.30, .16], seed=23, rust=None, wear=.022, rough=.6),
 v003_steelhound=dict(cols=[(.255, .240, .165), (.180, .178, .125)], cuts=[.42], seed=37, rust=(.24, .145, .085), wear=.018, rough=.78))
def dress(i, G):
    from animate import Anim
    m = Anim(i, base='260f006'); L = LOOK[i]; b, n = G.pic('shell')[:, :, :3], G.pic('shell', 'normal')[:, :, :3]; b, n = (cv2.resize(q, (512, 512), interpolation=cv2.INTER_AREA) for q in (b, n)); B, N = paint(L['cols'], L['cuts'], L['seed'], b, n, L['rust'], wear=L['wear']); cv2.imwrite('/tmp/f/z/tile_%s.png' % i, np.hstack([B, N])); mat = material(m, 'Armour paint', B, N, L['rough'])
    lo, hi = m.bounds(m.sel(bone='hull')); wide = hi[0]
    def test(c, g, st, bn): return np.ones(len(c), bool) if bn == 'turret' else (c[:, 1] > 1.0) & (np.abs(g[:, 2]) < .8) & (g[:, 1] > -.5) | (c[:, 1] > 1.0) & ((st > 2.2) | (c[:, 2] > 1))
    print(i, 'repainted', recoat(m, mat, test), 'triangles'); PM = 'Armour paint'; tur = skin(m, m.sel(bone='turret', mat=PM)); hul = skin(m, m.sel(bone='hull', mat=PM)); tl, th = tur.min((0, 1)), tur.max((0, 1)); k = 0; D = dict(v001_ironwarden=dict(rows=[.40, .74], size=(.36, .27, .06), z=(-2.5, .95), gl=(2.55, 3.35)), v002_ridgeback=dict(rows=[.34, .66], size=(.40, .30, .07), z=(-2.3, 2.1), gl=(3.1, 4.2)), v003_steelhound=dict(rows=[.36, .70], size=(.34, .27, .06), z=(-1.9, .6), gl=(2.3, 3.2)))[i]; w, h, t = D['size']
    other = np.vstack([p['A']['POSITION'][np.unique(p['F'])] for p in m.P if len(p['F']) and not m.J['materials'][p['mat']]['name'].startswith((PM, 'MAT_V'))])
    def free(c, n, up):
        r = unit(np.cross(up, n)); q = np.abs((other - c) @ np.stack([r, np.cross(n, r), n], 1)); return not ((q[:, 0] < w * .56) & (q[:, 1] < h * .58) & (q[:, 2] < .16)).any()
    for s in (1, -1):
        for y in D['rows']:
            Y = tl[1] + (th[1] - tl[1]) * y
            for z in np.arange(D['z'][0], D['z'][1], w + .035):
                q = slope(tur, [s * 4, Y, z], [-s, 0, 0])
                if q is None or q[1][1] > .85 or not free(*q, [0, 1, 0]): continue
                block(m, mat, q[0], q[1], [0, 1, 0], D['size'], 'turret'); k += 1
    for z in np.arange(D['gl'][0], D['gl'][1], h + .05):
        for x in np.arange(w / 2 + .02, wide - w * .6, w + .035):
            for s in (1, -1):
                q = slope(hul, [s * x, 5, z], [0, -1, 0])
                if q is None or not free(*q, [0, 0, -1]): continue
                block(m, mat, q[0], q[1], [0, 0, -1], D['size'], 'hull'); k += 1
    for p in m.P:      # plain hardware painted for the old, paler picture
        nm = m.J['materials'][p['mat']]['name']
        if not nm.startswith('Sculpt') or 'glow' in nm or i == 'v003_steelhound': continue
        c = p['A']['COLOR_0'][:, :3]; gr = c.mean(1) > .05; blue = (c[:, 2] > c[:, 1] * 1.05) & (c[:, 2] > c[:, 0] * 1.15) & gr & (i == 'v002_ridgeback'); body = gr & (np.ptp(c, 1) > .02) & ~blue; c[body] *= .5 if i == 'v002_ridgeback' else .78; c[blue] = [.045, .072, .048]; p['A']['COLOR_0'][:, :3] = c
    print('  armour blocks:', k); return m

BOATS = dict(  # paint by region (linear colours): under the waterline, hull side, deck, house side, roof; y: waterline, deck, house top
 v062_harborguard=dict(cols=[(.86, .88, .90)], cuts=[], seed=41, rough=.42, wear=.004, y=(.62, 2.34, 3.02), under=(.16, .035, .022), side=(.028, .052, .105), deck=(.085, .095, .105), low=(.038, .070, .135), house=(.34, .37, .40), roof=(.38, .41, .44)),
 v068_riverraider=dict(cols=[(.80, .82, .74), (.52, .55, .46), (.95, .90, .74)], cuts=[.34, .16], seed=53, rough=.68, wear=.010, y=(.55, 2.12, 2.5), under=(.030, .032, .030), side=(.070, .080, .042), deck=(.045, .052, .032), low=(.070, .080, .042), house=(.070, .080, .042), roof=(.062, .072, .038)))
def boat(i, G):
    from animate import Anim
    m = Anim(i, base='260f006'); L = BOATS[i]; k = next(s for s in ('structure', 'metal', 'wall') if G.pic(s) is not None); flat = np.full((512, 512, 3), 200, np.uint8); r = np.random.default_rng(L['seed']); grain = cv2.GaussianBlur(r.standard_normal((512, 512)).astype(np.float32), (0, 0), 1.4); b = np.clip(200 + grain[..., None] * 26, 0, 255).repeat(3, 2); n = np.dstack([np.full((512, 512), 255.), 127.5 + cv2.Sobel(grain, -1, 0, 1) * 5, 127.5 + cv2.Sobel(grain, -1, 1, 0) * 5]); B, N = paint(L['cols'], L['cuts'], L['seed'], b, n, None, chip=(.55, .56, .55), wear=L['wear']); mat = material(m, 'Boat paint', B, N, L['rough']); yw, yd, yh = L['y']; [m.slice([0, y, 0], [0, 1, 0], m.sel(bone='body', mat='MAT_V01*')) for y in (yw, yd, yh)]
    print(i, 'repainted', recoat(m, mat, lambda c, g, st, bn: np.ones(len(c), bool), bones=('body',)), 'triangles')
    for p in m.P:
        if p['mat'] != mat: continue
        V = p['A']['POSITION'].reshape(-1, 3, 3); c = V.mean(1); g = unit(np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0])); C = np.tile(np.array(L['side'], float), (len(V), 1)); C[c[:, 1] > yd] = L['low']; C[c[:, 1] > yh] = L['house']; C[(g[:, 1] > .8) & (c[:, 1] < yd)] = L['deck']; C[(g[:, 1] > .35) & (c[:, 1] > yh + .5)] = L['roof']; C[c[:, 1] < yw] = L['under']; p['A']['COLOR_0'][:, :3] = np.repeat(C, 3, 0)
    return m
