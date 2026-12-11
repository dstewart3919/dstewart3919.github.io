"""Walker, rebuilt against its reference pictures.
The Image to Statue impressions of the front and back pictures are the reference: their depth gives the cut-out, and the
cut-out is measured limb by limb (arm thickness per column, torso / head / leg width per row). Those measurements drive
hand-set lofts (torso, head, two arms with hands, two legs with boots), so the model has the figure's real proportions.
The pictures are then projected on (front picture on front-facing surfaces, back picture on the rest) and the projected
atlas goes through the Parallax Texture Generator for normal, height, occlusion and roughness maps (parallax-mapped).
  python3 build_walker2.py --atlas-only ; run_parallax_tool.py pmat photo=walker_atlas.png ; python3 build_walker2.py"""
import sys, io, glob, numpy as np, cv2
from PIL import Image
import build_trooper as T
from build_walker import clips
ST = '/home/claude/statue/'; HEIGHT = 1.86
def analyse(v):
    D = cv2.imread(ST + 'out_walker_%s/maps/height16.png' % v, cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535
    _, m = cv2.threshold((D * 255).astype(np.uint8), 0, 1, cv2.THRESH_BINARY + cv2.THRESH_OTSU); n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8); m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    # near the floor the depth cut-out takes in the backdrop: there, keep only pixels darker than the studio floor
    im = cv2.cvtColor(cv2.resize(cv2.imread(ST + 'walker_%s.jpg' % v), (m.shape[1], m.shape[0]), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    ys, xs = np.where(m); yb = int(ys.min() + 0.8 * (ys.max() - ys.min())); low = np.zeros_like(m); low[yb:] = 1
    m = (m & ~(low & (im > 150))).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8); m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); ys, xs = np.where(m); y0, y1 = ys.min(), ys.max(); Hh = y1 - y0
    cx = float(np.median(xs[ys < y0 + 0.08 * Hh])); return dict(D=D, m=m, y0=y0, y1=y1, H=Hh, cx=cx, s=HEIGHT / Hh)
F = analyse('front'); Bk = analyse('back'); m = F['m']; y0, y1, Hh, cx, s = F['y0'], F['y1'], F['H'], F['cx'], F['s']
def run_at(line, c):
    """extent of the mask run containing (or nearest to) index c along a row/column"""
    idx = np.where(line)[0]
    if not len(idx): return None
    seg = np.split(idx, np.where(np.diff(idx) > 2)[0] + 1); k = np.argmin([0 if a[0] <= c <= a[-1] else min(abs(a[0] - c), abs(a[-1] - c)) for a in seg]); return seg[k][0], seg[k][-1]
row = lambda f: int(y0 + f * Hh)
a, b = run_at(m[row(0.40)], cx); ht = (b - a) / 2.0; tcx = (a + b) / 2.0                         # torso half-width below the armpits
wid = np.array([(lambda r: (r[1] - r[0]) if r else 999)(run_at(m[y], cx)) for y in range(row(0.08), row(0.24))]); neck = row(0.08) + int(np.argmin(wid))
crotch = next(y for y in range(row(0.45), row(0.7)) if not m[y, int(round(tcx))])
print('scale %.4f m/px, torso half-width %.2f m, neck at %.2f m, crotch at %.2f m' % (s, ht * s, (y1 - neck) * s, (y1 - crotch) * s), file=sys.stderr)
W = lambda px, py: np.array([(px - cx) * s, (y1 - py) * s, 0.0])                                 # image -> world (front view: +X is the figure's left)
sm = lambda a_, k=5: cv2.GaussianBlur(np.asarray(a_, np.float32)[None], (0, 0), k)[0]

