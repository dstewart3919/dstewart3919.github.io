from _heroes_blades import *
m = Anim('sword')
# the steel itself can flex: it whips a little in a stop and rings after a hit
m.soft('blade', m.sel(parts=[0]), 'weapon', [0, .34, 0], along=[0, 1, 0], length=.55)
flex = lambda f: {'blade': dict(rot=lambda t: f(t) * X)}
D = 1.9; s = stroke((0, 0, 0, 0), (.25, 6, 4, -6, 0, .06), (.62, 40, 30, -78, -.10, .30, -.06), (.74, 42, 32, -84, -.11, .32, -.07), (.92, 48, 46, 38, .04, .24, .10), (1.0, 48, 48, 96, .10, .20, .10), (1.12, 46, 46, 112, .11, .19, .07), (1.45, 24, 24, 52, .05, .12, .02), (1.75, 3, 2, 4, 0, .02), (1.9, 0, 0, 0))
m.play('Slash', D, {**s, **flex(lambda t: 5 * _c(np.exp(-((P(t) - .84) / .07) ** 2)) + spring(t, 1.02, 3.2, 8, 7))}, loop=False, sound='whoosh', soundAt=.8)
D = 2.2; s = stroke((0, 0, 0, 0), (.3, 40, 0, -8, 0, .14), (.75, 90, 0, -42, 0, .34, -.12), (.9, 90, 0, -46, 0, .35, -.13), (1.1, 90, 0, 70, 0, .26, .14), (1.17, 90, 0, 98, 0, .22, .15), (1.3, 90, 0, 104, 0, .22, .13), (1.42, 90, 0, 97, 0, .22, .12), (1.75, 45, 0, 40, 0, .14, .04), (2.05, 3, 0, 3, 0, .01), (2.2, 0, 0, 0))
m.play('Overhead Cut', D, {**s, **flex(lambda t: spring(t, 1.17, 4, 9, 6))}, loop=False, sound='whoosh', soundAt=.98)
D = 1.7; s = stroke((0, 0, 0, 0), (.4, 90, 0, 70, 0, .26, -.16), (.55, 90, 0, 84, 0, .28, -.22), (.68, 90, 0, 90, 0, .29, .22), (.76, 90, 0, 91, 0, .29, .25), (.95, 90, 0, 88, 0, .28, .16), (1.3, 60, 0, 40, 0, .14, .02), (1.6, 2, 0, 2, 0, .01), (1.7, 0, 0, 0))
m.play('Thrust', D, {**s, **flex(lambda t: spring(t, .7, 3, 9, 7))}, loop=False, sound='whoosh', soundAt=.58)
# parry: snaps across, takes a hit that knocks it back, and the whole blade rings
D = 2.0; hit = lambda t: _c(np.where(P(t) > .72, np.minimum((P(t) - .72) / .03, 1) * np.exp(-np.maximum(P(t) - .75, 0) * 6), 0)); s = stroke((0, 0, 0, 0), (.3, 10, 6, -10, .02, .16), (.5, 20, 14, -34, .12, .30, .08), (.58, 20, 14, -31, .12, .30, .08), (1.15, 20, 14, -30, .12, .29, .07), (1.7, 4, 3, -4, .02, .04), (2, 0, 0, 0))
plus(s, 'weapon', lambda t: H(-7 * hit(t), 5 * hit(t), 13 * hit(t)), lambda t: H(-.02 * hit(t), -.02 * hit(t), -.06 * hit(t)))
m.play('Parry', D, {**s, **flex(lambda t: spring(t, .72, 9, 13, 4))}, loop=False, sound='clack', soundAt=.72)
# flourish: a level figure of eight overhead, the wrist leads and the grip travels against the point
D = 2.0; w = lambda t: 2 * np.pi * P(t) / D
m.play('Flourish', D, {'weapon': dict(rot=lambda t: H(_c(78 + 20 * np.cos(w(t))), _c(360 * P(t) / D * 0 + 16 * np.sin(w(t))), _c(-360 * P(t) / D - 16 * np.sin(2 * w(t)))), move=lambda t: _c(.07 * np.sin(w(t))) * X + _c(.46 + .05 * np.cos(2 * w(t))) * Y + _c(-.07 * np.cos(w(t))) * Z), **flex(lambda t: _c(-2.5 + 1.5 * np.cos(2 * w(t))))}, loop=True, sound='whoosh', soundAt=.3)
# salute: up before the face, holds, dips the point to the side and returns
D = 3.4; s = stroke((0, 0, 0, 0), (.7, 90, 0, -3, 0, .27), (.85, 90, 0, 0, 0, .28), (1.5, 90, 0, 0, 0, .28), (1.9, 60, 20, 104, .06, .26, .08), (2.05, 58, 20, 110, .07, .26, .08), (2.4, 58, 20, 107, .06, .26, .08), (3.1, 6, 2, 6, 0, .03), (3.4, 0, 0, 0))
m.play('Salute', D, {**s, **flex(lambda t: spring(t, 1.95, 1.8, 7, 5))}, loop=False, sound='whoosh', soundAt=1.62)
m.order('Display', 'Slash', 'Overhead Cut', 'Thrust', 'Parry', 'Flourish', 'Salute'); m.check(); m.save(); report('sword', ['blade that flexes and rings'], m.clips())
