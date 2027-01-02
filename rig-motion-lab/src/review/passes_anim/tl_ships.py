"""Wings, tails, engines and clips of the Tripo ships tl034 to tl047, tl051, tl052 and the car tl050: python3 tl_ships.py [id ...]
A ship is a machine (SHIP-RULES.md): the hull is stiff, Idle is still; in hard turns and at boost the wing tips give a degree or two, no more. Engine places go to fx.json (metres from the body's pivot)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _tripo_kit import *
Z0 = lambda t: 0 * np.asarray(t, float); w = lambda t, T, p=0.: np.sin(2 * np.pi * np.asarray(t, float) / T + p); R_, B_, C_, O_, V_ = [1, .3, .2], [.45, .7, 1], [.3, .95, 1], [1, .62, .25], [.75, .4, 1]
# parts: name -> (pivot, line outwards) for the left side, mirrored; noz: (x, y, z, radius), x > 0 twice; shot: where the guns are; heavy: turns slowly
S = {
 'tl034_spaceship_gray_winged': dict(parts={'wing': ((1.1, .9, -2), [(4, .5, -2.5)])}, noz=[(0, 1.35, -3.95, .2), (3.45, .42, -4.0, .16)], col=R_, shot=(0, 1.0, 6.0)),
 'tl035_spaceship_dark_gray_multifin': dict(parts={'wing': ((2.5, 1.4, -1.8), [(4.2, 1.2, -2.5), (7.5, .8, -4)])}, noz=[(3.15, 1.5, -3.6, .32), (3.55, .55, -3.6, .32)], col=B_, shot=(0, 1.2, 6.5)),
 'tl036_spaceship_blue_gray_orange': dict(parts={}, noz=[(1.25, 1.2, -5.3, .17), (.78, .65, -5.7, .15)], col=O_, shot=(0, .85, 5.75)),
 'tl037_spaceship_dark_gray_flat': dict(parts={}, noz=[(1.85, .85, -5.8, .2), (.55, .35, -5.4, .2)], col=B_, shot=(3.2, .75, 3.6), heavy=1),
 'tl038_spaceship_red_black': dict(parts={'wing': ((1.0, .7, -.9), [(4.1, .6, -.6)])}, noz=[(.55, .55, -4.8, .2)], col=R_, shot=(0, .55, 5.8)),
 'tl039_spaceship_bronze_blue_slender': dict(parts={'wing': ((.75, .85, .35), [(1.5, .6, .1), (2.4, .1, -.7)]), 'tail': ((.45, .95, -1.0), [(.45, .92, -3.6)])}, noz=[(0, .95, -1.1, .13)], col=B_, shot=(0, .85, 3.85), soft=1),
 'tl040_spaceship_black_cyan': dict(parts={'wing': ((.55, 1.25, 1.4), [(1.6, 1.3, 1.8), (2.8, 1.5, -.9)]), 'tail': ((.72, 1.35, .3), [(.72, 1.9, -3.3)])}, noz=[(0, 1.3, -.95, .14)], col=C_, shot=(0, 1.0, 3.3)),
 'tl041_spaceship_black_batwing': dict(parts={'wing': ((1.4, 1.1, -1.2), [(3, .9, -1.9), (4.8, .06, -2)])}, noz=[(0, 1.36, -3.75, .16)], col=B_, shot=(1.6, .5, .95), soft=.6),
 'tl042_spaceship_large_white': dict(parts={}, noz=[(0, 1.02, -4.0, .16)], col=B_, heavy=2),
 'tl043_spaceship_blue_black': dict(parts={'wing': ((.95, .75, -.9), [(1.4, .7, 1), (.45, .5, 4.3)], [(3.0, .1, 1.2)])}, noz=[(.24, 1.0, -3.0, .1)], col=C_, shot=(.45, .5, 4.5)),
 'tl044_spaceship_dark_gray_bulky': dict(parts={'wing': ((1.9, 1.0, -1.2), [(4.5, .4, -2.2)])}, noz=[(.45, 1.02, -3.25, .24), (1.1, 1.0, -2.85, .1)], col=O_, shot=(0, .85, 3.35), heavy=1),
 'tl045_scifi_fighter_black_red': dict(parts={'wing': ((.6, 1.1, -.9), [(1.2, 1.6, -3.2)]), 'claw': ((.75, .5, .5), [(1.0, .4, 1.7), (.4, .25, 3.2)]), 'fin': ((1.45, .6, .5), [(2.2, .6, -.5)])}, noz=[(0, 1.0, -1.0, .13)], col=R_, shot=(.35, .25, 3.35)),
 'tl046_fighter_jet_orange_gray': dict(parts={'wing': ((.85, .6, -1.2), [(2.6, .55, -2)])}, noz=[(.3, .42, -3.45, .17)], col=O_, shot=(0, .4, 4.05)),
 'tl047_fighter_jet_white': dict(parts={'wing': ((1.25, 1.0, -1.1), [(3.3, .55, -1.9)]), 'fin': ((.48, .98, 1.75), [(.88, 1.0, 1.4)])}, noz=[(.55, 1.0, -3.6, .2)], col=B_, shot=(0, .62, 3.72), gear=[('N', (0, .5, 1.75), .3, 1.4, 2.05, .40), ('M', (.98, .5, -1.0), (.65, 1.35), -1.65, -.55, .36)]),
 'tl051_spaceship_blue_white': dict(parts={'wing': ((1.5, .85, -1.3), [(3.2, .6, -2)])}, noz=[(1.0, .82, -3.7, .26), (.3, .85, -3.95, .07)], col=B_, shot=(0, .55, 4.1)),
 'tl052_spaceship_purple': dict(parts={'wing': ((1.1, .6, .2), [(2.6, .6, -.9), (3.9, .5, -.5), (4.2, .45, 1), (3.0, .12, 3.2)])}, noz=[(1.1, .5, -4.45, .12)], col=V_, shot=(0, .5, 4.5), soft=.5)}
def ship(i):
    s = S[i]; m = Tripo(i); P = m.P[0]['A']['POSITION']; H = float(np.ptp(P[:, 1])); L = float(np.ptp(P[:, 2])); mir = lambda p: np.array(p, float) * [-1, 1, 1]
    for name, p, bx, z0, z1, y in s.get('gear', []):
        for sd in ((1,) if name == 'N' else (1, -1)):
            q = np.array(p, float) * [sd, 1, 1]; m.carve('gear.' + (name if name == 'N' else 'L' if sd > 0 else 'R'), 'body', q, [((0, y, 0), (0, -1, 0))], (lambda P: (np.abs(P[:, 0]) < bx) & (P[:, 2] > z0) & (P[:, 2] < z1)) if name == 'N' else (lambda P, sd=sd: (P[:, 0] * sd > bx[0]) & (P[:, 0] * sd < bx[1]) & (P[:, 2] > z0) & (P[:, 2] < z1)), tight=True)
    gear = [b for b in m.bones if b.startswith('gear')]
    if s['parts'] and not gear or s.get('lay'):
        c = P.mean(0); B = {'hull': ('body', np.array([0, np.median(P[:, 1]), 0.]), [np.array([[0, np.median(P[np.abs(P[:, 2] - z) < .06 * L][:, 1]), z] for z in np.linspace(P[:, 2].min() * .8, P[:, 2].max() * .8, 9)])])}
        for n, q in s['parts'].items():
            for sd, f in (('L', lambda p: np.array(p, float)), ('R', mir)): B[f'{n}.{sd}'] = ('hull', f(q[0]), [np.vstack([f(q[0])] + [f(e) for e in l]) for l in q[1:]])
        m.flesh = True; n = m.lay(B, .035); print('  ', {k: v for k, v in n.items()})
    elif s['parts']:                                                                                       # with carved gear: the wings by reach, softly
        for n, q in s['parts'].items():
            for sd, x in (('L', 1), ('R', -1)): a, e = np.array(q[0], float) * [x, 1, 1], np.array(q[1][-1], float) * [x, 1, 1]; m.soft(f'{n}.{sd}', m.sel(fn=lambda P: (P[:, 0] * x > a[0] * x) & (np.abs(P[:, 2] - (a[2] + e[2]) / 2) < (.55 if n == 'fin' else 1.6)) & (P[:, 1] > .3)), 'body', a, unit((e - a) * [1, 0, 0]), .95 * abs(e[0] - a[0]))
    body = np.array(m.pivot('body')); fx = [dict(type='thruster', at=[round(float(v), 3) for v in np.array([x * k, y, z]) - body], dir=[0, 0, -1], r=r, len=round(r * 7.5, 2), color=s['col'], node='body') for x, y, z, r in s['noz'] for k in ((1, -1) if x else (1,))]
    parts = [n for n in s['parts']]; G = m.grid; m.keep('Display'); go = lambda n, T, d, **k: m.play(n, T, m.tracks(d), **k); hv = s.get('heavy', 0); sf = .3; q_ = 1 / (1 + .6 * hv); up = max(.16 * L, .68 * float(np.abs(P[:, 0]).max()))
    if 'shot' in s: at = np.array(s['shot'], float); m.flash(at, at * [1, 1, .55])
    def flex(t, up_=0., roll=0., sweep=0.):
        """wing tips up, one up and one down, swept back; tails and claws answer a little later"""
        o = {}
        for n in parts:
            k = dict(wing=1., fin=1.6, tail=1.1, claw=.45)[n]
            for sd, x in (('L', 1), ('R', -1)): a = (np.asarray(up_, float) * k + x * np.asarray(roll, float) * k) * sf + Z0(t); b = np.asarray(sweep, float) * k + Z0(t); o[f'{n}.{sd}'] = dict(rot=vec(a * .9, b * x * .8, Z0(t)) if n == 'tail' else vec(Z0(t), b * x, a * x))
        return o
    def legs(t, u): u = np.asarray(u, float) + Z0(t); f = 1 - .985 * sm(u, .5, 1.); return {b: dict(rot=vec(-80 * sm(u, 0, .9), Z0(t), Z0(t)), scale=vec(f, f, f), move=vec(Z0(t), .3 * sm(u, .4, 1), Z0(t))) for b in gear}
    T = 6.; t = G(T); go('Idle', T, {'root': dict(move=vec(.002 * L * w(t, 6, 1) * (not gear), (0 if gear else .05 * L) + (0 if gear else .003) * L * w(t, 6), Z0(t))), **legs(t, 0.)}, power=[(0, .35), (6, .35)], glow=[(0, 1), (6, 1)])
    T = 8.; t = G(T); go('Cruise', T, {'root': dict(move=vec(.05 * L * w(t, 8, .5), up + .02 * L * w(t, 4), Z0(t))), 'body': dict(rot=vec((1.8 * w(t, 4, .8) - 1) * q_, 2.5 * w(t, 8, 1.2) * q_, 12 * w(t, 8) * q_)), **flex(t, 3 * w(t, 2) + 2, -2.4 * w(t, 8, .5)), **legs(t, 1.)}, speed=9. * L, power=[(0, 1), (4, 1.25), (8, 1)], sound='jet')
    T = 6.; t = G(T); a, b = hump(t, .2, 2.9, .9, .9), hump(t, 2.9, 5.8, .9, .9); q = a - b; go('Evade', T, {'root': dict(move=vec(.24 * L * (sm(t, .4, 1.8) - 2 * sm(t, 2.6, 4) + sm(t, 4.8, 5.9)) * q_, up + .03 * L * (a + b), Z0(t))), 'body': dict(rot=vec(-3 * (a + b) * q_, 14 * q * q_, -46 * q * q_)), **flex(t, 5 * (a + b), -6 * q, 3 * (a + b)), **legs(t, 1.)}, loop=False, speed=11. * L, power=[(0, 1), (.8, 1.8), (2.9, 1.3), (3.6, 1.8), (6, 1)], sound='jet', soundAt=.2)
    if hv < 1:
        T = 3.6; t = G(T); r = 360 * sm(t, .45, 3.0); h = hump(t, .1, 3.5, .5, .7); go('Barrel Roll', T, {'root': dict(move=vec(.09 * L * np.sin(np.radians(r)), up + .1 * L * h + .05 * L * (1 - np.cos(np.radians(r))), Z0(t))), 'body': dict(rot=vec(-4 * h, Z0(t), r)), **flex(t, 7 * h, 5 * hump(t, .4, 2.8, .4, .6), 6 * h), **legs(t, 1.)}, loop=False, speed=13. * L, power=[(0, 1), (.5, 2), (2.8, 1.6), (3.6, 1)], sound='whoosh', soundAt=.4)
    T = 5.; t = G(T); c = hump(t, .1, 1.5, .9, .18); o = hump(t, 1.35, 4.7, .2, 1.5); sh = c * w(t, .09); go('Boost', T, {'root': dict(move=vec(.0015 * L * sh, up + .0015 * L * sh * .8, -.06 * L * c + .5 * L * o)), 'body': dict(rot=vec(2 * c - 4 * o, Z0(t), .5 * sh)), **flex(t, -3 * c + 2 * o, 0., 4 * c + 11 * o), **legs(t, 1.)}, loop=False, speed=22. * L, power=[(0, .8), (1.25, 1.5), (1.4, 2.6), (3.2, 2.2), (5, 1)], glow=[(0, 1), (1.25, 1.7), (1.4, 2.4), (3.2, 1.7), (5, 1)], sound='charge', soundAt=.15)
    T = 6.; t = G(T); u = sm(t, 1.0, 4.6); go('Take Off', T, {'root': dict(move=vec(Z0(t), up * u + .004 * L * w(t, .22) * hump(t, .3, 1.6, .4, .5), Z0(t))), 'body': dict(rot=vec(-7 * hump(t, 2.4, 5.9, 1.2, 1.2), Z0(t), 1.6 * w(t, 2) * hump(t, 1.2, 5.6, 1, 1.4))), **flex(t, 6 * hump(t, .7, 4, .9, 1.6)), **legs(t, sm(t, 2.2, 4))}, loop=False, power=[(0, .1), (.8, 1.2), (3, 1.8), (6, 1)], sound='engine', soundAt=.2)
    names = ['Idle', 'Cruise', 'Evade'] + (['Barrel Roll'] if hv < 1 else []) + ['Boost', 'Take Off']
    if 'shot' in s:
        sh = [.5 + .11 * k for k in range(6)] + [1.9 + .11 * k for k in range(6)]; T = 3.4; t = G(T); k = sum(np.where(t > a, np.exp(-16 * np.maximum(t - a, 0)), 0) for a in sh); go('Fire', T, {'root': dict(move=vec(Z0(t), up + .008 * L * w(t, 3.4), -.006 * L * k)), 'body': dict(rot=vec(1.5 * hump(t, .3, 3, .5, .6) - .35 * k, 5 * (hump(t, 1.2, 3.2, .6, .7)) - 3 * hump(t, .1, 1.5, .4, .5), .35 * w(t, .13) * np.minimum(k, 1))), 'flash': dict(move=m.pops(sh, .04)), **flex(t, 1.5 * np.minimum(k, 1)), **legs(t, 1.)}, loop=False, speed=9. * L, power=[(0, 1), (3.4, 1)], glow=[(0, 1), (.45, 1.4), (1.2, 1.2), (1.9, 1.5), (3.4, 1)], sound='zap', soundAt=.5); names.append('Fire')
    m.engines(.2); m.done(names); return fx
def car(i='tl050_supercar_silver'):
    m = Tripo(i); W = {'FL': (.86, .36, 1.475), 'FR': (-.86, .36, 1.475), 'RL': (.88, .36, -1.555), 'RR': (-.88, .36, -1.555)}; m.bone('chassis', 'body', (0, .45, 0)); m.rig(m.sel(), 'chassis')
    for n, c in W.items(): x = np.sign(c[0]); m.part('wheel.' + n, m.sel(fn=lambda P: (P[:, 0] * x > .70) & (np.hypot(P[:, 1] - c[1], P[:, 2] - c[2]) < .352)), c, 'body', cap=None)
    print('  wheels', [k.sum() for n in W for k in m.sel(bone='wheel.' + n)]); G = m.grid; m.keep('Display'); go = lambda n, T, d, **k: m.play(n, T, m.tracks(d), **k); C = 2 * np.pi * .36; fr, al = ('wheel.FL', 'wheel.FR'), ['wheel.' + n for n in W]
    T = 6.; t = G(T); go('Idle', T, {'chassis': dict(move=vec(Z0(t), .0012 * w(t, .25), Z0(t)), rot=vec(.03 * w(t, .25, 1), Z0(t), .06 * w(t, .5)))}, glow=[(0, .8), (6, .8)], sound='engine')
    T = 4.; t = G(T); n = 7.; b = noise(t, T, 1., 3)[:, 0]; go('Drive', T, {'chassis': dict(move=vec(Z0(t), .006 * b - .004, Z0(t)), rot=vec(.25 * noise(t, T, 1., 6)[:, 0], Z0(t), .35 * w(t, 4))), **{x: dict(rot=spin(n, 'x')) for x in al}}, speed=n * C / T, glow=[(0, .7), (4, .7)], sound='engine')
    T = 5.; t = G(T); a = hump(t, .3, 4.6, .8, 1.); k = 9.; ph = 360 * k * np.clip(t / T, 0, 1); go('Drift', T, {'body': dict(rot=vec(Z0(t), 32 * a, Z0(t)), move=vec(-.25 * a, Z0(t), Z0(t))), 'chassis': dict(rot=vec(-.3 * a, Z0(t), 1.7 * a), move=vec(Z0(t), .012 * a, Z0(t))), **{x: dict(rot=vec(ph, -30 * a, Z0(t))) for x in fr}, **{x: dict(rot=spin(k * 1.5, 'x')) for x in al if x not in fr}}, loop=False, speed=k * C / T, glow=[(0, .7), (5, .7)], sound='engine', soundAt=.1)
    T = 4.4; t = G(T); c = hump(t, .1, 1.0, .4, .12); o = hump(t, .92, 3.4, .25, 1.4); r = lambda q: 14 * np.clip((q - .85) / 3.5, 0, 1) ** 1.5; go('Launch', T, {'chassis': dict(rot=vec(.5 * c - 1.3 * o + .06 * w(t, .1) * c, Z0(t), .3 * w(t, .5) * o), move=vec(Z0(t), .004 * c + .02 * o, Z0(t))), **{x: dict(rot=spin(r, 'x')) for x in al}}, loop=False, speed=14., glow=[(0, 1), (4.4, .7)], sound='engine', soundAt=.1)
    T = 3.4; t = G(T); a = hump(t, .1, 2.0, .3, .25); st = kick(t, 2.0, 1, 1.0, 2.8); go('Brake', T, {'chassis': dict(rot=vec(1.0 * a - 1.0 * st, Z0(t), Z0(t)), move=vec(Z0(t), .008 * a, .05 * st)), **{x: dict(rot=spin(lambda q: 5 * (1 - (1 - np.clip(q / 2.0, 0, 1)) ** 2), 'x')) for x in al}}, loop=False, speed=6., glow=[(0, .7), (.15, 2.2), (2.6, 2.2), (3.4, .7)], sound='engine', soundAt=.05)
    m.done(['Idle', 'Drive', 'Drift', 'Launch', 'Brake'])
if __name__ == '__main__':
    import json; f = '/tmp/f/ships_fx.json'; F = json.load(open(f)) if os.path.exists(f) else {}
    for i in [x for x in sys.argv[1:] if x[0] != '-'] or [*S, 'tl050_supercar_silver']:
        print(i)
        if i in S: F[i] = ship(i)
        else: car(i)
    json.dump(F, open(f, 'w'))
