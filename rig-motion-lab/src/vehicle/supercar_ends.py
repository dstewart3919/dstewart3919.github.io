"""Silver supercar: a new rear bumper with tail lamps behind red glass, new headlamps behind clear glass, framed fender vents, no wiper.
     python3 src/vehicle/supercar_ends.py [--out dir]        then node src/reduce/finish.mjs supercar.js
Works on the car as src/wheels/fit.py leaves it (BASE), so it can be run again. The tail was three flat boxes with loose light lines
since the first build; now it is one curved skin: ducktail, lamp band, painted bumper with corner outlets, carbon valance, outlet pods
and a finned diffuser. A point on that skin is (t, y, out): t 0..1 round the car's tail from left to right, y height, out metres off the skin."""
import sys, os; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H_, '..', 'review'), os.path.join(H_, '..')]
from sculpt import *
from animate import Anim
import build_supercar as S
BASE_ = '6426199'; Z0 = S.Z0
m = Anim('supercar', base=BASE_); MI = lambda n: next(i for i, q in enumerate(m.J['materials']) if q['name'] == n)
PAINT = dict(mat=MI('Silver and lime paint'), color=(.357, .384, .416)); CARB = dict(mat=MI('Carbon fibre'), color=(.0157, .0157, .0196)); BLACK = dict(color=(.006, .006, .007), rough=.55, metal=.1); GLOSS = dict(color=(.010, .010, .012), rough=.16, metal=.3); CHROME = dict(color=(.30, .31, .33), rough=.2, metal=.8)
for d in (PAINT, CARB, BLACK, GLOSS, CHROME): d.update(bone='body', wear=0)
LIME = dict(mat=m.lightmat((.45, 1, .06), .9), color=(1, 1, 1), wear=0, bone='body'); RED = dict(mat=m.lightmat((1, .05, .02), 1.2), color=(1, 1, 1), wear=0, bone='body'); DIM = dict(mat=m.lightmat((1, .05, .02), .03), color=(1, 1, 1), wear=0, bone='body')
WHITE = dict(mat=m.lightmat((.80, .92, 1), 2.6), color=(1, 1, 1), wear=0, bone='body')
RGLASS = dict(mat=m.glassmat('glass.window', name='Tail lamp glass', tint=(.62, .02, .012), alpha=.10, coat=(.05, .01, .01), rough=.02), color=(1, 1, 1), wear=0, bone='body'); CGLASS = dict(mat=m.glassmat('car.headlight', name='Headlamp glass', tint=(.88, .93, .96), alpha=.05, coat=(.02, .05, .10), rough=.02), color=(1, 1, 1), wear=0, bone='body')
ss = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
smooth = lambda ax, z: S.top(np.abs(ax), Z0 - z) + S.carve(np.abs(ax), Z0 - z)[0]              # the hull's upper skin without its carved wells
def drop(test, prims=None):
    """delete body triangles by their corner points (n x 3 x 3 -> bool)"""
    n = 0; b = [i for i, q in enumerate(m.bones) if q in ('body', 'wiper', 'wiper2')]
    for p in m.P:
        if prims and m.J['materials'][p['mat']]['name'] not in prims: continue
        F = p['F']; j = p['A']['JOINTS_0'][np.arange(len(p['A']['JOINTS_0'])), p['A']['WEIGHTS_0'].argmax(1)]; k = np.isin(j[F[:, 0]], b) & test(p['A']['POSITION'][F]); p['F'] = F[~k]; n += k.sum()
    m._lab(); return n
grid = lambda a, b: np.array([[i * b + j, i * b + j + 1, (i + 1) * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j] for i in range(a - 1) for j in range(b - 1)]).reshape(-1, 3)
def sheet(G, face, **k):
    """grid of points (rows x columns x 3); face: a direction its front must look to (vector, or points -> vectors)"""
    G = np.asarray(G, float); V = G.reshape(-1, 3); F = grid(*G.shape[:2]); g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ok = np.linalg.norm(g, axis=1) > 1e-10; F, g = F[ok], g[ok]; d = face(V[F].mean(1)) if callable(face) else np.asarray(face, float)
    if (g * d).sum() < 0: F = F[:, ::-1]
    return m.add(V, F, **k)

# ---- off with the old: wiper, tail boxes, lamps, loose lines, diffuser fins
print('wiper', m.delete(m.sel(bone='wiper*')))
LAMPS = ('Hardware and lights', 'Red lamp cover', 'Light 1.00,0.01,0.00 x2.2')
print('old tail', drop(lambda T: (T[:, :, 2].min(1) < -2.10) & (T[:, :, 1].max(1) < .66), LAMPS))
V0 = lambda T: T[:, :, 2].max(1)
print('boxes', drop(lambda T: (V0(T) < -2.2185) & (T[:, :, 1].max(1) < .66), ('Carbon fibre', 'Silver and lime paint')))
def comps(name, cond):
    """delete whole loose pieces of one material"""
    n = 0
    for p in m.P:
        if m.J['materials'][p['mat']]['name'] != name: continue
        V, F = p['A']['POSITION'], p['F']; inv = np.unique(np.round(V, 4), axis=0, return_inverse=True)[1].ravel(); G = inv[F]; N = inv.max() + 1; c = connected_components(coo_matrix((np.ones(len(G) * 2), (np.r_[G[:, 0], G[:, 1]], np.r_[G[:, 1], G[:, 2]])), (N, N)))[1][G[:, 0]]; kill = np.zeros(len(F), bool)
        for q in np.unique(c): T = V[F[c == q]].reshape(-1, 3); kill |= (c == q) & bool(cond(T.min(0), T.max(0)))
        p['F'] = F[~kill]; n += kill.sum()
    m._lab(); return n
