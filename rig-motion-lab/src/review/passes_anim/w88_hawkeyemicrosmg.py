from _propsC_kit import *
g = Gun('w88_hawkeyemicrosmg'); g.trigger(35); g.mag([9, 16, 29]); g.mv('grip', [7, 15, 30], [0, .366, .178]); g.mv('sight', g.ids(11, 12, 33, y=(.435, .48), z=(.2, .25)), [0, .4385, .226]); g.port((.0365, .0865, .4095, .4245), depth=.002)
g.fire('Fire', [.05], .75, kick=4.2, back=.013, f=4.2, d=9, cyc=.07)
s = [.05 + .068 * i for i in range(10)]
g.fire('Full Auto', s, 1.6, kick=2, back=.008, f=6.5, d=12, climb=5, yaw=1.4, roll=.8, cyc=.055, auto=True)
g.swap('Reload', 'drop', 2., .12, (-16, 14, 12), .1)
g.play('Fold Foregrip', 2.2, {'grip': dict(rot=[(0, O), (.4, O), (.72, (-82, 0, 0), 'in'), (.8, (-75, 0, 0)), (.88, (-79, 0, 0)), (1.3, (-79, 0, 0)), (1.65, (4, 0, 0), 'in'), (1.75, O)]), 'weapon': g.carry(2.2, (-6, 18, 6), (0, .05, 0), .35, .4, [(.72, (2.5, 0, 0), 4, 8), (1.65, (-2.5, 0, 0), 4, 8)])}, loop=False, sound='clack', soundAt=.72)
g.play('Flip Sight', 1.9, {'sight': dict(rot=[(0, O), (.45, O), (.66, (-86, 0, 0), 'in'), (.74, (-80, 0, 0)), (.82, (-84, 0, 0)), (1.2, (-84, 0, 0)), (1.42, (3, 0, 0), 'snap'), (1.5, O)]), 'weapon': g.carry(1.9, (5, 34, 8), (0, .03, 0), .35, .4, [(.66, (1, 0, 0)), (1.3, (-1, 0, 0))])}, loop=False, sound='clack', soundAt=.66)
g.rack('Rack Bolt', 1.4, (-7, 24, 14))
g.done('Fire', 'Full Auto', 'Reload', 'Fold Foregrip', 'Flip Sight', 'Rack Bolt')
