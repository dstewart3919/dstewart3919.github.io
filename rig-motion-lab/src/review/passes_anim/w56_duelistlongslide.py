from _propsB_lib import *
m = Prop('w56_duelistlongslide'); m.grip = [0, .3, -.125]        # long target pistol: slow, precise, hammer fired
m.part('hammer', m.sel(parts=[21]), [0, .3655, -.1625]); m.part('trigger', m.sel(parts=[23]), [0, .342, -.0545]); magazine(m, [0, .249, -.1385], 16, (.016, .088, .034), pads=[14])
m.cut('slide', [[-1, .3557, -1], [1, 1, .1602]], ['y0'], [0, .37, 0], skip=m.fl + [18])
m.cyl([0, .3672, -.06], [0, .3672, .16], .0066, bone='weapon', color=(.2, .2, .21), rough=.25, metal=.95); m.casing([0, .3672, -.045], .0045, .018)
sl = .044; ham = lambda a: {'hammer': dict(rot=[(0, (0, 0, 0)), (a - .02, O), (a, (16, 0, 0), 'in'), (a + .03, (-14, 0, 0), 'out'), (a + .3, O)])}
shoot(m, 'Fire', .2, 1.3, 9, slide=sl, f=2.4, d=6, trig=10, extra=ham(.2)); magswap(m, 'Reload', 3.2, pose=(-4, -32, -14), out=.6, back=1.55, home=2.05, release=2.45, slide=sl, slam=3)
m.play('Duelist Salute', 4.2, {'weapon': m.aim(add([(0, O), (.7, (-50, -14, 0), 'back'), (1.7, (-50, -14, 0)), (2.3, (3, -14, 0), 'io'), (2.5, (0, -14, 0)), (3.4, (0, -14, 0)), (4.2, O)], kick(2.95, 9, 2.4, 6)), add([(0, O), (.7, (0, .015, .02)), (1.7, (0, .015, .02)), (2.3, (0, .03, .0)), (3.4, (0, .03, 0)), (4.2, O)], shove(2.95, .025, .004, 2.4, 6)), at=[0, .31, -.11]), 'slide': dict(move=cycle(2.95, sl)), 'trigger': dict(rot=pulls(2.95, 10, .3)), 'flash': m.flash(2.95), 'case': m.fly(2.95), **ham(2.95)}, loop=False, sound='shot', soundAt=2.95)
m.play('Set The Hammer', 2.6, {'weapon': m.aim([(0, O), (.4, (-6, -22, 8)), (1.9, (-5, -22, 8)), (2.6, O)], [(0, O), (.4, (0, .02, 0)), (1.9, (0, .02, 0)), (2.6, O)]), 'hammer': dict(rot=[(.5, O), (.75, (17, 0, 0)), (1.0, (17, 0, 0)), (1.35, (-12, 0, 0), 'back'), (1.7, O)]), 'trigger': dict(rot=[(.5, O), (.72, (9, 0, 0)), (.95, (9, 0, 0)), (1.2, O)])}, loop=False, sound='clack', soundAt=1.3)
m.done('Fire', 'Reload', 'Duelist Salute', 'Set The Hammer')
