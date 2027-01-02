"""Moving parts and clips of the Tripo aircraft, tanks and the motorcycle (v101 to v108, tl017): python3 tl_vehicles.py [id ...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _tripo_kit import *
Z0 = lambda t: 0 * t
def clipper(m): m.keep('Display'); return m.grid, (lambda n, T, d, **k: m.play(n, T, m.tracks(d), **k))
# ---------------------------------------------------------------- helicopters
HELI = {'v105_apache_multi': dict(hub=(0, 4.45, 2.2), lo=4.16, hi=4.76, droop=.085, tail=(.8, 3.55, -7.55), tx=.62, tb=2.15), 'v106_apache_single': dict(hub=(0, 3.85, 1.8), lo=3.55, hi=4.16, droop=.0, tail=(.72, 3.0, -7.55), tx=.55, tb=1.7)}
def heli(i):
    s = HELI[i]; m = Tripo(i); H, T = np.array(s['hub'], float), np.array(s['tail'], float); r = lambda P: np.hypot(P[:, 0] - H[0], P[:, 2] - H[2])
    m.carve('tail_rotor', 'body', T, [((s['tx'], 0, 0), (1, 0, 0))], lambda P: (np.hypot(P[:, 1] - T[1], P[:, 2] - T[2]) < 1.62) & (P[:, 2] < -6) & (P[:, 1] > s['tb']) & (P[:, 1] < 4.93), tight=True); q = m.sel(bone='tail_rotor'); print('  tail rotor', [v.round(2).tolist() for v in m.bounds(q)])
    m.carve('rotor', 'body', H, [((0, s['lo'], 0), (0, 1, 0)), ((0, s['hi'], 0), (0, -1, 0))], lambda P: (r(P) < 2.4) & (P[:, 2] > -5.7)) if not s['droop'] else None
    if s['droop']:
        far = lambda P: (r(P) >= 1.05) & (r(P) < 9.4) & (P[:, 1] > s['lo'] - .1 - np.maximum(r(P) - 1.6, 0) * s['droop']) & (P[:, 1] < s['hi']) & (P[:, 2] > -5.7)
        m.slice((0, s['lo'], 0), (0, 1, 0), m.sel(fn=lambda P: r(P) < 1.15)); m.slice((0, s['hi'], 0), (0, 1, 0), m.sel(fn=lambda P: r(P) < 1.15)); m.part('rotor', m.sel(fn=lambda P: far(P) | ((r(P) < 1.15) & (P[:, 1] > s['lo'] - 1e-5) & (P[:, 1] < s['hi'] + 1e-5))), H, 'body', cap=(.02, .02, .022))
    else:
        rest = m.sel(fn=lambda P: (r(P) >= 1.2) & (P[:, 1] > s['lo']) & (P[:, 1] < s['hi']) & (P[:, 2] > -5.7)); m.rig(rest, 'rotor')
    G, go = clipper(m); up = 'rotor'; w = lambda t, T, p=0.: np.sin(2 * np.pi * t / T + p); L = lambda q: vec(Z0(q), q, Z0(q))
    T = 6.; t = G(T); go('Idle', T, {'rotor': dict(rot=vec(.35 * w(t, 3), 1.6 * w(t, 6), .35 * w(t, 3, 1.5))), 'tail_rotor': dict(rot=vec(5 * w(t, 6, .7), Z0(t), Z0(t))), 'body': dict(rot=vec(.12 * w(t, 3, .4), Z0(t), .15 * w(t, 6)))})
    T = 7.; t = G(T); a = np.clip(t / 6.2, 0, 1) ** 2.2; k = np.round(14 * a[-1]); go('Start Up', T, {'rotor': dict(rot=spin(lambda q: k * np.clip(q / 6.99, 0, 1) ** 2.4, 'y')), 'tail_rotor': dict(rot=spin(lambda q: 2 * k * np.clip(q / 6.99, 0, 1) ** 2.4, 'x')), 'body': dict(rot=vec(.25 * w(t, .5) * sm(t, 1, 4), Z0(t), .7 * w(t, .7) * hump(t, .8, 4.6, 1, 1.5)), move=L(.012 * w(t, .35) * sm(t, 2, 5)))}, loop=False, sound='engine', soundAt=.3)
    T = 4.; t = G(T); sp = lambda n: {'rotor': dict(rot=spin(3. * n, 'y')), 'tail_rotor': dict(rot=spin(5. * n, 'x'))}; go('Hover', T, {**sp(T), 'root': dict(move=vec(.10 * w(t, 4), 1.5 + .13 * w(t, 2, .5), .08 * w(t, 4, 1))), 'body': dict(rot=vec(1.4 + .9 * w(t, 2), 1.6 * w(t, 4, 2), 1.5 * w(t, 4, .6)))}, sound='engine')
    T = 6.; t = G(T); go('Fly', T, {**sp(T), 'root': dict(move=vec(.35 * w(t, 6), 2.1 + .14 * w(t, 3), Z0(t))), 'body': dict(rot=vec(9 + 1.2 * w(t, 3, 1), 3 * w(t, 6, 1.6), -8 * w(t, 6, .3)))}, speed=30., sound='engine')
    T = 9.; t = G(T); h = sm(t, 1.2, 4.2) * (1 - sm(t, 5.4, 8.6)); go('Take Off and Land', T, {**sp(T), 'root': dict(move=vec(Z0(t), 2.6 * h + .05 * w(t, 1.5) * (h > .05) * h, .6 * hump(t, 1.6, 7.6, 1.8, 2))), 'body': dict(rot=vec(5 * hump(t, 1.3, 3.6, .8, 1.2) - 5 * hump(t, 5.2, 8, 1, 1.4), 7 * hump(t, 3, 7, 1.5, 2), 1.5 * w(t, 3) * h))}, loop=False, sound='engine', soundAt=0.)
    m.done(['Idle', 'Start Up', 'Hover', 'Fly', 'Take Off and Land'])
# ---------------------------------------------------------------- tanks
TANK = {'v107_abrams_multi': dict(p=((0, 1.47, 1.5), (0, 1.71, -3.8)), back=-3.86, ring=(0, 1.55, -.9), gz=1.52, gun=(0, 1.81, 1.35), gr=(.32, 1.56, 2.1), mg=((-.93, .1), 2.47, (-1.95, 1.05)), mgp=(-.42, 2.5, -.75), wheels=(1.72, .97, .22, -.52, -1.23, -1.86, -2.52, -3.27)[:0], muzzle=(0, 1.81, 4.95)),
        'v108_abrams_single': dict(p=((0, 1.365, 1.05), (0, 1.63, -3.8)), back=-3.88, ring=(0, 1.45, -1.1), gz=1.12, gun=(0, 1.72, .95), gr=(.32, 1.48, 1.98), mg=((-1.06, -.42), 2.5, (-1.65, .75)), mgp=(-.75, 2.5, -1.05), muzzle=(0, 1.72, 4.95))}
def hubs(m, y=.41, r=.27):
    """centres of the road wheels, from where the outer face looks the same all the way round"""
    P = m.P[0]['A']['POSITION']; F = m.P[0]['F']; V = np.vstack([P, P[F].mean(1), (P[F[:, 0]] + P[F[:, 1]]) / 2]); out = {}
    for sd, x in (('L', 1), ('R', -1)):
        Q = V[(V[:, 0] * x > 1.2) & (V[:, 1] < .95)]; c = []; g = np.arange(-3.6, 2.0, .02); th = np.linspace(0, 2 * np.pi, 24, endpoint=False); n = 100; im = np.full((60, 420), -1.); u, v = ((Q[:, 2] + 5) / .02).astype(int), (Q[:, 1] / .02).astype(int); k = (u >= 0) & (u < 420) & (v < 60); np.maximum.at(im, (v[k], u[k]), Q[k, 0] * x); im = np.where(im < 0, np.nan, im); im = np.where(np.isnan(im), np.nanmedian(im), im); im = cv2.GaussianBlur(im.astype(np.float32), (0, 0), 1.)
        best = []
        for yy in np.arange(y - .06, y + .0601, .02):
            for z in g: e = np.mean([np.std([im[int(np.clip((yy + q * np.sin(a)) / .02, 0, 59)), int(np.clip((z + q * np.cos(a) + 5) / .02, 0, 419))] for a in th]) for q in (.1, .16, .22, .28)]); best.append((e, z, yy))
        for e, z, yy in sorted(best):
            if all(abs(z - b[1]) > .45 for b in c): c.append((e, z, yy))
            if len(c) >= 8: break
        out[sd] = c
    return out
def tank(i):
    s = TANK[i]; m = Tripo(i); a, b = np.array(s['p'][0], float), np.array(s['p'][1], float); d = b - a; n = unit(np.array([0, -d[2], d[1]])); n = n if n[1] > 0 else -n; hb = hubs(m); print('  wheels', {k: [(round(float(z), 2), round(float(y), 2), round(float(e), 3)) for e, z, y in sorted(v, key=lambda q: -q[1])] for k, v in hb.items()})
    m.carve('turret', 'body', s['ring'], [(a, n), ((0, 0, s['back']), (0, 0, 1))], cap=(.085, .085, .06)); tu = lambda P: ((P - a) @ n > -1e-5) & (P[:, 2] > s['back'] - 1e-5)
    (x0, x1), y0, (z0, z1) = s['mg']; m.carve('mg', 'turret', s['mgp'], [((0, y0, 0), (0, 1, 0))], lambda P: (P[:, 0] > x0) & (P[:, 0] < x1) & (P[:, 2] > z0) & (P[:, 2] < z1), tight=True)
    gx, g0, g1 = s['gr']; m.carve('gun', 'turret', s['gun'], [((0, 0, s['gz']), (0, 0, 1))], lambda P: (np.abs(P[:, 0]) < gx) & (P[:, 1] > g0) & (P[:, 1] < g1), tight=True)
    W = []
    for sd, x in (('L', 1), ('R', -1)):
        for k, (e, z, y) in enumerate(sorted(hb[sd], key=lambda q: -q[1])):
            if e > .05 or z > (1.5 if '108' in i else 1.9): continue
            c = np.array([1.5 * x, y, z]); q = m.sel(fn=lambda P: (P[:, 0] * x > 1.25) & (np.hypot(P[:, 1] - y, P[:, 2] - z) < .275)); m.part(f'wheel{k}.{sd}', q, c, 'body', cap=None); W.append(f'wheel{k}.{sd}')
    m.bone('flash', 'gun', [0, s['muzzle'][1], 3.2]); m.reach = np.array([0, 0, s['muzzle'][2] - 3.2]); G, go = clipper(m); w = lambda t, T, p=0.: np.sin(2 * np.pi * t / T + p); Y = lambda q: vec(Z0(q), q, Z0(q)); R = lambda q: vec(q, Z0(q), Z0(q)); C = 2 * np.pi * .41
    T = 8.; t = G(T); go('Idle', T, {'body': dict(move=Y(.004 * w(t, .5)), rot=vec(.05 * w(t, .5, 1), Z0(t), .05 * w(t, 1))), 'turret': dict(rot=Y(7 * (hump(t, 1, 3.8, 1.2, 1.2) - .7 * hump(t, 4.4, 7.4, 1.2, 1.4)))), 'gun': dict(rot=R(-1.6 * hump(t, 1.4, 3.6, .9, .9))), 'mg': dict(rot=vec(-3 * hump(t, 3, 6.8, .8, 1), 38 * (hump(t, .6, 3.4, 1, 1) - hump(t, 4.2, 7.2, 1.1, 1.1)), Z0(t)))}, sound='engine')
    T = 4.; t = G(T); k = 3.; v = k * C / T; b = noise(t, T, 1., 5)[:, 0]; bz = noise(t, T, 1., 8)[:, 0]; go('Drive', T, {'body': dict(move=Y(.022 * b), rot=vec(.8 * noise(t, T, 1., 3)[:, 0], Z0(t), .45 * bz)), 'turret': dict(rot=Y(.5 * w(t, 4))), 'gun': dict(rot=R(-.6 * noise(t, T, 1., 3)[:, 0])), 'mg': dict(rot=Y(10 * w(t, 4, 1))), **{x: dict(rot=spin(k, 'x')) for x in W}}, speed=v, sound='engine')
    T = 7.; t = G(T); yw = 46 * hump(t, .4, 6.8, 2.0, 2.2); go('Aim and Fire', T, {'turret': dict(rot=Y(yw)), 'gun': dict(rot=R(-7 * hump(t, 1.3, 5.6, .9, 1.2) - 1.5 * kick(t, 3.2, 1, 2, 5)), move=vec(Z0(t), Z0(t), -.34 * np.where(t > 3.2, np.minimum((t - 3.2) / .05, 1) * np.exp(-3.6 * np.maximum(t - 3.25, 0)), 0))), 'mg': dict(rot=Y(-16 * hump(t, 1, 5.6, 1, 1))), 'body': dict(rot=vec(-1.7 * kick(t, 3.22, 1, 1.1, 2.6) * np.cos(np.radians(yw)), Z0(t), 1.3 * kick(t, 3.22, 1, 1.1, 2.6) * np.sin(np.radians(yw))), move=vec(-.07 * kick(t, 3.2, 1, 1, 3) * np.sin(np.radians(yw)), Z0(t), -.07 * kick(t, 3.2, 1, 1, 3) * np.cos(np.radians(yw)))), 'flash': dict(move=m.pops([3.2], .08))}, loop=False, sound='boom', soundAt=3.2)
    T = 10.; t = G(T); go('Turret Sweep', T, {'turret': dict(rot=Y(360 * sm(t, .5, 9.5))), 'gun': dict(rot=R(-5 * hump(t, 1.5, 4.5, 1.2, 1.2) + 1.5 * hump(t, 5.5, 8, 1, 1.2))), 'mg': dict(rot=Y(-40 * w(t, 5) * hump(t, .5, 9.5, 1, 1)))}, loop=False, sound='servo', soundAt=.4)
    T = 3.2; t = G(T); a = hump(t, .1, 1.7, .4, .3); st = kick(t, 1.75, 1, 1.0, 2.6); go('Brake', T, {'body': dict(rot=R(-1.6 * a + 2.8 * st), move=vec(Z0(t), -.02 * a, .10 * st)), 'gun': dict(rot=R(1.2 * a - 2. * st)), **{x: dict(rot=spin(lambda q: 2 * sm(q, .1, 1.8), 'x')) for x in W}}, loop=False, sound='engine', soundAt=.1)
    m.done(['Idle', 'Drive', 'Aim and Fire', 'Turret Sweep', 'Brake'])
# ---------------------------------------------------------------- jets
JET = {'v101_f22raptor_multi': dict(stab=(1.24, -5.98, 2.28), sp=(1.24, 2.0, -7.4), flap=((3.6, 2, -5.15), (0, 0, -1), 2.15, 5.3), sy=2.32, nose=(.55, 2.9, 4.5, 1.0, (0, 1.05, 3.4)), main=(1.0, 2.75, -3.55, -1.75, 1.0, (1.75, 1.05, -2.6))),
       'v102_f22raptor_single': dict(stab=(1.62, -6.32, 2.52), sp=(1.62, 2.3, -7.6), flap=((4.57, 2, -5.18), (.355, 0, -.935), 3.35, 5.85), sy=2.5, nose=(.55, 3.0, 4.6, 1.17, (0, 1.2, 3.6)), main=(1.2, 3.0, -3.5, -1.6, 1.17, (1.9, 1.2, -2.4))),
       'v103_f35a_multi': dict(stab=(1.02, -5.1, 2.36), sp=(1.02, 2.0, -6.4), flap=((3.5, 2, -4.13), (.148, 0, -.989), 2.15, 4.85), sy=2.4, nose=(.55, 2.7, 3.9, 1.12, (0, 1.2, 3.35)), main=(1.5, 2.9, -3.3, -1.8, 1.25, (2.1, 1.35, -2.65))),
       'v104_f35a_single': dict(stab=(1.05, -4.98, 2.3), sp=(1.05, 2.1, -6.3), flap=((3.9, 2, -3.28), (.113, 0, -.9936), 2.85, 4.93), sy=2.35, nose=(.5, 2.8, 4.1, 1.05, (0, 1.15, 3.55)), main=(1.5, 2.8, -2.8, -1.4, 1.2, (2.1, 1.3, -2.05)))}
def jet(i):
    s = JET[i]; m = Tripo(i); B = []
    for sd, x in (('L', 1), ('R', -1)):
        sx, z, y = s['stab']; p = np.array(s['sp']) * [x, 1, 1]; m.carve('stab.' + sd, 'body', p, [((sx * x, 0, 0), (x, 0, 0)), ((0, 0, z), (0, 0, -1)), ((0, y, 0), (0, -1, 0))])
        a, n, x0, x1 = s['flap']; a, n = np.array(a) * [x, 1, 1], np.array(n, float) * [x, 1, 1]; m.carve('flap.' + sd, 'body', a, [(a, n), ((x0 * x, 0, 0), (x, 0, 0)), ((x1 * x, 0, 0), (-x, 0, 0)), ((0, s['sy'], 0), (0, -1, 0))], lambda P: P[:, 2] > z + .02)
        x0, x1, z0, z1, y, p = s['main']; m.carve('gear.' + sd, 'body', np.array(p) * [x, 1, 1], [((0, y, 0), (0, -1, 0))], lambda P: (P[:, 0] * x > x0) & (P[:, 0] * x < x1) & (P[:, 2] > z0) & (P[:, 2] < z1), tight=True)
    x0, z0, z1, y, p = s['nose']; m.carve('gear.N', 'body', p, [((0, y, 0), (0, -1, 0))], lambda P: (np.abs(P[:, 0]) < x0) & (P[:, 2] > z0) & (P[:, 2] < z1), tight=True)
    G, go = clipper(m); w = lambda t, T, p=0.: np.sin(2 * np.pi * t / T + p); R = lambda q: vec(q, Z0(q), Z0(q)); H = s['flap'][1]
    ax = {sd: unit(np.cross([0, 1, 0], np.array(H, float) * [x, 1, 1])) * -1 for sd, x in (('L', 1), ('R', -1))}
    def surf(t, el=0., ail=0., fl=0.):
        """el: tails, trailing edge up; ail: left wing up; fl: flaps down"""
        o = {}
        for sd, x in (('L', 1), ('R', -1)): o['stab.' + sd] = dict(rot=R(-np.asarray(el, float) + .35 * x * np.asarray(ail, float) + Z0(t))); q = np.asarray(fl, float) + x * np.asarray(ail, float) + Z0(t); o['flap.' + sd] = dict(rot=q[:, None] * -ax[sd])
        return o
    def gear(t, u):
        u = np.asarray(u, float) + Z0(t); f = 1 - .985 * sm(u, .55, 1.); return {'gear.N': dict(rot=R(-88 * sm(u, 0, .85)), scale=vec(f, f, f), move=vec(Z0(t), .3 * sm(u, .3, 1), Z0(t))), **{f'gear.{sd}': dict(rot=vec(-80 * sm(u, .05, .9), Z0(t), 14 * x * sm(u, 0, .6)), scale=vec(f, f, f), move=vec(-.25 * x * sm(u, .3, 1), .35 * sm(u, .3, 1), Z0(t))) for sd, x in (('L', 1), ('R', -1))}}
    T = 6.; t = G(T); go('Idle', T, {'body': dict(move=vec(Z0(t), .008 * w(t, 3), Z0(t)), rot=vec(.1 * w(t, 3, 1), Z0(t), .1 * w(t, 6))), **surf(t, el=-2 + 1. * w(t, 6), fl=3 + .4 * w(t, 6, 1))}, power=[(0, .15), (6, .15)])
    T = 6.; t = G(T); a = lambda p, q: hump(t, p, q, .35, .4); go('Control Check', T, {**surf(t, el=20 * a(.2, 1.4) - 18 * a(1.4, 2.6), ail=24 * a(2.7, 3.8) - 24 * a(3.8, 4.9), fl=26 * a(4.9, 5.95))}, loop=False, sound='servo', soundAt=.2, power=[(0, .15), (6, .15)])
    T = 8.; t = G(T); fly = 2.3; go('Cruise', T, {'root': dict(move=vec(.4 * w(t, 8, .5), fly + .18 * w(t, 4), Z0(t))), 'body': dict(rot=vec(-2 + 1.2 * w(t, 4, .8), 2 * w(t, 8, 1.2), 13 * w(t, 8))), **surf(t, el=2 + 3 * w(t, 4, .4), ail=6 * w(t, 8, 1.7)), **gear(t, 1.)}, speed=90., power=[(0, 1), (4, 1.2), (8, 1)], sound='jet')
    T = 7.; t = G(T); rz = 1.5 * sm(t, .4, 1.6) ; up = sm(t, 1.8, 5.4); pt = 9 * hump(t, 1.4, 5.8, 1.1, 1.8) + 2 * sm(t, 5, 7); go('Take Off', T, {'root': dict(move=vec(Z0(t), fly * up, Z0(t))), 'body': dict(rot=vec(-pt + .15 * w(t, .3) * (1 - up), Z0(t), 1.2 * w(t, 3) * up), move=vec(Z0(t), .02 * w(t, .35) * (1 - sm(t, 1.4, 2.2)) + np.sin(np.radians(pt)) * 2.6, Z0(t))), **surf(t, el=16 * hump(t, 1.2, 3.6, .5, 1) + 1 * up, fl=16 * (1 - sm(t, 4, 6))), **gear(t, sm(t, 3.4, 5.6))}, loop=False, speed=60., power=[(0, .3), (.8, 2), (5, 2), (7, 1.1)], sound='jet', soundAt=.3)
    T = 4.4; t = G(T); roll = 360 * sm(t, .7, 3.6); h = hump(t, .1, 4.3, .5, .8); go('Barrel Roll', T, {'root': dict(move=vec(1.1 * np.sin(np.radians(roll)), fly + 2.9 * hump(t, .2, 4.3, .9, .9) + 1.0 * (1 - np.cos(np.radians(roll))) * .5, Z0(t))), 'body': dict(rot=vec(-2 - 5 * h, Z0(t), roll)), **surf(t, el=5 * h, ail=-20 * hump(t, .5, 3.1, .3, .5) + 14 * hump(t, 3., 3.8, .25, .4)), **gear(t, 1.)}, loop=False, speed=100., power=[(0, 1), (.6, 2), (3.4, 1.6), (4.4, 1)], sound='jet', soundAt=.2)
    m.engines(.12); m.done(['Idle', 'Control Check', 'Take Off', 'Cruise', 'Barrel Roll'])
# ---------------------------------------------------------------- motorcycle
def bike(i='tl017_motorcycle_black_cyan'):
    m = Tripo(i); G, go = clipper(m); w = lambda t, T, p=0.: np.sin(2 * np.pi * t / T + p); g = lambda a, b, T: [(0, a), (T / 2, b), (T, a)]
    for n, x in (('L', 1), ('R', -1)): m.carve('bar.' + n, 'body', (.19 * x, .645, .37), [((.195 * x, 0, 0), (x, 0, 0))], lambda P: (P[:, 1] > .585) & (P[:, 1] < .74) & (P[:, 2] > .2) & (P[:, 2] < .53) & (np.abs(P[:, 0]) > .1945), tight=False, near=.02)
    bars = lambda t, a: {f'bar.{n}': dict(rot=vec(Z0(t), a, Z0(t))) for n in 'LR'}; S = {'body'}
    T = 6.; t = G(T); go('Idle', T, {'body': dict(move=vec(Z0(t), .0016 * w(t, .5), Z0(t)), rot=vec(Z0(t), Z0(t), .35 * w(t, 6))), **bars(t, 3 * w(t, 6, 1))}, glow=[(0, .75), (1.5, 1.1), (3, .75), (4.5, 1.1), (6, .75)], sound='engine')
    T = 4.; t = G(T); b = noise(t, T, 1., 3)[:, 0]; go('Ride', T, {'body': dict(move=vec(.05 * w(t, 4), .006 * b, Z0(t)), rot=vec(.5 * noise(t, T, 1., 6)[:, 0], 2 * w(t, 4, 1.6), -7 * w(t, 4))), **bars(t, -4 * w(t, 4, .3))}, speed=20., glow=[(0, 1.1), (2, 1.25), (4, 1.1)], sound='engine')
    T = 5.; t = G(T); a, b = hump(t, .3, 2.4, .7, .7), hump(t, 2.5, 4.8, .7, .8); q = a - b; go('Lean Turn', T, {'body': dict(move=vec(.16 * q, .03 * np.abs(q), Z0(t)), rot=vec(.8 * (a + b), 9 * q, -29 * q)), **bars(t, 7 * q)}, loop=False, speed=24., glow=[(0, 1.1), (1.4, 1.4), (3.6, 1.4), (5, 1.1)], sound='engine', soundAt=.1)
    T = 4.; t = G(T); c = hump(t, .1, 1.1, .5, .15); o = hump(t, 1.0, 3.6, .25, .9); go('Launch', T, {'body': dict(move=vec(Z0(t), .055 * o - .006 * c + .0015 * w(t, .08) * c, -.03 * c + .10 * o), rot=vec(1.2 * c - 5.5 * o, Z0(t), .5 * w(t, .6) * o)), **bars(t, 1.5 * w(t, .5) * o)}, loop=False, speed=36., glow=[(0, 1), (.9, 1.7), (1.05, 2.1), (3, 1.5), (4, 1)], sound='engine', soundAt=.1)
    m.done(['Idle', 'Ride', 'Lean Turn', 'Launch'])
ALL = {**{k: heli for k in HELI}, **{k: tank for k in TANK}, **{k: jet for k in JET}, 'tl017_motorcycle_black_cyan': bike}
if __name__ == '__main__':
    for i in [x for x in sys.argv[1:] if x[0] != '-'] or ALL: print(i); ALL[i](i)
