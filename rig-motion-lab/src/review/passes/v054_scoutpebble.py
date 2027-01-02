import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v054_scoutpebble', 13.92, side=dict(n=457, t=808, g=322), top=dict(n=175, t=507, c=503), bottom=dict(n=725, t=1067, c=512), front=dict(c=215, g=320, k=25.2), rear=dict(c=1053, g=320, k=25.2)); m = k.m; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); SH = (.5, .36, .22); GR = (.075, .07, .062)
R = [(z(u), w, y(t), y(b), 2.05, .46, 0) for u, w, t, b in ((458.5, 2.2, 190, 246), (463, 3.0, 176, 262), (475, 3.75, 152, 280), (495, 4.4, 124, 293), (525, 4.95, 94, 302), (560, 5.25, 73, 307), (600, 5.4, 60, 310), (640, 5.4, 56, 311), (690, 5.25, 60, 310), (735, 4.85, 76, 304), (770, 4.2, 100, 293), (793, 3.3, 130, 276), (806, 2.1, 163, 248))]
R = np.array(R); s_ = -R[:, 0]; q = np.unique(np.r_[np.linspace(s_[0], s_[-1], 60), np.linspace(s_[0], s_[0] + 1.2, 10), np.linspace(s_[-1] - 1.2, s_[-1], 10)]); D = np.c_[-q, Pchip(s_, R[:, 1:])(q)]
V, F = k.stitch(k.rings(D, 80)); n = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); c = V[F].mean(1)
fr = (n[:, 2] > .42) & (c[:, 2] > 2.5); rr = n[:, 2] < -.5; und = (n[:, 1] < -.55) & ~fr & ~rr
k.skin(V, F[fr], view='front'); k.skin(V, F[rr], view='rear'); k.skin(V, F[und], view='bottom'); k.skin(V, F[~fr & ~rr & ~und], use=('side', 'top'), up=.8)
hull = Snap(m, m.sel(mat=0))
# big window: glass shell over the painted one, thick frame with bolts
W = np.array([(137, 184), (150, 160), (167, 112), (184, 97), (215, 95), (248, 97), (268, 112), (296, 180), (290, 197), (256, 226), (215, 230), (170, 226), (146, 200)], float); W = np.vstack([W, W[:1]]); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(W, axis=0), axis=1))]; W = np.c_[np.interp(np.linspace(0, t[-1], 53)[:-1], t, W[:, 0]), np.interp(np.linspace(0, t[-1], 53)[:-1], t, W[:, 1])]
k2 = k.V['front']['k']; hit = lambda X, Y: hull.ray([X, Y, 30], [0, 0, -1]); P = np.array([hit((a - 215) / k2, (320 - b) / k2) for a, b in W]); cx = P.mean(0)
for r, o, col, met in ((.2, .02, SH, .2), (.12, .13, GR, .5)): m.tube(np.vstack([P, P[:2]]) + [0, 0, o], r, 10, color=col, rough=.5, metal=met)
G = [np.array([hit(cx[0] + (p[0] - cx[0]) * f, cx[1] + (p[1] - cx[1]) * f) for p in P]) + [0, 0, .07 + .25 * (1 - f * f)] for f in (1.0, .85, .65, .42, .2)]; GV = np.vstack(G + [(hit(cx[0], cx[1]) + [0, 0, .32])[None]]); nn = len(P); i = np.arange(nn); j = (i + 1) % nn; GF = []
for a in range(4): p0, q0 = a * nn, (a + 1) * nn; GF += [np.stack([p0 + i, q0 + j, p0 + j], 1), np.stack([p0 + i, q0 + i, q0 + j], 1)]
GF.append(np.stack([4 * nn + i, 0 * i + 5 * nn, 4 * nn + j], 1)); GF = np.vstack(GF); fn = np.cross(GV[GF[:, 1]] - GV[GF[:, 0]], GV[GF[:, 2]] - GV[GF[:, 0]])
if fn[:, 2].sum() < 0: GF = GF[:, ::-1]
k.skin(GV, GF, view='front', mat=1)
# dome on its collar
dz = z(628); top = m.ray([0, 50, dz], [0, -1, 0])[1]; m.lathe([0, top - .5, dz], [0, top + .75, dz], [(0, 2.9), (.3, 2.85), (.42, 2.5), (.5, 2.0), (.55, 1.75), (.75, 1.65), (.78, 1.5), (.95, 1.42), (1, 1.2)], 56, color=GR, rough=.45, metal=.65)
for a in range(16): t = a * np.pi / 8; m.cyl([2.25 * np.cos(t), top + .08, dz + 2.25 * np.sin(t)], [2.25 * np.cos(t), top + .18, dz + 2.25 * np.sin(t)], .09, segs=10, color=STEEL, metal=.8)
m.lathe([0, top + .6, dz], [0, top + 1.75, dz], [(0, 1.15), (.25, 1.1), (.5, .96), (.72, .74), (.88, .48), (.97, .22), (1, .04)], 40, color=(.16, .18, .2), rough=.06, metal=.25, wear=0, angle=60); m.cyl([0, top + .7, dz], [0, top + 1.2, dz], .3, color=STEEL)
# ring of vector thrusters round the hull and under the skirt
def pod(p, d, r):
    p, d = np.array(p, float), unit(d); m.lathe(p - d * r * .9, p + d * r * 1.05, [(0, r * 1.05), (.35, r * 1.15), (.5, r * 1.12), (.52, r), (.8, r * .98), (.83, r * 1.06), (.97, r * 1.04), (1, r * .95), (.96, r * .78), (.62, r * .7), (.6, r * .2), (.7, r * .02)], 30, color=(.11, .1, .09), rough=.42, metal=.75)
    u = unit(np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0])); m.box(p + d * r * .62, [r * 1.4, r * .16, r * .16], rot=np.stack([u, np.cross(d, u), d], 1), color=STEEL, metal=.7)
