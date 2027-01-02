from _propsB_lib import *
m = Prop('w52_magnumjudge'); m.grip = [0, .31, -.14]             # long heavy revolver: slow single-action shot, big recoil
m.part('hammer', m.sel(parts=[10]), [0, .371, -.101]); m.part('trigger', m.sel(parts=[13]), [0, .325, -.066])
m.delete(m.sel(parts=[31, 32, 33, 34]))
m.cylinder(-.0813, -.0228, .3585, .0222, (.3367, .3803, -.0818, -.0222), skip=m.fl)
T = .85
m.play('Fire', 2.3, {'weapon': m.aim(add(kick(T, 30, 1.9, 4.2, roll=3), [(0, O), (.3, O), (.5, (-2.5, 0, 0)), (.75, (0, 0, 0)), (2.3, O)]), shove(T, .05, .012, 1.9, 4.5)), 'hammer': dict(rot=[(.22, O), (.5, (-30, 0, 0), 'back'), (T - .02, (-30, 0, 0)), (T, (9, 0, 0), 'in'), (T + .1, (9, 0, 0)), (T + .3, O)]),
    'cyl': step([.52], took=.26, reset=2.29), 'trigger': dict(rot=pulls(T, 16, .12, .2)), 'flash': m.flash(T, .07)}, loop=False, sound='boom', soundAt=T)
swing(m, 'Reload', 4.0, pose=(-4, -34, 5), out=(.55, .95), eject=1.35, load=2.1, shutat=3.2, lift=.04, back=.05, flick=6)
m.play('Cylinder Roulette', 3.6, {'weapon': m.aim(add([(0, O), (.4, (-8, -16, 14), 'back'), (2.9, (-8, -16, 14)), (3.6, O)], lambda t: pulse(t, .5, 2.6, .1, 1.2) * wave(t, .09, .5) * X), [(0, O), (.4, (0, .03, 0)), (2.9, (0, .03, 0)), (3.6, O)]),
    'hammer': dict(rot=[(.2, O), (.4, (-14, 0, 0)), (2.7, (-14, 0, 0)), (2.76, (5, 0, 0), 'in'), (2.95, O)]), 'cyl': dict(rot=lambda t: np.outer(360 * 5 * (1 - (1 - np.clip((t - .55) / 2.1, 0, 1)) ** 2.6), Z))}, loop=False, sound='clack', soundAt=2.76)
hold = [(0, O), (.7, (2, -18, 0)), (2.6, (1, -14, 0)), (3.6, O)]
m.play('Showdown', 3.6, {'weapon': m.aim(add([(0, O), (.12, (6, 0, 0)), (.55, (-10, -18, -4), 'snap'), (.95, (0, -16, 0)), (2.7, (0, -15, 0)), (3.6, O)], lambda t: pulse(t, .9, 2.8, .3, .4) * (noise(t, 3.6, .7, 4) * X + noise(t, 3.6, .8, 5) * Y)), [(0, O), (.12, (0, -.004, 0)), (.55, (0, .05, .01), 'snap'), (2.7, (0, .045, .01)), (3.6, O)]),
    'hammer': dict(rot=[(1.0, O), (1.35, (-30, 0, 0), 'back'), (2.4, (-30, 0, 0)), (2.8, O)]), 'cyl': step([1.38], took=.3, reset=3.59), 'trigger': dict(rot=[(1.6, O), (2.0, (6, 0, 0)), (2.3, (6, 0, 0)), (2.6, O)])}, loop=False, sound='clack', soundAt=1.33)
m.done('Fire', 'Reload', 'Cylinder Roulette', 'Showdown')
