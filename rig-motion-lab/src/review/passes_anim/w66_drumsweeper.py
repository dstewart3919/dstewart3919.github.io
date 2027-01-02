from _propsB_lib import *
m = Prop('w66_drumsweeper', muzzle=(.375, .498)); m.grip = [0, .3, -.21]            # self-loading shotgun with a big drum
m.part('trigger', m.sel(parts=[19]), [0, .333, -.123]); hubs = [k & ~np.isin(l, flagged(m)) for k, l in zip(m.sel(box=[[-1, .18, -.1], [1, .325, .16]]), m.L)]
big = max(range(len(m.P)), key=lambda i: len(m.P[i]['F'])); body = int(np.bincount(m.L[big]).argmax()); hubs = [k & (l != body) for k, l in zip(hubs, m.L)]; m.bone('drum', 'weapon', [0, .335, .03]); m.bone('hub', 'drum', [0, .2545, .03]); m.rig(hubs, 'hub')
sk = lambda: flagged(m) + sorted({int(x) for k, l in zip(m.sel(bone='hub'), m.L) for x in np.unique(l[k])})
m.cut('drum', [[-1, -1, -.12], [1, .2975, -.0735]], ['y1', 'z1'], [0, .335, .03], skip=sk())
m.cut('drum', [[-1, -1, -.0735], [1, .3352, .2]], ['y1', 'z0'], [0, .335, .03], skip=sk())
m.cut('fore', [[-1, -1, .1872], [1, .3868, .4335]], ['y1', 'z0', 'z1'], [0, .36, .3], skip=flagged(m))
m.cyl([0, .361, .1], [0, .361, .45], .0135, bone='weapon', color=(.05, .05, .055), rough=.35, metal=.85)
m.box([0, .345, .03], [.03, .05, .12], bev=.004, bone='drum', color=(.05, .05, .055), rough=.45, metal=.6)
for k in range(6): a = np.radians(60 * k + 30); m.cyl([np.cos(a) * .019, .2545 + np.sin(a) * .019, .1455], [np.cos(a) * .019, .2545 + np.sin(a) * .019, .1488], .0035, bone='hub', color=(.22, .22, .23), rough=.35, metal=.9, segs=10)
m.casing([0, .39, .03], .0092, .052, color=(.05, .12, .25)); bk = .04
def fire(name, T, dur, deg, f, d, step_, **kw): m.play(name, dur, {'weapon': m.aim(add(kick(T, deg, f, d, roll=.6, yaw=.6), kw.get('pre')), shove(T, .035, .008, f, d)), 'trigger': dict(rot=kw.get('trig') or pulls(T, 14)), 'fore': dict(move=cycle(T, bk, .05, .02, .09)), 'hub': step([a + .16 for a in T], step_, .11, -1, reset=dur - .005), 'drum': dict(rot=lambda t: sum(spring(t, a + .01, .7, 9, 11) for a in T) * Z), 'flash': m.flash(T, .05), 'case': m.fly(T, (-.6, .7, -.1), .3, 1.5)}, loop=False, sound='boom', soundAt=T[0])
fire('Fire', [.12], 1.3, 8, 2.7, 7.5, 60); D = [.2 + .24 * i for i in range(6)]
fire('Room Sweep', D, 2.8, 4.5, 4, 9, 60, pre=[(0, O), (.2, (0, -14, 0)), (1.5, (0, 16, 0), 'lin'), (1.9, (0, 14, 0)), (2.8, O)], trig=[(0, O), (.18, (14, 0, 0)), (1.45, (14, 0, 0)), (1.6, O)])
m.mup = Y; m.mL = .16; magn = [(0, O), (.55, O), (.68, (0, -.02, 0)), (1.0, (0, -.17, -.02), 'in')]
m.play('Swap Drum', 4.2, {'weapon': m.aim([(0, O), (.45, (-6, -24, -14)), (1.05, (-10, -24, -14)), (2.35, (-6, -24, -16)), (2.45, (-10, -24, -14), 'out'), (3.0, (-3, -18, 6)), (4.2, O)], [(0, O), (.45, (0, .06, 0)), (2.4, (0, .07, 0)), (3.2, (0, .03, 0)), (4.2, O)], at=m.mid),
    'drum': dict(move=magn + [(1.6, (0, -.17, .02)), (1.75, (0, -.16, .02)), (2.25, (0, -.03, 0)), (2.42, O, 'in')], rot=[(.6, O), (1.0, (0, 14, 0)), (1.6, (0, -10, 0)), (2.1, O)], scale=[(.92, (1, 1, 1)), (1.02, (.01,) * 3), (1.6, (.01,) * 3), (1.72, (1, 1, 1))]), 'fore': dict(move=[(2.8, O), (2.95, (0, 0, -.052), 'out'), (3.05, (0, 0, -.052)), (3.13, O, 'in')])}, loop=False, sound='clack', soundAt=2.42)
m.play('Wind The Drum', 3.2, {'weapon': m.aim(add([(0, O), (.4, (4, 14, 0)), (2.3, (4, 14, 0)), (3.2, O)], lambda t: pulse(t, .4, 2.2, .2, .2) * wave(t, .3, 1.2) * Z), [(0, O), (.4, (0, .03, 0)), (2.3, (0, .03, 0)), (3.2, O)], at=m.mid), 'hub': dict(rot=lambda t: -Z * 60 * (np.floor(np.clip((t[:, None] - .5) / .3, 0, 5.999)) + ramp((np.clip(t - .5, 0, 1.7999) % .3), .05, .24)) * (t[:, None] < 3.195))}, loop=False, sound='servo', soundAt=.5)
m.done('Fire', 'Room Sweep', 'Swap Drum', 'Wind The Drum')