# ---- measured stations
def column_stations(sgn):
    tip = (np.where(m[row(0.15):row(0.5)].any(0))[0].max() if sgn > 0 else np.where(m[row(0.15):row(0.5)].any(0))[0].min())
    xs_ = np.arange(int(tcx + sgn * ht * 1.3), int(tip), sgn * 2); cy = []; r = []
    for x in xs_:
        col = m[row(0.12):row(0.5), x]; idx = np.where(col)[0]; seg = np.split(idx, np.where(np.diff(idx) > 2)[0] + 1); g = max(seg, key=len); cy.append(row(0.12) + (g[0] + g[-1]) / 2); r.append((g[-1] - g[0]) / 2 + 0.5)
    cy = sm(cy, 3); r = sm(r, 2); k = np.polyfit(xs_[:40], cy[:40], 1)                              # arm line, extended into the shoulder
    xin = np.arange(int(tcx + sgn * ht * 0.72), xs_[0], sgn * 2)
    xs2 = np.concatenate([xin, xs_]); cy2 = np.concatenate([np.polyval(k, xin), cy]); r2 = np.concatenate([np.full(len(xin), r[:6].mean() * 1.05), r])
    return xs2.astype(float), cy2, r2, float(tip)
def row_stations(ya, yb, c_guess, clip=None):
    ys_ = np.arange(ya, yb + 1, 2); cc = []; hw = []
    for y in ys_:
        g = run_at(m[y], c_guess);
        if g is None: g = (c_guess - 2, c_guess + 2)
        a_, b_ = g
        if clip is not None: a_, b_ = max(a_, clip[0]), min(b_, clip[1])
        cc.append((a_ + b_) / 2); hw.append(max((b_ - a_) / 2 + 0.5, 1.0))
    return ys_.astype(float), sm(cc, 2), sm(hw, 2)

MESH = []      # dict(V, T, bones chain)
def ring_loft(C_, ra, rb, ax_a, ax_b, n=30, expo=2.2, caps=(True, True)):
    th = np.arange(n) * 2 * np.pi / n; spw = lambda c: np.sign(c) * np.abs(c) ** (2.0 / expo); ca_, sb_ = spw(np.cos(th)), spw(np.sin(th))
    V = (C_[:, None, :] + ra[:, None, None] * ca_[None, :, None] * np.asarray(ax_a, float) + rb[:, None, None] * sb_[None, :, None] * np.asarray(ax_b, float)).reshape(-1, 3); ns = len(C_); Tt = []
    for i in range(ns - 1):
        for j in range(n):
            p = i * n + j; q = i * n + (j + 1) % n; Tt += [[p, p + n, q], [q, p + n, q + n]]
    for end, on in ((0, caps[0]), (ns - 1, caps[1])):
        if on: c = len(V); V = np.vstack([V, C_[end]]); Tt += [[c, end * n + j, end * n + (j + 1) % n] for j in range(n)]
    Tt = np.array(Tt); Vc = V - V.mean(0)
    if (Vc[Tt[:, 0]] * np.cross(Vc[Tt[:, 1]], Vc[Tt[:, 2]])).sum() < 0: Tt = Tt[:, ::-1]          # signed volume: make the closed shell face outward
    return V, Tt
