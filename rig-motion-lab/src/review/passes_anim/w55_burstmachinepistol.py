from _propsB_lib import *
m = Prop('w55_burstmachinepistol'); m.grip = [0, .3, -.065]      # stocked machine pistol: sliding stock, folding front grip, three-round burst
m.part('trigger', m.sel(parts=[36]), [0, .333, -.0155])
m.cut('mag', [[-1, -1, -.12], [1, .2715, -.03]], ['y1'], [0, .272, -.068], skip=flagged(m)); T = 17
magazine(m, [0, .27, -.0705], T, (.017, .062, .026), name='mag2') if 0 else m.box(np.array([0, .3005, -.0615]), [.0165, .066, .026], bev=.0015, rot=rotm('x', T), bone='mag', color=(.05, .05, .055), rough=.45, metal=.6); m.mup = rotm('x', T) @ Y; m.mL = .066
m.cut('stock', [[-1, -1, -1], [1, 1, -.1012]], ['z1'], [0, .35, -.1012], skip=flagged(m))
for q in (1, -1): m.cyl([q * .0065, .353, -.115], [q * .0065, .353, -.055], .0024, bone='stock', color=(.12, .12, .125), rough=.3, metal=.9, segs=12)
m.cut('foregrip', [[-1, -1, .040], [1, .3335, .0905]], ['y1'], [0, .3335, .0455], skip=flagged(m))
m.bone('bolt', 'weapon', [.0155, .3625, -.03])
for q in (1, -1): m.box([q * .0135, .3625, -.03], [.006, .005, .012], bev=.0012, bone='bolt', color=(.12, .12, .125), rough=.35, metal=.85)
m.casing([0, .359, -.02], .0042, .016)
def burst(name, T, dur, deg, pre=None, hold=None):
    m.play(name, dur, {'weapon': m.aim(add(kick(T, deg, 6, 14, roll=.8, yaw=.8), kick(T[0], deg * 1.1, 1.8, 5), pre), add(shove(T, .008, .002, 6, 13), shove(T[0], .015, 0, 1.8, 5))), 'bolt': dict(move=cycle(T, .024, .02, .005, .03)), 'trigger': dict(rot=[(0, O), (T[0] - .04, O), (T[0], (14, 0, 0)), (T[-1] + .06, (14, 0, 0)), (T[-1] + .16, O)]), 'stock': dict(move=lambda t: sum(spring(t, a, .0012, 9, 14) for a in T) * Z), 'flash': m.flash(T, .03), 'case': m.fly(T, (-.45, 1., -.1), .06 if len(T) > 2 else .3, .6, .01) if 0 else m.fly([T[-1]], (-.45, 1.1, -.1))}, loop=False, sound='shot', soundAt=T[0])
burst('Burst', [.1, .17, .24], 1.1, 4); burst('Full Auto', [.1 + .075 * i for i in range(14)], 2.0, 3, [(0, O), (.1, O), (1.1, (-5, 2, 0), 'out'), (1.3, (-4, 2, 0)), (2.0, O)])
magswap(m, 'Reload', 2.8, pose=(-12, -26, -16), slide=0, slam=5, lift=.03, drop=1.05, tr={'bolt': dict(move=[(2.0, O), (2.1, (0, 0, -.024), 'out'), (2.2, (0, 0, -.024)), (2.25, O, 'in')])})
m.play('Stow And Deploy', 4.6, {'weapon': m.aim(add([(0, O), (.5, (-4, -24, 6)), (3.7, (-4, -24, 6)), (4.6, O)], lambda t: (spring(t, .95, -2, 4, 9) + spring(t, 1.6, 2, 4, 9) + spring(t, 2.75, -2, 4, 9) + spring(t, 3.3, 2.5, 4, 9)) * X), [(0, O), (.5, (0, .03, 0)), (3.7, (0, .03, 0)), (4.6, O)], at=m.mid), 'foregrip': dict(rot=[(.6, O), (.95, (-86, 0, 0), 'back'), (2.4, (-86, 0, 0)), (2.75, O, 'back')]), 'stock': dict(move=[(0, O), (1.3, O), (1.6, (0, 0, -.03), 'back'), (3.05, (0, 0, -.03)), (3.3, O, 'in')])}, loop=False, sound='clack', soundAt=.93)
m.done('Burst', 'Full Auto', 'Reload', 'Stow And Deploy')
