from _heroes_people import *
m = Anim('trooper'); g = People(m)
# crouch walk: low and level, hands up in front of the chest, the head keeps scanning
D = 1.3
def more(T, c, mid):
    o = {}
    for k, s, q in (('L', 1, 0), ('R', -1, .5)): o.update(g.limb(k, lambda t, q=q, s=s: H(-44 - 6 * (s < 0) + c(t, 5, q), -14 + 0 * c(t, 1), 5 + 0 * c(t, 1)), lambda t, q=q, s=s: 48 + 10 * (s > 0) + c(t, 4, q + .1), None))
    return o
g.walk('Crouch Walk', D, .95, .64, .10, off=40, strike=-6, bob=.014, sway=.035, yaw=7, roll=2, lean=34, drop=.25, head=3, more=more, width=.03)
# jump: crouch, arms back, drive up, land soft
def tk(cr, tu, y):
    q = lambda t: -cr(t) / .24; sw = lambda t: sm([(0, 0), (.3, 1), (.4, .9), (.56, -1), (.85, -.75), (1.1, .15), (1.6, 0), (2.0, 0)], t)
    o = g.up(lambda t: 24 * q(t) - 5 * tu(t), None, None, lambda t: H(-15 * q(t) + 3 * tu(t), Z1(t), Z1(t)))
    for k, a in (('L', 1.), ('R', .85)): o.update(g.limb(k, lambda t, a=a: H(sw(t) * 38 * a - 8 * q(t), Z1(t), 6 * tu(t) + 4 * q(t)), lambda t: 14 + 26 * q(t) * .7 + 22 * tu(t) - 14 * (P(t)[:, None] < 0) - 14 * (1 - pulse(t, 0, 2.0, .3, .6)), None))
    return o
g.jump('Jump', 2.0, .42, .46, 1.02, .24, tk, tuck=.13, lean=12, sound='whoosh', soundAt=.45)
# salute: heels in, chest up, the hand snaps to the brow, holds, comes down sharply
D = 3.4; on = lambda t: sm([(0, 0), (.32, -.05), (.72, 1.03), (.86, .99), (2.2, 1), (2.6, -.03), (2.85, 0), (3.4, 0)], t); st = lambda t: pulse(t, .05, 3.2, .4, .7); br = lambda t: _c(np.sin(2 * np.pi * P(t) / 3.4) ** 2)
g.b.clip('Salute', D, {'hips': dict(move=lambda t: H(.012 * st(t), .006 * st(t), Z1(t))), **g.up(lambda t: -5 * st(t) - 1.2 * br(t), lambda t: 2.5 * on(t), None, lambda t: H(3 * st(t) - 1.5 * spring(t, .74, 1, 4, 8), -2 * on(t), Z1(t))),  **g.limb('L', lambda t: H(3 * st(t), Z1(t), -3 * st(t)), lambda t: -3 * st(t), None)}, hands=dict(R=dict(at=lambda t: keys([(0, (-.50, 1.05, .12)), (.4, (-.52, 1.3, .22)), (.74, (-.225, 1.70, .10)), (2.2, (-.225, 1.70, .10)), (2.5, (-.5, 1.35, .24)), (2.8, (-.45, 1.0, .1))], P(t)), w=lambda t: np.clip(ramp(t, .05, .5) - ramp(t, 2.35, 2.95), 0, 1), pole=(-1, -.35, .1))), sound='clack', soundAt=.7)
# throw: steps into it, the arm coils behind the head and whips over, the body follows through
D = 2.6; wd = lambda t: sm([(0, 0), (.75, 1), (.92, 1.02), (1.2, -.75), (1.38, -.9), (1.8, -.4), (2.35, 0), (2.6, 0)], t); th = lambda t: sm([(0, 0), (.7, 1), (.95, 1.05), (1.2, 0), (1.5, 0), (2.6, 0)], t); fl = lambda t: sm([(0, 0), (.95, 0), (1.22, 1), (1.42, 1.05), (1.8, .5), (2.3, 0), (2.6, 0)], t)
stp = dict(pos=lambda t: H(.05 * (ramp(t, .5, .9) - ramp(t, 1.85, 2.3)), .13 * (bump(t, .45, .5) + .6 * bump(t, 1.85, .5)), .36 * (ramp(t, .5, .95) - ramp(t, 1.85, 2.3))), pitch=lambda t: 18 * bump(t, .4, .4) - 14 * bump(t, .75, .3) + 22 * bump(t, 1.8, .45))
g.b.clip('Throw', D, {'hips': dict(move=lambda t: H(Z1(t), -.05 * th(t) - .10 * fl(t), -.07 * th(t) + .17 * fl(t)), rot=lambda t: H(5 * fl(t) - 3 * th(t), -20 * wd(t), Z1(t))), **g.up(lambda t: -10 * th(t) + 26 * fl(t), lambda t: -30 * wd(P(t) - .03), lambda t: -6 * th(t) + 5 * fl(t), lambda t: H(6 * th(t) - 16 * fl(t), 42 * wd(t), Z1(t))),
    **g.limb('R', None, None, lambda t: H(28 * th(P(t) - .1) - 30 * fl(P(t) - .06), Z1(t), Z1(t))), **g.limb('L', lambda t: H(-62 * th(t) + 26 * fl(t), Z1(t), 14 * th(t) + 6 * fl(t)), lambda t: 8 * th(t) + 38 * fl(t), None)}, dict(L=stp, R=dict(pitch=lambda t: 36 * fl(P(t) - .04))), hands=dict(R=dict(at=lambda t: keys([(0, (-.45, .95, .05)), (.38, (-.62, 1.25, -.05)), (.78, (-.42, 1.70, -.20)), (.97, (-.40, 1.72, -.24)), (1.12, (-.30, 1.92, .16), 'in'), (1.22, (-.18, 1.68, .48), 'lin'), (1.42, (.05, 1.10, .42), 'out'), (1.75, (-.05, 1.0, .33)), (2.4, (-.42, .95, .05))], P(t)), w=lambda t: np.clip(ramp(t, .05, .4) - ramp(t, 1.8, 2.5), 0, 1), pole=lambda t: keys([(0, (-1, -.2, -.6)), (.95, (-1, -.35, -.1)), (1.2, (-1, .1, .2)), (1.5, (-1, -.5, 0))], P(t)))), sound='whoosh', soundAt=1.05)