print('fins', comps('Carbon fibre', lambda lo, hi: lo[2] < -2.2 and hi[1] < .66 and hi[2] < -1.6 and hi[0] - lo[0] < 1.75))
CUT = -2.135
m.slice([0, 0, CUT], [0, 0, 1], m.sel(bone='body', box=[[-1.1, .2, -2.4], [1.1, .8, -1.7]])); print('hull end', drop(lambda T: (V0(T) < CUT + 1e-4) & (T[:, :, 1].max(1) < .80) & (T[:, :, 1].min(1) > .275), ('Carbon fibre', 'Silver and lime paint')))
# (the deck above the ducktail stays: it is put back as one clean sheet)

# ---- the curved tail
W_, ZS, D_, NX = .8785, -1.995, .36, 4.2
a = np.linspace(0, np.pi, 4001); px = W_ * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / NX); pz = ZS - D_ * np.abs(np.sin(a)) ** (2 / NX); L = np.r_[0, np.cumsum(np.hypot(np.diff(px), np.diff(pz)))]; L /= L[-1]
plan = lambda t: np.stack([np.interp(t, L, px), np.interp(t, L, pz)], -1)
def pn(t): t = np.asarray(t, float); d = plan(np.clip(t + .004, 0, 1)) - plan(np.clip(t - .004, 0, 1)); n = np.stack([-d[..., 1], d[..., 0]], -1); n = n / np.linalg.norm(n, axis=-1, keepdims=True); c = plan(t) - np.array([0, -1.9]); return n * np.where((n * c).sum(-1, keepdims=True) < 0, -1, 1)
def at_x(x): x = np.clip(np.asarray(x, float), -W_ * .9999, W_ * .9999); return np.interp(-x, -px, L)      # t of a place across the car (+x = left = small t)
T_ = np.linspace(0, 1, 201); q = plan(T_) - pn(T_) * .012; yt = smooth(np.minimum(np.abs(q[:, 0]), .872), np.maximum(q[:, 1], -2.20)); yt = np.convolve(np.pad(yt, 6, 'edge'), np.ones(13) / 13, 'valid'); FALL = np.minimum(np.maximum(.652 - yt, 0) * ss(.70, .82, np.abs(q[:, 0])), .062)
warp = lambda t, y: y - np.interp(t, T_, FALL) * ss(.47, .64, y)                                                # above the crease the skin follows the shoulder down at the corners
OY = np.array([.100, .112, .135, .235, .270, .290, .306, .325, .3560, .3575, .3600, .372, .420, .462, .470, .500, .550, .566, .572]); OO = np.array([-.045, -.020, .000, .006, .012, .026, .026, .012, .004, -.010, .004, .006, .016, .036, .037, .024, .010, .006, -.002])
out = lambda y: np.interp(y, OY, OO)
def pt(t, y, o): t, y, o = np.broadcast_arrays(np.asarray(t, float), np.asarray(y, float), np.asarray(o, float)); z_ = plan(t)[..., 1]; p = plan(t) + pn(t) * np.where(o > 0, o * ss(-2.02, -2.19, z_), o)[..., None]; return np.stack([p[..., 0], warp(t, y), p[..., 1]], -1)
AWAY = lambda C: np.c_[C[:, 0], 0 * C[:, 0], (C[:, 2] + 1.6)]
def skin(y0, y1, ta, tb, n, sk=(0, 0), cap=(0, 0), **k):
    """part of the skin between two heights and two places; ta, tb: numbers or functions of y; sk: how deep its ends fold in, cap: its top and bottom"""
    Y = np.unique(np.r_[y0, OY[(OY > y0 + 1e-6) & (OY < y1 - 1e-6)], y1]); f = lambda v: np.array([v(y) if callable(v) else v for y in Y]); A, B = f(ta), f(tb); U = np.linspace(0, 1, n); T = A[:, None] + (B - A)[:, None] * U; YY = np.repeat(Y[:, None], n, 1); O = out(YY)
    if sk[0]: T, YY, O = np.c_[T[:, :1], T], np.c_[YY[:, :1], YY], np.c_[O[:, :1] - sk[0], O]
    if sk[1]: T, YY, O = np.c_[T, T[:, -1:]], np.c_[YY, YY[:, -1:]], np.c_[O, O[:, -1:] - sk[1]]
    if cap[0]: T, YY, O = np.r_[T[:1], T], np.r_[YY[:1], YY], np.r_[O[:1] - cap[0], O]
    if cap[1]: T, YY, O = np.r_[T, T[-1:]], np.r_[YY, YY[-1:]], np.r_[O, O[-1:] - cap[1]]
    return sheet(pt(T, YY, O), AWAY, **k)
def band(rows, ta, tb, n, **k): T = np.linspace(ta, tb, n); return sheet([pt(T, y, o) for y, o in rows], AWAY, **k)
def bar(y, h, o0, o1, ta, tb, n, **k):
    """a light or trim strip along the skin, closed at its ends"""
    e = min(h * .25, .002); R = [(y - h / 2, o0), (y - h / 2, o1 - e), (y - h / 2 + e, o1), (y + h / 2 - e, o1), (y + h / 2, o1 - e), (y + h / 2, o0)]; band(R, ta, tb, n, **k)
    for t, d in ((ta, -1), (tb, 1)): c = np.array([pt(t, yy, o) for yy, o in R]); v = pt(t + .001 * d, y, o0) - pt(t, y, o0); sheet(np.stack([c, np.repeat(c.mean(0)[None], len(c), 0)]), v, **k)
