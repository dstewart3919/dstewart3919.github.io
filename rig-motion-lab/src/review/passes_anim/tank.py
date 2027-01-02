from _heroes_guns import *
from animate import _thin
m = Anim('tank'); C = {int(q): (l_ := p['A']['POSITION'][l == q], (l_.min(0) + l_.max(0)) / 2, np.ptp(l_, 0))[1:] for p, l in zip(m.P, m.L) for q in np.unique(l[l >= 0])}
near = lambda c, r, y0, y1: [q for q, (a, z) in C.items() if np.hypot(a[0] - c[0], a[2] - c[1]) < r and y0 < a[1] < y1 and max(z[0], z[2]) < 2.1 * r]
def hatch(n, par, c, r, y, ps, side=(0, -1)):
    h = [c[0] + side[0] * r, y, c[1] + side[1] * r]; m.bone(n, par, h); m.rig(m.sel(parts=ps), n); m.cyl([c[0], y - .035, c[1]], [c[0], y - .02, c[1]], r * .88, bone=par, color=(.012, .012, .014), rough=.9, metal=.2, segs=20); m.cyl([c[0], y - .012, c[1]], [c[0], y - .004, c[1]], r * .9, bone=n, color=(.05, .055, .05), rough=.8, segs=20)
hatch('hatch.C', 'turret', (-.5, -.6), .25, 2.775, near((-.5, -.6), .24, 2.776, 2.9)); hatch('hatch.L', 'turret', (.42, -.67), .296, 2.652, near((.42, -.67), .28, 2.651, 2.8)); 
m.bone('hatch.D', 'hull', [.95, 1.80, 2.15]); m.rig(m.sel(parts=[610] + near((.62, 2.15), .26, 1.84, 2.0)), 'hatch.D'); m.box([.62, 1.803, 2.15], [.5, .012, .42], bone='hull', color=(.012, .012, .014), rough=.9)
for n, p, x in (('ant.L', 626, .599), ('ant.R', 537, -1.121)): m.soft(n, m.sel(parts=[p]), 'turret', [x, 2.72, -2.37], along=[0, 1, 0], length=.9)
# whips lag behind whatever the hull does
ant = lambda f, g=None: {'ant.L': dict(rot=lambda t: H(f(P(t) - .05), Z1(t), (g or Z1)(P(t) - .05))), 'ant.R': dict(rot=lambda t: H(.85 * f(P(t) - .10), Z1(t), (g or Z1)(P(t) - .1) * .9))}
dur = lambda n: max(m._val(s['input']).max() for a in m.J['animations'] if a['name'] == n for s in a['samplers'])
def more(n, tr): a = next(a for a in m.J['animations'] if a['name'] == n); e = dict(a['extras']); m.play(n, dur(n), tr, loop=e.get('loop', True), speed=e.get('speed', 0.), extend=True); a['extras'].update(e)
more('Idle', ant(lambda t: 1.5 * wave(t, 1.5) + 1.0 * wave(t, 1.0, 1, .3), lambda t: 1.2 * wave(t, 2, 1, .2))); L_ = dur('Drive')
for n in ('Drive', 'Reverse'): more(n, ant(lambda t: (-3 if n == 'Drive' else 3) + 4 * wave(t, L_ / 3) + 2 * wave(t, L_ / 5, 1, .2), lambda t: 3 * wave(t, L_ / 2, 1, .1)))
fk = lambda t: _c(np.where(P(t) > .7, np.exp(-np.maximum(P(t) - .7, 0) * 1.9) * np.sin(2 * np.pi * 2.1 * np.maximum(P(t) - .7, 0)), 0)) * (1 - ramp(t, 2.4, 3.0)); more('Fire', ant(lambda t: 26 * fk(t), lambda t: 5 * fk(P(t) - .08)))
# pivot turn: one track forward, the other back; the hull swings round on the spot, stops against its springs, and swings home
D = 8.0; s_ = lambda t: sm([(0, 0), (.4, .02), (2.7, .92), (3.1, .95), (4.3, .95), (4.7, .93), (7.0, .03), (7.4, 0), (8, 0)], t); vel = lambda t: (s_(P(t) + .05) - s_(P(t) - .05)) / .1; yaw = lambda t: -np.degrees(s_(t) * 2.0 / 1.52); acc = lambda t: vel(P(t) + .1) - vel(P(t) - .15)
A = m.play('Pivot Turn', D, mix({'root': dict(rot=lambda t: yaw(t) * Y), 'hull': dict(rot=lambda t: H(.35 * noise(t, D, 1, 2, 20) * np.abs(vel(t)) * 2, Z1(t), 4 * acc(t))), 'turret': dict(rot=lambda t: -.75 * yaw(P(t) - .12) * Y)}, ant(lambda t: 3 * noise(t, D, 1, 3, 24) * np.abs(vel(t)) * 2, lambda t: 30 * acc(P(t) - .1))), loop=False, sound='engine', soundAt=.2)
T = np.linspace(0, D, int(D * 40) + 1); S = np.clip(s_(T).ravel(), 0, None)
for n, sd in (('Drive', '.L'), ('Reverse', '.R')):
    a = next(a for a in m.J['animations'] if a['name'] == n)
    for c in a['channels']:
        nm = m.J['nodes'][c['target']['node']]['name']
        if not nm.endswith(sd) or nm.startswith(('ant', 'hatch')): continue
        q, v = m._val(a['samplers'][c['sampler']]['input']).ravel(), m._val(a['samplers'][c['sampler']]['output']); i = np.clip(np.searchsorted(q, S, 'right') - 1, 0, len(q) - 2); u = np.clip((S - q[i]) / np.maximum(q[i + 1] - q[i], 1e-9), 0, 1)[:, None]; v0, v1 = v[i], v[i + 1]
        if v.shape[1] == 4: v1 = v1 * np.where((v0 * v1).sum(1, keepdims=True) < 0, -1, 1)
        o = v0 + (v1 - v0) * u; o = unit(o) if v.shape[1] == 4 else o
        if v.shape[1] == 4: o = o * np.cumprod(np.r_[1, np.where((o[1:] * o[:-1]).sum(1) < 0, -1, 1)])[:, None]
        t2, o2 = _thin(T, o, 1e-3 if v.shape[1] == 4 else 1.5e-3); A['samplers'].append(dict(input=m._new(t2[:, None]), output=m._new(o2), interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(c['target'])))
