from _propsB_lib import *
m = Prop('w58_tigerstripeauto'); m.grip = [0, .3, -.1]           # camouflaged pistol with a lamp and a threaded barrel
m.part('trigger', m.sel(parts=[13]), [0, .345, -.0315]); magazine(m, [0, .239, -.107], 16, (.02, .092, .038), pads=[24])
fl = m.fl; m.cut('hammer', [[-1, .3768, -1], [1, .3935, -.1402]], ['y0', 'z1'], [0, .377, -.138], skip=fl)
skip = [int(m.L[i][k][0]) for i, k in enumerate(m.sel(bone='flash')) if k.any()]
m.cut('slide', [[-1, .3661, -1], [1, 1, .1228]], ['y0'], [0, .38, 0], skip=skip, only=lambda P: P[:, 2] < .1228); 
m.rig(m.sel(bone='slide', box=[[-1, .3768, -1], [1, .3935, -.1402]]), 'slide')
m.cyl([0, .379, -.04], [0, .379, .124], .0066, bone='weapon', color=(.12, .12, .125), rough=.3, metal=.9); m.casing([0, .379, -.02], .0046, .019)
ham = lambda T: dict(rot=[(0, O)] + [q for a in np.atleast_1d(T) for q in ((a - .015, O), (a, (12, 0, 0), 'in'), (a + .03, (-16, 0, 0), 'out'), (a + .09, O))])
shoot(m, 'Fire', .12, 1.1, 12, extra={'hammer': ham(.12)}); D = [.12 + .13 * i for i in range(7)]
shoot(m, 'Mag Dump', D, 1.9, 5, back=.01, f=5.5, d=11, extra={'hammer': ham(D)}, pre=[(0, O), (.12, O), (.9, (-7, -3, 0), 'out'), (1.2, (-7, -3, 0)), (1.9, O)])
magswap(m, 'Reload', 2.8, pose=(-10, -26, -20)); G = [(0, 1), (.5, 1)]
for i in range(9): G += [(.52 + i * .22, 2), (.6 + i * .22, 2), (.62 + i * .22, .05), (.72 + i * .22, .05)]
m.play('Lamp Strobe', 3.2, {'weapon': m.aim(add([(0, O), (.4, (0, -12, -4)), (1.4, (3, -30, -2)), (2.4, (-2, 8, 0)), (3.2, O)], lambda t: pulse(t, .3, 2.9, .3, .4) * noise(t, 3.2, .7, 7) * X), [(0, O), (.4, (0, .03, .01)), (2.4, (0, .03, .01)), (3.2, O)])}, loop=False, sound='clack', soundAt=.5, glow=G + [(2.6, 1), (3.2, 1)])
m.done('Fire', 'Mag Dump', 'Reload', 'Lamp Strobe')
