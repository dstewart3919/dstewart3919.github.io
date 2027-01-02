from _propsB_lib import *
m = Prop('w26_wardenrevolver'); m.grip = [0, .3, -.1]             # armoured revolver with a lamp under the barrel
m.move(m.sel(parts=[28, 32]) if 0 else m.sel(parts=[28]), [0, -.0035, 0])
m.cut('hammer', [[-1, .3525, -.1], [1, .5, -.0795]], ('y0', 'z1'), [0, .3535, -.0775], skip=m.fl)
m.cut('trigger', [[-1, .3040, -.0495], [1, .3252, -.0325]], ('y1', 'y0'), [0, .326, -.0425])
m.cylinder(-.0538, -.0047, .3533, .0192, (.3345, .3722, -.0545, -.0040), skip=[int(m.L[i][k][0]) for i, k in enumerate(m.sel(bone='flash')) if k.any()], clip=(.85, 1.06))
def fire(name, T, dur, deg, pow=1.):
    m.play(name, dur, {'weapon': m.aim(kick(T, deg, 2.7, 6.5, roll=-2), shove(T, .028, .006, 2.7, 6.5)), 'trigger': dict(rot=pulls(T, 12, .16, .13)), 'hammer': hammer(T, 24, 6, .22), 'cyl': step(T, took=.18, lead=.03, reset=dur - .01), 'flash': m.flash(T, .055)}, loop=False, sound='boom', soundAt=T[0], glow=[(0, 1)] + [q for a in T for q in ((a, 1), (a + .01, 1.8), (a + .2, 1))])
fire('Fire', [.3], 1.5, 20); fire('Double Tap', [.3, .66], 1.9, 15)
swing(m, 'Reload', 3.2, pose=(-6, -24, 10), out=(.4, .62), eject=.95, load=1.55, shutat=2.5, lift=.03)
m.play('Lamp Sweep', 5.0, {'weapon': m.aim(add([(0, O), (.6, (4, -20, 0)), (1.9, (6, -42, 0)), (3.3, (3, 6, 0)), (4.1, (0, 0, 0)), (5.0, O)], lambda t: pulse(t, .3, 4.6, .5, .6) * noise(t, 5, .8, 3) * X), [(0, O), (.6, (0, .035, 0)), (4.1, (0, .035, 0)), (5.0, O)])}, loop=False, sound='clack', soundAt=.5, glow=[(0, 1), (.45, 1), (.5, 0), (.62, 2), (4.2, 2), (4.3, .4), (4.5, 1)])
m.play('Chamber Whirl', 3.0, {'weapon': m.aim([(0, O), (.35, (-10, -16, 0), 'back'), (2.3, (-8, -18, 0)), (3.0, O)], [(0, O), (.35, (0, .02, 0)), (2.3, (0, .02, 0)), (3.0, O)]), 'cyl': dict(rot=lambda t: np.outer(-360 * 7 * (1 - (1 - np.clip((t - .4) / 1.9, 0, 1)) ** 2.2), Z)), 'hammer': dict(rot=[(.1, O), (.35, (-12, 0, 0)), (2.25, (-12, 0, 0)), (2.32, (4, 0, 0), 'in'), (2.5, O)])}, loop=False, sound='servo', soundAt=.4)
m.done('Fire', 'Double Tap', 'Reload', 'Lamp Sweep', 'Chamber Whirl')
