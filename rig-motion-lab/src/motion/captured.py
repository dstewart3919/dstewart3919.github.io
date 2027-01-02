"""Whole movements that go somewhere: sprint and stop, turn round, duck under, roll, get up. From two free libraries, solved onto a body like every other clip.
  ajian.npz       clips of Ajian Motion 6.5 (github.com/Ajian-Motion/ajian-motion), MIT licence, Copyright (c) 2026 Ajian Motion contributors; only the movement, never the character
  movement/motion-data.js   the capture that the user's Character Movement Systems runs on: mocap.cs.cmu.edu (NSF EIA-0196217), BVH conversion by Bruce Hahne
    python3 src/motion/captured.py --keep <ajian-motion folder>      pack the clips named in AJIAN again
The body is solved where it really goes, so its feet stand; then its path is taken out and written to the clip as run (ahead) and side: the ground moves instead."""
from motion import *; from sources import *; from animate import _thin
AJIAN = {'Sprint Start': 'move/StandingRush', 'Sprint, Brake, Walk': 'ways/BrakeWalkPass', 'Hard Stop': 'regain/CatchFromRush14', 'Cut and Return': 'ways/CutReturn', 'Turn Around': 'move/p180', 'Take a Knee': 'balance/KneeObserve', 'Duck Walk': 'balance/DuckWalk', 'Jump Up': 'jump/Spring', 'Stumble': 'balance/TripWalk', 'Stagger Back': 'balance/SaveHeels'}
TWICE = {'Cut and Return', 'Turn Around'}      # they end facing the other way: once more, and the body is back
CMU = {'Hurdle': '127_25', 'Roll': '127_23', 'Get Up, Front': '140_01', 'Get Up, Back': '140_08'}
CREDIT = 'Ajian Motion 6.5, MIT licence, (c) 2026 Ajian Motion contributors'
def face(o):
    """starts at nought, facing ahead"""
    o = copy(o); n = len(o.t); m = max(3, n // 14); f = rot(o.D['hips'], np.tile(Z, (n, 1))); y = np.arctan2(f[:m, 0].mean(), f[:m, 2].mean()); q = np.tile([0, np.sin(-y / 2), 0, np.cos(y / 2)], (n, 1)); h = o.P['hips'][0] * [1, 0, 1]; o.P = {a: rot(q, v - h) for a, v in o.P.items()}; o.D = {a: fixsign(nq(mul(q, v))) for a, v in o.D.items()}; o.loop = False; return o
def twice(o, blend=.45):
    """the movement, then the same again from where it ended"""
    o = face(o); dt = o.t[1]; n = len(o.t); k = int(blend / dt); f = rot(o.D['hips'], np.tile(Z, (n, 1)))[-k:].mean(0); y = np.arctan2(f[0], f[2]); q = np.tile([0, np.sin(y / 2), 0, np.cos(y / 2)], (n, 1)); end = o.P['hips'][-k] * [1, 0, 1]; u = np.linspace(0, 1, k)[:, None]; u = u * u * (3 - 2 * u); c = copy(o); c.P, c.D = {}, {}
    for a, v in o.P.items(): w = rot(q, v) + end; c.P[a] = np.vstack([v[:-k], v[-k:] * (1 - u) + w[:k] * u, w[k:]])
    for a, v in o.D.items(): w = nq(mul(q, v)); w = np.where((w[:1] * v[-k:-k + 1]).sum() < 0, -w, w); c.D[a] = fixsign(np.vstack([v[:-k], slerp(v[-k:], w[:k], u), w[k:]]))
    c.t = np.arange(len(c.P['hips'])) * dt; c.dur = c.t[-1]; c.grip = {s: np.r_[v[:-k], v] for s, v in o.grip.items()} if hasattr(o, 'grip') else None; return c
class Ajian:
    CREDIT = CREDIT
    def __init__(g): z = np.load(os.path.join(H_, 'ajian.npz')); g.z = z; g.K = [str(k) for k in z['names']]; g.rest = dict(zip(g.K, z['rest'].astype(float)))
    def clip(g, n): o = Clip(); o.name = n; o.ex = {}; P, D = g.z[n + '/P'].astype(float), g.z[n + '/D'].astype(float); o.t = np.arange(len(P)) * round(1 / round(1 / float(g.z[n + '/t'])), 6); o.dur = o.t[-1]; o.loop = False; o.P = {k: P[:, i] for i, k in enumerate(g.K)}; o.D = {k: fixsign(nq(D[:, i])) for i, k in enumerate(g.K)}; o.grip = {s: g.z[n + '/g'][:, i].astype(float) for i, s in enumerate('LR')}; return o
def keep(folder):
    out = {}
    for n, f in AJIAN.items(): s = Sources(os.path.join(folder, 'Motions', 'BVH', f + '.bvh')); o = s.o; K = list(s.rest); out.update({n + '/P': np.stack([o.P[k] for k in K], 1).astype(np.float32), n + '/D': np.stack([o.D[k] for k in K], 1).astype(np.float32), n + '/t': np.float32(o.t[1]), n + '/g': np.stack([o.grip['L'], o.grip['R']], 1).astype(np.float32)}); rest = np.stack([s.rest[k] for k in K]); print(n, '%.1f s' % o.dur, 'step', round(o.t[1], 4))
    np.savez_compressed(os.path.join(H_, 'ajian.npz'), names=np.array(K), rest=rest.astype(np.float32), **out)
SOLDIER = ['Sprint Start', 'Sprint, Brake, Walk', 'Hard Stop', 'Cut and Return', 'Turn Around', 'Take a Knee', 'Duck Walk', 'Jump Up', 'Stumble', 'Hurdle', 'Roll', 'Get Up, Front', 'Get Up, Back']
DEAD = ['Stumble', 'Stagger Back', 'Get Up, Front', 'Get Up, Back']
WOLF = ['Sprint Start', 'Hard Stop', 'Cut and Return', 'Turn Around', 'Take a Knee', 'Hurdle', 'Roll', 'Get Up, Front']
_S = {}
def go(m, b, names, style, dead=False):
    """names: clips for this body. Hand tracks go with them (grip.L / grip.R)"""
    N = m.J['nodes']; _S.setdefault('a', None) or _S.update(a=Ajian(), c=Capture()); g = {n.get('name'): k for k, n in enumerate(N) if n.get('name') in ('grip.L', 'grip.R')}
    for n in names:
        src = _S['a'] if n in AJIAN else _S['c']; o = src.clip(n if n in AJIAN else CMU[n]); o = twice(o) if n in TWICE else face(o); st = style.but(tempo=style.tempo if not dead else {'Wounded Walk': 1.1, 'Stumble': 1.15, 'Stagger Back': 1.1}.get(n, 1.45), **(dict(lean=style.lean * .4, hips=1., trunk=1., stance=.3, sink=0., lift=1., stride=1., asym=None, own=0., swing=.9, posture=.8) if dead or 'Get Up' in n or n == 'Roll' else dict(stride=1., stance=.25, sink=0., own=0., swing=.95))); st = st.but(lean=0., posture=1., tilt=0.) if n in ('Roll', 'Get Up, Front', 'Get Up, Back') else st
        q = b.solve(o, st, src=src); q.loop = False; q.speed = 0.; dt = o.t[1]; H = q.H; c = np.stack([smooth(H[:, 0], .30 / dt, False), smooth(H[:, 2], .30 / dt, False)], 1); c -= c[0] - H[0, [0, 2]] * 1.; H[:, 0] -= c[:, 0] - b.P0[b.b['hips']][0]; H[:, 2] -= c[:, 1]; v = np.gradient(c, q.t[1], axis=0); f = lambda x: [[round(float(a), 3), round(float(z[0]), 3)] for a, z in zip(*_thin(q.t, x[:, None], .025))]
        ex = dict(run=f(v[:, 1])) | (dict(side=f(v[:, 0])) if np.abs(v[:, 0]).max() > .08 else {}); A = b.write(q, n, 0., source=src.CREDIT, **ex)
        if getattr(o, 'grip', None):
            for s in 'LR':
                if 'grip.' + s in g: w = .15 + 1.15 * o.grip[s]; x = np.stack([w, w * 1.08, w * .8], 1); t, x = _thin(q.t, x, .03); A['samplers'].append(dict(input=m._new(t[:, None]), output=m._new(x), interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=g['grip.' + s], path='translation')))
if __name__ == '__main__': keep(sys.argv[sys.argv.index('--keep') + 1])