def hole(y0, y1, ta, tb, deep, fins, n=14, **edge):
    """a real opening: walls, dark floor, blades across it"""
    Y = np.linspace(y0, y1, 6); A, B = np.array([ta(y) for y in Y]), np.array([tb(y) for y in Y]); G = lambda o: np.array([pt(np.linspace(p, q, n), y, out(y) - o) for p, q, y in zip(A, B, Y)]); sheet(G(deep), AWAY, **BLACK)
    for y, i, d in ((y0, 0, [0, 1, 0]), (y1, -1, [0, -1, 0])): t = np.linspace(A[i], B[i], n); sheet([pt(t, y, out(y) + .0), pt(t, y, out(y) - deep)], d, **edge)
    for y in np.linspace(y0, y1, fins + 2)[1:-1]: t = np.linspace(np.interp(y, Y, A), np.interp(y, Y, B), n); o = out(y); sheet([pt(t, y - .001, o - deep), pt(t, y - .0045, o - .020), pt(t, y + .001, o - .014), pt(t, y + .0045, o - .020), pt(t, y + .001, o - deep)], AWAY, **GLOSS)
tx = lambda x: float(at_x(x))
# painted bumper: three rows, the middle one with an outlet at each corner
VA, VB = (lambda y: tx(.775 + .30 * (y - .45))), (lambda y: tx(.585 + .42 * (y - .45)))                         # left outlet, outer and inner edge: both lean
RA, RB = (lambda y: 1 - VB(y)), (lambda y: 1 - VA(y)); y0, y1 = .385, .528; sd = dict(sk=(.03, 0)); N = 78
skin(.3600, y0, 0, 1, N, sk=(.03, .03), cap=(.02, 0), **PAINT); skin(y1, .572, 0, 1, N, sk=(.03, .03), cap=(0, .03), **PAINT); skin(y0, y1, 0, VA, 20, sk=(.03, .05), **PAINT); skin(y0, y1, VB, RA, 40, sk=(.05, .05), **PAINT); skin(y0, y1, RB, 1, 20, sk=(.05, .03), **PAINT)
for p, q in ((VA, VB), (RA, RB)): hole(y0, y1, p, q, .05, 4, **PAINT)
for f, sg in ((VA, 1), (RB, -1)):                                                                              # lit blade just inside the outer edge of each outlet
    Y = np.linspace(y0 + .010, y1 - .010, 8); w = .0045; G = [pt(np.array([f(y) + sg * (.006 + e) for e in (0, .001, .0055, .0065)]), y, out(y) + np.array([-.02, -.004, -.004, -.02])) for y in Y]; sheet(G, AWAY, **LIME)
# lamp band: black trough, light bar, three-blade lamp units, red glass over everything
LT0, LT1 = tx(.864), 1 - tx(.864); tr = np.linspace(LT0, LT1, N)
for a_, b_ in ((0, LT0), (1, LT1)):                                                                             # beside the lamps the skin rolls over into the shoulder
    T = np.linspace(a_, b_, 14); r = 1 - ss(.62, 1, np.linspace(0, 1, 14)); sheet([pt(T, .572, out(.572)), pt(T, .582, .003), pt(T, .605, .003 - .003 * r), pt(T, .624, .003 - .012 * r), pt(T, .640, .003 - .027 * r), pt(T, .652, .003 - .055 * r)], AWAY, **PAINT)
band([(.572, -.004), (.574, -.045), (.646, -.045), (.650, .004)], LT0, LT1, N, **GLOSS)
for t, d in ((LT0, 1), (LT1, -1)): sheet([[pt(t, y, .004), pt(t, y, -.045)] for y in (.572, .65)], pt(t + .01 * d, .61, 0) - pt(t, .61, 0), **GLOSS)
e = .012; bar(.611, .010, -.040, -.018, LT0 + e, LT1 - e, N, **RED)
for s in (0, 1):
    mir = (lambda t: 1 - t) if s else (lambda t: t); lo = lambda a_, b_: (min(mir(a_), mir(b_)), max(mir(a_), mir(b_)))
    A, B = lo(LT0 + .010, tx(.545)); bar(.6325, .0075, -.040, -.018, A, B, 26, **RED); A, B = lo(LT0 + .010, tx(.600)); bar(.5895, .0075, -.040, -.018, A, B, 24, **RED); A, B = lo(LT0 + .010, tx(.575)); bar(.611, .050, -.044, -.036, A, B, 24, **DIM)
    for y_, y2, x_, x2 in ((.6325, .611, .545, .505), (.5895, .611, .600, .560)):                               # the slanted ends that run into the bar
        k = np.linspace(0, 1, 6); t = np.array([mir(tx(x_ + (x2 - x_) * u)) for u in k]); y = y_ + (y2 - y_) * k; m.tube(pt(t, y, -.0235), .0042, 6, **RED)
    for x in (.62, .69, .76, .82): t = mir(tx(x)); p = pt(t, .611, -.030); m.box(p, [.004, .054, .012], bev=.001, **GLOSS)
