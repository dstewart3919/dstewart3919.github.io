from _heroes_guns import *
m = Anim('rocks'); assert not m.joints                                       # no skin: every rock is its own node, the clips move the nodes
par = {}
N = [n['name'] for n in m.J['nodes'] if 'mesh' in n]; pick = lambda *p: [n for n in N if n.startswith(p)]; sd = lambda n: sum(map(ord, n)) % 97 / 97.
D = 8.0; m.play('Idle', D, {n: dict(scale=lambda t, n=n: 1 + .025 * wave(t, 4, 1, sd(n)) * np.array([.4, 1, .4])) for n in pick('crystals', 'geode')}, loop=True, glow=[(0, .75), (2, 1.45), (4, .75), (6, 1.45), (8, .75)])
m.play('Turntable', 24.0, {'Rocks': dict(rot=spin(1, 'y'))}, loop=True, glow=[(0, .9), (6, 1.3), (12, .9), (18, 1.3), (24, .9)])
# floating stones: the small ones come loose one after another, hang and turn, and are set down again
D = 12.0; F = pick('cairn', 'smooth', 'crystals', 'geode', 'boulder_2', 'boulder_5', 'slab_2', 'pebbles_2'); tr = {}
for i, n in enumerate(F):
    h = 1.1 if n.startswith(('crystals', 'geode')) else .75 if n.startswith(('cairn', 'smooth')) else .5; a = .3 + 1.6 * sd(n) + .12 * i; e = D - 3.0 + 1.6 * sd(n); up = (lambda a, e: lambda t: sm([(0, 0), (a, 0), (a + 2.2, 1.0), (a + 2.8, 1.05), (e - 1.2, 1.0), (e + .5, .03), (e + .7, 0), (max(D, e + .8), 0)], np.minimum(P(t), D)))(a, e)
    tr[n] = dict(move=lambda t, up=up, h=h, n=n: Y * up(t) * (h + .10 * wave(t, 3, 1, sd(n)) + .04 * wave(t, 2, 1, .3)), rot=lambda t, up=up, n=n: H(7 * wave(t, 6, 1, sd(n)) * up(t), 360 * ramp(t, .5, D - .8) * (1 if sd(n) > .5 else -1), 6 * wave(t, 4, 1, sd(n)) * up(t)))
m.play('Floating Stones', D, tr, loop=False, glow=[(0, 1), (2.5, 2.2), (4.5, 1.6), (6.5, 2.4), (9.5, 1.7), (11.5, 1), (12, 1)], sound='charge', soundAt=.4)
# tremor: a rumble grows, tall rocks sway from the foot, loose ones hop, the lava flares, everything settles
D = 5.0; q = lambda t: pulse(t, .3, 4.4, 1.4, 1.8); tr = {}
for n in N:
    s = sd(n); tall = n.startswith(('spire', 'hoodoo', 'arch')); loose = n.startswith(('pebbles', 'pile', 'smooth', 'cairn')); k = 1.1 if tall else 2.2 if loose else .7
    tr[n] = dict(rot=lambda t, s=s, k=k: H(k * noise(t, D, 1, int(s * 900), 40), Z1(t), k * noise(t, D, 1, int(s * 900) + 1, 40)) * q(t), move=lambda t, s=s, l=loose: Y * ((.09 if l else .012) * np.abs(_c(np.sin(2 * np.pi * (3.1 + s) * P(t) + 6 * s))) * q(t)))
m.play('Tremor', D, tr, loop=False, glow=[(0, 1), (1.2, 1.3), (1.9, 2.8), (2.3, 1.7), (2.8, 3.2), (3.6, 1.4), (5, 1)], sound='boom', soundAt=.4)
m.order('Idle', 'Turntable', 'Floating Stones', 'Tremor'); m.check(n=8); m.save(); report('rocks', ['no skin: 35 rock nodes move on their own'], m.clips())
