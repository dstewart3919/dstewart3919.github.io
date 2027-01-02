import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v070_tugmaster')
WN = {q: m.tri([q]) for q in range(118, 131)}; PT = [m.tri([q]) for q in range(191, 199)]; SL = [m.tri([q]) for q in (243, 244)]
# wheelhouse: a lined room behind true window openings
im = m.cabin(-.08, 2.17, 2.92, n=8, m=8, off=.05, col=(.16, .11, .06), ceil=(.35, .34, .31), floor=(.05, .035, .02), ymax=4.05, wmax=.87, glow=(.13, .085, .04))
for q, T in WN.items(): m.hole(m._find(T), 2 if q in (122, 124, 126, 123, 125) else 0, im, inset=.02, depth=.3, k=1.0)
for T in WN.values(): m.pane(m._find(T), 'car.windscreen', alpha=.05)
WD = (.13, .06, .025); m.box([0, 3.12, 1.86], [1.6, .5, .42], bev=.03, bone='body', color=WD, rough=.6, metal=0); D, U = unit([0, .55, -1]), unit([0, 1, .55]); m.box([0, 3.42, 1.86], [1.6, .16, .34], bev=.02, rot=rotm('x', 28), bone='body', color=COAL, rough=.6, metal=.2)
for x, c in ((-.5, (.15, .9, .4)), (0, (.2, .6, 1)), (.5, (1, .55, .12))): m.screen(np.array([x, 3.44, 1.86]) + D * .095, [.34, .2], D, U, c, strength=1.1)
m.wheel_([0, 3.42, 1.42], .24, 30, col=WD); m.chair([.5, 3.12, .95], .8, (.03, .05, .06)); m.cyl([.5, 2.92, .95], [.5, 3.14, .95], .05, bone='body', color=(.2, .2, .2), rough=.4, metal=.7); m.box([-.45, 3.1, .25], [.8, .36, .5], bev=.04, bone='body', color=(.10, .03, .02), rough=.8, metal=0)
m.box([0, 4.0, .95], [.34, .04, .9], bev=.012, bone='body', mat=m.lightmat(WARM, 1.7), color=(1, 1, 1), wear=0)
# portholes: warm cabins below deck, two left dark
for i, T in enumerate(PT):
    c = (T.reshape(-1, 3).min(0) + T.reshape(-1, 3).max(0)) / 2; s = np.sign(c[0]); lit = i not in (2, 5); m.delete(m.sel(parts=m._find(T))); m._lab(); k = dict(bone='body', wear=0)
    if lit: m.lathe(c - [s * .02, 0, 0], c - [s * .008, 0, 0], [(0, .075), (1, .073)], 18, mat=m.lightmat(WARM, 1.3), color=(1, 1, 1), **k)
    else: m.lathe(c - [s * .02, 0, 0], c - [s * .008, 0, 0], [(0, .075), (1, .073)], 18, color=(.006, .007, .009), rough=.8, metal=0, **k)
    m.lathe(c - [s * .006, 0, 0], c + [s * .034, 0, 0], [(0, .074), (.5, .064), (.9, .03), (1, .004)], 18, mat=m.glassmat('glass.window'), color=(1, 1, 1), angle=80, **k)
# searchlights, navigation and towing lamps
for T in SL: c = (T.reshape(-1, 3).min(0) + T.reshape(-1, 3).max(0)) / 2; m.reassign(m.sel(parts=m._find(T)), m.lightmat((1, .92, .75), 1.6)); m.lathe(c + [0, 0, .008], c + [0, 0, .05], [(0, .125), (.5, .1), (1, .012)], 22, bone='body', mat=m.glassmat('car.headlight', alpha=.06), color=(1, 1, 1), wear=0, angle=80)
lo, hi = m.bounds(); print('bounds', lo, hi)
for sx, c in ((1, RED), (-1, GREEN)): h = m.on([sx * 30, 4.0, 1.75], [-sx, 0, 0]); m.box(h + [0, 0, -.06], [.12, .2, .05], bev=.01, bone='body', color=(.02, .02, .022), rough=.6, metal=.2); m.box(h + [0, -.1, .03], [.12, .03, .22], bev=.008, bone='body', color=(.02, .02, .022), rough=.6, metal=.2); m.nav(h + [sx * .03, 0, .05], .065, c, axis=(0, 1, 0), long=2.4)
mz = 0.5 * (4.99 + -4.99) + 0  # mast head lamps sit on the yards
z0 = 4.99 - (594 - 346) / 598 * 9.98; y = lambda r: (370 - r) / (598 / 9.98)
for r, w in ((38, .42), (52, .3)): [m.nav([q * w, y(r) + .17, z0], .05, WHITE, axis=(0, 1, 0), long=2.4, strength=3) for q in (-1, 1)]
for q in (-1, 1): m.nav([q * .62, y(75) + .17, z0], .05, RED, axis=(0, 1, 0), long=2.4)
m.nav([0, y(14) + .04, z0], .05, WHITE, axis=(0, 1, 0), long=2.4, strength=3)
h = m.on([0, 2.4, -30], [0, 0, 1]); print('stern', h); m.nav(h + [0, .0, -.03], .06, WHITE, axis=(0, 1, 0), long=2.2, strength=3)
m.save(views=[([0, 3.6, 1.2], 3.6, .7, .12), ([0, 3.6, 1.0], 3.2, 1.57, .1), ([0, 3.6, 1], 3.6, 3.5, .3), ([0, 5.0, 1.], 4, .5, .1)])
