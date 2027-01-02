from _propsB_lib import *
m = Prop('w67_bullpupbreacher'); m.grip = [0, .29, -.09]         # bullpup: magazine behind the grip, the whole fore-end slides
m.part('trigger', m.sel(parts=[42]), [0, .3565, .0015])
m.cut('mag', [[-1, -1, -.248], [1, .3222, -.146]], ['y1'], [0, .322, -.195], skip=flagged(m)); m.mup = Y; m.mL = .12
m.box([0, .347, -.2], [.024, .055, .07], bev=.003, bone='mag', color=(.05, .05, .055), rough=.45, metal=.6); shell(m, 'top', [0, .3745, -.2], .0095, .056, color=(.05, .2, .08), parent='mag')
m.cut('fore', [[-1, -1, .1205], [1, .4262, .3372]], ['y1', 'z0'], [0, .38, .22], skip=flagged(m), only=lambda P: P[:, 2] < .3372)
m.rig([k & ~np.isin(l, flagged(m)) for k, l in zip(m.sel(box=[[-1, .33, .332], [1, .372, .37]]), m.L)], 'fore')
m.cyl([0, .3935, .08], [0, .3935, .35], .0125, bone='weapon', color=(.06, .06, .065), rough=.3, metal=.9); m.cyl([0, .355, .08], [0, .355, .3345], .0095, bone='weapon', color=(.1, .1, .105), rough=.35, metal=.85); m.casing([0, .392, -.13], .0095, .054, color=(.05, .2, .08))
bk = .058
def fire(name, T, dur, deg, lead=.2, extra=(None, None), shot=None):
    J = jerk(T, 3, .012, lead); m.play(name, dur, {'weapon': m.aim(add(kick(T, deg, 2.8, 7.5, roll=-1), J[0], extra[0]), add(shove(T, .055, .008, 2.8, 7.5), J[1], extra[1])), 'trigger': dict(rot=pulls(T, 14)), 'fore': dict(move=pump(T, bk, lead=lead)), 'flash': m.flash(T, .06), 'case': m.fly([a + lead + .05 for a in T], (-.6, .6, -.1), .34, 1.3)}, loop=False, sound='boom', soundAt=T[0])
fire('Fire', [.1], 1.4, 9, .3)
magswap(m, 'Reload', 3.4, pose=(-6, -24, -14), out=.55, back=1.5, home=2.0, lift=.05, slide=0, drop=1.05, at=m.mid, slam=4, tr={'fore': dict(move=[(2.35, O), (2.48, (0, 0, -bk), 'out'), (2.56, (0, 0, -bk)), (2.68, O, 'io')])})
fire('Breach The Door', [.95, 1.5], 2.9, 8, .1, ([(0, O), (.3, (6, -8, 0)), (.42, (-3, -8, 0), 'out'), (.7, (4, -10, 0)), (2.1, (4, -10, 0)), (2.9, O)], [(0, O), (.3, (0, .03, -.09)), (.41, (0, .035, .07), 'in'), (.5, (0, .03, .03), 'out'), (.7, (0, .035, 0)), (2.1, (0, .035, 0)), (2.9, O)]))
J = jerk([.3], 5, .02, .1)
m.play('Work The Slide', 2.0, {'weapon': m.aim(add(J[0], [(0, O), (.3, (-8, -18, 14)), (1.2, (-7, -18, 12)), (2.0, O)]), add(J[1], [(0, O), (.3, (0, .04, 0)), (1.2, (0, .04, 0)), (2.0, O)]), at=m.mid), 'fore': dict(move=pump([.3], bk, .12, .3, .12, .1)), 'case': m.fly([.48], (-.6, .6, -.1), .25, 1.)}, loop=False, sound='clack', soundAt=.5)
m.done('Fire', 'Work The Slide', 'Reload', 'Breach The Door')
