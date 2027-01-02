from _propsB_lib import *
m = Prop('w51_constableauto'); m.grip = [0, .3, -.09]            # service pistol
m.part('trigger', m.sel(parts=[9]), [0, .344, -.017]); magazine(m, [0, .239, -.0945], 11, (.019, .09, .036), pads=[23])
m.cut('slide', [[-1, .3668, -1], [1, 1, .1288]], ['y0'], [0, .38, 0], skip=m.fl + [5, 18])
m.cyl([0, .3785, -.03], [0, .3785, .1295], .0062, bone='weapon', color=(.13, .13, .135), rough=.3, metal=.9); m.cyl([0, .3703, 0], [0, .3703, .118], .0022, bone='weapon', color=STEEL, rough=.4, metal=.9, segs=12)
m.casing([0, .3785, -.012], .0046, .019)
shoot(m, 'Fire', .1, 1.0, 11); shoot(m, 'Double Tap', [.1, .34], 1.3, 10)
magswap(m, 'Reload', 2.7)
b = (0, 0, -.034)
m.play('Last Round', 2.6, {'weapon': m.aim(add(kick(.15, 12, 3.2, 8, 2), [(0, O), (.45, O), (.75, (-4, -24, -26)), (1.4, (-4, -24, -26)), (1.75, (-2, -8, -6)), (2.6, O)]), add(shove(.15, .02, .005), [(.45, O), (.75, (0, .025, 0)), (1.4, (0, .025, 0)), (2.6, O)])), 'trigger': dict(rot=pulls(.15)), 'flash': m.flash(.15), 'case': m.fly(.15),
    'slide': dict(move=[(.15, O), (.185, b, 'out'), (1.6, b), (1.63, (0, 0, -.037)), (1.7, O, 'in')])}, loop=False, sound='shot', soundAt=.15)
m.done('Fire', 'Double Tap', 'Reload', 'Last Round')
