from _propsB_lib import *
m = Prop('w53_dustdevilrevolver'); m.grip = [0, .3, -.12]         # scrap revolver: hinged frame, the whole front tips down to load
m.part('hammer', m.sel(parts=[13]), [0, .366, -.082]); m.part('trigger', m.sel(parts=[17]), [0, .322, -.058])
m.cut('front', [[-1, .3347, -.0725], [1, 1, 1]], ('y0', 'z0'), [0, .3315, .008], skip=m.fl)
big = max(range(len(m.P)), key=lambda i: len(m.P[i]['F'])); body = [int(k) for k, n in zip(*np.unique(m.L[big][m.P[big]['F'][:, 0]], return_counts=True)) if n > 3000]
straps = [int(l) for l in range(m.np) if l not in body]                                                                        # the bands round the drum stay on the frame: the drum turns under them
m.cylinder(-.0718, -.0042, .3562, .0190, (.3349, .5, -.0724, -.0036), skip=straps, crane=False, parent='front', clip=(.9, 1.02))
RUST = (.17, .085, .045)
m.lathe([0, .3755, -.0475], [0, .3845, -.0475], [(0, .0058), (.35, .0058), (.75, .0045), (1, .0015)], segs=16, bone='front', color=(.075, .045, .03), rough=.8, metal=.4)
m.cyl([0, .3315, .008] - X * .0128, [0, .3315, .008] + X * .0128, .0034, bone='weapon', color=RUST, rough=.7, metal=.5, segs=14)
def shot(name, T, dur, deg, **kw):
    m.play(name, dur, {'weapon': m.aim(add(kick(T, deg, 2.6, 6, roll=4), lambda t: sum(pulse(t, a, a + .4, .02, .35) * wave(t, .061, .9) for a in T) * Z), shove(T, .03, .008, 2.6, 6)), 'trigger': dict(rot=pulls(T, 18, .12, .15)), 'hammer': hammer(T, 24, 12, .3), 'cyl': step(T, took=.24, lead=.04, reset=dur - .01),
        'front': dict(rot=lambda t: sum(spring(t, a + .02, 1.6, 9, 9) for a in T) * X), 'flash': m.flash(T, .06)}, loop=False, sound='shot', soundAt=T[0], **kw)
shot('Fire', [.42], 1.7, 22); shot('Wild Shots', [.42, .86, 1.24], 2.4, 17)
tip = 44
m.play('Break Open Reload', 4.0, {'weapon': m.aim([(0, O), (.4, (-14, -26, 6)), (.75, (-10, -28, 6)), (1.15, (-26, -30, 8), 'out'), (1.6, (-12, -30, 4)), (2.9, (-10, -28, 6)), (3.1, (-22, -26, 2), 'out'), (4.0, O)], [(0, O), (.4, (0, .055, 0)), (3.1, (0, .055, 0)), (4.0, O)], at=m.mid),
    'front': dict(rot=[(.5, O), (.72, (tip * .8, 0, 0), 'in'), (.84, (tip, 0, 0), 'out'), (.95, (tip - 3, 0, 0)), (2.85, (tip - 3, 0, 0)), (3.08, O, 'in')]), 'cyl': dict(rot=[(1.55, O), (1.7, (0, 0, 60)), (1.95, (0, 0, 60)), (2.1, (0, 0, 120)), (3.98, (0, 0, 120)), (4.0, O, 'hold')]), 'hammer': dict(rot=[(.3, O), (.5, (-20, 0, 0)), (3.2, (-20, 0, 0)), (3.5, O)]),
    'rounds': dict(move=[(.8, O), (.95, (0, 0, -.03), 'out'), (1.2, (0, 0, -.075), 'in'), (1.21, (0, 0, -.07), 'hold'), (1.75, (0, 0, -.07)), (2.15, (0, 0, -.018)), (2.4, O, 'in')], scale=[(1.08, (1, 1, 1)), (1.2, (.01, .01, .01)), (1.7, (.01, .01, .01)), (1.85, (1, 1, 1))]), **hide(m, 4.0)}, loop=False, sound='clack', soundAt=3.08)
m.play('Loose Screws', 2.8, {'weapon': m.aim(lambda t: pulse(t, .1, 2.6, .5, .6) * (wave(t, .28, 5) * Z + wave(t, .4, 2.5, .2) * X + wave(t, 1.4, 5) * Y), lambda t: pulse(t, .1, 2.6, .5, .6) * (.022 * Y + np.abs(wave(t, .28, .008)) * Y), at=m.mid), 'front': dict(rot=lambda t: pulse(t, .2, 2.6, .3, .5) * (3.2 + wave(t, .14, 3.2)) * X), 'hammer': dict(rot=lambda t: -X * pulse(t, .2, 2.6, .3, .5) * (6 + wave(t, .2, 6, .3))), 'trigger': dict(rot=lambda t: X * pulse(t, .2, 2.6, .3, .5) * wave(t, .175, 5)), 'cyl': dict(rot=lambda t: pulse(t, .2, 2.6, .3, .5) * wave(t, .35, 9, .4) * Z)}, loop=False, sound='clack', soundAt=.4)
m.done('Fire', 'Wild Shots', 'Break Open Reload', 'Loose Screws')
