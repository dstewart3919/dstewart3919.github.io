from _propsB_lib import *
m = Prop('w57_marshalsingleaction'); m.grip = [0, .31, -.13]      # open-top single action with a loading lever under the barrel
m.part('hammer', m.sel(parts=[9]), [0, .355, -.0955]); m.part('trigger', m.sel(parts=[10]), [0, .32, -.068])
m.part('lever', m.sel(parts=[8, 11]), [0, .3545, .046]); m.delete(m.sel(parts=[32, 33, 34, 35]))
m.cylinder(-.0903, -.0222, .358, .0196, (.3393, .5, -.0908, -.0216), skip=m.fl, crane=False, clip=(.8, 1.02))
m.cyl([0, .358, -.093], [0, .358, .0], .0042, bone='weapon', color=(.3, .3, .31), rough=.35, metal=.9)                              # the pin the cylinder turns on
m.box([0, .3505, .036], [.0085, .012, .022], bev=.002, bone='weapon', color=(.2, .2, .21), rough=.5, metal=.8)
m.bone('rammer', 'weapon', [0, .345, .02]); m.cyl([0, .344, -.018], [0, .344, .03], .0038, bone='rammer', color=(.3, .3, .31), rough=.4, metal=.9)
def cock(T, w=.3): return hammer(T, 34, 10, w, .06)
m.play('Fire', 1.8, {'weapon': m.aim(add(kick(.62, 21, 2.3, 5.5, roll=2), [(0, O), (.2, O), (.4, (-3, 0, 0)), (.6, O)]), shove(.62, .03, .008, 2.3, 6)), 'hammer': cock([.62]), 'cyl': step([.55], took=.24, reset=1.79), 'trigger': dict(rot=pulls(.62, 14, .08, .14)), 'flash': m.flash(.62, .06)}, loop=False, sound='shot', soundAt=.62)
F = [.4 + .21 * i for i in range(6)]
m.play('Fan The Hammer', 2.3, {'weapon': m.aim(add(kick(F, 7, 4.2, 9, roll=2), [(0, O), (.3, (0, -8, 0)), (1.6, (-4, -10, 0)), (2.3, O)]), add(shove(F, .012, .004, 4.2, 9), [(0, O), (.3, (0, .015, 0)), (1.6, (0, .02, 0)), (2.3, O)])), 'hammer': hammer(F, 32, 8, .13, 0, .06), 'cyl': step(F, took=.12, lead=.02), 'trigger': dict(rot=[(.2, O), (.32, (14, 0, 0)), (1.6, (14, 0, 0)), (1.85, O)]), 'flash': m.flash(F, .04)}, loop=False, sound='shot', soundAt=.4)
R = [1.0, 1.75, 2.5]
push = lambda t: sum(pulse(t, a, a + .42, .2, .18) for a in R)
m.play('Load Chambers', 3.9, {'weapon': m.aim([(0, O), (.5, (-10, -26, 8)), (3.2, (-10, -26, 8)), (3.9, O)], [(0, O), (.5, (0, .04, 0)), (3.2, (0, .04, 0)), (3.9, O)], at=m.mid), 'lever': dict(rot=lambda t: X * (pulse(t, .5, 3.3, .3, .3) * 16 + push(t) * 26)), 'rammer': dict(move=lambda t: -Z * push(t) * .012), 'cyl': step([a - .06 for a in R], took=.2, reset=3.89), 'hammer': dict(rot=[(.2, O), (.45, (-16, 0, 0)), (3.2, (-16, 0, 0)), (3.5, O)])}, loop=False, sound='clack', soundAt=1.2)
tw = lambda t: 720 * ramp(t, .35, 1.7) * Y
m.play('Finger Twirl', 2.6, {'weapon': m.aim(add(tw, [(0, O), (.35, (-6, 0, 70)), (1.7, (8, 0, 62)), (2.0, (-5, 0, -6), 'out'), (2.6, O)]), [(0, O), (.35, (0, .06, 0)), (1.0, (0, .09, 0)), (1.7, (0, .055, 0)), (2.6, O)], at=[0, .315, -.045])}, loop=False, sound='whoosh', soundAt=.4)
m.done('Fire', 'Fan The Hammer', 'Load Chambers', 'Finger Twirl')
