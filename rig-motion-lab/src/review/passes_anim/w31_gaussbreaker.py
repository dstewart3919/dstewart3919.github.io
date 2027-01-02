import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _propsA_kit import *
m = Prop('w31_gaussbreaker'); m.keep('Display'); CY = .388; BL = (.07, .42, 1.2)
m.loose('drum', [3, 4, 6, 7, 18] + list(range(8, 16)), [0, CY, .6]); m.loose('slug', [2, 5], [0, CY, .62])
m.cyl([0, CY, .48], [0, CY, .56], .088, bone='drum', color=(.05, .08, .15), rough=.35, metal=.85)
for q in (.53, .548): m.cyl([0, CY, q], [0, CY, q + .006], .0915, bone='drum', color=(.1, .5, 1), glow=BL)
DR = {}
for x, s in ((1, 'L'), (-1, 'R')):
    a, b = (.03, .2) if x > 0 else (-.2, -.03); DR['flap.' + s] = m.door('flap.' + s, [a, .19, .138], [b, .232, .222], x, 'bottom', .022, (1.5, .5, .1), 5)
# the glass lid over the four capacitors lifts and shows them
gl = m.sel(parts=m.within([-.12, .5, -.32], [.12, .6, -.08], but=(0,))); s = m.window([-.2, .512, -.3], [.2, .6, -.106], .02, normal=0)
m.cut('lid', s, [0, .512, -.3], Y, .06, .003)
gl = [k & (p['mat'] == 8) for p, k in zip(m.P, m.sel(box=[[-.12, .5, -.32], [.12, .6, -.08]]))]; m.rig(gl, 'lid')
for i in range(4):
    z = -.27 + .045 * i; m.bone(f'cap{i}', 'weapon', [0, .47, z])
    for x in (-.045, .045): m.cyl([x, .455, z], [x, .507, z], .017, segs=12, bev=0, bone=f'cap{i}', color=(.2, .6, 1), glow=(.1, .55, 1.5)); m.cyl([x, .503, z], [x, .509, z], .0185, segs=12, bev=0, bone=f'cap{i}', color=(.05, .06, .09), rough=.4, metal=.8)
def flaps(f): return {n: dict(rot=lambda t, a=a: a * f(t)) for n, a in DR.items()}
def caps(f): return {f'cap{i}': dict(move=lambda t, i=i: Y * f(np.asarray(t), i)) for i in range(4)}
sp = lambda t, T, P: sum(ramp(t, a, a + .16) for a in P) / 8                                                                   # an eighth of a turn at a time: the lugs lock again
m.play('Idle', 9, {'weapon': m.hover(9, .45, 151), 'drum': dict(rot=lambda t: Z * 3 * wave(t, 9)), 'slug': dict(scale=lambda t: 1 + v3(.05, .05, 0) * breath(t, 3), move=lambda t: Z * .002 * breath(t, 3))}, glow=[(0, .85), (1.4, 1.15), (3, .85), (4.4, 1.15), (6, .85), (7.4, 1.15), (9, .85)])
k = m.shot([.75], .075, 6.5, 1.7, 4.5)
m.play('Fire', 2.4, {'weapon': dict(rot=plus(k['rot'], lambda t: X * 1.5 * bump(t, .6, .3)), move=k['move']), 'drum': dict(move=[(0, O), (.55, (0, 0, .02)), (.75, (0, 0, .02)), (.82, (0, 0, -.006), 'out'), (1.7, O)], rot=spin(lambda t: sp(t, 0, (.1, .32, .54)) + .625 * ramp(t, .76, 2.0), 'z')), 'slug': dict(move=[(0, O), (.6, (0, 0, -.05)), (.74, (0, 0, -.05)), (.77, (0, 0, .02), 'in'), (1.4, O)], scale=lambda t: 1 + v3(.25, .25, 0) * bump(t, .6, .3)), **flaps(lambda t: 30 * ramp(t, .8, .88) * (1 - ramp(t, 1.3, 1.9))), 'flash': m.flash([.75], [0, CY, .72], .06)}, loop=False, sound='boom', soundAt=.75, glow=[(0, 1), (.7, 2.4), (.77, 3), (1, .35), (2.4, 1)])
v = lambda t: pulse(t, .2, 4.6, 2.6, .8)
m.play('Spool Up', 5.4, {'weapon': dict(rot=lambda t: v(t) * (v3(-2.5, 0, -2) + noise(t, .24, .6, 3)), move=lambda t: noise(t, .2, .0018, 8) * v(t)), 'drum': dict(rot=spin(lambda t: 9 * _s(np.asarray(t) / 5.4), 'z'), move=lambda t: Z * .036 * v(t)), 'slug': dict(move=lambda t: Z * .02 * v(t), scale=lambda t: 1 + v3(.4, .4, 0) * v(t)), 'lid': dict(move=lambda t: Y * .004 * v(t) * (1 + .4 * wave(t, .12)))}, loop=False, sound='engine', soundAt=.1, glow=[(0, .7), (2, 1.5), (3.4, 3), (4.2, 2.8), (5.4, 1)])
L = lambda t: ramp(t, .4, 1.1) * (1 - ramp(t, 3.9, 4.6))
m.play('Capacitor Lift', 5, {'weapon': dict(rot=lambda t: L(t) * v3(4, -22, 12), move=lambda t: -Y * .004 * L(t)), 'lid': dict(move=lambda t: Y * (.062 * L(t) + .004 * spring(t, 1.12, 1, 4, 5)) - Z * .0 * L(t)), **caps(lambda t, i: .034 * ramp(t, 1.2 + .22 * i, 1.38 + .22 * i) * (1 - ramp(t, 3.0 + .16 * i, 3.2 + .16 * i)) + .004 * spring(t, 1.4 + .22 * i, 1, 7, 9)), 'drum': dict(rot=spin(lambda t: sp(t, 0, (1.3, 1.52, 1.74, 1.96, 3.0, 3.16, 3.32, 3.48)), 'z'))}, loop=False, sound='servo', soundAt=.4, glow=[(0, 1), (1, .7), (2.3, 2), (3.4, 1.6), (5, 1)])
o = lambda t: ramp(t, .4, .75) * (1 - ramp(t, 3.5, 4.1))
m.play('Overheat', 4.6, {'weapon': dict(rot=lambda t: v3(5, -14, 7) * o(t) + noise(t, .3, .8, 9) * bump(t, .5, .5), move=lambda t: Y * .02 * o(t)), **flaps(lambda t: 82 * o(t) + 6 * spring(t, .72, 1, 5, 5)), 'drum': dict(rot=spin(lambda t: 3 * (1 - (1 - np.clip(np.asarray(t) / 4.4, 0, 1)) ** 3), 'z'), move=lambda t: Z * .03 * o(t)), 'lid': dict(move=lambda t: Y * .016 * o(np.asarray(t) - .15)), 'slug': dict(move=lambda t: -Z * .015 * o(t))}, loop=False, sound='hiss', soundAt=.45, glow=[(0, 2), (.45, 3), (1.3, 2.2), (2.8, .7), (3.8, .4), (4.6, 1)])
m.done(['Idle', 'Fire', 'Spool Up', 'Capacitor Lift', 'Overheat'], ['heavy muzzle drum with 8 lugs on a sleeve', 'slug in the bore', 'glass lid with 4 pairs of capacitors under it', '2 belly flaps with hot bays'], left=['the big side coil is painted on the skin: glow only'])