# torso + neck (rows), depth follows the impression a little: fuller chest and belly where the relief is nearer
ys_, cc, hw = row_stations(neck, crotch + 6, tcx, clip=(tcx - ht * 1.1, tcx + ht * 1.1))
dep = np.array([np.median(F['D'][int(y), int(tcx - ht * 0.5):int(tcx + ht * 0.5)]) for y in ys_]); dep = sm((dep - dep.mean()) / (dep.std() + 1e-6), 6)
Ct = np.array([W(c, y) for c, y in zip(cc, ys_)]); rz = np.maximum(hw * s * 0.60, 0.055) * (1 + 0.07 * np.clip(dep, -1.5, 1.5)); rz[:8] = np.linspace(0.052, rz[8], 8)
MESH.append((*ring_loft(Ct, hw * s, rz, (1, 0, 0), (0, 0, 1), expo=2.5), 'torso'))
ysh, cch, hwh = row_stations(y0, neck + 2, cx)
Ch = np.array([W(c, y) for c, y in zip(cch, ysh)]); Ch[:, 2] += 0.012
rzh = hwh * s * 1.2; rzh[:6] *= np.linspace(0.55, 1.0, 6); MESH.append((*ring_loft(Ch, hwh * s, rzh, (1, 0, 0), (0, 0, 1), expo=2.1), 'head'))
ARM = {}
for sgn, S_ in ((1, 'L'), (-1, 'R')):
    xs2, cy2, r2, tip = column_stations(sgn); L = abs(tip - xs2[0]); frac = np.abs(xs2 - xs2[0]) / L
    Ca = np.array([W(x, y) for x, y in zip(xs2, cy2)]); rzz = r2 * s * np.where(frac > 0.8, 0.42, 0.95); rzz = sm(rzz, 2)
    MESH.append((*ring_loft(Ca, r2 * s, rzz, (0, 1, 0), (0, 0, 1), n=24, expo=2.1), 'arm' + S_)); ARM[S_] = (Ca, frac)
    lx = tcx + sgn * ht * 0.52; ysl, ccl, hwl = row_stations(crotch - int(0.05 * Hh), y1, lx, clip=((tcx, tcx + ht * 1.45) if sgn > 0 else (tcx - ht * 1.45, tcx)))
    Cl = np.array([W(c, y) for c, y in zip(ccl, ysl)]); fl = (ysl - ysl[0]) / (ysl[-1] - ysl[0]); boot = np.clip((fl - 0.9) / 0.05, 0, 1)
    rzl = hwl * s * (1.0 + 0.85 * boot); Cl[:, 2] += 0.06 * boot
    MESH.append((*ring_loft(Cl, hwl * s, rzl, (1, 0, 0), (0, 0, 1), n=24, expo=2.3), 'leg' + S_))

# ---- skeleton from the same measurements
CaL, frL = ARM['L']; pick = lambda f: CaL[np.argmin(np.abs(frL - f))]
armdeg = float(np.degrees(np.arctan2(CaL[0][1] - CaL[-1][1], CaL[-1][0] - CaL[0][0])))
yc = (y1 - crotch) * s; yn = (y1 - neck) * s; legx = ht * 0.52 * s
OV = {'hips': (0, yc + 0.08, 0), 'spine1': (0, yc + 0.08 + (yn - yc) * 0.22, 0), 'spine2': (0, yc + 0.08 + (yn - yc) * 0.45, 0), 'spine3': (0, yc + 0.08 + (yn - yc) * 0.68, 0), 'neck': (0, yn - 0.01, 0), 'head': (0, yn + 0.07, 0.01),
      'upperarm.L': tuple(pick(0.12)), 'forearm.L': tuple(pick(0.47)), 'hand.L': tuple(pick(0.80)), 'thigh.L': (legx, yc + 0.03, 0), 'shin.L': (legx, yc * 0.52, 0.005), 'foot.L': (legx, 0.10, -0.01), 'toe.L': (legx, 0.03, 0.12)}
T.setup(armdeg, override=OV)
def weights(V, kind):
    P_ = lambda n: T.HEAD[T.IDX[n]]; n = len(V); Jv = np.zeros((n, 2), int); Wv = np.zeros((n, 2)); Wv[:, 0] = 1
    if kind == 'head':
        hy = P_('head')[1]; k = np.clip((hy + 0.03 - V[:, 1]) / 0.06, 0, 1); Jv[:, 0] = T.IDX['head']; Jv[:, 1] = T.IDX['neck']; Wv[:, 1] = k; Wv[:, 0] = 1 - k; return Jv, Wv
    if kind == 'torso': chain = ['hips', 'spine1', 'spine2', 'spine3', 'neck']; coord = V[:, 1]; cj = [P_(b)[1] for b in chain]
    elif kind.startswith('arm'): S_ = kind[-1]; chain = ['spine3'] + [b + S_ for b in ('upperarm.', 'forearm.', 'hand.')]; sg = 1 if S_ == 'L' else -1; coord = V[:, 0] * sg; cj = [-1.0] + [P_(b)[0] * sg for b in chain[1:]]
    else: S_ = kind[-1]; chain = ['hips'] + [b + S_ for b in ('thigh.', 'shin.', 'foot.')]; coord = -V[:, 1]; cj = [-9.0] + [-P_(b)[1] for b in chain[1:]]
    cj = np.array(cj); seg = np.clip(np.searchsorted(cj, coord) - 1, 0, len(chain) - 1); bl = 0.06 if kind != 'torso' else 0.05
    Jv[:, 0] = [T.IDX[chain[i]] for i in seg]; Jv[:, 1] = Jv[:, 0]
    for i in range(1, len(chain)):                       # blend across each joint
        d = coord - cj[i]; near = np.abs(d) < bl; w_child = 0.5 + 0.5 * d[near] / bl
        Jv[near, 0] = T.IDX[chain[i]]; Jv[near, 1] = T.IDX[chain[i - 1]]; Wv[near, 0] = w_child; Wv[near, 1] = 1 - w_child
    return Jv, Wv

