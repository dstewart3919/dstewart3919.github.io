from _propsB_lib import *
m = Prop('w64_coachgun', muzzle=(.396, .498)); m.grip = [0, .31, -.23]              # double barrel, one over the other, tips open on its hinge
f = flagged(m); keep = [int(m.L[0][0])]
big = max(range(len(m.P)), key=lambda i: len(m.P[i]['F'])); body = int(np.bincount(m.L[big]).argmax())
s = [k & ~np.isin(l, f + [body]) for k, l in zip(m.sel(box=[[-1, -1, .0125], [1, 1, 1]]), m.L)]
m.part('trigger', m.sel(parts=[13]), [0, .325, -.098]); m.part('trigger2', m.sel(parts=[12]), [0, .325, -.116])
f = flagged(m); body = int(np.bincount(m.L[big]).argmax()); s = [k & ~np.isin(l, f + [body]) for k, l in zip(m.sel(box=[[-1, -1, .0125], [1, 1, 1]]), m.L)]
m.bone('barrels', 'weapon', [0, .332, .024]); m.rig(s, 'barrels'); m.bone('hammers', 'weapon', [0, .418, -.083]); m.rig(m.sel(parts=[16], ) if 0 else [k & ~np.isin(l, f + [body]) for k, l in zip(m.sel(box=[[-1, .415, -.115], [1, .5, -.055]]), m.L)], 'hammers')
RED = (.36, .03, .03)
m.bone('shells', 'barrels', [0, .376, .015])
for y in (.3965, .3545):
    m.cyl([0, y, .0146], [0, y, .0172], .0158, bone='barrels', color=(.01, .01, .011), rough=.9, metal=.1, segs=20, bev=0)
    m.lathe([0, y, .0132], [0, y, .078], [(0, .013), (0, .0152), (.03, .0152), (.04, .0138), (.24, .0138), (.241, .0132), (1, .0132)], segs=18, bone='shells', color=BRASS, rough=.35, metal=.8); m.cyl([0, y, .0128], [0, y, .0134], .0045, bone='shells', color=(.4, .3, .25), rough=.4, metal=.9, segs=10, bev=0)
    m.cyl([0, y, .029], [0, y, .079], .0136, bone='shells', color=RED, rough=.5, metal=0, segs=18)
m.cyl([-.018, .332, .024], [.018, .332, .024], .006, bone='weapon', color=(.2, .2, .21), rough=.4, metal=.9, segs=16)
ham = lambda T: dict(rot=[(0, O)] + [q for a in np.atleast_1d(T) for q in ((max(a - .3, .001), O), (a - .08, (-22, 0, 0), 'out'), (a - .02, (-22, 0, 0)), (a, (10, 0, 0), 'in'), (a + .15, O))])
def fire(name, T, dur, deg, back, tr, **kw): m.play(name, dur, {'weapon': m.aim(kick(T, deg, 1.9, 5, roll=2), shove(T, back, .02, 1.9, 5)), 'hammers': ham(T[:1]), 'barrels': dict(rot=lambda t: sum(spring(t, a + .01, .35, 10, 9) for a in T) * X), 'flash': m.flash(T, .07), **{k: dict(rot=pulls(a, 16, .06)) for k, a in tr.items()}}, loop=False, sound='boom', soundAt=T[0])
fire('Fire', [.35], 1.8, 13, .08, {'trigger': .35}); fire('Both Barrels', [.35, .42], 2.4, 14, .09, {'trigger': .35, 'trigger2': .42})
m.play('Break Open Reload', 4.2, {'weapon': m.aim([(0, O), (.5, (-4, -24, 8)), (.95, (-18, -26, 8)), (1.35, (-30, -26, 10), 'out'), (1.75, (-16, -24, 6)), (3.0, (-14, -24, 6)), (3.25, (-22, -22, 0), 'out'), (4.2, O)], [(0, O), (.5, (0, .03, 0)), (.95, (0, .05, 0)), (3.25, (0, .05, 0)), (4.2, O)], at=m.mid),
    'barrels': dict(rot=[(.6, O), (.92, (30, 0, 0), 'in'), (1.02, (38, 0, 0), 'out'), (1.14, (35.5, 0, 0)), (2.95, (35.5, 0, 0)), (3.2, O, 'in')]), 'hammers': dict(rot=[(.3, O), (.5, (-22, 0, 0), 'back'), (3.4, (-22, 0, 0)), (3.7, O)]),
    'shells': dict(move=[(.95, O), (1.08, (0, 0, -.03), 'out'), (1.42, (0, 0, -.12), 'in'), (1.43, (0, 0, -.11), 'hold'), (2.0, (0, 0, -.11)), (2.4, (0, 0, -.05)), (2.62, O, 'in')], scale=[(1.32, (1, 1, 1)), (1.42, (.01,) * 3), (1.95, (.01,) * 3), (2.08, (1, 1, 1))]), **hide(m, 4.2)}, loop=False, sound='clack', soundAt=3.18)
m.play('Set Both Hammers', 2.8, {'weapon': m.aim(add([(0, O), (.5, (-5, -16, 0)), (1.2, (1, -18, 0)), (2.0, (0, -17, 0)), (2.8, O)], lambda t: pulse(t, .6, 2.3, .3, .4) * noise(t, 2.8, .6, 5) * X), [(0, O), (.5, (0, .04, 0)), (2.0, (0, .04, 0)), (2.8, O)]), 'hammers': dict(rot=[(.4, O), (.75, (-24, 0, 0), 'back'), (1.9, (-24, 0, 0)), (2.3, O)]), 'trigger': dict(rot=[(1.9, O), (2.0, (12, 0, 0)), (2.25, (12, 0, 0)), (2.4, O)])}, loop=False, sound='clack', soundAt=.72)
m.done('Fire', 'Both Barrels', 'Break Open Reload', 'Set Both Hammers')
