import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _propsA_kit import *
m = Prop('w38_prismblaster'); m.keep('Display'); CY = .366
CR = {f'gem{i}': ([37 + 4 * i, 35 + 4 * i], [36 + 4 * i, 34 + 4 * i]) for i in range(6)}
sel = m.within([-.03, .3462, -.2], [.03, .4, .1215]); s0 = m.sel(parts=sel); m.bone('slide', 'weapon', [0, .36, 0]); m.rig(s0, 'slide')
for n, (a, b) in CR.items(): m.loose(n + '.L', a, m.mid([a[1]]), 'slide'); m.loose(n + '.R', b, m.mid([b[1]]), 'slide')
m.loose('lens', [12, 13, 60], [0, CY, .127]); m.loose('mag', [33], [0, .262, -.09])
# the white upper half is the slide: cut along the seam line, the barrel and rails stay
m.slice([0, .3466, 0], Y, m.sel(box=[[-.03, .33, -.2], [.03, .36, .13]], prim=0))
m.cut('slide', m.sel(box=[[-.03, .34659, -.2], [.03, .4, .13]], prim=0), [0, .36, 0], Y, .0008, .00005, color=(.05, .05, .055), tol=.0002, taper=.9)
m.cyl([0, CY, .0], [0, CY, .121], .0098, bone='lens', color=(.12, .12, .13), rough=.25, metal=.95)
for i, c in enumerate(((1, .25, .3), (1, .7, .2), (.4, 1, .3), (.2, .8, 1), (.4, .45, 1), (.8, .3, 1))): m.cyl([0, CY, .084 + .0056 * i], [0, CY, .0864 + .0056 * i], .0103, segs=16, bone='lens', color=c, glow=tuple(v * 1.1 for v in c))
m.box([0, .3478, .0], [.021, .0022, .19], bone='weapon', color=(.05, .05, .055), rough=.35, metal=.8)
D = unit(v3(0, -1, -.5)); T = rotm('x', 26.6); m.box(v3(0, .262, -.101) - D * .03, [.0135, .052, .017], bev=.0015, rot=T, bone='mag', color=(.5, .52, .55), rough=.3, metal=.8)
for i, c in enumerate(((1, .25, .3), (.4, 1, .3), (.3, .6, 1))): m.box(v3(0, .262, -.101) - D * (.018 + .013 * i), [.0145, .008, .011], bev=.001, rot=T, bone='mag', color=c, glow=tuple(v * 1.2 for v in c))
def gems(rot, pop): return {f'gem{i}.{s}': dict(rot=lambda t, i=i, x=x: X * x * rot(np.asarray(t), i), move=lambda t, i=i, x=x: X * x * pop(np.asarray(t), i), scale=lambda t, i=i: 1 + 60 * pop(np.asarray(t), i) * v3(.5, 1, 1)) for i in range(6) for s, x in (('L', 1), ('R', -1))}
zr = lambda t, i: 0 * np.asarray(t)[:, None]
m.play('Idle', 6, {'weapon': m.hover(6, 1.1, 221), **gems(lambda t, i: 60 * (ramp(t, 1 + .25 * i, 1.8 + .25 * i) + ramp(t, 3.6 + .25 * i, 4.4 + .25 * i)) * 3 , lambda t, i: .0016 * (pbump(t, 6, 1.4 + .25 * i, .5) + pbump(t, 6, 4 + .25 * i, .5))), 'lens': dict(rot=lambda t: Z * 60 * ramp(t, 2.6, 3.6) * 6)}, glow=[(0, .85), (2, 1.2), (3, .85), (4.8, 1.2), (6, .85)])
k = m.shot([.3], .014, 12, 3.6, 8)
m.play('Fire', 1.1, {'weapon': k, 'slide': dict(move=[(0, O), (.3, O), (.345, (0, 0, -.019), 'out'), (.38, (0, 0, -.019)), (.5, O, 'in')]), **gems(lambda t, i: 180 * ramp(t, .04 + .035 * i, .3 + .035 * i), lambda t, i: .003 * bump(t, .06 + .04 * i, .07)), 'lens': dict(rot=lambda t: Z * 120 * ramp(t, .28, .9)), 'flash': m.flash([.3], [0, CY, .15])}, loop=False, sound='zap', soundAt=.3, glow=[(0, 1), (.26, 2.2), (.31, 3), (.45, .6), (1.1, 1)])
W = lambda t: pulse(t, .3, 3.9, .5, .4)
m.play('Prism Cascade', 4.4, {'weapon': dict(rot=lambda t: W(t) * v3(-6, -16, 0) + Z * 8 * W(t) * wave(t, 3.6), move=lambda t: Y * .006 * W(t)), **gems(lambda t, i: 60 * 4 * (_s((np.asarray(t) - .5 - .14 * i) / 1.2)[:, None] + _s((np.asarray(t) - 2.2 - .14 * (5 - i)) / 1.2)[:, None]), lambda t, i: .004 * (bump(t, .9 + .16 * i, .3) + bump(t, 2.5 + .16 * (5 - i), .3))), 'lens': dict(rot=lambda t: Z * 360 * _s((np.asarray(t) - .5) / 3.2)[:, None], move=lambda t: Z * .004 * W(t))}, loop=False, sound='charge', soundAt=.5, glow=[(0, 1), (1, 1.7), (1.9, 1.2), (2.9, 2.2), (4.4, 1)])
dn = tuple(D * .06)
m.play('Reload', 2.5, {'weapon': dict(rot=[(0, O), (.35, (-8, -16, 18)), (1.3, (-9, -15, 21)), (1.4, (-13, -15, 23), 'out'), (1.65, (-7, -11, 17)), (1.95, (-8, 5, -10)), (2.5, O)], move=[(0, O), (.35, (0, .062, 0)), (1.8, (0, .062, 0)), (2.5, O)]), 'slide': dict(move=[(.25, O), (.32, (0, 0, -.019), 'out'), (1.75, (0, 0, -.019)), (1.81, O, 'in')]), 'mag': dict(move=[(.4, O), (.72, dn, 'in'), (1, dn), (1.36, O, 'out')]), **gems(lambda t, i: 60 * ramp(t, 1.85 + .05 * i, 2.05 + .05 * i), lambda t, i: -.0012 * pulse(t, .5 + .03 * i, 1.85 + .05 * i, .08, .08) + .003 * bump(t, 1.95 + .05 * i, .09))}, loop=False, sound='clack', soundAt=1.36, glow=[(0, 1), (.5, .9), (.7, .15), (1.8, .15), (2, 2), (2.5, 1)])
v = lambda t: pulse(t, .15, 2.9, 1.5, .3)
m.play('Overcharge', 3.6, {'weapon': dict(rot=lambda t: v(t) * (v3(-3, 0, 0) + noise(t, .19, 1.2, 5)) - X * 8 * spring(t, 2.92, 1, 3, 6), move=lambda t: v(t) * noise(t, .17, .0009, 3)), **gems(lambda t, i: 60 * 8 * _s(np.asarray(t) / 3.3)[:, None], lambda t, i: v(t) * (.0028 + .0012 * wave(t, .3, 1, i / 6))), 'lens': dict(rot=lambda t: Z * 360 * 3 * _s(np.asarray(t) / 3.4)[:, None], move=lambda t: Z * .007 * v(t)), 'slide': dict(move=lambda t: -Z * (.004 * v(t) + .015 * bump(t, 2.95, .12)))}, loop=False, sound='charge', soundAt=.1, glow=[(0, .8), (1.4, 2), (2.7, 3), (2.95, 2.5), (3.1, .4), (3.6, 1)])
m.done(['Idle', 'Fire', 'Prism Cascade', 'Reload', 'Overcharge'], ['slide with a rainbow barrel under it', '12 prisms that turn and pop out', 'muzzle lens', 'magazine with light cells'])
