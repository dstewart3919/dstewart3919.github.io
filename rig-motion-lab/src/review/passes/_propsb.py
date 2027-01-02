"""Shared helpers of the propsB passes: re-section an inflated weapon sheet (round or boxed instead of diamond) and paint it from the right sheet view."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
from scipy import ndimage as ndi
def fits(m):
    """The atlas holds 4 sheet views: side (v 0..1/3), top (1/3..2/3), front and rear (2/3..1). Linear maps u=a z+b, v=c y+d, plus the end views' x scale."""
    p = m.P[0]; V, T, F = p['A']['POSITION'], p['A']['TEXCOORD_0'], p['F']; c = T[F].mean(1); out = {}
    def fit(X, t):
        A = np.c_[X, np.ones(len(X))]; w = np.ones(len(X))
        for _ in range(40): r = np.linalg.lstsq(A * w[:, None], t * w, rcond=None)[0]; w = 1 / np.sqrt(np.abs(A @ r - t) + 1e-5)
        return r
    k = np.unique(F[c[:, 1] < 1 / 3]); out['u'] = fit(V[k][:, 2:3], T[k, 0]); out['v'] = fit(V[k][:, 1:2], T[k, 1])
    for n, q in (('front', (c[:, 1] > 2 / 3) & (c[:, 0] < .5)), ('rear', (c[:, 1] > 2 / 3) & (c[:, 0] >= .5)), ('top', (c[:, 1] > 1 / 3) & (c[:, 1] < 2 / 3))):
        k = np.unique(F[q])
        if len(k) > 30: out[n] = fit(V[k][:, :1], T[k, 1 if n == 'top' else 0]); out[n + 'v'] = fit(V[k][:, 1:2], T[k, 1])
    return out
class Side:
    """Side-view rasters of the body: pixel grid over (z, y)."""
    def __init__(s, m, n=1200, prims=None):
        s.m = m; s.f = fits(m); V = np.vstack([m.P[i]['A']['POSITION'] for i in (prims or [0])]); s.lo, s.hi = V.min(0), V.max(0); s.e = (s.hi[2] - s.lo[2]) / n; s.pad = 12
        s.nz = n + 2 * s.pad; s.ny = int((s.hi[1] - s.lo[1]) / s.e) + 2 * s.pad; h = np.zeros((s.ny, s.nz), np.float32)
        s.h = h
        for i in (prims or [0]):
            p = m.P[i]; P = p['A']['POSITION']
            for t in P[p['F']]:
                q = np.c_[s.zp(t[:, 2]), s.yp(t[:, 1])]; x0, y0 = np.floor(q.min(0)).astype(int); x1, y1 = np.ceil(q.max(0)).astype(int); a, b, c = q; D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
                if abs(D) < 1e-9: continue
                X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); l1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / D; l2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; k = (l1 >= -1e-6) & (l2 >= -1e-6) & (l1 + l2 <= 1 + 1e-6); hh = np.abs(t[0, 0] + l1 * (t[1, 0] - t[0, 0]) + l2 * (t[2, 0] - t[0, 0])); 
                np.maximum.at(h, (Y[k], X[k]), hh[k])
        s.mask = ndi.binary_closing(h > 0, iterations=1) | (h > 0)
    def zp(s, z): return (np.asarray(z) - s.lo[2]) / s.e + s.pad
    def yp(s, y): return (np.asarray(y) - s.lo[1]) / s.e + s.pad
    def zy(s):
        Y, Z = np.mgrid[:s.ny, :s.nz]; return s.lo[2] + (Z - s.pad) * s.e, s.lo[1] + (Y - s.pad) * s.e
    def tex(s, img):
        """The side view resampled on the grid."""
        Z, Y = s.zy(); H, W = img.shape[:2]; return cv2.remap(img, ((s.f['u'][0] * Z + s.f['u'][1]) * W).astype(np.float32), ((s.f['v'][0] * Y + s.f['v'][1]) * H).astype(np.float32), cv2.INTER_LINEAR)
def poly(s, pts):
    k = np.zeros((s.ny, s.nz), np.uint8); q = np.array([[s.zp(z), s.yp(y)] for z, y in pts]); cv2.fillPoly(k, [np.round(q * 16).astype(np.int32)], 1, cv2.LINE_8, 4); return k > 0
def rect(z0, y0, z1, y1): return [(z0, y0), (z1, y0), (z1, y1), (z0, y1)]
def ell(z, y, rz, ry=None, n=40): t = np.arange(n) * 2 * np.pi / n; return list(zip(z + rz * np.cos(t), y + (ry or rz) * np.sin(t)))
def pale(s, img, seed, lo=95, sat=30, grow=2):
    """The light backdrop showing through a hole (trigger guard, stock) around a seed (z, y)."""
    t = s.tex(img).astype(int); k = (t.mean(2) > lo) & (t.max(2) - t.min(2) < sat); l, _ = ndi.label(ndi.binary_opening(k, iterations=2)); i = l[int(s.yp(seed[1])), int(s.zp(seed[0]))]
    if not i: print('no pale hole at', seed); return np.zeros_like(k)
    return ndi.binary_dilation(l == i, iterations=grow)
