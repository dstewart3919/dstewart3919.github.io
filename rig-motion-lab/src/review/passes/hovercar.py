"""Hover car: the body was a smooth white balloon. Now it has a scooped flank with a shoulder line, a nose intake with slats, a recessed tail panel,
two-tone lower body and panels, seats and a dash under the glass, headlamps, and a belly with ribs, ducts and a lift fan."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('hovercar'); k = Kit(m); k.q = .7
m.delete(m.sel(parts=[35, 108], fn=lambda P: np.abs(P[:, 0]) < .84))           # arch lines that ran on over the bonnet as loose loops
m.subdivide(m.sel(parts=[1], fn=lambda P: ((P[:, 2] > 1.98) & (P[:, 1] < .86)) | ((P[:, 2] < -2.1) & (P[:, 1] > .74) & (P[:, 1] < 1.1) & (np.abs(P[:, 0]) < .8))))
bd = lambda: m.sel(mat=0, fn=lambda P: np.ones(len(P), bool)); smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); win = lambda v, a, b, w: smooth(a - w, a, v) * (1 - smooth(b, b + w, v))
body = m.sel(parts=[int(np.unique(m.L[0])[np.argmax([(m.L[0] == l).sum() for l in np.unique(m.L[0])])])])
def form(P):
    x, y, z = P.T.copy(); s = np.sign(x); ax = np.abs(x); side = smooth(.62, .80, ax)
    fl = win(z, -.80, .82, .34); lo = .60 + .05 * (z + .8) / 1.6; hi = .845 - .10 * smooth(.9, -.9, z) * 0 + .03 * smooth(.6, -.8, z)
    d = -.105 * side * fl * win(y, lo, hi, .05); d += .022 * side * np.exp(-((y - .93) / .035) ** 2) * win(z, -1.9, 1.9, .3)                 # scoop, shoulder line
    x = x + s * d; nose = smooth(1.75, 2.05, z); z = z - .17 * nose * win(ax, 0, .50, .10) * win(y, .655, .80, .035) * smooth(2.0, 2.2, z + .17)
    tail = smooth(-1.95, -2.15, z); z = z + .085 * tail * win(ax, 0, .74, .035) * win(y, .795, 1.055, .025)
    y = y + .02 * win(ax, .52, .60, .05) * win(z, .75, 2.0, .15) * smooth(.95, 1.05, y) - .022 * win(ax, 0, .30, .06) * win(z, .95, 1.95, .15) * smooth(.9, 1.0, y)      # bonnet ridges
    return np.stack([x, y, z], 1)
m.warp(body, form); m.normals(body, 42)
W = k.mat('Body panels', 'hull', rough=.3, wear=.08, scale=.7); DK = k.mat('Carbon panels', 'mech', rough=.35, wear=.12, scale=3); ST = k.mat('Bare metal', 'mech', rough=.35, wear=.3, bare=1, scale=3); RD = k.mat('Red panels', 'hull', rough=.3, wear=.12, scale=.7); LW = k.mat('White light', 'mech', wear=0, glow=.75); LR = k.mat('Red light', 'mech', wear=0, glow=.55); LB = k.mat('Blue light', 'mech', wear=0, glow=.55); SE = k.mat('Seat hide', 'mech', rough=.75, wear=.05, scale=3)
B = dict(bone='body'); dk = dict(mat=DK, color=lin(34, 35, 38), wear=.1, **B); st = dict(mat=ST, color=lin(128, 131, 137), wear=.1, **B); rd = dict(mat=RD, color=(.30, .012, .016), wear=.05, **B); lw = dict(mat=LW, color=(.75, .92, 1), wear=0, **B); lr = dict(mat=LR, color=(1, .05, .02), wear=0, **B); lb = dict(mat=LB, color=(.12, .5, 1), wear=0, **B); se = dict(mat=SE, color=(.045, .042, .042), wear=.1, **B); wh = dict(mat=W, color=lin(196, 199, 202), wear=.05, **B)
S = body; side = lambda pts, na, nb: k.quad([[2, y, z] for z, y in pts], na, nb)
# lower body in carbon, side blade, intake in the scoop, fuel hatch, shut lines
k.drape(side([(-.98, .575), (1.02, .575), (-.92, .672), (.98, .655)], 5, 34), [-1, 0, 0], .003, .010, S, mirror=True, **dk)
k.drape(side([(-.80, .705), (-.38, .70), (-.86, .835), (-.50, .825)], 7, 9), [-1, 0, 0], -.004, .008, S, mirror=True, **dk)
for i in range(4): z = -.78 + i * .085; k.drape(side([(z, .708), (z + .02, .708), (z - .05, .83), (z - .03, .83)], 6, 3), [-1, 0, 0], .008, .012, S, mirror=True, **st)
k.drape(side([(-.36, .735), (.74, .72), (-.40, .752), (.74, .737)], 3, 26), [-1, 0, 0], .003, .007, S, mirror=True, **rd)
k.drape(side([(-1.98, .60), (-1.70, .575), (-2.02, .70), (-1.66, .69)], 5, 8), [-1, 0, 0], .003, .010, S, mirror=True, **dk)
k.drape(side([(1.72, .585), (2.0, .60), (1.70, .68), (2.02, .69)], 5, 8), [-1, 0, 0], .003, .010, S, mirror=True, **dk)
k.drape(side([(-1.42, 1.02), (-1.22, 1.02), (-1.42, 1.13), (-1.22, 1.13)], 6, 8), [-1, 0, 0], .002, .005, S, mirror=True, **wh)
k.drape(side([(.02, .955), (.24, .955), (.02, .975), (.24, .975)], 3, 8), [-1, 0, 0], .004, .008, S, mirror=True, **dk)
# bonnet: centre panel, power vents; rear deck louvres
top = lambda pts, na, nb: k.quad([[x, 2.5, z] for x, z in pts], na, nb)
k.drape(top([(-.24, .98), (.24, .98), (-.17, 1.86), (.17, 1.86)], 20, 11), [0, -1, 0], .002, .008, S, **wh); k.drape(top([(-.035, 1.0), (.035, 1.0), (-.022, 1.84), (.022, 1.84)], 20, 4), [0, -1, 0], .010, .005, S, **rd)
for i in range(6): z = -1.84 - i * .052; k.drape(top([(-.30, z), (.30, z), (-.29, z - .026), (.29, z - .026)], 3, 15), [0, -1, 0], .006, .012, S, **dk)
# nose: slats in the intake, splitter lamps, headlamp clusters
fr = lambda pts, na, nb, z=3: k.quad([[x, y, z] for x, y in pts], na, nb)
k.drape(fr([(-.50, .665), (.50, .665), (-.47, .79), (.47, .79)], 6, 25), [0, 0, -1], .001, .004, S, **dk)
for y in (.685, .727, .769): k.drape(fr([(-.47, y - .007), (.47, y - .007), (-.47, y + .007), (.47, y + .007)], 3, 25), [0, 0, -1], .012, .03, S, **st)
for x in (-.24, 0, .24): k.drape(fr([(x - .009, .665), (x + .009, .665), (x - .009, .79), (x + .009, .79)], 6, 3), [0, 0, -1], .03, .03, S, **dk)
k.drape(fr([(.33, .835), (.66, .845), (.36, .90), (.64, .905)], 6, 14), [0, 0, -1], .0, .010, S, mirror=True, **dk)
for a, b in ((.375, .45), (.475, .545), (.57, .625)): k.drape(fr([(a, .852), (b, .856), (a + .005, .885), (b - .003, .889)], 4, 6), [0, 0, -1], .008, .008, S, mirror=True, **lw)
k.drape(fr([(.33, .916), (.67, .926), (.33, .923), (.67, .933)], 3, 14), [0, 0, -1], .003, .006, S, mirror=True, **lb)
# tail: recessed panel, mesh bars, lamps, diffuser fins stay
bk = lambda pts, na, nb: k.quad([[x, y, -3.2] for x, y in pts], na, nb)
k.drape(bk([(-.70, .80), (.70, .80), (-.70, 1.05), (.70, 1.05)], 9, 31), [0, 0, 1], .0, .006, S, **dk)
for y in (.83, .87, .98, 1.02): q = m.ray([.48, y, -3.2], [0, 0, 1], S); m.box(q - [0, 0, .008], [.38, .015, .03], .003, mirror=True, **st)
k.drape(bk([(.30, .905), (.68, .905), (.30, .945), (.68, .945)], 4, 14), [0, 0, 1], .010, .014, S, mirror=True, **lr)
k.drape(bk([(-.42, .69), (.42, .69), (-.42, .765), (.42, .765)], 5, 20), [0, 0, 1], .002, .012, S, **dk); k.drape(bk([(-.09, .715), (.09, .715), (-.09, .74), (.09, .74)], 3, 6), [0, 0, 1], .014, .008, S, **lr)
# cockpit: tub, two seats, dash, yoke
gl = m.sel(parts=[33]); t0 = lambda x, z: m.ray([x, 2.6, z], [0, -1, 0], S)[1]
k.drape(top([(-.50, .52), (.50, .52), (-.50, -1.30), (.50, -1.30)], 26, 15), [0, -1, 0], .002, .008, S, **se)
for x in (-.27, .27):
    y = t0(x, -.35); m.box([x, y + .045, -.22], [.40, .09, .46], .035, rot=rotm('x', -6), **se); m.box([x, y + .19, -.52], [.38, .34, .085], .035, rot=rotm('x', -24), **se); m.box([x, y + .345, -.60], [.22, .12, .06], .025, rot=rotm('x', -18), **se)
    for s_ in (-1, 1): m.box([x + s_ * .175, y + .075, -.24], [.055, .10, .42], .022, rot=rotm('x', -6), **rd); m.box([x + s_ * .165, y + .18, -.49], [.05, .27, .10], .02, rot=rotm('x', -24), **rd)
y = t0(0, .42); m.box([0, y + .06, .47], [1.02, .13, .22], .05, rot=rotm('x', 12), **dk); m.box([.27, y + .135, .40], [.26, .05, .12], .018, rot=rotm('x', 20), **dk); m.box([.27, y + .14, .338], [.20, .034, .006], .002, rot=rotm('x', 14), **lb); m.box([-.12, y + .115, .358], [.22, .05, .008], .003, rot=rotm('x', 14), **lb)
m.cyl([.27, y + .09, .36], [.27, y + .13, .22], .016, **st); m.tube([[.17, y + .175, .20], [.165, y + .12, .215], [.20, y + .092, .22], [.34, y + .092, .22], [.375, y + .12, .215], [.37, y + .175, .20]], .014, 10, **se); m.box([0, t0(0, -.2) + .06, -.12], [.11, .10, .55], .025, **dk); m.cyl([0, t0(0, -.1) + .10, -.05], [0, t0(0, -.1) + .165, -.05], .018, **st)
# belly: pan ribs, lift fan, ducts to the four pods, strakes
yb = .52; m.box([0, .508, .02], [1.06, .03, 3.5], .010, **dk)
for z in np.linspace(-1.55, 1.55, 9): m.box([0, .490, z], [1.0, .022, .055], .008, **st) if abs(z) > .5 else None
m.lathe([0, .515, 0], [0, .455, 0], [(0, .40), (.6, .40), (1, .37), (1, .33), (.55, .32)], 48, **st); m.lathe([0, .50, 0], [0, .468, 0], [(0, .09), (.7, .085), (1, .05)], 24, **st); m.lathe([0, .497, 0], [0, .489, 0], [(0, .30), (1, .30)], 40, **lb)
for i in range(16):
    a = i * np.pi / 8; c, s_ = np.cos(a), np.sin(a); R = rotm('y', -np.degrees(a)) @ rotm('x', 28); m.box([c * .205, .478, s_ * .205], [.235, .006, .062], .002, rot=R, **dk)
for sx in (-1, 1):
    m.tube([[sx * .30, .495, .28], [sx * .42, .485, .62], [sx * .50, .485, 1.0], [sx * .60, .495, 1.25]], .042, 12, **st); m.tube([[sx * .30, .495, -.28], [sx * .42, .485, -.62], [sx * .52, .485, -1.0], [sx * .62, .495, -1.22]], .042, 12, **st)
    m.box([sx * .75, .487, 0], [.035, .06, 1.7], .01, **rd); m.box([sx * .10, .482, 1.28], [.03, .05, .6], .008, **dk); m.box([sx * .10, .482, -1.28], [.03, .05, .6], .008, **dk); m.box([sx * .25, .488, 1.78], [.08, .012, .05], .003, **lw)
k.finish(ao=True, grid=110); m.save()