band([(.5735, .002), (.578, .0075), (.590, .0095), (.632, .0095), (.644, .0075), (.6495, .003)], LT0 - .001, LT1 + .001, N, **RGLASS)
# ducktail over the lamps, laid on the deck
TS = float(np.interp(2.112, -pz[:2001], L[:2001])); T = np.linspace(TS, 1 - TS, N); P0 = plan(T); lift = ss(.885, .80, np.abs(P0[:, 0])); G = []                      # lift: 1 across the tail, 0 where it runs into the shoulders
dk = lambda p: smooth(np.minimum(np.abs(p[:, 0]), .872), np.clip(p[:, 1], -2.225, 0))
fr = np.c_[P0[:, 0] * .985, np.maximum(CUT + .030, P0[:, 1] + .02)]; fr2 = np.c_[P0[:, 0] * .985, np.maximum(CUT + .002, P0[:, 1] + .015)]
G += [np.c_[fr[:, 0], dk(fr) - .004, fr[:, 1]], np.c_[fr2[:, 0], dk(fr2) + .0025, fr2[:, 1]]]
for k in (.35, .7): p = fr2 + (P0 - fr2) * k; y = dk(p) + .0025; G.append(np.c_[p[:, 0], y + (warp(T, .668) - y) * k * k * lift, p[:, 1]])
for o, y in ((0, .669), (.022, .676), (.029, .674), (.029, .668), (.014, .655), (.004, .650), (-.02, .650)): p = P0 + pn(T) * (o * (.25 + .75 * lift))[:, None]; e = warp(T, np.full(N, .650)) + .006; G.append(np.c_[p[:, 0], (e + (warp(T, y) - e) * np.maximum(lift, .15)) if y > .652 else warp(T, np.full(N, y)), p[:, 1]])
sheet(G, lambda C: np.c_[0 * C[:, 0], np.ones(len(C)), -.2 * np.ones(len(C))], **PAINT)
# carbon valance, outlet pods behind the wheels, diffuser
PX = .625; ta, tb = tx(PX), 1 - tx(PX); skin(.270, .3575, 0, 1, N, sk=(.03, .03), cap=(.03, 0), **CARB)
for a_, b_, s in ((0, ta, 1), (tb, 1, -1)):
    h0, h1 = (lambda y, a_=a_, s=s: tx(.800) if s > 0 else 1 - tx(.690)), (lambda y, s=s: tx(.690) if s > 0 else 1 - tx(.800)); u0, u1 = .160, .238
    skin(.100, u0, a_, b_, 24, sk=(.03, .03), cap=(.10, 0), **CARB); skin(u1, .270, a_, b_, 24, sk=(.03, .03), **CARB); skin(u0, u1, a_, h0, 12, sk=(.03, .05), **CARB); skin(u0, u1, h1, b_, 12, sk=(.05, .03), **CARB); hole(u0, u1, h0, h1, .05, 3, 10, **CARB)
    x = PX * s; o0 = pt(tx(PX) if s > 0 else 1 - tx(PX), .2, 0)[2]; sheet([[[x, y, z] for z in (o0 - .004, -1.93)] for y in (.100, .19, .283)], [-s, 0, 0], **CARB); sheet([[[xx, .102, zz] for xx in np.linspace(PX * s, .872 * s, 4)] for zz in (-2.0, -2.13, o0 + .06)], [0, -1, 0], **CARB)
t = np.linspace(ta, tb, 30); b = pt(t, .270, -.018); c = np.c_[b[:, 0], np.full(30, .245), np.full(30, -2.12)]; d = np.c_[b[:, 0], np.full(30, .150), np.full(30, -1.95)]; sheet([b, c, d], [0, -1, 0], **CARB)
for x in (-.50, -.375, -.25, -.125, .125, .25, .375, .50):
    zb = pt(tx(x), .28, 0)[2]; Y, th = np.array([[zb - .012, .276], [zb + .012, .105], [zb + .050, .062], [-1.86, .062], [-1.86, .110], [-2.05, .205]]), .010; m.plate(np.c_[np.full(6, x), Y[:, 1], Y[:, 0]], th, bev=.003, **CARB)
# one line of light that follows the diffuser's mouth
for s in (1, -1):
    zc = lambda x, y, o: pt(tx(x), y, out(y) + o); p = [zc(PX + .012, y, .004) for y in np.linspace(.125, .262, 6)] + [zc(x, .2795, .006) for x in np.linspace(PX - .012, .115, 12)]; m.tube(np.array(p) * [s, 1, 1], .0045, 6, **LIME)
# rain light in its housing, sensors, tow eye cover
zb = pt(.5, .28, 0)[2]; m.box([0, .180, zb + .030], [.105, .185, .06], bev=.012, **CARB); m.box([0, .186, zb - .001], [.070, .100, .010], bev=.004, **GLOSS); [m.box([0, .186 + .030 * k, zb - .008], [.050, .018, .010], bev=.003, **RED) for k in (-1, 0, 1)]; m.box([0, .186, zb - .012], [.066, .096, .014], bev=.005, **RGLASS)
for x in (.20, .46, -.20, -.46): t = tx(x); p, n = pt(t, .425, out(.425)), pn(t); n = np.array([n[0], 0, n[1]]); m.cyl(p - n * .004, p + n * .0016, .0115, bev=.0012, segs=18, color=(.27, .29, .32), rough=.35, metal=.5, bone='body', wear=0)
t = tx(.34); p, n = pt(t, .425, out(.425)), pn(t); n = np.array([n[0], 0, n[1]]); m.cyl(p - n * .004, p + n * .0012, .024, bev=.001, segs=26, **PAINT)

# ---- headlamps: a clean opening, a deep black housing, three projectors, a light blade, and one clear cover that carries on the wing's shape
LSC, LHL = S.LSC, S.LHL; A0, A1 = .398, .833
wide = lambda x: np.sqrt(ss(A0 - .001, A0 + .055, x) * np.clip((A1 - x) / .030, 0, 1) ** .55 + 1e-9); half = lambda x: (LHL(np.clip(x, .43, 1)) + .030) * wide(x)
X_ = np.unique(np.r_[np.linspace(A0, A0 + .06, 8), np.linspace(A0 + .06, A1 - .03, 22), A1 - .03 * (1 - np.sin(np.linspace(0, np.pi / 2, 7)))]); edge = lambda x, v, g=0.: LSC(x) + v * np.maximum(half(x) - g, 0)
def inlamp(P, g=0.): x = np.abs(P[..., 0]); s = Z0 - P[..., 2]; return (x > A0 + g) & (x < A1 - g) & (np.abs(s - LSC(np.clip(x, A0, A1))) < half(np.clip(x, A0, A1)) - g)
for sg in (1, -1):                                                                                               # cut the wing's skin along the outline, then lift the middle out
    x = np.linspace(A0, A1, 13); lead = np.c_[x, edge(x, -1)]; trail = np.c_[x, edge(x, 1)]
    for C in (lead, trail):
        for p, q in zip(C, C[1:]):
            v = q - p; nn = np.array([v[1] * sg, 0, v[0]]); nn = nn / np.linalg.norm(nn); box = [[min(p[0], q[0]) - .03, .3, Z0 - max(p[1], q[1]) - .03], [max(p[0], q[0]) + .03, .8, Z0 - min(p[1], q[1]) + .03]]
            if sg < 0: box = [[-box[1][0], .3, box[0][2]], [-box[0][0], .8, box[1][2]]]
            m.slice([p[0] * sg, 0, Z0 - p[1]], nn, m.sel(bone='body', mat='Silver and lime paint', box=box))