def resection(m, cell=300, add=(), sub=(), holes=(), keep=None, open_=0, soft=2.5, n=2.4, W=(), wk=1.0, flat=None, relief=0., lum=0., lumsig=(2, 14), top=None, front=None, rear=None, fold=None, foldr=None, ao=.45, kap=.62, side_n=.6, wmin=.004, drop=(), bottom=None, topmin=None, color=None, prims=None, wblur=6, topz=None, cap=None):
    """Replace the inflated body by a cleanly rounded one.
    add/sub: outlines (z, y) joined to / cut from the side view; holes: seeds of light backdrop to punch out (or (z, y, lo) with its own threshold);
    W: [(outline or None, half width[, corner radius])] overrides; n: section exponent (2 round, 4 boxy); flat: corner radius in metres for boxed sections.
    top=(v centre, v per metre), front/rear=((u, v) of the middle, u per metre, v per metre, x, y of the middle, depth in from the end)."""
    s = Side(m, 1200, prims); im = m.image('base', 0); M = s.mask.copy(); e = s.e
    for q in add: M |= poly(s, q)
    for q in sub: M &= ~poly(s, q)
    for q in holes: M &= ~pale(s, im, q[:2], *q[2:])
    if open_: k = max(1, int(open_ / e)); el = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1,) * 2); M = cv2.morphologyEx(cv2.morphologyEx(M.astype(np.uint8), cv2.MORPH_CLOSE, el), cv2.MORPH_OPEN, el) > 0
    l, c = ndi.label(M); sz = ndi.sum(M, l, range(1, c + 1)); M = np.isin(l, 1 + np.where(sz > max(sz) * .01)[0]); M = ndi.binary_dilation(ndi.binary_erosion(M, iterations=1)) | M
    a = cv2.GaussianBlur(M.astype(np.float32), (0, 0), soft); hi = a > .5
    d = ndi.distance_transform_edt(hi) - ndi.distance_transform_edt(~hi); d = cv2.GaussianBlur(d.astype(np.float32), (0, 0), 1.2); d = np.where(np.abs(d) < 1.5, (a - .5) * soft * 2.5, d) * e
    # local thickness: the biggest disc that fits over each pixel
    q = 3; dd = d[::q, ::q]; loc = (dd == ndi.maximum_filter(dd, 3)) & (dd > e); yy, xx = np.where(loc); o = np.argsort(dd[yy, xx]); R = np.zeros(dd.shape, np.float32); H0 = np.zeros(dd.shape, np.float32); hs = cv2.GaussianBlur(s.h, (0, 0), 3)[::q, ::q]
    for y, x in zip(yy[o], xx[o]): r = dd[y, x]; w = hs[max(0, y - 3):y + 4, max(0, x - 3):x + 4].max(); cv2.circle(R, (int(x), int(y)), int(r / e / q) + 1, float(r), -1); cv2.circle(H0, (int(x), int(y)), int(r / e / q) + 1, float(min(w, (cap or (1.35 if n <= 2.2 else 2.6)) * r)), -1)
    _, ix = ndi.distance_transform_edt(R <= 0, return_indices=True); R, H0 = R[ix[0], ix[1]], H0[ix[0], ix[1]]
    up = lambda z: cv2.resize(z, (s.nz, s.ny), interpolation=cv2.INTER_LINEAR); ok = (R > 0).astype(np.float32); bl = lambda z, g: cv2.GaussianBlur(z * ok, (0, 0), g) / np.maximum(cv2.GaussianBlur(ok, (0, 0), g), 1e-3)
    R, H0 = up(bl(R, 3)), up(bl(H0, wblur)) * wk; Wm = np.maximum(np.minimum(H0, (cap or (1.35 if n <= 2.2 else 2.6)) * R), wmin); Fl = np.full(Wm.shape, flat or 0., np.float32)
    for w in W:
        k = np.ones(M.shape, bool) if w[0] is None else poly(s, w[0]); v = w[1]
        if callable(v): Z, Y = s.zy(); v = v(Z, Y)[k]
        Wm[k] = v
        if len(w) > 2: Fl[k] = w[2]
    Wm = cv2.GaussianBlur(Wm, (0, 0), 1.6); T = np.where(Fl > 0, d / np.maximum(np.minimum(Fl, np.maximum(R, e)), e), d / np.maximum(R, e)); T = np.clip(T, 0, 1); N = np.where(Fl > 0, 2.2, n); P = (1 - (1 - T) ** N) ** (1 / N)
    H = Wm * P; det = np.zeros_like(H)
    if relief: det += relief * (s.h - cv2.GaussianBlur(s.h, (0, 0), 10)) * (T > .3)
    if lum:
        g = cv2.cvtColor(s.tex(im), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; g = np.where(hi, g, cv2.GaussianBlur(g, (0, 0), 6)); g = cv2.GaussianBlur(g, (0, 0), lumsig[0]) - cv2.GaussianBlur(g, (0, 0), lumsig[1]); det += np.clip(g, -.25, .25) * lum * np.clip(T * 3, 0, 1) * np.minimum(Wm, R)
    H = np.maximum(H + det, 0)
    # contour |x| < H as a smooth field on a coarser grid
    from skimage.measure import marching_cubes
    c = (s.hi[2] - s.lo[2]) / cell; zz = np.arange(s.lo[2] - 3 * c, s.hi[2] + 3 * c, c); y_ = np.arange(s.lo[1] - 3 * c, s.hi[1] + 3 * c, c); xx = np.arange(0, Wm[hi].max() * 1.15 + 3 * c, c); xx = np.r_[-xx[:0:-1], xx]
    mp = lambda F: cv2.remap(F.astype(np.float32), np.tile(s.zp(zz).astype(np.float32), (len(y_), 1)), np.tile(s.yp(y_).astype(np.float32)[:, None], (1, len(zz))), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    sg = cv2.GaussianBlur(np.zeros((1, 1), np.float32), (1, 1), 0); g2 = max(.6, c / e * .35); dl = lambda F: cv2.GaussianBlur(F.astype(np.float32), (0, 0), g2)
    dg, Wg, Rg, Dg, Fg, Ng = mp(dl(d)), mp(dl(Wm)), mp(dl(R)), mp(dl(det)), mp(dl(Fl)), mp(dl(N)); Wg = np.maximum(Wg + Dg, wmin * .5); Rr = np.where(Fg > e, np.minimum(Fg, np.maximum(Rg, c)), np.maximum(Rg, c)); t = np.clip(1 - dg / Rr, 0, None); X = np.abs(xx)[:, None, None] / Wg[None]
    f = (np.clip(X, 0, 4) ** Ng[None] + t[None] ** Ng[None]) ** (1 / Ng[None]) - 1; f = np.where(dg[None] < -2 * c, np.maximum(f, .5), f); f *= np.minimum(Wg, Rr)[None]      # roughly metres
    V, F, _, _ = marching_cubes(np.pad(f, ((1, 1), (0, 0), (0, 0)), constant_values=c).astype(np.float32), 0.0); V = np.c_[np.interp(V[:, 0], np.arange(len(xx) + 2), np.r_[xx[0] - c, xx, xx[-1] + c]), y_[0] + V[:, 1] * c, zz[0] + V[:, 2] * c]
    return s, im, V, F, dict(d=d, H=H, W=Wm, R=R, T=T, c=c, det=det)
def body(m, *, inset=.004, nrm=None, rough=None, metal=None, normals=55, bone='weapon', tris=36000, **k):
    s, im, V, F, D = resection(m, **k); e = s.e; f = s.f; kap = k.get('kap', .62); fold = k.get('fold'); foldr = k.get('foldr'); W, d = D['W'], D['d']
    ds = cv2.GaussianBlur(d, (0, 0), 6); gy, gz = np.gradient(ds); gl = np.maximum(np.hypot(gy, gz), 1e-9); gy, gz = gy / gl, gz / gl; gy, gz = cv2.GaussianBlur(gy, (0, 0), 4), cv2.GaussianBlur(gz, (0, 0), 4)
    at = lambda A, P: ndi.map_coordinates(A.astype(np.float32), [s.yp(P[:, 1]), s.zp(P[:, 2])], order=1, mode='nearest')
    # snap to the exact outline is not needed; drop slivers
    ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); F = F[ar > (D['c'] ** 2) * 1e-5]
    vol = (np.cross(V[F[:, 1]], V[F[:, 2]]) * V[F[:, 0]]).sum(); F = F if vol > 0 else F[:, ::-1]; F = F.astype(np.int64)
    _, w = np.unique(np.round(V / (D['c'] * 1e-3)).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); Vw = np.zeros((w.max() + 1, 3)); Vw[w] = V; F = w[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]; V, F = decimate(Vw, F, tris)
    C = V[F].mean(1); X = np.abs(C[:, 0]) / at(W, C); G = np.c_[at(gy, C), at(gz, C)]; ch = np.zeros(len(F), int)
    if k.get('top'): tz = k.get('topz') or (-9, 9); ch[(C[:, 2] > tz[0]) & (C[:, 2] < tz[1]) & (X < kap) & (G[:, 0] < -.7) & (C[:, 1] > (k.get('topmin') if k.get('topmin') is not None else -9))] = 1
    for n, c, sg in ((k.get('front'), 2, -1), (k.get('rear'), 3, 1)):
        if n: u0, su, sv, x0, y0, dep = n[1], n[2], n[3], n[4], n[5], n[6]; ze = s.hi[2] if c == 2 else s.lo[2]; ch[(np.abs(C[:, 2] - ze) < dep) & (G[:, 1] * sg > .55) & (X < max(kap, .8)) & (np.abs(C[:, 1] - y0) < n[7])] = c
    PP, TT, FF = [], [], []; n0 = 0; H, Wd = im.shape[:2]
    for c in range(4):
        q = ch == c
        if not q.any(): continue
        u, i = np.unique(F[q], return_inverse=True); P = V[u]; z, y = P[:, 2].copy(), P[:, 1].copy(); sh = np.clip(kap * at(W, P) - np.abs(P[:, 0]), 0, 1.6 * at(D['R'], P)); dd = at(d, P); r = np.clip(at(D['R'], P) * .5, 0, inset); sh += np.maximum(0, r - dd); g = np.c_[at(gz, P), at(gy, P)]
        if c == 0: z += g[:, 0] * sh; y += g[:, 1] * sh
        if c == 1: z += g[:, 0] * np.maximum(0, r - dd) * 0
        if fold is not None: z = np.where(z > fold, 2 * fold - z, z)
        if foldr is not None: z = np.where(z < foldr, 2 * foldr - z, z)
        U = f['u'][0] * z + f['u'][1]
        if c == 0: uv = np.c_[U, f['v'][0] * y + f['v'][1]]
        elif c == 1: uv = np.c_[U, k['top'][0] + k['top'][1] * P[:, 0]]
        else: n = k['front'] if c == 2 else k['rear']; uv = np.c_[n[0] + n[2] * (P[:, 0] - n[4]), n[1] - n[3] * (P[:, 1] - n[5])]
        PP.append(P); TT.append(uv); FF.append(i.reshape(-1, 3) + n0); n0 += len(u)
    P, UV, F = np.vstack(PP), np.vstack(TT), np.vstack(FF); p = m.P[0]; N = len(P); cv = np.clip((cv2.GaussianBlur(D['H'], (0, 0), 9) - D['H']) / np.maximum(W, 1e-4), 0, 1); a = 1 - k.get('ao', .45) * np.clip(at(cv, P) * 3, 0, 1) * (np.abs(P[:, 0]) > kap * at(W, P))
    col = np.asarray(k.get('color') or [np.median(p['A']['COLOR_0'][:, 0])] * 3); sk = {a_: x.dtype for a_, x in p['A'].items()}; J = np.zeros((N, 4), np.uint8); J[:, 0] = m.bones.index(bone); w = np.zeros((N, 4)); w[:, 0] = 1
    p['F'] = F.astype(np.int64); p['A'] = dict(POSITION=np.round(P, 5), NORMAL=np.tile([0, 1., 0], (N, 1)), COLOR_0=np.c_[col[None] * a[:, None], np.ones(N)], JOINTS_0=J, WEIGHTS_0=w, TEXCOORD_0=np.clip(UV, 0, 1)); p['T'] = dict(POSITION=(5126, False), NORMAL=(5120, True), COLOR_0=(5121, True), JOINTS_0=(5121, False), WEIGHTS_0=(5121, True), TEXCOORD_0=(5123, True))
    for i in k.get('drop', ()): m.P[i]['F'] = m.P[i]['F'][:0]
    m._lab()
    # one smooth normal per welded point, split only at real creases
    sel = m.sel(prim=0); m.normals(sel, normals)
    if nrm is not None or rough is not None or metal is not None: m.material(0, rough=rough, metal=metal, normal=nrm)
    m.S, m.D = s, D; print(m.id, 'body', len(F), 'triangles'); return s
def droppart(m, fn):
    """Remove small old hardware (parts of the plain-material primitive) by centre."""
    for i, p in enumerate(m.P):
        if i == 0 or not len(p['F']): continue
        for l in np.unique(m.L[i]):
            k = m.L[i] == l; c = p['A']['POSITION'][k]
            if fn((c.min(0) + c.max(0)) / 2, m.bones[m.bone_of(i)[k][0]]): p['F'] = p['F'][~k[p['F']].all(1)]
    m.P = [p for i, p in enumerate(m.P) if i == 0 or len(p['F'])]; m._lab()
def topv(row, half=None, hx=None, per=None): return ((256 + row) / 768, per if per is not None else half / 768 / hx)

def art(px, py, rx, ry, rear=False, size=227.): return ((px + (size if rear else 0)) / size / 2, 2 / 3 + py / size / 3, rx / size / 2, ry / size / 3)      # a round feature measured on the 227 px end views
def addskin(m, V, F, UV, color=None, bone='weapon', normals=35):
    """New geometry on the sheet-textured material."""
    p = m.P[0]; V = np.asarray(V, float); n = len(V); n0 = len(p['A']['POSITION']); J = np.zeros((n, 4), np.uint8); J[:, 0] = m.bones.index(bone); w = np.zeros((n, 4)); w[:, 0] = 1; c = np.asarray(color if color is not None else [np.median(p['A']['COLOR_0'][:, 0])] * 3, float)
    new = dict(POSITION=V, NORMAL=np.tile([0, 1., 0], (n, 1)), COLOR_0=np.c_[np.tile(c, (n, 1)), np.ones(n)], JOINTS_0=J, WEIGHTS_0=w, TEXCOORD_0=np.clip(UV, 0, 1)); p['A'] = {a: np.vstack([x, new[a]]) for a, x in p['A'].items()}; p['F'] = np.vstack([p['F'], np.asarray(F, np.int64) + n0]); m._lab(); s = [np.zeros(len(q['A']['POSITION']), bool) for q in m.P]; s[0][n0:] = True; m.normals(s, normals)
def drum(m, y, prof, face=None, face_r=None, band=(0, .1), segs=64, x=0., bone='weapon', color=None, split=None, sign=1, yband=None):
    """Turned part along z: prof rows (z, radius, where) with where 'side' (flank art taken from the z band, unrolled) or 'face' (end-view art). Closed at the ends."""
    f = m.S.f; th = np.linspace(0, 2 * np.pi, segs + 1); tri = lambda t: np.arcsin(np.sin(t)) / (np.pi / 2); V, UV, F = [], [], []; L = 0.; zs = [q[0] for q in prof]; fr = face_r or max(q[1] for q in prof); n0 = 0; yb, rb = yband or (y, None)
    for (z0, r0, w0), (z1, r1, w1) in zip(prof[:-1], prof[1:]):
        l = np.hypot(z1 - z0, r1 - r0); rows = []
        for z, r, s_ in ((z0, r0, L), (z1, r1, L + l)):
            P = np.c_[x + r * np.cos(th), y + r * np.sin(th), np.full(len(th), z)]; V.append(P)
            if w1 == 'face': UV.append(np.c_[face[0] + face[2] * (P[:, 0] - x) / fr, face[1] - face[3] * (P[:, 1] - y) / fr])
            else: a = s_ % (2 * (band[1] - band[0])); a = min(a, 2 * (band[1] - band[0]) - a) + band[0]; UV.append(np.c_[np.full(len(th), f['u'][0] * a + f['u'][1]), f['v'][0] * (yb + (rb or max(r0, r1)) * .92 * tri(th)) + f['v'][1]])
        L += l if w1 != 'face' else 0; i = np.arange(segs); a, b = n0 + i, n0 + i + segs + 1; F += [np.stack([a, a + 1, b + 1], 1), np.stack([a, b + 1, b], 1)]; n0 += 2 * (segs + 1)
    V, F = np.vstack(V), np.vstack(F); 
    if sign < 0: F = F[:, ::-1]
    addskin(m, V, F, np.vstack(UV), color, bone)
DARK = (.012, .012, .014)
def bore(m, y, z, r, depth, x=0., color=DARK, bone='weapon', rim=None):
    """A dark recess: cup open towards +z with its floor inside."""
    m.lathe([x, y, z - depth], [x, y, z], [(0, r * .9), (1, r)], segs=40, bone=bone, color=color, rough=.8, metal=.2)
_SRC = r'''
#include <vector>
#include <queue>
#include <cmath>
#include <algorithm>
#include <cstring>
using namespace std; typedef double D; struct Q{D a[10];Q(){memset(a,0,sizeof a);}void add(const Q&q){for(int i=0;i<10;i++)a[i]+=q.a[i];}
D ev(const D*p)const{D x=p[0],y=p[1],z=p[2];return a[0]*x*x+2*a[1]*x*y+2*a[2]*x*z+2*a[3]*x+a[4]*y*y+2*a[5]*y*z+2*a[6]*y+a[7]*z*z+2*a[8]*z+a[9];}};
struct E{D c;int u,v,su,sv;D p[3];bool operator<(const E&o)const{return c>o.c;}};
static void cr(const D*a,const D*b,const D*c,D*n){D e[3],f[3];for(int i=0;i<3;i++){e[i]=b[i]-a[i];f[i]=c[i]-a[i];}n[0]=e[1]*f[2]-e[2]*f[1];n[1]=e[2]*f[0]-e[0]*f[2];n[2]=e[0]*f[1]-e[1]*f[0];}
extern "C" int decim(D*V,int nv,int*F,int nf,int target){vector<Q> q(nv);vector<vector<int>> vf(nv);vector<int> st(nv,0);vector<char> dead(nf,0);
for(int f=0;f<nf;f++){int*t=F+3*f;D n[3];cr(V+3*t[0],V+3*t[1],V+3*t[2],n);D l=sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2]);if(l<1e-30)l=1e-30;D w=l;for(int i=0;i<3;i++)n[i]/=l;D d=-(n[0]*V[3*t[0]]+n[1]*V[3*t[0]+1]+n[2]*V[3*t[0]+2]);Q k;D m[4]={n[0],n[1],n[2],d};int c=0;for(int i=0;i<4;i++)for(int j=i;j<4;j++)k.a[c++]=w*m[i]*m[j];for(int i=0;i<3;i++){q[t[i]].add(k);vf[t[i]].push_back(f);}}
priority_queue<E> H;auto push=[&](int u,int v){Q k=q[u];k.add(q[v]);E e;e.u=u;e.v=v;e.su=st[u];e.sv=st[v];D A[3][3]={{k.a[0],k.a[1],k.a[2]},{k.a[1],k.a[4],k.a[5]},{k.a[2],k.a[5],k.a[7]}},b[3]={-k.a[3],-k.a[6],-k.a[8]};D L=0;D mid[3];for(int i=0;i<3;i++){D x=V[3*u+i]-V[3*v+i];L+=x*x;mid[i]=(V[3*u+i]+V[3*v+i])/2;}
D tr=A[0][0]+A[1][1]+A[2][2];D r=tr*1e-3+1e-30;for(int i=0;i<3;i++){A[i][i]+=r;b[i]+=r*mid[i];}
D det=A[0][0]*(A[1][1]*A[2][2]-A[1][2]*A[2][1])-A[0][1]*(A[1][0]*A[2][2]-A[1][2]*A[2][0])+A[0][2]*(A[1][0]*A[2][1]-A[1][1]*A[2][0]);
D p[3];p[0]=(b[0]*(A[1][1]*A[2][2]-A[1][2]*A[2][1])-A[0][1]*(b[1]*A[2][2]-A[1][2]*b[2])+A[0][2]*(b[1]*A[2][1]-A[1][1]*b[2]))/det;p[1]=(A[0][0]*(b[1]*A[2][2]-A[1][2]*b[2])-b[0]*(A[1][0]*A[2][2]-A[1][2]*A[2][0])+A[0][2]*(A[1][0]*b[2]-b[1]*A[2][0]))/det;p[2]=(A[0][0]*(A[1][1]*b[2]-b[1]*A[2][1])-A[0][1]*(A[1][0]*b[2]-b[1]*A[2][0])+b[0]*(A[1][0]*A[2][1]-A[1][1]*A[2][0]))/det;
D dm=0;for(int i=0;i<3;i++)dm+=(p[i]-mid[i])*(p[i]-mid[i]);if(!(dm<L*1.0))for(int i=0;i<3;i++)p[i]=mid[i];for(int i=0;i<3;i++)e.p[i]=p[i];e.c=max(0.,k.ev(p))+tr*L*2e-5;H.push(e);};
for(int f=0;f<nf;f++)for(int i=0;i<3;i++){int u=F[3*f+i],v=F[3*f+(i+1)%3];if(u<v)push(u,v);}
int n=nf;vector<int> nb,nb2;while(n>target&&!H.empty()){E e=H.top();H.pop();int u=e.u,v=e.v;if(st[u]!=e.su||st[v]!=e.sv||st[u]<0||st[v]<0)continue;
nb.clear();nb2.clear();for(int f:vf[u])if(!dead[f])for(int i=0;i<3;i++)if(F[3*f+i]!=u)nb.push_back(F[3*f+i]);for(int f:vf[v])if(!dead[f])for(int i=0;i<3;i++)if(F[3*f+i]!=v)nb2.push_back(F[3*f+i]);sort(nb.begin(),nb.end());nb.erase(unique(nb.begin(),nb.end()),nb.end());sort(nb2.begin(),nb2.end());nb2.erase(unique(nb2.begin(),nb2.end()),nb2.end());int cm=0;for(int x:nb)if(binary_search(nb2.begin(),nb2.end(),x))cm++;if(cm!=2)continue;
bool bad=false;for(int s=0;s<2&&!bad;s++){int a=s?v:u,o=s?u:v;for(int f:vf[a]){if(dead[f])continue;int*t=F+3*f;if(t[0]==o||t[1]==o||t[2]==o)continue;D n0[3],n1[3];const D*p[3];cr(V+3*t[0],V+3*t[1],V+3*t[2],n0);for(int i=0;i<3;i++)p[i]=t[i]==a?e.p:V+3*t[i];cr(p[0],p[1],p[2],n1);D d=n0[0]*n1[0]+n0[1]*n1[1]+n0[2]*n1[2],l0=sqrt(n0[0]*n0[0]+n0[1]*n0[1]+n0[2]*n0[2]),l1=sqrt(n1[0]*n1[0]+n1[1]*n1[1]+n1[2]*n1[2]);if(d<.4*l0*l1||l1<1e-16){bad=true;break;}}}
if(bad)continue;for(int i=0;i<3;i++)V[3*u+i]=e.p[i];q[u].add(q[v]);for(int f:vf[v]){if(dead[f])continue;int*t=F+3*f;if(t[0]==u||t[1]==u||t[2]==u){dead[f]=1;n--;}else{for(int i=0;i<3;i++)if(t[i]==v)t[i]=u;vf[u].push_back(f);}}
vf[u].erase(remove_if(vf[u].begin(),vf[u].end(),[&](int f){return dead[f];}),vf[u].end());vf[v].clear();st[v]=-1;st[u]++;for(int x:nb)if(x!=v&&st[x]>=0)push(u,x);for(int x:nb2)if(x!=u&&st[x]>=0&&!binary_search(nb.begin(),nb.end(),x))push(u,x);}
int k=0;for(int f=0;f<nf;f++)if(!dead[f]){for(int i=0;i<3;i++)F[3*k+i]=F[3*f+i];k++;}return k;}
'''
def decimate(V, F, target):
    """Quadric edge collapse (compiled on first use)."""
    import ctypes, hashlib, tempfile
    so = os.path.join(tempfile.gettempdir(), 'propsb_%s.so' % hashlib.md5(_SRC.encode()).hexdigest()[:10])
    if not os.path.exists(so): c = so[:-3] + '.cpp'; open(c, 'w').write(_SRC); subprocess.check_call(['g++', '-O2', '-shared', '-fPIC', '-o', so, c])
    V = np.ascontiguousarray(V, np.float64).copy(); F = np.ascontiguousarray(F, np.int32).copy(); n = ctypes.CDLL(so).decim(V.ctypes.data_as(ctypes.c_void_p), len(V), F.ctypes.data_as(ctypes.c_void_p), len(F), int(target)); F = F[:n]; u, i = np.unique(F, return_inverse=True); return V[u], i.reshape(-1, 3)

def endv(a, hx, y0, hy, dep): return (a[0], a[1], a[2] / hx, a[3] / hy, 0., y0, dep, hy * 1.25)      # an end view: art() feature <-> half width, middle height, half height in metres, depth from the end
STEEL = dict(color=(.045, .047, .05), rough=.38, metal=.85)
def only_flash(m): droppart(m, lambda c, b: b != 'flash')
def trigger(m, pts, r=.0016, hx=.0028, **kw):
    """Curved blade: pts (z, y) from the root down."""
    kw = {**STEEL, **kw}; P = np.array(pts, float); t = np.linspace(0, len(P) - 1, 12); P = np.c_[np.interp(t, np.arange(len(P)), P[:, 0]), np.interp(t, np.arange(len(P)), P[:, 1])]; P[1:-1] = (P[:-2] + P[1:-1] * 2 + P[2:]) / 4
    for x in (-min(hx * .5, r * .8), min(hx * .5, r * .8)): m.tube([[x, y, z] for z, y in P], np.linspace(r * 1.25, r * .8, 12), segs=8, bone='weapon', **kw)
def barrel(m, y, z0, z1, r, bore=.62, depth=None, rim=None, **kw):
    """Round barrel end with a stepped crown and a real dark bore."""
    kw = {**STEEL, **kw}; L = z1 - z0; d = depth or min(L * .8, r * 3); q = lambda z: (z - z0) / L; m.lathe([0, y, z0], [0, y, z1], [(0, r), (q(z1 - r * .16), r), (1, r * .86), (1 - 1e-4, r * (bore + .1)), (q(z1 - r * .12), r * bore), (q(z1 - d), r * bore * .95)], segs=36, bone='weapon', **kw); m.cyl([0, y, z1 - d - r * .1], [0, y, z1 - d + r * .05], r * bore, bev=0, bone='weapon', color=DARK, rough=.9, metal=0)
def sights(m, zr, zf, hx=.005, h=.005, top=None, **kw):
    """Notched rear sight and a front blade seated on the body."""
    kw = {**STEEL, **kw}
    for z, f_ in ((zr, 0), (zf, 1)):
        if z is None: continue
        p = m.ray([0, 9, z], [0, -1, 0]); y = p[1] if top is None else top
        if f_: m.box([0, y + h * .35, z], [hx * .5, h * 1.1, h * 2.2], bev=h * .15, bone='weapon', **kw); m.box([0, y + h * .55, z - h * 1.12], [hx * .22, h * .4, h * .1], bone='weapon', color=(.7, .7, .6), glow=(.5, .55, .45), rough=.5, metal=0)
        else: m.box([0, y - h * .05, z], [hx * 2.1, h * .7, h * 2.4], bev=h * .15, bone='weapon', **kw); m.box([hx * .68, y + h * .5, z], [hx * .7, h * .8, h * 1.6], bev=h * .12, mirror=True, bone='weapon', **kw)
def screw(m, y, z, r, s=None, **kw):
    """Domed slotted pin on both flanks."""
    kw = {**STEEL, **kw}; p = m.ray([1, y, z], [-1, 0, 0])
    if p is not None: x = p[0]; m.lathe([x - r * .5, y, z], [x + r * .35, y, z], [(0, r), (.7, r), (1, r * .72)], segs=16, mirror=True, bone='weapon', **kw); m.box([x + r * .33, y, z], [r * .14, r * 1.2, r * .26], bev=0, mirror=True, bone='weapon', color=DARK, rough=.9, metal=0)
def spikes(m, y, z, r, n, L, w, out=.35, jitter=.3, seed=1, a0=0., a1=360., **kw):
    """Ring of tapered spikes (teeth, icicles) pointing +z and outwards."""
    g = np.random.RandomState(seed)
    for i in range(n): a = np.radians(a0 + (a1 - a0) * i / n + g.uniform(-3, 3)); l = L * (1 + jitter * g.uniform(-1, 1)); b = np.array([r * np.cos(a), y + r * np.sin(a), z]); m.lathe(b - [0, 0, l * .15], b + [out * l * np.cos(a), out * l * np.sin(a), l], [(0, w), (.35, w * .8), (.75, w * .35), (1, w * .04)], segs=8, bone='weapon', **kw)
def teeth(m, gap, n, L, w, reach=.12, xmax=.12, inset=.012, lower=True, lean=.0, **kw):
    """Rows of fangs seated along both jaws. gap: (z, y) points down the middle of the open mouth."""
    G = np.array(gap, float); kw = {**dict(color=(.62, .54, .40), rough=.3, metal=0), **kw}; g = np.random.RandomState(7); body_ = m.sel(prim=0); c = 0
    for i in range(n):
        q = i / max(n - 1, 1) * (len(G) - 1); z, y = [np.interp(q, np.arange(len(G)), G[:, k]) for k in (0, 1)]
        for up in ((1, -1) if lower else (1,)):
            hit = None
            for x in np.arange(xmax, .004, -.004):
                p = m.ray([x, y, z], [0, up, 0], body_)
                if p is not None and abs(p[1] - y) < reach: hit = (x, p); break
            if hit is None: continue
            x = max(hit[0] - inset, hit[0] * .5); p = m.ray([x, y, z], [0, up, 0], body_)
            if p is None or abs(p[1] - y) > reach: continue
            l = min(L * g.uniform(.75, 1.25), abs(p[1] - y) * 1.5 + L * .3); a = p + [0, up * l * .25, 0]; b = p - np.array([x * .15, up * l, -lean * l]); m.tube([a, (a * 2 + b) / 3, (a + b * 2) / 3 + [0, 0, l * .06], b], [w, w * .95, w * .6, w * .06], segs=8, mirror=x > .006, bone='weapon', **kw); c += 1
    print('teeth', c)
def veins(m, k=3., r=9, floor=0):
    """Keep only the thin bright lines of an over-filled glow map."""
    e = m.image('emis', 0).astype(np.float32); g = e.max(2); t = np.clip((g - cv2.GaussianBlur(g, (0, 0), r)) * k / 255, 0, 1) * (g > 90); m.set_image('emis', e * t[..., None] + floor, 0)

def flash_at(m, y, z, s=1.):
    """Park the hidden flash inside the body on the barrel line (the Fire clip slides it out to the muzzle)."""
    f = m.sel(bone='flash'); m.scale(f, s); lo, hi = m.bounds(f); m.move(f, [0, y - (lo[1] + hi[1]) / 2, z - (lo[2] + hi[2]) / 2])
_park = flash_at
def flash_at(m, y, z, s=1., my=None):
    """As above, and the Fire clip is re-aimed so the flash still ends where it did (or on height my) in front of the muzzle."""
    c0 = np.mean(m.bounds(m.sel(bone='flash')), 0); _park(m, y, z, s); d = c0 - np.mean(m.bounds(m.sel(bone='flash')), 0); st = {}
    def fn(t, v):
        w = np.clip((v[:, 2] - v[0, 2]) / max(np.ptp(v[:, 2]), 1e-9), 0, 1)[:, None]; pk = v[v[:, 2].argmax()] - v[0]; e = d.copy()
        if my is not None: e[1] = my - (c0[1] - d[1] + pk[1])
        return v + w * e
    m.clip('Fire', 'flash', fn, 'translation')
