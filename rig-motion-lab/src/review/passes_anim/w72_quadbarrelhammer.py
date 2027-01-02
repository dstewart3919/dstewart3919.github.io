from _propsC_kit import *
g = Gun('w72_quadbarrelhammer'); g.trigger(47); b = g.ids(z=(.09, .7)); piv = [0, .333, .09]; g.mv('barrels', b, piv); g.box([0, .385, .095], [.06, .085, .008], bev=.001, bone='weapon', **DARK); g.cyl([-.028, .335, .088], [.028, .335, .088], .006, bone='weapon', segs=14, **STEEL); g.box([0, .345, .115], [.03, .02, .04], bone='barrels', **BLACK)
g.bone('shells', 'barrels', [0, .383, .13])
for x in (-.0195, .0195):
    for y in (.36, .407): g.cyl([x, y, .0935], [x, y, .112], .0142, bone='shells', segs=16, **BRASS); g.cyl([x, y, .1115], [x, y, .165], .0132, bone='shells', segs=16, **RED)
g.fire('Fire', [.06], 1.3, kick=10, back=.034, f=2.5, d=6, sound='boom')
s = [.06, .13, .2, .27]
g.fire('Quad Blast', s, 2.2, kick=5, back=.02, f=1.9, d=4.2, climb=7, yaw=2, roll=2, sound='boom', auto=True)
g.play('Break and Reload', 3.4, {'barrels': dict(rot=[(0, O), (.45, O), (.8, (40, 0, 0), 'in'), (.88, (35, 0, 0)), (.96, (38, 0, 0)), (2.5, (38, 0, 0)), (2.75, (-1, 0, 0), 'in'), (2.82, O)]), 'shells': dict(move=[(0, O), (.95, O), (1.2, (0, .03, -.13), 'out'), (1.35, (.02, .0, -.17), 'in'), (1.36, (0, .02, -.16), 'hold'), (1.75, (0, .008, -.13)), (2.2, (0, 0, -.02)), (2.3, O, 'in')], rot=[(0, O), (1.2, O), (1.35, (-50, 0, 10)), (1.36, O, 'hold')], scale=[(0, (1, 1, 1)), (1.22, (1, 1, 1)), (1.35, (.01, .01, .01)), (1.45, (.01, .01, .01)), (1.65, (1, 1, 1), 'out')]),
    'weapon': g.carry(3.4, (-10, 12, 6), (0, .06, 0), .4, .5, [(.8, (4, 0, 0), 2.5, 6), (2.3, (2, 0, 0), 5, 9), (2.75, (-7, 0, 1), 3, 6)])}, loop=False, sound='clack', soundAt=2.75)
g.play('Check Chambers', 2., {'barrels': dict(rot=[(0, O), (.4, O), (.75, (17, 0, 0)), (1.25, (18, 0, 0)), (1.42, O, 'in')]), 'weapon': g.carry(2., (6, 22, 14), (0, .04, 0), .4, .45, [(1.42, (-4, 0, 2), 4, 8)])}, loop=False, sound='clack', soundAt=1.42)
g.look('Inspect', [(.8, (-12, 42, 8), (0, .06, 0)), (1.7, (-10, 36, 6), (0, .06, 0)), (2.5, (4, -30, 20), (0, .04, 0)), (3.2, (3, -26, 18), (0, .04, 0))])
g.done('Fire', 'Quad Blast', 'Break and Reload', 'Check Chambers', 'Inspect')
