from _propsC_kit import *
g = Gun('w75_whirlwindminigun'); g.trigger(59); print('spin c', g.cluster(g.ids(z=(.222, .7)))); lo, hi = g.mag([0, 23, 37], neck=.03, up=[0, 1, 0], wide=.5, rounds=True); g.mv('grip', [14, 15, 49], [0, .462, 0]); g.mv('belt', list(range(60, 76)), [0, .35, -.03])
ys = sorted(g.bb([i])[0][1] for i in range(60, 68)); p = float(np.mean(np.diff(ys))); print('pitch', p, ys)
def belt(sh): 
    K = [(0, O)]
    for s in sh: K += [(s, O), (s + .05, (0, p, 0)), (s + .054, O, 'hold')]
    return {'belt': dict(move=K)}
g.case([0, .36, -.02])
s = [.95 + .07 * i for i in range(16)]
g.gat('Fire', s, 3.4, 9, (.1, .95), ex=belt(s), climb=2.5, out=.15, sound='shot')
s2 = [.7 + .075 * i for i in range(6)]
g.gat('Short Burst', s2, 2.2, 4, (.1, .75), ex=belt(s2), climb=1.5, out=.15)
g.spinup('Spin Up', 3.4, 9, 1.4, 1.9)
g.swap('Swap Ammo Box', 'pull', 3.2, .16, (-4, 12, 8), .15, side=.03, ex={'spin': dict(rot=spin(lambda t: .5 * ramp(t, 2.1, 2.5)[:, 0] + .5 * ramp(t, 2.6, 3.1)[:, 0], 'z')), 'belt': dict(move=[(0, O), (2.1, O), (2.2, (0, p, 0)), (2.204, O, 'hold'), (2.3, (0, p, 0)), (2.304, O, 'hold'), (2.4, (0, p, 0)), (2.404, O, 'hold')])})
g.play('Carry Handle', 2.4, {'grip': dict(rot=[(0, O), (.4, O), (.8, (0, 0, -92), 'in'), (.88, (0, 0, -84)), (.96, (0, 0, -90)), (1.4, (0, 0, -90)), (1.85, (0, 0, 3)), (1.95, O)]), 'weapon': g.carry(2.4, (3, 14, 6), (0, .02, 0), .4, .4, [(.8, (0, 0, -2.5), 3, 6), (1.86, (0, 0, 2.5), 3, 6)])}, loop=False, sound='clack', soundAt=.8)
g.done('Fire', 'Short Burst', 'Spin Up', 'Swap Ammo Box', 'Carry Handle')