# crew check: three lids, one after the other, dropped shut with a jolt
D = 8.0; lid = lambda a, b, k: (lambda t: k * keys([(0, O3), (a, O3), (a + .7, (1, 0, 0), 'back'), (b, (1, 0, 0)), (b + .55, O3, 'in'), (D, O3)], P(t))[:, :1]); jol = lambda t: spring(t, 6.15, 1, 4, 6) + spring(t, 6.65, 1, 4, 6) + spring(t, 7.05, 1, 4, 6)
m.play('Crew Check', D, mix({'hatch.C': dict(rot=lambda t: lid(.4, 5.6, -112)(t) * X), 'hatch.L': dict(rot=lambda t: lid(1.1, 6.1, -118)(t) * X), 'hatch.D': dict(rot=lambda t: lid(1.8, 6.5, -100)(t) * Z), 'rws': dict(rot=lambda t: 35 * pulse(t, 2.4, 5.0, 1.0, 1.0) * Y), 'turret': dict(rot=lambda t: .06 * jol(t) * X), 'gun': dict(rot=lambda t: -6 * pulse(t, 2.6, 5.4, 1, 1) * X)}, ant(lambda t: 2.5 * jol(t) + wave(t, 2), lambda t: wave(t, 4, .8))), loop=False, sound='clack', soundAt=.45)
# overwatch: the roof gun searches, locks on, fires three bursts; the turret follows later and slower
D = 8.0; ry = lambda t: keys([(0, O3), (1.0, (38, 0, 0)), (1.5, (38, 0, 0)), (2.9, (-46, 0, 0)), (3.1, (-43, 0, 0)), (5.4, (-43, 0, 0)), (6.8, (4, 0, 0)), (7.2, O3), (D, O3)], P(t))[:, :1]; ty = lambda t: sm([(0, 0), (2.8, 0), (4.6, -22), (4.8, -21), (5.6, -21), (7.6, 0), (8, 0)], t); B = [3.5 + b * .55 + i * .08 for b in range(3) for i in range(4)]
m.play('Overwatch', D, mix({'turret': dict(rot=lambda t: ty(t) * Y), 'rws': dict(rot=lambda t: H(Z1(t) - 7 * pulse(t, 2.6, 5.6, .4, .8), ry(t) - ty(t), Z1(t)), move=lambda t: -.05 * Z * sum(pulse(t, b, b + .07, .012, .05) for b in B)), 'gun': dict(rot=lambda t: -3 * pulse(t, 3.6, 6.4, 1.2, 1) * X)}, ant(lambda t: 1.5 * sum(spring(t, B[i], 1, 5, 6) for i in (0, 4, 8)) + wave(t, 2), lambda t: 3 * spring(t, 4.6, 1, 2, 2) + wave(t, 4, .8))), loop=False, sound='shot', soundAt=3.5)
m.order('Idle', 'Drive', 'Reverse', 'Pivot Turn', 'Traverse and Aim', 'Fire', 'Overwatch', 'Crew Check'); m.check(); m.save(); report('tank', ['3 hatches', '2 whip antennas', 'roof gun', 'tracks run opposite ways in the pivot turn'], ['Pivot Turn', 'Overwatch', 'Crew Check', 'antennas added to: Idle, Drive, Reverse, Fire', 'kept: Traverse and Aim'])
