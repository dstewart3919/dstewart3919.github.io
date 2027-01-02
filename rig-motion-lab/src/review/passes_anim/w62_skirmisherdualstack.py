from _propsB_lib import *
m = Prop('w62_skirmisherdualstack'); m.grip = [0, .3, -.09]      # high-capacity pistol
m.part('trigger', m.sel(parts=[7]), [0, .3435, -.0235]); fl = m.fl
magazine(m, [0, .243, -.0985], 13, (.021, .092, .036), pads=[18])
m.cut('slide', [[-1, .3648, -1], [1, 1, .1342]], ['y0'], [0, .38, 0], skip=fl + [4, 14])
m.cyl([0, .379, -.03], [0, .379, .1345], .0062, bone='weapon', color=(.13, .13, .135), rough=.3, metal=.9); m.cyl([0, .3695, 0], [0, .3695, .124], .0022, bone='weapon', color=STEEL, rough=.4, metal=.9, segs=12); m.casing([0, .379, -.01], .0046, .019)
shoot(m, 'Fire', .1, 1.0, 10); T = [.12, .3, .47, .66, .82]
shoot(m, 'Rapid Fire', T, 1.8, 7, back=.014, f=4.5, d=10, yaw=1.5)
magswap(m, 'Reload', 2.6, pose=(2, -26, -30), out=.45, back=1.1, home=1.5, release=1.85, slam=6)
b = (0, 0, -.034)
m.play('Clear Jam', 3.0, {'weapon': m.aim(add(kick(.15, 8, 3.2, 8), [(0, O), (.5, O), (.8, (-6, -28, -34)), (1.0, (-13, -28, -34), 'out'), (1.2, (-6, -28, -34)), (1.75, (-6, -28, -52)), (2.15, (-4, -24, -30)), (3.0, O)]), [(0, O), (.5, O), (.8, (0, .035, 0)), (1.0, (0, .044, 0), 'out'), (1.2, (0, .035, 0)), (2.15, (0, .03, 0)), (3.0, O)]),
    'slide': dict(move=[(.15, O), (.19, (0, 0, -.022), 'out'), (.23, (0, 0, -.012)), (1.5, (0, 0, -.012)), (1.68, b, 'out'), (1.85, b), (1.92, O, 'in')]), 'trigger': dict(rot=pulls([.15, .42], 14)), 'flash': m.flash(.15), 'mag': dict(move=[(0, O), (.15, O), (.2, tuple(-m.mup * .004)), (.95, tuple(-m.mup * .004)), (1.0, O, 'in')]), 'case': m.fly(1.68, (-.35, .9, -.1), .36, 1.5)}, loop=False, sound='shot', soundAt=.15)
m.done('Fire', 'Rapid Fire', 'Reload', 'Clear Jam')
