"""Armoured trooper: a new Run (knees drive, heels kick up, landing under the body with a bent knee, elbows held near a right angle and pumping),
curved shoulder armour in place of the flat boards, and kit on the back and legs that had none."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
from scipy.interpolate import PchipInterpolator
m = Model('trooper'); k = Kit(m)
# ================================================================ Run
qa = lambda ax, d: np.r_[unit(np.array(ax, float)) * np.sin(np.radians(d) / 2), np.cos(np.radians(d) / 2)]
def mul(*q):
    o = np.array([0, 0, 0, 1.])
    for b in q: a = o; o = np.r_[a[3] * b[:3] + b[3] * a[:3] + np.cross(a[:3], b[:3]), a[3] * b[3] - a[:3] @ b[:3]]
    return o
conj = lambda q: q * [-1, -1, -1, 1]; rot = lambda q, v: v + 2 * np.cross(q[:3], np.cross(q[:3], v) + q[3] * v); rx, ry, rz = [lambda d, a=a: qa(a, d) for a in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]
def between(a, b): a, b = unit(a), unit(b); return unit(np.r_[np.cross(a, b), 1 + a @ b])
P0 = {b: m.pivot(b) for b in m.bones}; duty, S = .34, 1.02                       # same ground speed as before (S / duty)
sw = PchipInterpolator([0, .12, .3, .45, .62, .8, .93, 1], np.array([[-.60, .06, 34], [-.62, .20, 58], [-.50, .43, 78], [-.22, .42, 58], [.16, .30, 26], [.40, .19, 4], [.43, .06, -8], [.42, 0, -6]]))   # swing: ankle z, lift, pitch
def foot(u):
    if u < duty: f = u / duty; e = np.clip((f - .5) / .5, 0, 1) ** 2; return np.array([.42 - S * f, .06 * e, -6 * (1 - min(f * 5, 1)) + 34 * e]), -32 * e
    s = (u - duty) / (1 - duty); return sw(s), -32 * max(0, 1 - s / .3)
def run(ph):
    R = {}; w = 2 * np.pi * ph; hip = P0['hips'] + [.012 * np.sin(w + .8), -.062 + .038 * -np.cos(2 * w - 1.35 * 2), -.02]
    R['hips'] = mul(ry(9 * np.sin(w + .25)), rz(-3 * np.sin(w + .8)), rx(7)); R['spine1'] = mul(ry(-4 * np.sin(w + .25)), rx(5)); R['spine2'] = mul(ry(-7 * np.sin(w + .25)), rx(4)); R['spine3'] = mul(ry(-8 * np.sin(w + .25)), rx(3)); R['head'] = mul(ry(9 * np.sin(w + .25)), rx(-14))
    for sd, o in (('L', 0.), ('R', .5)):
        (z, y, pt), toe = foot((ph + o) % 1); A = P0['foot.' + sd] * [.6, 1, 1] + [0, y, z]; H = hip + rot(R['hips'], P0['thigh.' + sd] - P0['hips']); t1 = P0['shin.' + sd] - P0['thigh.' + sd]; t2 = P0['foot.' + sd] - P0['shin.' + sd]; l1, l2 = np.linalg.norm(t1), np.linalg.norm(t2)
        v = A - H; D = np.linalg.norm(v); d = v / D; D = min(D, (l1 + l2) * .985); a = (l1 * l1 - l2 * l2 + D * D) / (2 * D); h = np.sqrt(max(l1 * l1 - a * a, 0)); p = np.array([0, .25, 1.]); p = unit(p - d * (p @ d)); K = H + d * a + p * h; th = between(t1, K - H); sh = between(t2, H + d * D - K); ft = rx(pt)
        R['thigh.' + sd] = mul(conj(R['hips']), th); R['shin.' + sd] = mul(conj(th), sh); R['foot.' + sd] = mul(conj(sh), ft); R['toe.' + sd] = rx(toe)
    for sd, sg, o in (('L', 1, np.pi), ('R', -1, 0.)):                         # arms go with the opposite leg
        a = np.cos(w + o - .55); fwd = 34 * a - 12; el = 92 + 14 * a; up = mul(rx(-fwd), rz(-sg * 43)); R['upperarm.' + sd] = up; R['forearm.' + sd] = mul(conj(up), mul(ry(-sg * (12 + 16 * max(a, 0))), rx(-(fwd + el) * .92)), rz(-sg * 45))
    return R, hip
T = None
for b in ['hips', 'spine1', 'spine2', 'spine3', 'head'] + [x + '.' + s for x in ('upperarm', 'forearm', 'thigh', 'shin', 'foot', 'toe') for s in 'LR']:
    def f(t, q, b=b):
        o = np.array([unit(run(x / t[-1] % 1)[0][b]) for x in t])
        for i in range(1, len(o)): o[i] *= np.sign(o[i] @ o[i - 1]) or 1
        return o
    m.clip('Run', b, f)
m.clip('Run', 'hips', lambda t, v: np.array([run(x / t[-1] % 1)[1] for x in t]) + v[0] * 0, path='translation')
# ================================================================ armour and kit
ARM = 1; CLO = 0; k.D[ARM] = (0., .4, 0., 0.); G = lin(98, 104, 88); TAN = lin(112, 106, 84); DK = lin(38, 39, 40)
HW = k.mat('Dark hardware', 'mech', rough=.55, wear=.3, scale=5.5)
g = dict(mat=ARM, color=(.115, .13, .09), wear=.1); c = dict(mat=CLO, color=(.135, .125, .07), wear=.15); c2 = dict(mat=CLO, color=(.09, .085, .05), wear=.15); d = dict(mat=HW, color=lin(44, 45, 47), wear=.1)
# flat shoulder boards out, curved pauldrons with two lames in
m.move(m.sel(parts=[120]), [.008, -.007, .015]); s = m.sel(parts=[95, 145, 96, 97, 146, 147]); m.delete(s)      # and the loose light on the helmet is seated
L = m.pts(m.sel(parts=[51])); SL = {1: m.pts(m.sel(parts=[73])), -1: m.pts(m.sel(parts=[7]))}
S0, E0 = m.pivot('upperarm.L'), m.pivot('forearm.L'); ax = unit(E0 - S0); out = unit(np.array([1, 0, 0]) - ax * ax[0]); fr = np.cross(ax, out); fr = fr if fr[2] > 0 else -fr
def cup(t0, t1, r0, r1, a0, a1, th=.009, bone='upperarm.L', squash=1.0, dome=False, **kw):     # curved plate round the arm axis; angles from the outside, + forward
    tt = np.linspace(0, 1, 9); an = np.radians(np.linspace(a0, a1, 23)); V = []
    for o in (0, 1):
        for q in tt:
            r = (r0 + (r1 - r0) * np.sin(q * np.pi / 2) ** .62 if dome else r0 + (r1 - r0) * q); r = r + (th if o == 0 else 0) - (.0045 if o == 0 and q in (0, 1) else 0)
            for i, a in enumerate(an): e = .0045 * (o == 0 and i in (0, 22)); V.append(S0 + ax * (t0 + (t1 - t0) * q) + (out * np.cos(a) + fr * np.sin(a) * squash) * (r - e))
    n = 23 * 9; F = []; I = lambda i, j: i * 23 + j
    for i in range(8):
        for j in range(22): a_, b_, c_, d_ = I(i, j), I(i, j + 1), I(i + 1, j + 1), I(i + 1, j); F += [[a_, b_, c_], [a_, c_, d_], [n + a_, n + c_, n + b_], [n + a_, n + d_, n + c_]]
    ring = [I(0, j) for j in range(23)] + [I(i, 22) for i in range(1, 9)] + [I(8, j) for j in range(21, -1, -1)] + [I(i, 0) for i in range(7, 0, -1)]
    for p, q in zip(ring, ring[1:] + ring[:1]): F += [[p, n + p, n + q], [p, n + q, q]]
    V = np.array(V); F = np.array(F); f0 = F[(4 * 22 + 11) * 4]; nn = np.cross(V[f0[1]] - V[f0[0]], V[f0[2]] - V[f0[0]])
    if nn @ (V[I(4, 11)] - V[n + I(4, 11)]) < 0: F = F[:, ::-1]
    m._put(V, F, True, dict(bone=bone, angle=30, **kw))
cup(-.068, .068, .012, .079, -96, 96, dome=True, **g); cup(.056, .108, .0755, .0745, -84, 84, **g); cup(.096, .146, .0715, .0695, -72, 72, **g)
cup(-.004, .010, .0765, .0815, -90, 90, th=.006, **c2)
for a in (-52, 52):
    q = np.radians(a); n = out * np.cos(q) + fr * np.sin(q); k.bolts([S0 + ax * .045 + n * .087], n, .0055, .0035, mirror=True, bone='upperarm.L', **d); k.bolts([S0 + ax * .126 + n * .0795], n, .0045, .003, mirror=True, bone='upperarm.L', **d)
# the sleeve ended in an open, pointed mouth above the shoulder: draw its end in to a rounded cap under the plate
for sg in (1, -1):
    F_ = np.array([sg, 1, 1.]); s_ = m.sel(parts=[73] if sg > 0 else [7])
    def tuck(P):
        Q = P * F_ - S0; t = Q @ ax; r = Q - t[:, None] * ax; f = np.clip((t + .05) / .10, 0, 1); f = .25 + .75 * np.sin(f * np.pi / 2); return ((S0 + np.maximum(t, -.03)[:, None] * ax + r * np.minimum(f, 1)[:, None])) * F_
    m.warp(s_, tuck, normals=60)
m.lathe(S0 - ax * .058, S0 + ax * .06, [(0, .012), (.12, .036), (.35, .056), (.7, .062), (1, .055)], 26, mirror=True, bone='upperarm.L', mat=CLO, color=(.095, .1, .065), wear=.1, angle=60)
# back of the legs: straps on the shin plates, thigh strap buckles, calf pocket
def band(bone, y, rx_, rz_, cx, cz, h=.02, **kw): k.loft([(y - h / 2, cx, cz, rx_ - .003, rz_ - .003, 2.2), (y - h / 2 + .003, cx, cz, rx_, rz_, 2.2), (y + h / 2 - .003, cx, cz, rx_, rz_, 2.2), (y + h / 2, cx, cz, rx_ - .003, rz_ - .003, 2.2)], 28, mirror=True, bone=bone, **kw)
for y in (.215, .30, .385, .545):
    q = L[np.abs(L[:, 1] - y) < .025]; lo_, hi_ = q.min(0), q.max(0); cx, cz = (lo_[0] + hi_[0]) / 2, (lo_[2] + hi_[2]) / 2; band('shin.L' if y < .5 else 'shin.L', y, (hi_[0] - lo_[0]) / 2 + .005, (hi_[2] - lo_[2]) / 2 + .005, cx, cz, **c2); m.box([cx, y, lo_[2] - .006], [.026, .026, .008], .002, mirror=True, bone='shin.L', **d)
q = L[np.abs(L[:, 1] - .82) < .04]; cx = (q[:, 0].min() + q[:, 0].max()) / 2; m.box([cx, .835, q[:, 2].min() - .004], [.09, .095, .02], .007, mirror=True, bone='thigh.L', **c); m.box([cx, .873, q[:, 2].min() - .013], [.094, .03, .012], .004, mirror=True, bone='thigh.L', **c2)
# boots: laces, heel counter
for i in range(4): m.box([.125, .105 + i * .024, .046 - i * .0085 + .012], [.05, .006, .006], .002, mirror=True, bone='foot.L', **d)
m.box([.125, .062, -.093], [.074, .062, .016], .005, mirror=True, bone='foot.L', **d)
# back of the vest: roll under the pack, hose from the mask, side cable, rear belt kit
m.lathe([-.17, 1.085, -.175], [.17, 1.085, -.175], [(0, .03), (.03, .045), (.28, .046), (.3, .04), (.35, .04), (.37, .046), (.63, .046), (.65, .04), (.7, .04), (.72, .046), (.97, .045), (1, .03)], 24, bone='spine1', angle=60, **c)
for x in (-.055, .055): m.tube([[x, 1.14, -.2], [x, 1.13, -.227], [x, 1.085, -.225], [x, 1.045, -.2], [x, 1.045, -.15]], .0055, 8, bone='spine1', **d)
m.tube([[.045, 1.665, .1], [.085, 1.63, .1], [.11, 1.585, .05], [.105, 1.565, -.03], [.085, 1.52, -.11], [.07, 1.47, -.17]], .0105, 12, bone='spine3', **d)
for i in range(3): m.box([-.06 + i * .06, 1.265 + 0 * i, -.247], [.048, .085, .022], .006, bone='spine2', **c); m.box([-.06 + i * .06, 1.3, -.257], [.05, .022, .01], .003, bone='spine2', **c2)
m.box([0, 1.445, -.177], [.12, .09, .03], .008, bone='spine3', **d); m.cyl([.04, 1.48, -.18], [.04, 1.5, -.18], .008, bone='spine3', **d)
k.finish(grid=130); m.save()