# ---- projection atlas: front picture | back picture
def photo(v, A_):
    im = cv2.imread(ST + 'walker_%s.jpg' % v); k = im.shape[1] / A_['m'].shape[1]; mm = cv2.erode(cv2.resize(A_['m'], (im.shape[1], im.shape[0]), interpolation=cv2.INTER_NEAREST), np.ones((5, 5), np.uint8))
    _, lab = cv2.distanceTransformWithLabels((1 - mm).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys__, xs__ = np.where(mm > 0); lut = np.zeros((lab.max() + 1, 2), int); lut[lab[ys__, xs__]] = np.stack([ys__, xs__], 1); src = lut[lab]
    return im[src[..., 0], src[..., 1]], k
imf, kf = photo('front', F); imb, kb = photo('back', Bk); atlas = np.hstack([imf, imb]); AWd, AHt = atlas.shape[1], atlas.shape[0]; cv2.imwrite('/home/claude/trooper/walker_atlas.png', atlas)
if '--atlas-only' in sys.argv: sys.exit(0)
def uv_of(V, back):
    A_ = Bk if back else F; px = (A_['cx'] + (-1 if back else 1) * V[:, 0] / A_['s']) * (kb if back else kf); py = (A_['y1'] - V[:, 1] / A_['s']) * (kb if back else kf)
    return np.stack([(px + (imf.shape[1] if back else 0)) / AWd, py / AHt], 1)
def build():
    T.PARTS.clear(); T.SOFT.clear()
    for V, Tt, kind in MESH:
        fn = np.cross(V[Tt[:, 1]] - V[Tt[:, 0]], V[Tt[:, 2]] - V[Tt[:, 0]]); back = fn[:, 2] < 0; n = len(V); Jv, Wv = weights(V, kind)
        T2 = np.where(back[:, None], Tt + n, Tt)
        T.SOFT.append(dict(V=np.vstack([V, V]), T=T2, C=np.ones((2 * n, 3)), J=np.vstack([Jv, Jv]), W=np.vstack([Wv, Wv]), UV=np.vstack([uv_of(V, False), uv_of(V, True)]), mat='photo'))
    return T.PARTS, T.SOFT
def webp(bgr, q):
    b = io.BytesIO(); Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)).save(b, 'WEBP', quality=q, method=6); return b.getvalue()
pm = lambda k: cv2.resize(cv2.imread(glob.glob('/home/claude/trooper/pmat/*_' + k + '.png')[0], cv2.IMREAD_UNCHANGED), (AWd, AHt), interpolation=cv2.INTER_AREA); g1 = lambda a_: a_ if a_.ndim == 2 else a_[..., 0]
hgt = pm('height16').astype(np.float32); hgt = g1(hgt) / (65535 if hgt.max() > 255 else 255)
T.PHOTO.update(images=[webp(atlas, 90), webp(pm('normal_gl')[..., :3], 92), webp(np.dstack([np.zeros((AHt, AWd), np.uint8), np.maximum(g1(pm('roughness')), 150), g1(pm('ao'))]), 86), webp(cv2.cvtColor((hgt * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR), 90)],
               depth=[0.006 / (AWd / kf * s), 0.006 / (AHt / kf * s)], normal=0.3)
if __name__ == '__main__':
    T.export(build, 'walker', 'walker-builder', custom_clips=clips, about_node='Walker')
