from _propsB_lib import *
m = Prop('w59_handcannon600'); m.grip = [0, .3, -.14]            # oversize pistol: the whole upper runs back over the grip, box magazine ahead of the guard
m.part('trigger', m.sel(parts=[51]), [0, .332, -.0865]); fl = [int(m.L[i][k][0]) for i, k in enumerate(m.sel(bone='flash')) if k.any()]
m.cut('mag', [[-1, -1, -.0496], [1, .3383, .0300]], ['y1', 'z0', 'z1'], [0, .3383, -.01], skip=fl); m.mup = Y; m.mL = .046
m.box([0, .3455, -.011], [.022, .018, .062], bev=.002, bone='mag', color=(.05, .05, .055), rough=.45, metal=.6)
for z in (-.03, -.004): m.lathe([0, .3535, z - .008], [0, .3535, z + .015], [(0, .0062), (.6, .0062), (.8, .005), (1, .002)], segs=12, bone='mag', color=BRASS, rough=.3, metal=.95)
fl = [int(m.L[i][k][0]) for i, k in enumerate(m.sel(bone='flash')) if k.any()]
m.cut('slide', [[-1, .3426, -.1402], [1, 1, .1300]], ['y0', 'z0'], [0, .36, 0], skip=fl, only=lambda P: P[:, 2] < .13)
m.cyl([0, .3525, -.05], [0, .3525, .132], .0125, bone='weapon', color=(.1, .1, .105), rough=.35, metal=.9); m.casing([0, .3525, -.03], .0075, .036)
sl = .046
shoot(m, 'Fire', .2, 2.0, 27, back=.045, slide=sl, f=1.9, d=4.4, trig=14, sound='boom', last=.075, v=(-.4, 1.3, -.3), extra={'slide': dict(move=[(.2, O), (.25, (0, 0, -sl), 'out'), (.31, (0, 0, -sl)), (.43, O, 'in')])})
magswap(m, 'Reload', 3.4, pose=(-3, -30, -14), out=.6, back=1.6, home=2.15, release=2.6, slide=sl, slam=5, drop=1.3)
m.play('Rack The Upper', 2.4, {'weapon': m.aim([(0, O), (.35, (4, -26, 10)), (.7, (9, -26, 10), 'out'), (1.0, (6, -26, 10)), (1.08, (-3, -24, 8), 'out'), (1.4, (0, -20, 6)), (2.4, O)], [(0, O), (.35, (0, .02, 0)), (.7, (0, .02, -.012), 'out'), (1.0, (0, .02, -.01)), (1.08, (0, .02, .014), 'out'), (2.4, O)]), 'slide': dict(move=[(.4, O), (.7, (0, 0, -sl), 'out'), (1.0, (0, 0, -sl)), (1.07, O, 'in')]), 'case': m.fly(.66, (-.35, .8, -.1), .24, 1.)}, loop=False, sound='clack', soundAt=1.06)
m.play('Heavy Aim', 4.0, {'weapon': m.aim(add([(0, O), (.9, (-7, -12, 0)), (1.3, (-2, -14, 0)), (2.6, (3, -14, 0), 'lin'), (2.9, (-1, -13, 0)), (3.2, (0, -12, 0)), (4.0, O)], lambda t: pulse(t, .8, 3.4, .5, .5) * (noise(t, 4, 1.3, 9) * X + noise(t, 4, 1.1, 10) * Y)), [(0, O), (.9, (0, .035, .01)), (3.2, (0, .03, .01)), (4.0, O)]), 'trigger': dict(rot=[(1.2, O), (1.8, (6, 0, 0)), (2.8, (6, 0, 0)), (3.1, O)])}, loop=False, sound='servo', soundAt=.1)
m.done('Fire', 'Reload', 'Rack The Upper', 'Heavy Aim')
