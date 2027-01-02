from _propsB_lib import *
m = Prop('w63_riotpump'); m.grip = [0, .3, -.2]                  # pump shotgun
m.part('trigger', m.sel(parts=[19]), [0, .333, -.113])
m.cut('pump', [[-1, -1, .1485], [1, .3925, .3985]], ['y1', 'z0', 'z1'], [0, .355, .27], skip=flagged(m))
m.cyl([0, .362, .06], [0, .362, .42], .0135, bone='weapon', color=(.05, .05, .055), rough=.35, metal=.85)
m.box([0, .369, .17], [.0335, .006, .16], bev=.001, bone='pump', color=(.09, .09, .095), rough=.4, metal=.85)            # action bars into the receiver
m.casing([0, .397, .02], .0088, .05, color=(.35, .03, .03)); shell(m, 'shell', [0, .352, -.01], .0088, .05)
bk = .054
def fire(name, T, dur, deg, lead=.2, **kw):
    J = jerk(T, 3, .012, lead); m.play(name, dur, {'weapon': m.aim(add(kick(T, deg, 2.4, 6.5), J[0]), add(shove(T, .06, .012, 2.4, 6.5), J[1])), 'trigger': dict(rot=pulls(T, 14)), 'pump': dict(move=pump(T, bk, lead=lead)), 'flash': m.flash(T, .06), 'case': m.fly([a + lead + .05 for a in T], (-.5, .75, -.15), .34, 1.3)}, loop=False, sound='boom', soundAt=T[0])
fire('Fire', [.12], 1.5, 12, .34); fire('Slam Fire', [.15, .62, 1.09], 2.3, 9, .1)
J = jerk([.25], 5, .02, .1)
m.play('Rack The Pump', 1.6, {'weapon': m.aim(add(J[0], [(0, O), (.25, (-6, -10, 0)), (.95, (-5, -10, 0)), (1.6, O)]), add(J[1], [(0, O), (.25, (0, .03, 0)), (.95, (0, .03, 0)), (1.6, O)])), 'pump': dict(move=pump([.25], bk, .12, .1, .12, .1)), 'case': m.fly([.42], (-.5, .7, -.15), .34, 1.3)}, loop=False, sound='clack', soundAt=.45)
S = [.75, 1.4, 2.05]; far = np.array([0, -.12, .06]); near = np.array([0, -.035, .012])
sh = [(0, O)] + [q for a in S for q in ((a - .02, tuple(far)), (a + .22, tuple(near)), (a + .36, O, 'in'), (a + .5, O))]
sc = [(0, (.01,) * 3)] + [q for a in S for q in ((a - .02, (.01,) * 3), (a + .08, (1, 1, 1)), (a + .36, (1, 1, 1)), (a + .37, (.01,) * 3, 'hold'))]
m.play('Load Shells', 3.6, {'weapon': m.aim(add([(0, O), (.55, (-12, -22, 48), 'io'), (2.7, (-12, -22, 48)), (3.6, O)], lambda t: sum(spring(t, a + .35, -2.2, 4, 10) for a in S) * X), add([(0, O), (.55, (0, .06, 0)), (2.7, (0, .06, 0)), (3.6, O)], lambda t: sum(spring(t, a + .35, .008, 4, 10) for a in S) * Y), at=m.mid), 'shell': dict(move=sh, scale=sc, rot=lambda t: X * -12)}, loop=False, sound='clack', soundAt=1.1)
m.done('Fire', 'Rack The Pump', 'Slam Fire', 'Load Shells')
