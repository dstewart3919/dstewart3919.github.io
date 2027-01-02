from _propsB_lib import *
m = Prop('w54_compactcarry'); m.grip = [0, .3, -.088]            # small carry pistol: snappy, light
m.part('trigger', m.sel(parts=[8]), [0, .342, -.0145]); magazine(m, [0, .242, -.0905], 11, (.019, .088, .036), pads=[22])
m.cut('slide', [[-1, .3665, -1], [1, 1, .1288]], ['y0'], [0, .38, 0], skip=m.fl + [5, 17])
m.cyl([0, .3785, -.03], [0, .3785, .1295], .0062, bone='weapon', color=(.13, .13, .135), rough=.3, metal=.9); m.casing([0, .3785, -.005], .0043, .017)
shoot(m, 'Fire', .08, .9, 15, back=.022, slide=.03, f=4, d=9.5)
magswap(m, 'Reload', 2.2, pose=(-14, -20, -24), out=.35, back=.85, home=1.2, release=1.4, slide=.03, open_=.2, slam=8)
q = [(0, O), (.25, (38, 10, 0)), (.5, (40, 12, 0)), (.72, (-8, -10, 0), 'snap'), (1.0, (0, -8, 0)), (2.0, (0, -8, 0)), (2.7, O)]
m.play('Quick Draw', 2.7, {'weapon': m.aim(add(q, kick([1.05, 1.3], 11, 4, 9, 2)), add([(0, O), (.25, (0, -.0, -.03)), (.5, (0, 0, -.03)), (.72, (0, .05, .03), 'snap'), (1.0, (0, .035, .02)), (2.0, (0, .035, .02)), (2.7, O)], shove([1.05, 1.3], .018))), 'slide': dict(move=cycle([1.05, 1.3], .03)), 'trigger': dict(rot=pulls([1.05, 1.3])), 'flash': m.flash([1.05, 1.3]), 'case': m.fly([1.05, 1.3])}, loop=False, sound='shot', soundAt=1.05)
m.play('Press Check', 2.2, {'weapon': m.aim([(0, O), (.4, (-4, -34, -30)), (1.4, (-4, -32, -28)), (2.2, O)], [(0, O), (.4, (0, .03, 0)), (1.4, (0, .03, 0)), (2.2, O)]), 'slide': dict(move=[(.5, O), (.75, (0, 0, -.013)), (1.15, (0, 0, -.013)), (1.2, O, 'in')])}, loop=False, sound='clack', soundAt=1.19)
m.done('Fire', 'Reload', 'Quick Draw', 'Press Check')
