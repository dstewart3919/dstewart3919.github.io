from _propsB_lib import *
m = Prop('w60_patrolrevolver'); m.grip = [0, .31, -.085]          # snub police revolver: double action, swing-out cylinder
m.part('hammer', m.sel(parts=[8]), [0, .371, -.047]); m.part('trigger', m.sel(parts=[10]), [0, .333, -.024])
m.delete(m.sel(parts=[22, 23, 24, 25]))
m.cylinder(-.0272, .0282, .3665, .0218, (.3435, .3893, -.0276, .0286), skip=m.fl)
def shots(name, T, dur, deg, k=1, **kw):
    m.play(name, dur, {'weapon': m.aim(kick(T, deg, 3.4, 8, roll=1.5), shove(T, .02, .004, 3.4, 8)), 'trigger': dict(rot=pulls(T, 20, .2 / k, .12)), 'hammer': hammer(T, 26, 9, .2 / k), 'cyl': step(T, took=.17 / k, lead=.02, reset=dur - .01), 'flash': m.flash(T)}, loop=False, sound='shot', soundAt=T[0], **kw)
shots('Fire', [.28], 1.3, 17); shots('Rapid Fire', [.24, .58, .92], 1.9, 13, 1.1)
swing(m, 'Reload', 3.4)
swing(m, 'Cylinder Spin', 3.0, pose=(-6, -14, 4), eject=1.5, load=.75, shutat=2.35, back=0, spin_=3, flick=16)
aimk = [(0, O), (.5, (-3, -14, 0), 'back'), (2.4, (-2, -12, 0)), (3.2, O)]
m.play('Take Aim', 3.2, {'weapon': m.aim(add(aimk, lambda t: pulse(t, .5, 2.6, .3, .4) * (noise(t, 3.2, .5, 1) * X + noise(t, 3.2, .6, 2) * Y)), [(0, O), (.5, (0, .035, .01), 'back'), (2.4, (0, .035, .01)), (3.2, O)]), 'hammer': dict(rot=[(.9, O), (1.15, (-26, 0, 0), 'back'), (2.1, (-26, 0, 0)), (2.45, O)]), 'cyl': dict(rot=[(.9, O), (1.12, (0, 0, 60), 'back'), (3.18, (0, 0, 60)), (3.2, O, 'hold')]), 'trigger': dict(rot=[(1.3, O), (1.6, (5, 0, 0)), (2.1, (5, 0, 0)), (2.4, O)])}, loop=False, sound='clack', soundAt=1.14)
m.done('Fire', 'Rapid Fire', 'Reload', 'Cylinder Spin', 'Take Aim')