# dodge: a push off the right foot, a long low side step to his left, and back
D = 2.0; mv = lambda t: sm([(0, 0), (.2, -.06), (.55, 1), (.85, 1.05), (1.0, 1.03), (1.45, .05), (1.62, 0), (2.0, 0)], t); lo = lambda t: sm([(0, 0), (.2, .7), (.4, .5), (.66, 1), (.95, .85), (1.2, .5), (1.55, .45), (2, 0)], t); W = .42
fL = dict(pos=lambda t: H(W * (ramp(t, .2, .5) - ramp(t, 1.15, 1.5)), .10 * bump(t, .2, .32) + .09 * bump(t, 1.15, .36), Z1(t)), pitch=lambda t: 14 * bump(t, .2, .3) + 14 * bump(t, 1.12, .3)); fR = dict(pos=lambda t: H((W * .75) * (ramp(t, .36, .68) - ramp(t, .95, 1.28)), .08 * bump(t, .36, .34) + .1 * bump(t, .95, .34), Z1(t)), pitch=lambda t: 26 * bump(t, .22, .42) + 16 * bump(t, .92, .32))
g.b.clip('Dodge', D, {'hips': dict(move=lambda t: H(W * .92 * mv(t), -.24 * lo(t), Z1(t)), rot=lambda t: H(9 * lo(t), 9 * lo(t), -7 * (mv(P(t) + .08) - mv(P(t) - .1)))), **g.up(lambda t: 20 * lo(t), lambda t: -14 * lo(t), lambda t: 24 * (mv(P(t) - .16) - mv(P(t) + .04)), lambda t: H(-17 * lo(t), 6 * lo(t), 10 * (mv(P(t) + .04) - mv(P(t) - .12)))),
    **g.limb('L', lambda t: H(-40 * lo(t), Z1(t), 22 * bump(t, .2, .7)), lambda t: 62 * lo(t), None), **g.limb('R', lambda t: H(-48 * lo(t), Z1(t), 14 * bump(t, .9, .7)), lambda t: 70 * lo(t), None)}, dict(L=fL, R=fR), sound='whoosh', soundAt=.25)
m.order('Idle', 'Walk', 'Run', 'Crouch Walk', 'Jump', 'Dodge', 'Throw', 'Take Cover', 'Hand Signal', 'Scan', 'Salute')
m.check(); slide(m, 'Crouch Walk', ['foot.L', 'toe.L']); m.save(); report('trooper', ['legs with planted feet', 'three-part spine, arms, neck'], ['Crouch Walk', 'Jump', 'Dodge', 'Throw', 'Salute', 'kept: Idle, Walk, Run, Take Cover, Hand Signal, Scan'])