print('lamp wells', drop(lambda T: inlamp(T.mean(1)) & (np.abs(T.mean(1)[:, 1] - smooth(np.clip(np.abs(T.mean(1)[:, 0]), 0, .85), np.clip(T.mean(1)[:, 2], 1.5, 2.29))) < .07)))
def LP(x, s, d):
    """a place in the left lamp: across, back from the nose, depth under the wing's skin"""
    x, s, d = np.broadcast_arrays(np.asarray(x, float), np.asarray(s, float), np.asarray(d, float)); f = lambda a_, b_: smooth(a_, Z0 - b_); e = .004; n = np.stack([-(f(x + e, s) - f(x - e, s)) / (2 * e), np.ones_like(x), (f(x, s + e) - f(x, s - e)) / (2 * e)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return np.stack([x, f(x, s), Z0 - s], -1) - n * d[..., None], n
UP = [0, 1, .3]; V9 = np.linspace(-1, 1, 9)
for sg in (1, -1):
    Q = np.array([sg, 1, 1.]); lay = lambda g, d: np.array([LP(X_, edge(X_, v, g), d)[0] for v in V9]) * Q
    sheet(lay(.004, .050), UP, **BLACK); sheet(lay(0, -.0025), UP, **CGLASS)
    loop = np.r_[np.c_[X_, edge(X_, -1)], np.c_[X_, edge(X_, 1)][::-1]]; loop = np.r_[loop, loop[:1]]; cen = loop[:-1].mean(0); inn = lambda g: np.r_[np.c_[X_, edge(X_, -1, g)], np.c_[X_, edge(X_, 1, g)][::-1], np.c_[X_, edge(X_, -1, g)][:1]]
    wall = [LP(*inn(g).T, d)[0] * Q for g, d in ((-.006, .001), (-.004, -.0035), (.004, -.0035), (.007, .001), (.006, .050))]; ctr = LP(cen[0], cen[1], .02)[0] * Q; sheet(wall, lambda C: np.where((np.abs(C - ctr) > 0), ctr - C, 0) + [0, .15, 0], **GLOSS)
    x = np.linspace(A0 + .045, A1 - .022, 26); w = lambda g, d: LP(x, edge(x, -1, g), d)[0] * Q; sheet([w(.010, .030), w(.011, .008), w(.024, .008), w(.025, .030)], UP, **WHITE)      # the light blade along the leading edge
    y_ = np.linspace(-.72, .35, 8); u = A1 - .026; H_x = np.full(8, u); s_ = LSC(u) + y_ * half(u); sheet([LP(H_x + k, s_, d)[0] * Q for k, d in ((-.006, .03), (-.005, .013), (.003, .013), (.004, .03))], UP, **WHITE)      # and up its outer end
    x = np.linspace(A0 + .09, A1 - .045, 20); w = lambda g, d: LP(x, edge(x, 1, g), d)[0] * Q; sheet([w(.012, .030), w(.013, .018), w(.017, .018), w(.018, .030)], UP, **LIME)
    for x, r in ((.560, .025), (.655, .030), (.755, .032)):
        c, n = LP(x, LSC(x) + .012, .034); d = unit(n + [0, 0, .55]); m.lens(c * Q, d * Q, r, bone='body', light=((.80, .92, 1), .9), color=(.02, .02, .024), segs=30)
        b0, _ = LP(x + .048, LSC(x + .048) + .012, .030); m.box(b0 * Q, [.007, .030, .10], bev=.002, rot=rotm('y', 0), **CHROME) if x < .74 else None

# ---- fender vents: the old slats stood over a ragged dark patch; now a clean slanted opening with a frame, a dark tray and five blades that follow the fender
print('old slats', comps('Carbon fibre', lambda lo, hi: lo[2] > 1.2 and hi[2] < 1.58 and lo[1] > .6 and .4 < min(abs(lo[0]), abs(hi[0])) and hi[0] - lo[0] < .3))
def shell(p):
    """points of the car's own shell: the pieces longer than three metres"""
    V, F = p['A']['POSITION'], p['F']; inv = np.unique(np.round(V, 4), axis=0, return_inverse=True)[1].ravel(); G = inv[F]; N = inv.max() + 1; lab = connected_components(coo_matrix((np.ones(len(G) * 2), (np.r_[G[:, 0], G[:, 1]], np.r_[G[:, 1], G[:, 2]])), (N, N)))[1][inv]; lo, hi = np.full(lab.max() + 1, 9.), np.full(lab.max() + 1, -9.); np.minimum.at(lo, lab, V[:, 2]); np.maximum.at(hi, lab, V[:, 2]); return (hi - lo > 3)[lab]
def dent(P): ax, z = np.abs(P[:, 0]), P[:, 2]; return .015 * S.bump(Z0 - z, .76, 1.10, .04) * S.bump(ax, .47, .72, .035)
for x0, x1, z0 in ((.40, .66, 1.06), (.43, .60, 1.50)): m.subdivide(m.sel(bone='body', mat='Silver and lime paint', fn=lambda P: (np.abs(P[:, 0]) > x0) & (np.abs(P[:, 0]) < x1) & (P[:, 2] > z0) & (P[:, 2] < 1.80) & (P[:, 1] > .45)))      # the step between hood and fender was too coarse: it looked crumpled
def touch(x0, x1, z0, z1, longer=0.):
    """corner points of every paint triangle that reaches into a box seen from above (and has a side longer than so much)"""
    o = []
    for p in m.P:
        V, F = p['A']['POSITION'], p['F']; k = np.zeros(len(V), bool)
        if m.J['materials'][p['mat']]['name'] == 'Silver and lime paint' and len(F):
            T = V[F]; lo, hi = T.min(1), T.max(1); e = np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1); g = (hi[:, 0] > x0) & (lo[:, 0] < x1) & (hi[:, 2] > z0) & (lo[:, 2] < z1) & (lo[:, 1] > .5) & (e > longer) & shell(p)[F[:, 0]]; k[F[g]] = True
        o.append(k)
    return o
for _ in range(3):
    for sg in (1, -1): x0, x1 = sorted((.66 * sg, .845 * sg)); m.subdivide(touch(x0, x1, .93, 1.25, .045))     # finer skin where the green gills go
for p in m.P:                                                                                                   # fill the old dent, paint it silver again, and give the fender its true smooth shading
    nm = m.J['materials'][p['mat']]['name']
    if nm not in ('Silver and lime paint', 'Hardware and lights'): continue
    A = p['A']; V = A['POSITION']; q = (np.abs(V[:, 0]) > .38) & (np.abs(V[:, 0]) < .80) & (V[:, 2] > 1.02) & (V[:, 2] < 1.84); q |= (np.abs(V[:, 0]) > .64) & (np.abs(V[:, 0]) < .845) & (V[:, 2] > .90) & (V[:, 2] < 1.25); y = smooth(np.clip(np.abs(V[:, 0]), 0, .85), np.clip(V[:, 2], .5, 2.29)); dn = dent(V); near = q & (np.abs(V[:, 1] + dn - y) < .03) & (shell(p) if nm[0] == 'S' else True); V[near, 1] += dn[near]
    if nm[0] == 'S':
        hull = near; fw = np.where(V[hull, 2] < 1.25, ss(.846, .80, np.abs(V[hull, 0])), 1.); V[hull, 1] += (y[hull] - V[hull, 1]) * fw; c3 = A['COLOR_0'][:, :3]; dark = hull & (c3[:, 1] - c3[:, 0] < .06); A['COLOR_0'][dark, :3] = PAINT['color']; print('fender points', hull.sum(), 'repainted', dark.sum()); x_, z_, e = np.abs(V[hull, 0]), V[hull, 2], .022
        n = np.stack([-(smooth(x_ + e, z_) - smooth(x_ - e, z_)) / (2 * e) * np.sign(V[hull, 0]), np.ones(hull.sum()), -(smooth(x_, z_ + e) - smooth(x_, z_ - e)) / (2 * e)], -1); A['NORMAL'][hull] = unit(unit(n) * fw[:, None] + A['NORMAL'][hull] * (1 - fw[:, None]))
VQ = np.array([[.478, .790], [.700, .775], [.742, 1.075], [.532, 1.115]])                                       # the opening: across, back from the nose
def rounded(Q, r, k=5):
    L_ = []
    for i in range(4):
        a_, b_, c_ = Q[i - 1], Q[i], Q[(i + 1) % 4]; u, v = unit(a_ - b_), unit(c_ - b_)
        for t in np.linspace(0, 1, k): L_.append(b_ + u * r * (1 - t) ** 2 + v * r * t ** 2)
    L_ = np.array(L_); D = np.r_[L_, L_[:1]]; o = []
    for p, q in zip(D, D[1:]): n_ = max(1, int(np.linalg.norm(q - p) / .035)); o += [p + (q - p) * t for t in np.arange(n_) / n_]
    return np.array(o)
VL = rounded(VQ, .030); Vc = VL.mean(0)
def inset(g, VL=VL): Vc = VL.mean(0); d = np.roll(VL, -1, 0) - np.roll(VL, 1, 0); n = unit(np.c_[-d[:, 1], d[:, 0]]); n *= np.where(((Vc - VL) * n).sum(1) < 0, -1, 1)[:, None]; q = VL + n * g; return np.r_[q, q[:1]]
def invent(P, VL=VL):
    x, s_ = np.abs(P[:, 0]), Z0 - P[:, 2]; r = np.zeros(len(P), bool)
    for p, q in zip(VL, np.roll(VL, -1, 0)): r ^= ((p[1] > s_) != (q[1] > s_)) & (x < (q[0] - p[0]) * (s_ - p[1]) / (q[1] - p[1] + 1e-12) + p[0])
    return r
def cut_open(VL):
    """cut the shell along an outline on both sides of the car and lift the middle out"""
    for sg in (1, -1):
        C = np.r_[VL, VL[:1]]
        for p, q in zip(C, C[1:]):
            v = q - p; nn = unit(np.array([v[1] * sg, 0, v[0]])); lo, hi = np.minimum(p, q) - .004, np.maximum(p, q) + .004; bx = sorted((lo[0] * sg, hi[0] * sg)); m.slice([p[0] * sg, 0, Z0 - p[1]], nn, touch(bx[0], bx[1], Z0 - hi[1], Z0 - lo[1]))
    print('liner', drop(lambda T: invent(T.mean(1), VL) & (np.abs(T.mean(1)[:, 1] + .045 - smooth(np.clip(np.abs(T.mean(1)[:, 0]), 0, .85), np.clip(T.mean(1)[:, 2], .9, 2.29))) < .02), ('Carbon fibre',)))
    print('vent skin', drop(lambda T: invent(T.mean(1), VL) & (np.abs(T.mean(1)[:, 1] - smooth(np.clip(np.abs(T.mean(1)[:, 0]), 0, .85), np.clip(T.mean(1)[:, 2], .9, 2.29))) < .03), ('Silver and lime paint',)))
cut_open(VL)
BLADE = dict(color=(.020, .021, .024), rough=.32, metal=.35, bone='body', wear=0); el, er = (lambda s_: np.interp(s_, [VQ[0, 1], VQ[3, 1]], [VQ[0, 0], VQ[3, 0]])), (lambda s_: np.interp(s_, [VQ[1, 1], VQ[2, 1]], [VQ[1, 0], VQ[2, 0]]))
for sg in (1, -1):
    Q = np.array([sg, 1, 1.]); ctr = LP(*Vc, .02)[0] * Q; wall = [LP(*inset(g).T, d)[0] * Q for g, d in ((-.009, .001), (-.0065, -.0030), (.0035, -.0030), (.006, .001), (.004, .052))]; sheet(wall, lambda C: ctr - C + [0, .12, 0], **GLOSS)
    g_, h_ = np.meshgrid(np.linspace(-.02, 1.02, 14), np.linspace(.768, 1.122, 12)); x = el(h_) + (er(h_) - el(h_)) * g_; sheet(np.stack([x * sg, smooth(x, Z0 - h_) - .046, Z0 - h_], -1), UP, **BLACK)
    for i in range(5):                                                                                          # each blade: level with the fender at its front edge, falling away behind it, so the slots read from the front
        s0 = .812 + i * .0565; f = np.linspace(0, 1, 12); sec = [(.0440, .0290), (.0300, .0130), (.0120, .0025), (.0035, .0002), (0, .0022), (.0015, .0058), (.0100, .0085), (.0260, .0180), (.0400, .0320)]; R = []
        for ds, d in sec: s_ = s0 + ds + (f - .5) * -.030; x = el(s_) + .003 + (er(s_) - el(s_) - .006) * f; R.append(LP(x, s_, d)[0] * Q)
        c_ = np.mean(R, (0, 1)); mid = np.mean(R, 0); sheet(R, lambda C, mid=mid: C - mid[np.argmin(((C[:, None] - mid[None]) ** 2).sum(-1), 1)], angle=40, **BLADE)
    s_ = np.linspace(.815, 1.055, 14); x = er(s_); sheet([LP(x - a_, s_, d)[0] * Q for a_, d in ((.0062, .016), (.0068, .007), (.0105, .007), (.0112, .016))], UP, **LIME)
# the three green bars behind each vent stood on the fender: now three slim gills cut into it, each with a green blade that rises from the slot to the level of the paint, so its face shows from the front
print('old bars', comps('Silver and lime paint', lambda lo, hi: lo[2] > .95 and hi[2] < 1.21 and lo[1] > .74 and .70 < min(abs(lo[0]), abs(hi[0])) and hi[0] - lo[0] < .13))
GREEN = dict(mat=PAINT['mat'], color=(.3137, .688, .004), bone='body', wear=0)
for c in (1.160, 1.245, 1.330):
    X0, X1, SL = .712, .831, .020; GQ = np.array([[X0, c - .030], [X1, c - .030 + SL], [X1, c + .010 + SL], [X0, c + .010]]); GL = rounded(GQ, .011, 6); cut_open(GL); ga = GL.mean(0)
    for sg in (1, -1):
        Q = np.array([sg, 1, 1.]); ctr = LP(*ga, .02)[0] * Q; sheet([LP(*inset(g, GL).T, d)[0] * Q for g, d in ((-.0050, .001), (-.0038, -.0016), (.0018, -.0016), (.0032, .0008), (.0026, .026))], lambda C: ctr - C + [0, .12, 0], **GLOSS)
        g_, h_ = np.meshgrid(np.linspace(-.03, 1.03, 8), np.linspace(-.036, .016, 5)); x = X0 + (X1 - X0) * g_; q = c + h_ + SL * g_; sheet(np.stack([x * sg, smooth(x, Z0 - q) - .024, Z0 - q], -1), UP, **BLACK)
        f = np.linspace(0, 1, 10); R = []
        for ds, d in ((.0060, .0185), (.0140, .0100), (.0270, .0020), (.0325, .0004), (.0350, .0014), (.0342, .0042), (.0280, .0060), (.0160, .0130), (.0080, .0210)): x = X0 + .0034 + (X1 - X0 - .0068) * f; R.append(LP(x, c - .030 + SL * f + ds, d)[0] * Q)
        mid = np.mean(R, 0); sheet(R, lambda C, mid=mid: C - mid[np.argmin(((C[:, None] - mid[None]) ** 2).sum(-1), 1)], angle=40, **GREEN)
# the saw-tooth where the fender meets the front wheel arch
SAW = lambda P: (np.abs(P[:, 0]) > .850) & (np.abs(P[:, 0]) < .955) & (P[:, 1] > .56) & (P[:, 1] < .752) & (P[:, 2] > .90) & (P[:, 2] < 1.24)
saw = lambda: [a & b for a, b in zip(m.sel(bone='body', mat='Silver and lime paint', fn=SAW), [shell(p) if m.J['materials'][p['mat']]['name'] == 'Silver and lime paint' and len(p['F']) else np.zeros(len(p['A']['POSITION']), bool) for p in m.P])]
m.smooth(saw(), it=5, weight=lambda P: ss(.850, .870, np.abs(P[:, 0])) * ss(.955, .925, np.abs(P[:, 0])) * ss(.91, .95, P[:, 2]) * ss(1.24, 1.18, P[:, 2]), normals=None); m.normals(saw(), 75)
# side mirrors: smooth housings on a swept arm, a black bezel, and one flat pane of true mirror glass each (the Lab draws the scene and the car into it)
drop_mir = lambda T: (np.abs(T[:, :, 0]).min(1) > .70) & (T[:, :, 1].min(1) > .765) & (T[:, :, 2].min(1) > .80) & (T[:, :, 2].max(1) < .93)
print('old mirrors', drop(drop_mir, ('Mirror',)), comps('Silver and lime paint', lambda lo, hi: lo[2] > .80 and hi[2] < .93 and lo[1] > .76 and min(abs(lo[0]), abs(hi[0])) > .70 and hi[0] - lo[0] < .2), 'arms', comps('Carbon fibre', lambda lo, hi: lo[2] > .80 and hi[2] < .96 and lo[1] > .64 and .53 < min(abs(lo[0]), abs(hi[0])) and max(abs(lo[0]), abs(hi[0])) < .86))
GLASSM = dict(mat=MI('Mirror'), color=(1, 1, 1), bone='body', wear=0); MC = np.array([.812, .848, .845]); MW, MH, YAW, TIP = .098, .047, np.radians(13), np.radians(3)
nz = np.array([-np.sin(YAW) * np.cos(TIP), np.sin(TIP) * .6, -np.cos(YAW)]); nz = unit(nz); rx = unit(np.cross([0, 1, 0], nz)); ry = np.cross(nz, rx)      # nz: the way the glass faces: back, and in towards the driver
def oval(n=52, p=3.4): t = np.arange(n + 1) / n * 2 * np.pi; c, s_ = np.cos(t), np.sin(t); return np.stack([np.sign(c) * np.abs(c) ** (2 / p), np.sign(s_) * np.abs(s_) ** (2 / p)], -1)
def msec(k, d, p=3.4, sh=(0, 0)):
    """a ring of the housing: scale (across, up), distance in front of the opening, squareness, shift"""
    O = oval(p=p); u = O[:, 0] * MW * k[0] + sh[0]; v = O[:, 1] * MH * k[1] + sh[1]; v = np.where(v > 0, v * (1 - .10 * O[:, 0] * sgx), v); return MC + rx * u[:, None] + ry * v[:, None] - nz * d
sgx = 1 if rx[0] < 0 else -1                                                                                # +1 when the ring's first point lies towards the cabin
for sg in (1, -1):
    Q = np.array([sg, 1, 1.]); q_ = np.r_[0, np.sin(np.linspace(.12, 1, 13) * np.pi / 2)]; R = []
    for a_ in q_: k = max(1 - a_ ** 2.5, 0) ** .5; R.append(msec((k * .985 + .004, k * .97 + .004), a_ * .098, 3.4 - 1.1 * a_, (-sgx * .018 * a_ ** 2, -.004 * a_ ** 2)) * Q)
    mid = (MC - nz * .045) * Q; sheet(R, lambda C: C - mid, angle=50, **PAINT)
    sheet([msec((.985, .97), .0005) * Q, msec((1.006, 1.012), -.0010) * Q, msec((1.006, 1.012), -.0055) * Q, msec((.985, .965), -.0075) * Q, msec((.945, .895), -.0060) * Q, msec((.930, .868), .0015) * Q], lambda C: C - (MC + nz * .001) * Q + nz * Q * .02, angle=40, **GLOSS)
    O = oval(); sheet([msec((k * .932, k * .871), .0008) * Q for k in (0, .5, 1)], nz * Q, **GLASSM)                 # the pane, a hair behind the bezel
    f = np.linspace(.60, .97, 16); lp = []                                                                  # a lit blade round the outer front of the housing: the repeater
    for dv in (-.0042, -.0030, .0030, .0042):
        L_ = []
        for a_ in f: k = max(1 - a_ ** 2.5, 0) ** .5; o_ = .0012 if abs(dv) < .004 else -.002; L_.append(MC - rx * sgx * ((k * .985 + .004) * MW + o_ + .018 * a_ ** 2) + ry * (dv - .006) - nz * (a_ * .098 + o_ * .6))
        lp.append(np.array(L_) * Q)
    sheet(lp, lambda C: C - mid, **LIME)
    # arm: a slim wing that leaves the fender beside the windscreen and runs into the housing's underside
    p0 = np.array([.632, float(smooth(np.array([.632]), np.array([.915]))[0]) - .012, .915]); p3 = MC - nz * .042 - ry * MH * .70 + rx * sgx * .045; p1 = p0 + [.012, .060, -.004]; p2 = p3 + [-.060, -.004, .012]; t = np.linspace(0, 1, 15)[:, None]; pa = (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3; dr = unit(np.gradient(pa, axis=0)); th = np.linspace(0, 2 * np.pi, 17); W3 = []
    for a_ in th:
        ch = .030 - .009 * np.sin(np.pi * t[:, 0]) + .012 * (1 - t[:, 0]) ** 6; fz = np.array([0, 0, 1.]); fw = unit(fz - dr * (dr @ fz)[:, None]); up_ = np.cross(dr, fw); c_ = np.cos(a_); W3.append((pa + fw * (ch * c_)[:, None] + up_ * (.0062 * np.sin(a_) * (1 + .55 * c_) * (1 + 1.2 * (1 - t[:, 0]) ** 6))[:, None]) * Q)
    pm_ = pa * Q; sheet(W3, lambda C: C - pm_[np.argmin(((C[:, None] - pm_[None]) ** 2).sum(-1), 1)], angle=60, **GLOSS)
m._lab(); m.J['asset'].setdefault('extras', {})['ends'] = 'src/vehicle/supercar_ends.py'
o = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else None; m.save(o)
