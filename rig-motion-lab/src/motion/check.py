"""Checks for everything that walks upright: python3 src/motion/check.py [ids ...] [--dir folder]      (exit code 1 when something is wrong)
knees and elbows must bend the right way and not too far, heads stay on, standing feet must stay (or run evenly with the ground), nothing may go through the floor, loops must close."""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
from motion import *
UPRIGHT = 'trooper tl048_soldier_olive_green xbot walker tl030_zombie_gray_suit tl031_zombie_blue_carrying tl032_zombie_exposed_torso tl033_zombie_hoodie tl049_zombie_ragged_tpose mech t01_testbot tl001_wingedmech_dark tl002_hornedmech_white tl003_wingedmech_black tl004_gundam_style_mech tl005_mech_purple_white tl006_wingedmech_black_orange tl007_wingedmech_white_gray'.split()
def length(m, a): return max(float(m._val(s['input']).max()) for s in a['samplers'])
def fk(m, a, n=90):
    """places and world turns of every bone through a clip"""
    N = m.J['nodes']; T = {}; dur = 0
    for c in a['channels']: s = a['samplers'][c['sampler']]; t = m._val(s['input']).ravel(); T[c['target']['node'], c['target']['path']] = (t, m._val(s['output'])); dur = max(dur, float(t.max()))
    n = max(n, int(dur * 30)); ts = np.linspace(0, dur, n); W, P = {}, {}
    def go(i):
        if i in W: return
        q = N[i]; r = R.slerp_track(*T[i, 'rotation'], ts) if (i, 'rotation') in T else np.tile(np.array(q.get('rotation', [0, 0, 0, 1.]), float), (n, 1)); x = R.slerp_track(*T[i, 'translation'], ts) if (i, 'translation') in T else np.tile(np.array(q.get('translation', [0, 0, 0.]), float), (n, 1)); p = m.par.get(i); sc = np.linalg.norm(m.W[p][:3, :3], axis=0) if p is not None else 1.
        if p is None: W[i], P[i] = r, x
        else: go(p); W[i] = mul(W[p], r); P[i] = P[p] + rot(W[p], x * sc)
    for i, q in enumerate(N):      # anatomy.py: a bone that takes half the turn of its neighbour
        d = (q.get('extras') or {}).get('drive') or {}
        if d.get('type') == 'half': j = next(k for k, x in enumerate(N) if x.get('name') == d['from']); r = R.slerp_track(*T[j, 'rotation'], ts) if (j, 'rotation') in T else np.tile(np.array(N[j].get('rotation', [0, 0, 0, 1.]), float), (n, 1)); r0 = np.tile(np.array(N[j].get('rotation', [0, 0, 0, 1.]), float), (n, 1)); T[i, 'rotation'] = (ts, fixsign(mul(part(mul(r, inv(r0)), .5), np.tile(np.array(q.get('rotation', [0, 0, 0, 1.]), float), (n, 1)))))
    for b in m.bones: go(m.node(b))
    return ts, {b: P[m.node(b)] for b in m.bones}, {b: W[m.node(b)] for b in m.bones}
def bend(h, k, f, fw):
    """signed bend: plus when the joint points to fw"""
    e = unit(f - h); d = k - h; off = d - (d * e).sum(1)[:, None] * e; u, v = unit(k - h), unit(f - k); return np.degrees(np.arccos(np.clip((u * v).sum(1), -1, 1))) * np.sign((off * fw).sum(1))
def look(m, b, only=None, quiet=False):
    bad = 0
    for a in m.J['animations']:
        if only and a['name'] not in only: continue
        ts, P, W = fk(m, a); n = len(ts); w = []; ex = a.get('extras') or {}; D = {k: mul(W[v], np.tile(inv(b.W0[v]), (n, 1))) for k, v in b.b.items()}; kn = []; el = []; slip = 0.; low = 9.
        for s in 'LR':
            p = lambda k: P[b.b[f'{k}.{s}']]; q = bend(p('thigh'), p('shin'), p('foot'), np.cross(unit(p('foot') - p('thigh')), rot(D['hips'], np.tile(np.array([1., 0, 0]), (n, 1))))); kn.append((q.min(), q.max()))
            if b.has('hand.' + s): x = bend(p('arm'), p('fore'), p('hand'), -rot(D['arm.' + s], np.tile(Z, (n, 1)))); rest = bend(*(np.tile(b.p(f'{k}.{s}'), (2, 1)) for k in ('arm', 'fore', 'hand')), np.tile(-Z, (2, 1)))[0]; el.append(x.min())
            pts = np.concatenate([P[f] + rot(mul(W[f], np.tile(inv(b.W0[f]), (n, 1))), np.tile(c, (n, 1))) for f, C in b.sole[s].items() for c in C]).reshape(-1, n, 3); y = pts[:, :, 1] - b.floor; low = min(low, y.min()); dt = ts[1] - ts[0]; v = np.gradient(pts, dt, axis=1); v[..., 2] += np.interp(ts, *np.array(ex['run'], float).T) if ex.get('run') else ex.get('speed', 0.) or 0.; v[..., 0] += np.interp(ts, *np.array(ex['side'], float).T) if ex.get('side') else 0.; r = np.hypot(v[..., 0], v[..., 2]); r[y > .012 * b.leg] = 99; r = r.min(0); on = (r < 99) & (y.min(0) < .006 * b.leg); on &= np.roll(on, 1) & np.roll(on, -1); slip = max(slip, float(np.percentile(r[on], 80)) / b.leg if on.sum() > 3 else 0.)      # the stillest point that touches
        k0, k1 = min(x for x, _ in kn), max(x for _, x in kn)
        if k0 < -3: w.append('KNEE BACKWARD')
        if el and min(el) < -25 and ex.get('motion'): w.append('ELBOW BACKWARD')
        if k1 > (162 if ex.get('run') else 158): w.append('KNEE FOLDED INTO ITSELF')
        hq = mul(inv(D['chest']), D['head']); hd = 2 * np.degrees(np.arccos(np.clip(np.abs(hq[:, 3]), 0, 1))).max()
        if hd > 105: w.append('HEAD TURNED TOO FAR')
        if low < -.02 * b.leg: w.append('FOOT THROUGH THE FLOOR')
        if slip > .45 and ex.get('motion'): w.append('foot slides')
        j = max(np.linalg.norm(P[x][0] - P[x][-1], axis=-1) for x in m.bones) / b.leg
        if ex.get('loop', True) and j > .01: w.append('LOOP JUMPS')
        quiet or print('  %-18s %5.2fs knee %4d..%3d elbow %4d low %+.3f slip %.2f seam %.3f %s' % (a['name'][:18], ts[-1], k0, k1, min(el) if el else 0, low, slip, j, ' '.join(w))); bad += any(x.isupper() for x in w)
    return bad
if __name__ == '__main__':
    av = sys.argv[1:]; d = av[av.index('--dir') + 1] if '--dir' in av else None; ids = [x for x in av if x not in ('--dir', d)] or [i for i in UPRIGHT if i != 'xbot']; n = 0
    for i in ids: m = Anim(i, base=None, **({} if not d else {})); print(i); n += look(m, Body(m))
    print('wrong:', n); sys.exit(1 if n else 0)