for a in (48, 26, 4, -20):
    t = np.radians(a)
    for sx in (1, -1): d = np.array([sx * np.cos(t), np.sin(t), 0]); o = np.array([0, y(186), -.6]); h = hull.ray(o + d * 40, -d); pod(h, d, .62)
for zz, xx in ((3.7, 2.6), (1.2, 3.5), (-1.6, 3.5), (-4.0, 2.6)):
    for sx in (1, -1): h = hull.ray([sx * xx, -40, zz], [0, 1, 0]); pod(h + [0, .1, 0], [sx * .55, -.8, zz * .06], .66)
# main engine in the stern
ey = y(187); k.noz = [(0, ey, z(808) - .3, 1.3)]; h = hull.ray([0, ey, -40], [0, 0, 1]); ez = h[2]
m.lathe([0, ey, ez - .75], [0, ey, ez + .6], [(0, 1.25), (.06, 1.42), (.3, 1.5), (.33, 1.72), (.55, 1.8), (.6, 1.95), (1, 2.0)], 56, color=GR, rough=.45, metal=.7); m.lathe([0, ey, ez - .77], [0, ey, ez + .3], [(.02, 1.2), (0, 1.32), (.05, 1.25), (.6, .9), (.62, .5), (.3, .3), (.1, .06)], 48, color=(.1, .095, .09), rough=.4, metal=.8)
m.lathe([0, ey, ez - .45], [0, ey, ez - .38], [(0, .62), (.5, .82), (1, .62)], 40, color=(1, 1, 1), glow=(2.6, 1.3, .5), wear=0)
for a in range(12): t = a * np.pi / 6; m.box([1.72 * np.cos(t), ey + 1.72 * np.sin(t), ez - .05], [.3, .16, .35], rot=rotm('z', np.degrees(t)), color=STEEL, metal=.7)
# skirt rail, belly machinery, feet, hatches and grab rails
for zz in (2.6, -.2, -3.0):
    b = hull.ray([0, -40, zz], [0, 1, 0]); m.box(b + [0, -.02, 0], [2.6, .3, 1.7], bev=.08, color=GR, rough=.6, metal=.5); m.box(b + [0, -.2, 0], [1.4, .14, 1.0], bev=.04, color=GUN, metal=.6)
b = hull.ray([0, -40, 0], [0, 1, 0])[1]
for zz in (3.0, -3.2):
    for sx in (1, -1): m.cyl([sx * 1.7, b - .75, zz], [sx * 1.7, b + .5, zz], .2, color=STEEL, metal=.7); m.cyl([sx * 1.7, b - .85, zz], [sx * 1.7, b - .65, zz], .6, .45, color=GUN, metal=.6)
for u in (560, 700):
    p = hull.ray([40, y(150), z(u)], [-1, 0, 0]); m.tube([p + [-.1, -.5, 0], p + [.18, -.45, 0], p + [.2, .35, 0], p + [-.1, .4, 0]], .045, 8, mirror=True, color=STEEL, metal=.7)
p = hull.ray([40, y(182), z(668)], [-1, 0, 0]); m.box(p, [.16, 1.1, 1.3], bev=.05, rot=rotm('z', -6), mirror=True, color=GR, rough=.55, metal=.4); m.box(p + [.08, 0, 0], [.08, .7, .9], bev=.03, rot=rotm('z', -6), mirror=True, color=SH, rough=.6)
h = hull.ray([1.9, 50, -2.6], [0, -1, 0]); m.tube([h - [0, .1, 0], h + [.15, 1.7, -.2]], [.05, .015], 8, color=STEEL); m.lathe(h - [0, .15, 0], h + [0, .25, 0], [(0, .2), (1, .1)], 14, color=GR)
k.texture(gain=.9, nk=.45, flat=.45, fs=24); m.material(0, rough=.62, metal=.08, normal=1); m.material(1, rough=.04, metal=.15, color=[.3, .32, .35]); k.save()
