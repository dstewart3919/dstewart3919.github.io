"""All mechs, winged or not (the name is from the first four): wing rig (wings.py), weapons, and the clips that need both.  python3 src/motion/winged.py [ids ...] [--out folder]
Starts from the files of commit BASE0 (upright clips by cast.py, old two-piece wings), so it can be run again at any time."""
from act import *; import wings as WG, cast, tpose, sword, limbs, melee; from wings import tracks, put
X_ = np.array([1., 0, 0]); BASE0 = '19ff0e8'; BASE1 = '80d7b8e'      # winged, the others: the files before the T-pose; X_ = np.array([1., 0, 0])
# how the wing hangs on the ground: fan, lift, sweep
REST = {'tl001_wingedmech_dark': (-.35, 0, 4), 'tl003_wingedmech_black': (0, 0, 0), 'tl006_wingedmech_black_orange': (-.4, -4, 14), 'tl007_wingedmech_white_gray': (-.4, -4, 16)}
OPEN = {'tl001_wingedmech_dark': (1, 4, -14), 'tl003_wingedmech_black': (1, 30, 6), 'tl006_wingedmech_black_orange': (.9, 4, 4), 'tl007_wingedmech_white_gray': (.9, 4, 4)}
SWEPT = {'tl001_wingedmech_dark': (-.25, 0, 22), 'tl003_wingedmech_black': (.35, 24, 34), 'tl006_wingedmech_black_orange': (.1, 0, 42), 'tl007_wingedmech_white_gray': (.1, 0, 42)}
HV = .68      # height of the hover, leg lengths
# arm poses: x away from the body, y up, z ahead
AIM, SUPPORT = ((.22, -.22, .95), (-.06, .02, 1)), ((.12, -.5, .86), (-.5, .12, .86)); REACH = ((.42, -.8, -.42), (-.42, -.35, -.84)); BACK = ((.38, -.72, -.58), (.14, -.72, -.68)); WIDE = ((.82, -.5, .05), (.62, -.62, .48)); HIGH = ((.6, .72, .25), (.25, .95, .2)); GUARD = ((.3, -.72, .55), (-.35, .45, .82)); COCK = ((.35, -.45, -.8), (.1, -.1, 1)); PUNCH = ((.02, .04, 1), (-.08, .04, 1)); LOW = ((.3, -.9, .25), (.05, -.75, .65)); HIPS = ((.55, -.8, -.15), (-.55, -.6, .55))
# leg poses: thigh, shin, toes down (degrees)
HANG1, HANG2 = ((.10, -.93, .36), (.05, -.93, -.36), 32), ((.10, -1, .06), (.05, -.9, -.42), 42); TRAIL1, TRAIL2 = ((.09, -1, .04), (.05, -.97, -.24), 62), ((.07, -1, .16), (.05, -.9, -.45), 58); TUCK = ((.18, -.55, .82), (.06, -.86, -.5), 22); REACHD = ((.13, -.86, .5), (.08, -1, .04), -8)
GUN = dict(tl001_wingedmech_dark='tl055_plasma_rifle', tl002_hornedmech_white='tl016_scifi_rifle_double_barrel', tl004_gundam_style_mech='tl015_scifi_rifle_gray_gold', tl005_mech_purple_white='w28_railspear', tl007_wingedmech_white_gray='tl014_scifi_rifle_long_gray', mech='w18_anvilcannon')      # one of the library's guns each
SWORD = dict(mech='sword')      # the others: energysword. Stand-ins until the sword tool is there
def rifle(m, b, H):
    """a place for a gun of the library (lab-arms.js puts it there): across the small of the back, grip to the right hand"""
    h = b.p('hips'); c = h[0]; k = H / 10.5; V = np.vstack([q['A']['POSITION'][np.unique(q['F'])] for q in m.P if len(q['F'])]); w = (np.abs(V[:, 0] - c) < 1.5 * k) & (V[:, 1] > h[1] - .2 * k) & (V[:, 1] < h[1] + 1.5 * k); z0 = V[w, 2].min() - .42 * k; size = .56 * H; z = unit(np.array([.86, -.5, 0])); y = np.array([0, 0, -1.]); x = unit(np.cross(y, z)); y = np.cross(z, x); at = np.array([c, h[1] + .62 * k, z0]) - z * .16 * size; m.bone('rifle', 'hips', at); mz = at + z * .72 * size + y * .1 * size; m.bone('muzzle', 'rifle', mz); m.J['nodes'][m.node('rifle')]['extras'] = dict(socket=dict(kind='gun', model=GUN[m.id], dir=[round(float(v), 4) for v in z], up=[round(float(v), 4) for v in y], size=round(float(size), 3))); return dict(at=at, z=z, y=y, muzzle=mz)
def cannons(m, i, acc):
    """the two fins over the shoulders hinge forward and fire"""
    cx, cz = {'tl006_wingedmech_black_orange': (1.3, -.1), 'tl007_wingedmech_white_gray': (1.28, 0.)}[i]; y0 = 8.72; c = WG.WING[i]['c']; o = []
    for s, sg in (('L', 1), ('R', -1)):
        n = unit(np.array([0, 1, .38 if '006' in i else .05])); q = np.array([cx * sg + c, y0, cz]); sel = lambda z, e: (np.isin(WG.who(m, z), [m.bones.index('chest')]) & (np.abs((z['A']['POSITION'][:, 0] - c) * sg - cx - .08) < .42) & ((z['A']['POSITION'] - q) @ n > e)) if len(z['F']) else np.zeros(len(z['A']['POSITION']), bool)
        m.slice(q, n, [sel(z, -.5) for z in m.P]); m.part('cannon.' + s, [sel(z, -1e-4) for z in m.P], q, 'chest', inside=.02); k = [WG.who(m, z) == m.bones.index('cannon.' + s) for z in m.P]; V = np.vstack([z['A']['POSITION'][w] for z, w in zip(m.P, k)]); top = V[V[:, 1] > V[:, 1].max() - .25]; d = unit((top.min(0) + top.max(0)) / 2 - q); tip = q + d * ((V - q) @ d).max(); m.cyl(q - X_ * .3, q + X_ * .3, .2, segs=14, bone='cannon.' + s, color=(.05, .05, .055), rough=.35, metal=.8)
        m.cyl(tip - d * .5, tip + d * .28, .16, segs=14, bone='cannon.' + s, color=(.05, .05, .055), rough=.3, metal=.85); m.cyl(tip + d * .24, tip + d * .31, .1, segs=12, bone='cannon.' + s, color=(.02, .02, .02), glow=[v * 1.8 for v in acc], wear=0); o.append(('cannon.' + s, tip + d * .32, d))
    return o
def barrel(m, b, s, bones):
    """muzzle and bore of a gun that is part of the arm"""
    z = m.P[0]; k = np.isin(WG.who(m, z), [m.bones.index(x + '.' + s) for x in bones]); V = z['A']['POSITION'][k].astype(float); w = WG.who(m, z)[k]; d = unit(b.p('hand.' + s) - b.p('fore.' + s)); u = V @ d; tip = V[u > u.max() - .12]; far = V[(u > u.max() - 1.3)]; a = np.linalg.svd(far - far.mean(0), full_matrices=False)[2][0]; a = a * np.sign(a @ d); return (bones[0] + '.' + s, tip.mean(0) + a * .05, a)
class Guns:
    def __init__(g, m, L, acc):
        """L: [(bone, muzzle, direction)]: a flash and a bolt for each"""
        g.L = []
        for j, (bo, p, d) in enumerate(L):
            f, q = 'flash' + (str(j + 1) if j else ''), f'bolt{j + 1}'; m.bone(f, bo, p); a = p - d * .3; m.bone(q, bo, a); m.cyl(a - d * .05, a + d * .05, .008, segs=8, bone=q, color=(.02, .02, .02), glow=[v * 1.3 for v in acc], wear=0); g.L.append((f, q, d))
    def fire(g, b, A, t, shots, size=1.5, big=30.):
        """shots: [(time, number of the gun)]"""
        m = b.m; T = float(t[-1])
        for j, (f, q, d) in enumerate(g.L):
            S = [x for x, k in shots if k == j]
            if not S: continue
            def steps(rest, K):      # (time, value) with hard edges
                o = [(0., rest)]
                for a, c, v0, v1 in K: o += [(a - .002, rest), (a, v0), (c, v1), (c + .002, rest)]
                o.append((T, rest)); return np.array([x[0] for x in o]), np.array([np.atleast_1d(x[1]) for x in o], float)
            N = m.J['nodes']; L = lambda k: np.linalg.inv(m.W[m.par[m.node(k)]][:3, :3]); t0 = lambda k: np.array(N[m.node(k)].get('translation', [0, 0, 0]), float); r0 = np.array(N[m.node(f)].get('rotation', [0, 0, 0, 1]), float); s0 = np.array(N[m.node(f)].get('scale', [1, 1, 1]), float)
            tt, v = steps(t0(f), [(x, x + .07, t0(f) + L(f) @ d * .06, t0(f) + L(f) @ d * .06) for x in S]); put(b, A, f, 'translation', tt, v, 0); W0 = nq(mat2q(m.W[m.par[m.node(f)]][:3, :3])); put(b, A, f, 'rotation', np.array([0, T]), np.tile(nq(mul(inv(W0), arc(Z, d))), (2, 1)), 0); put(b, A, f, 'scale', np.array([0, T]), np.tile(s0 * size, (2, 1)), 0)
            tt, v = steps(t0(q), [(x, x + .3, t0(q) + L(q) @ d * 1.5, t0(q) + L(q) @ d * 75) for x in S]); put(b, A, q, 'translation', tt, v, 0); s1 = np.array(N[m.node(q)].get('scale', [1, 1, 1]), float); tt, v = steps(s1, [(x, x + .3, s1 * big, s1 * big) for x in S]); put(b, A, q, 'scale', tt, v, 0)
CLEAR = {i: dict(wide=w) for i, w in dict(tl001_wingedmech_dark=8, tl002_hornedmech_white=16, tl003_wingedmech_black=14, tl004_gundam_style_mech=14, tl005_mech_purple_white=10, tl006_wingedmech_black_orange=14, tl007_wingedmech_white_gray=10, mech=8).items()}      # arms held this far off the armour (degrees)
class Mech:
    def __init__(g, i):
        g.i = i; g.wg = i in WG.WING; g.m = m = Anim(i, base=BASE0 if g.wg else BASE1); g.H = H = float(max(q['A']['POSITION'][:, 1].max() for q in m.P)); g.acc = (lambda q: tuple(1.1 * v ** 2.2 for v in q))({'tl001_wingedmech_dark': (.1, .85, 1.), 'tl003_wingedmech_black': (.25, .6, 1.), 'tl006_wingedmech_black_orange': (1., .5, .08), 'tl007_wingedmech_white_gray': (.15, 1., .35)}.get(i, (.3, .75, 1.))); ax = WG.rig(m, i) if g.wg else None; g.rf = None; L = []; C = cannons(m, i, g.acc) if '006' in i or '007' in i else []
        y0 = Body(m).p('chest')[1]; print('  T-pose', tpose.tee(m)); g.limbs = limbs.add(m); b0 = Body(m); hd = g.limbs['hands']; C = [(k, p + [0, b0.p('chest')[1] - y0, 0], d) for k, p, d in C]
        if i in GUN: g.rf = rifle(m, b0, H); L.append(('muzzle', g.rf['muzzle'], g.rf['z']))
        if '003' in i: L += [barrel(m, b0, s, ('hand',)) for s in 'RL']
        if '006' in i: L.append(barrel(m, b0, 'L', ('armgun',)))
        L += C; g.blades = [sword.socket(m, b0, s, .62 * H, SWORD.get(i, 'energysword'), arm='003' in i) for s in ('RL' if '003' in i else 'R')]
        for s in hd: k_ = 'sword.' + s; k_ in m.bones and tpose.place(m, {k_: hd[s]['fist']}); k_ in m.bones and m.J['nodes'][m.node(k_)]['extras']['socket'].update(palm=[0, -1, 0], r0=round(limbs.R0 * hd[s]['size'], 4), hand='grip.' + s)
        if 'rifle' in m.bones: m.J['nodes'][m.node('rifle')]['extras']['socket'].update(hand='grip.R', hand2='grip.L')
        if g.rf: g.fist = float(abs(m.W[m.node('sword.R')][0, 3] - b0.p('hand.R')[0]))      # the middle of the fist
        g.g = Guns(m, L, g.acc); g.n = len(L); g.b = Body(m)
        if hd: g.b.fist = {s: hd[s]['fist'] - g.b.p('hand.' + s) for s in hd}; g.b.fistsize = hd['R']['size']
        g.w = WG.Wings(g.b, i, ax) if g.wg else None; st, want, keep = cast.CAST[i]; src = cast.SRC; old = {a['name']: dict(a.get('extras') or {}) for a in m.J['animations']}
        for n, (c, ch, *cut) in want.items():      # the standard clips, counted from the T-pose
            s_ = st.but(**{**ch, **cast.TWEAK.get(i, {}).get(n, {}), **CLEAR.get(i, {})}); ex = {k: v for k, v in old.get(n, {}).items() if k in ('sound', 'soundAt', 'power', 'glow')}; g.b.take(src, c, n, s_, **(dict(cut=best_loop(src.clip(c), cut[0], lo=1.2), loop=True, blend=.7) if cut else {}), **ex)
        c, ch = want['Idle'][:2]; g.o = g.b.solve(src.clip(c), st.but(**{**ch, **cast.TWEAK.get(i, {}).get('Idle', {}), **CLEAR.get(i, {})}), src=src); g.base = Base(g.b, g.o); g.extra = [f'cannon.{s}' for s in 'LR' if f'cannon.{s}' in m.bones]
    def act(g, T, **k): a = Act(g.b, g.base, T, **k); return a
    def mix(g, *K):
        """wing states over time: [(weight curve, state)] on top of the ground state -> fan, lift, sweep"""
        if not g.wg: return np.zeros((len(K[0][0]), 3))
        r = np.array(REST[g.i], float); o = np.zeros((len(K[0][0]), 3)) + r
        for w, s in K: o += np.asarray(w, float)[:, None] * (np.array(s, float) - r)
        return o
    def done(g, a, name, W, pitch=0., ripple=None, speed=0., can=None, hold=None, shots=None, size=1.5, **ex):
        b, m, t = g.b, g.m, a.t; keys = ex.pop('grip', None); aimw = getattr(a, 'aimw', None)
        if hold is not None and g.rf and hasattr(b, 'fist'): s0 = a.solve; a.solve = lambda: g.shoulder(a, s0(), hold, aimw if aimw is not None else np.ones(a.n)); R_, L_ = melee.REL, melee.REL; h_ = hold; keys = {'R': [(x, tuple(np.array(R_) + (np.array(melee.TRIG) - R_) * np.interp(x, t, h_))) for x in np.linspace(0, a.T, int(a.T * 12))], 'L': [(x, tuple(np.array(L_) + (np.array(melee.FIST) - L_) * np.interp(x, t, a.aimw_))) for x in np.linspace(0, a.T, int(a.T * 12))]} if 'aimw_' in a.__dict__ or not setattr(a, 'aimw_', aimw if aimw is not None else np.ones(a.n)) else keys
        ex.setdefault('power', [(0, 0), (a.T, 0)]); ex.pop('loop', 0); ex.pop('keepends', 0); A = a.write(name, **ex) if isinstance(a, sword.Fight) else a.write(name, speed, **ex)
        if g.wg: tracks(b, A, g.w.pose(a.n, W[:, 0], W[:, 1], W[:, 2], pitch, ripple or 0.), t, a.loop)
        if can is not None and g.extra: tracks(b, A, {k: turn(X_, can) for k in g.extra}, t, a.loop)
        if hold is not None and g.rf: g.carry(A, a, hold)
        if shots: g.g.fire(b, A, t, shots, size)
        melee.grips(b, A, t, name, keys); return A
    def shoulder(g, a, o, hold, w):
        """the gun in both hands: on its way the bore follows the right forearm; aimed (w) it lies in front of the chest and points ahead, the left hand under the barrel"""
        b, n = g.b, a.n; one = lambda q: np.tile(q, (n, 1)); k = g.b.fistsize; fd = rot(o.Q['fore.R'], one(unit(b.p('hand.R') - b.p('fore.R')))); cz = rot(o.Q['chest'], one(Z)); v = np.clip((np.abs(fd[:, 1]) - .55) / .35, 0, 1)[:, None]; up = Y * (1 - v) + cz * v * -np.sign(fd[:, 1:2]); hq = lambda d, u: mat2q(np.stack([-unit(d), unit(np.cross(d, u - d * (u * d).sum(1)[:, None])), unit(u - d * (u * d).sum(1)[:, None])], -1))
        at = g.a_joints(a, o); free = at(b.b['hand.R']) + rot(hq(fd, up), one(b.fist['R'])); a.reach(o, 'R', free, hq(fd, up), np.clip(hold, 0, 1) * (1 - w), wrist=80.)
        at = g.a_joints(a, o); C = (at(b.b['arm.R']) + at(b.b['arm.L'])) / 2; Lg = np.linalg.norm(b.p('fore.R') - b.p('arm.R')) + np.linalg.norm(b.p('hand.R') - b.p('fore.R')); nod = turn(X_, a.nod['R'] * .6); bore = rot(nod, one(Z)); upv = rot(nod, one(Y)); half = np.linalg.norm(b.p('arm.R') - b.p('arm.L')) / 2; fist = C + np.array([-.34 * half, -.20 * Lg, 0]) + bore * (.50 * Lg + .3 * k) - bore * (.05 * np.abs(a.nod['R']) / 5)[:, None] * Lg
        a.reach(o, 'R', fist, hq(bore, upv), w, wrist=80., pole=(.95, -.55, -.2))
        g2 = fist + bore * 1.25 * k + upv * .30 * k - np.array([1., 0, 0]) * .0; side = np.array([1., 0, 0]); z = unit(bore * .93 - side * .36); x = unit(np.cross(-upv, z) * -1); y = np.cross(z, x); Ql = mat2q(np.stack([x, y, z], -1)); a.reach(o, 'L', g2, Ql, w, wrist=80., pole=(.35, -1., .1)); a.o = o; return o
    def a_joints(g, a, o): return a.joints(o)
    def carry(g, A, a, hold):
        """the rifle: on its rack (0) or in the right hand (1), the bore along the fingers' side of the fist"""
        b, m, t, n = g.b, g.m, a.t, a.n; o = a.o; one = lambda q: np.tile(q, (n, 1)); Qh = o.Q['hand.R']; fd = rot(Qh, one(-X_)); up = rot(Qh, one(Z)); fr = lambda d, u: np.stack([unit(np.cross(u, d)), unit(np.cross(d, np.cross(u, d))), unit(d)], -1); q = mat2q(fr(fd, up) @ fr(g.rf['z'], g.rf['y']).T); at = a.joints(o); P = {'hips': at('hips')}; pos = at(b.b['hand.R']) + rot(Qh, one(b.fist['R'])); W = {'hips': mul(o.Q['hips'], one(b.W0['hips']))}
        i = m.node('rifle'); N = m.J['nodes'][i]; h = 'hips'; wi = inv(W[h]); q = nq(mul(wi, q)); W0 = nq(mat2q(m.W[i][:3, :3])); q = nq(mul(q, np.tile(W0, (n, 1)))); x = rot(wi, pos - P[h]) / np.linalg.norm(m.W[m.node(h)][:3, :3], axis=0); r0 = np.tile(np.array(N.get('rotation', [0, 0, 0, 1]), float), (n, 1)); t0 = np.array(N['translation'], float); put(b, A, 'rifle', 'rotation', t, fixsign(slerp(r0, q, hold[:, None])), 1e-3); put(b, A, 'rifle', 'translation', t, t0 + (x - t0) * hold[:, None], 3e-3)
def fly(g):
    i, L = g.i, 1.; op, sw = OPEN[i], SWEPT[i]; tw = np.pi * 2
    # ---- Take Off: wings gather, legs load, one beat and up
    a = g.act(4.2); t = a.t; cr = hump(t, .15, 1.45, .8, .22); up = ease((t - 1.28) / 1.7); beat = ease((t - 1.15) / .3); a.hips[:, 1] = -.22 * cr + HV * up; a.hips[:, 2] = -.05 * cr; a.turn[:, 0] = 14 * cr + 7 * hump(t, 1.3, 3.2, .4, 1.2); a.chest[:, 0] = 12 * cr - 6 * up; a.head[:, 0] = -16 * cr - 12 * hump(t, 1.2, 3, .4, 1)
    a.arms('LR', [(0, None), (1.1, BACK), (1.6, WIDE), (2.6, WIDE), (4.0, LOW)]); a.legs('L', [(0, None), (1.85, None), (2.5, ((.08, -1, 0), (.06, -1, -.06), 50)), (3.0, HANG1)]); a.legs('R', [(0, None), (1.85, None), (2.5, ((.08, -1, -.05), (.06, -1, -.1), 55)), (3.1, HANG2)])
    gather = ease(t / 1.1) * (1 - beat); fl = 16 * kick(t, 1.2, 1.1, 1.0); W = g.mix((gather, (-.9, 24, 20)), (beat, op)); W[:, 1] += -fl * 1.6
    g.done(a, 'Take Off', W, pitch=6 * gather, ripple=lambda j: 5 * kick(t - .05 * j, 1.2, 1.3, 1.4), loop=False, sound='jet', soundAt=1.15, power=[(0, 0), (.9, .3), (1.2, 2.), (2.6, 1.6), (4.2, .9)], glow=[(0, 1), (1.2, 1.7), (4.2, 1.2)])
    # ---- Hover
    a = g.act(4., loop=True); t = a.t; w = tw * t / 4; a.hips[:, 1] = HV + .045 * np.sin(w); a.hips[:, 0] = .02 * np.sin(w + .8); a.turn[:, 0] = 4 + 1.5 * np.sin(w + .5); a.turn[:, 2] = 1.6 * np.sin(w + .8); a.chest[:, 0] = -5 + 1.2 * np.sin(w + 1); a.head[:, 0] = 1 - 1.5 * np.sin(w + 1); a.head[:, 1] = 5 * np.sin(w); a.arms('LR', [(0, LOW)]); a.legs('L', [(0, HANG1)]); a.legs('R', [(0, HANG2)]); a.nod['L'] = 2.5 * np.sin(w + 2); a.nod['R'] = 2.5 * np.sin(w + 2.4); W = g.mix((np.ones(a.n), op)); W[:, 1] += 7 * np.sin(w - .4)
    g.done(a, 'Hover', W, pitch=2 * np.sin(w), ripple=lambda j: 3 * np.sin(w - 1.1 - .28 * j), power=[(0, .8), (1, .95), (2, .8), (3, .7), (4, .8)])
    # ---- Fly: laid forward, wings swept, long slow beats
    def cruise(a, w, bank=0., pit=62., amp=1.):
        a.hips[:, 1] = .42 + .04 * amp * np.sin(w); a.turn[:, 0] = pit + 2.5 * amp * np.sin(w + .9); a.chest[:, 0] = -8 - 1.5 * amp * np.sin(w + .4); a.head[:, 0] = -44; a.arms('LR', [(0, BACK)]); a.legs('L', [(0, TRAIL1)]); a.legs('R', [(0, TRAIL2)]); a.nod['L'] = 2 * np.sin(w + 1.5); a.nod['R'] = 2 * np.sin(w + 1.9)
    a = g.act(3.2, loop=True); t = a.t; w = tw * t / 3.2; cruise(a, w); a.turn[:, 2] = 3 * np.sin(w + .3); W = g.mix((np.ones(a.n), sw)); W[:, 1] += 9 * np.sin(w - .3); W[:, 0] += .08 * np.sin(w - 1)
    g.done(a, 'Fly', W, ripple=lambda j: 2.5 * np.sin(w - 1. - .25 * j), speed=26., power=[(0, 1.5), (1.6, 1.3), (3.2, 1.5)], sound='jet', soundAt=.05)
    # ---- Barrel Roll: out of the cruise, once round, back into it
    a = g.act(3.6, loop=True); t = a.t; w = tw * t / 3.6; cruise(a, w, amp=.6); r = ease((t - .5) / 2.3); tk = hump(t, .5, 2.9, .5, .6); W = g.mix((1 - tk, sw), (tk, (-.75, 0, 50))); W[:, 1] += 6 * (1 - tk) * np.sin(w); a.arms('LR', [(0, BACK), (.9, ((.16, -.9, -.4), (.02, -.9, -.44))), (2.5, ((.16, -.9, -.4), (.02, -.9, -.44))), (3.3, BACK)]); g.rollby = 360 * r; a.solve_ = a.solve
    o = a.solve(); ax = rot(o.Q['hips'] * 1, np.tile(unit(g.b.p('head') - g.b.p('hips')), (a.n, 1))); ax = np.tile(unit(ax.mean(0) * [0, 1, 1]), (a.n, 1)); ang = np.radians(360 * r); off = np.stack([.28 * np.sin(ang), .28 * (1 - np.cos(ang)) * .6, 0 * ang], 1) * g.b.leg; q = np.concatenate([ax * np.sin(ang / 2)[:, None], np.cos(ang / 2)[:, None]], 1)
    for k in o.Q: o.Q[k] = fixsign(nq(mul(q, o.Q[k])))
    o.hp = o.Q['hips']; mid = o.H.copy(); ctr = mid + rot(np.tile(turn(X_, 62)[0], (a.n, 1)), np.tile([0, .25 * g.b.leg, 0], (a.n, 1))); o.H = ctr + rot(q, mid - ctr) + off; a.solve = lambda: o
    g.done(a, 'Barrel Roll', W, ripple=lambda j: 2 * np.sin(w - .25 * j), speed=30., power=[(0, 1.4), (.6, 2), (2.6, 2), (3.6, 1.4)], sound='jet', soundAt=.45, keepends=1)
    # ---- Swoop: dives, pulls up, hangs, falls into the next
    a = g.act(6., loop=True); t = a.t; w = tw * t / 6; cruise(a, w * 2, amp=.4); pi_ = 52 + 46 * np.sin(w); a.turn[:, 0] = pi_; a.hips[:, 1] = .62 + .45 * np.cos(w); a.turn[:, 2] = 16 * np.sin(w + 1.3); a.turn[:, 1] = 9 * np.sin(w + .6); a.head[:, 0] = -24 - 22 * np.clip(np.sin(w) * .8 + .5, 0, 1); dv = np.clip(np.sin(w) * .9 + .25, 0, 1); br = np.clip(-np.sin(w), 0, 1); a.legs('L', [(0, TRAIL1), (3.4, TRAIL1), (4.5, HANG1), (5.9, TRAIL1)]); a.legs('R', [(0, TRAIL2), (3.4, TRAIL2), (4.5, HANG2), (5.9, TRAIL2)]); a.arms('LR', [(0, BACK), (3.4, BACK), (4.5, WIDE), (5.9, BACK)]); W = g.mix((1 - br, sw), (br, op)); W[:, 0] -= .35 * dv; W[:, 2] += 10 * dv
    g.done(a, 'Swoop', W, ripple=lambda j: 3 * np.sin(2 * w - .3 * j) * (1 - dv), speed=24., power=[(0, 1.2), (1.5, 2), (3, 1.3), (4.5, 1.8), (6, 1.2)], sound='jet', soundAt=.3)
    # ---- Land: wings brake, feet reach, knees take it, wings fold
    a = g.act(4.6); t = a.t; dn = ease(t / 1.9) ; tch = 1.72; sq = kick(t, tch, .42, 2.1); sq = np.maximum(sq, 0) * 1.; a.hips[:, 1] = HV * (1 - dn) - .27 * sq; a.turn[:, 0] = -9 * hump(t, .1, 1.9, .6, .5) + 20 * sq; a.chest[:, 0] = -4 * hump(t, .1, 1.8, .5, .4) + 14 * sq; a.head[:, 0] = 12 * hump(t, .2, 1.8, .5, .5) - 18 * sq; a.arms('LR', [(0, LOW), (.7, WIDE), (1.7, WIDE), (2.3, LOW), (3.6, None)]); a.legs('L', [(0, HANG1), (1.0, REACHD), (tch + .06, None)]); a.legs('R', [(0, HANG2), (1.0, REACHD), (tch + .1, None)]); br = hump(t, -.5, 2.0, .3, .5); fo = ease((t - 2.2) / 1.5); W = g.mix((1 - fo, op)); W[:, 1] += 12 * np.sin(tw * t / .9) * hump(t, .2, 1.8, .4, .4)
    g.done(a, 'Land', W, pitch=-10 * hump(t, .2, 2., .5, .5), ripple=lambda j: 6 * np.sin(tw * t / .9 - .35 * j) * hump(t, .2, 1.9, .4, .4) + 4 * kick(t - .04 * j, tch, 1.6, 2.5), loop=False, sound='boom', soundAt=tch, power=[(0, .9), (.9, 1.7), (1.65, 1.2), (1.9, 0), (4.6, 0)])
    # ---- Wing Check: folds, opens feather by feather, two beats
    a = g.act(7.); t = a.t; cl = hump(t, .3, 2.2, .8, .6); opn = hump(t, 1.9, 6.6, 1.2, 1.0); bt = hump(t, 3.5, 5.7, .4, .5); ph = tw * (t - 3.5) / 1.1; a.hips[:, 1] = -.02 * opn - .035 * bt * (.5 - .5 * np.cos(ph)); a.chest[:, 0] = 5 * cl - 7 * opn + 4 * bt * np.sin(ph); a.head[:, 1] = 30 * hump(t, .6, 2.0, .5, .5) - 30 * hump(t, 2.3, 3.5, .4, .5); a.head[:, 0] = 4 * cl - 3 * opn; a.arms('LR', [(0, None), (2., None), (3.0, WIDE), (5.8, WIDE), (6.8, None)]); W = g.mix((cl, (-1, 0, REST.get(i, (0, 0, 0))[2])), (opn, op)); W[:, 1] += 20 * bt * np.sin(ph); nF = len(WG.WING[i]['F'])
    g.done(a, 'Wing Check', W, ripple=lambda j: -18 * hump(t, 2.0, 2.5 + .22 * j, .3, .3) * (1 if j else 0) + 6 * bt * np.sin(ph - .4 * j), loop=False, sound='servo', soundAt=.3, glow=[(0, 1), (2.6, 1.6), (6, 1.3), (7, 1)])
def shoot(g):
    i = g.i; op = OPEN.get(i, (0, 0, 0)); tw = np.pi * 2
    def aim(a, t0, t1, both='003' in i, left='006' in i):
        """arms up between t0 and t1; what each gun does is known by the model"""
        a.aimw = ease((a.t - t0 * .6) / (t0 * .4)) * (1 - ease((a.t - t1) / .62))
        if g.rf: a.arms('R', [(0, None), (t0 * .55, REACH), (t0, AIM), (t1, AIM), (t1 + .7, REACH), (t1 + 1.3, None)]); a.arms('L', [(0, None), (t0 * .6, LOW), (t0, SUPPORT), (t1, SUPPORT), (t1 + .8, None)])
        elif both: a.arms('LR', [(0, None), (t0, AIM), (t1, AIM), (t1 + 1, None)])
        else: a.arms('L', [(0, None), (t0, AIM), (t1, AIM), (t1 + 1, None)]); a.arms('R', [(0, None), (t0, GUARD), (t1, GUARD), (t1 + 1, None)])
        return ease((a.t - t0 * .55) / .12) * (1 - ease((a.t - t1 - .7) / .12))
    side = -1 if g.rf else 1 if '006' in i else 0      # which shoulder turns into the shot
    # ---- standing fire
    a = g.act(5.6); t = a.t; t0, t1 = 1.4, 3.7; h = hump(t, .3, 4.6, 1., .9); S = [1.75, 2.35, 2.95] if g.rf else [1.7 + .24 * k for k in range(8)]; sh = [(x, 0 if not '003' in i else k % 2) for k, x in enumerate(S)]; j = jolt(t, S, .03, .3 if g.rf else .18); k_ = 1. if g.rf else .5; hold = aim(a, t0, t1); a.hips[:, 1] = -.085 * h - .01 * j * k_; a.hips[:, 2] = -.02 * j * k_; a.foot['L' if side <= 0 else 'R'][:, 2] = .17 * h; a.foot['R' if side <= 0 else 'L'][:, 2] = -.13 * h; lift = .05 * (hump(t, .3, .95, .3, .3) + hump(t, 3.9, 4.55, .3, .3)); a.foot['L'][:, 1] = a.foot['R'][:, 1] = 0; a.foot['L' if side <= 0 else 'R'][:, 1] = lift; a.turn[:, 1] = -14 * side * -1 * h if side else 0 * h; a.chest[:, 1] = 8 * side * -1 * h * (1 if side else 0) * -1; a.turn[:, 0] = 5 * h - 2.2 * j * k_; a.chest[:, 0] = 3 * h - 3. * j * k_; a.head[:, 0] = -6 * h; 
    for s in 'LR': a.nod[s] = -5. * j * k_
    a.head[:, 1] = -(a.turn[:, 1] + a.chest[:, 1]); W = g.mix((h * .45, op)); n_ = 'Fire Rifle' if g.rf else 'Twin Guns' if '003' in i else 'Arm Gun'
    g.done(a, n_, W, ripple=lambda q: 4 * j * k_ * (-1) ** q * 0 + 3 * jolt(t - .03 * q, S, .04, .5) * k_, hold=hold, shots=sh, size=1.35 if g.rf else .9, loop=False, sound='zap', soundAt=S[0], glow=[(0, 1), (1.6, 1.3), (1.75, 1.8), (3.6, 1.2), (5.6, 1)])
    # ---- Full Burst: wings wide, everything at once
    a = g.act(6.2); t = a.t; h = hump(t, .2, 5.3, 1.3, 1.); ch = ease((t - 1.3) / .9); S = [2.5, 2.95, 3.4, 3.85]; j = jolt(t, S, .04, .4); hold = aim(a, 1.6, 4.3); a.hips[:, 1] = -.12 * h - .02 * j; a.hips[:, 2] = -.03 * j; a.foot['L'][:, 0] = .07 * h; a.foot['R'][:, 0] = -.07 * h; a.turn[:, 0] = 4 * h - 3 * j; a.chest[:, 0] = -6 * hump(t, .5, 2.4, .7, .3) + 2 * h - 3 * j; a.head[:, 0] = -3 * h + 3 * j
    for s in 'LR': a.nod[s] = -4 * j
    W = g.mix((h, op)); W[:, 1] += 5 * h * np.sin(tw * t / 2.1); sh = [(x + .03 * q, q) for x in S for q in range(g.n)]
    g.done(a, 'Full Burst', W, pitch=-3 * j, ripple=lambda q: 2.5 * h * np.sin(tw * t / 1.1 - .5 * q) + 6 * jolt(t - .02 * q, S, .04, .5), can=(72 if '006' in i else 84) * hump(t, .9, 5.2, .7, .8) - 6 * j, hold=hold, shots=sh, size=1.25, loop=False, sound='zap', soundAt=S[0], glow=[(0, 1), (1.5, 1.4), (2.4, 2.4), (4.2, 2), (5.2, 1.1), (6.2, 1)], power=[(0, 0), (2.3, .2), (2.5, .9), (4.2, .7), (4.8, 0), (6.2, 0)])
    # ---- Air Strike: the same from the air, sliding sideways
    a = g.act(5.2, loop=True); t = a.t; w = tw * t / 5.2; S = [.9, 1.3, 1.7, 3.5, 3.9, 4.3]; j = jolt(t, S, .03, .25); a.hips[:, 1] = HV + .06 * np.sin(2 * w); a.hips[:, 0] = .32 * np.sin(w); a.turn[:, 2] = -11 * np.cos(w) * 1.; a.turn[:, 0] = 13 - 2 * j; a.chest[:, 0] = -4 - 2 * j; a.head[:, 0] = -8; a.turn[:, 1] = -9 * np.sin(w); a.legs('L', [(0, HANG1)]); a.legs('R', [(0, HANG2)])
    if g.rf: a.arms('R', [(0, AIM)]); a.arms('L', [(0, SUPPORT)])
    elif '003' in i: a.arms('LR', [(0, AIM)])
    else: a.arms('L', [(0, AIM)]); a.arms('R', [(0, LOW)])
    for s in 'LR': a.nod[s] = -4 * j - 9
    W = g.mix((np.ones(a.n), op)); W[:, 1] += 8 * np.sin(2 * w - .4)
    g.done(a, 'Air Strike', W, ripple=lambda q: 3 * np.sin(2 * w - .3 * q), hold=np.ones(a.n), shots=[(x, k % 2 if '003' in i else 0) for k, x in enumerate(S)], size=1.4, sound='zap', soundAt=S[0], power=[(0, 1.1), (1.3, 1.5), (2.6, 1.1), (3.9, 1.5), (5.2, 1.1)])
    # ---- Strike: winds up, one heavy punch
    a = g.act(2.8); t = a.t; wd = hump(t, .1, 1.05, .6, .2); hi = hump(t, .85, 2.0, .18, .8); a.hips[:, 1] = -.05 * wd - .09 * hi; a.hips[:, 2] = -.05 * wd + .13 * hi; a.turn[:, 1] = -16 * wd + 20 * hi; a.chest[:, 1] = -20 * wd + 24 * hi; a.turn[:, 0] = 2 * wd + 9 * hi; a.chest[:, 0] = 7 * hi; a.head[:, 1] = 30 * wd - 38 * hi; a.head[:, 0] = -9 * hi; a.foot['L'][:, 2] = .2 * ease((t - .6) / .35) * (1 - ease((t - 1.9) / .6)); a.foot['L'][:, 1] = .09 * (hump(t, .55, 1.0, .2, .2) + hump(t, 1.85, 2.5, .25, .25)); a.arms('R', [(0, None), (.7, COCK), (1.02, PUNCH), (1.5, PUNCH), (2.5, None)]); a.arms('L', [(0, None), (.6, GUARD), (1.5, GUARD), (2.4, None)]); W = g.mix((.5 * wd, op), (hi * .6, SWEPT.get(i, (0, 0, 0))))
    g.done(a, 'Strike', W, ripple=lambda q: 4 * kick(t - .03 * q, 1.0, 1.6, 3), loop=False, sound='whoosh', soundAt=.85, power=[(0, 0), (.8, .2), (.9, 1.4), (1.3, .3), (1.6, 0), (2.8, 0)])
def stand(g):
    i = g.i; op = OPEN.get(i, (0, 0, 0)); tw = np.pi * 2
    # ---- Look Around
    a = g.act(7., loop=True); t = a.t; y = curve(t, [(0, 0), (1.0, 44), (2.3, 40), (3.5, -46), (4.9, -42), (6.2, 0), (7, 0)]); a.head[:, 1] = y * .72; a.chest[:, 1] = np.roll(y, 4) * .25; a.turn[:, 1] = np.roll(y, 7) * .06; a.head[:, 0] = curve(t, [(0, 0), (1.2, -6), (2.2, 7), (3.6, 5), (4.8, -9), (6.2, 0), (7, 0)]); a.hips[:, 0] = .02 * np.sin(tw * t / 7); a.hips[:, 1] = -.008 * (1 - np.cos(tw * 2 * t / 7)); W = g.mix((0 * t, op)); g.done(a, 'Look Around', W, ripple=lambda q: 1.5 * np.sin(tw * t / 3.5 - .3 * q))
    # ---- Turns: two steps, a quarter round
    for nm, sg in (('Turn Left', 1), ('Turn Right', -1)):
        a = g.act(3.2); t = a.t; f1, f2 = ('L', 'R') if sg > 0 else ('R', 'L'); body = ease((t - .5) / 1.9) * 90 * sg; y1, y2 = ease((t - .35) / .75) * 90 * sg, ease((t - 1.5) / .75) * 90 * sg; a.turn[:, 1] = body; a.head[:, 1] = curve(t, [(0, 0), (.5, 32 * sg), (1.6, 22 * sg), (2.6, 0), (3.2, 0)]); a.chest[:, 1] = curve(t, [(0, 0), (.6, 10 * sg), (1.7, 7 * sg), (2.7, 0), (3.2, 0)]); a.hips[:, 1] = -.03 * (hump(t, .2, 1.3, .4, .4) + hump(t, 1.3, 2.5, .4, .4)); a.turn[:, 2] = 3 * sg * (hump(t, .3, 1.2, .3, .3) * -1 + hump(t, 1.4, 2.4, .3, .3))
        for s, yy, q in ((f1, y1, .35), (f2, y2, 1.5)): r = g.base.feet[s] - g.base.H; R_ = rot(turn(Y, yy), np.tile(r, (a.n, 1))) - r; a.foot[s][:, [0, 2]] = R_[:, [0, 2]] / g.b.leg; a.foot[s][:, 1] = .11 * np.sin(np.pi * np.clip((t - q) / .75, 0, 1)) ** 2; a.yaw[s] = yy
        g.done(a, nm, g.mix((0 * t, op)), ripple=lambda q: -3 * sg * hump(t - .04 * q, .5, 2.6, .5, .6) * 0 + 2 * kick(t - .03 * q, 1.1, 1.5, 3), loop=False, sound='servo', soundAt=.35)
    # ---- Side Step: out, together, and back
    a = g.act(4.8, loop=True); t = a.t; X0 = .42; st = lambda q, d: ease((t - q) / d); out = lambda q1, q2: X0 * (st(q1, .7) - st(q2, .7)); a.foot['L'][:, 0] = out(.15, 3.35); a.foot['R'][:, 0] = out(1.05, 2.45); bp = lambda q: .09 * np.sin(np.pi * np.clip((t - q) / .7, 0, 1)) ** 2; a.foot['L'][:, 1] = bp(.15) + bp(3.35); a.foot['R'][:, 1] = bp(1.05) + bp(2.45); a.hips[:, 0] = smooth((a.foot['L'][:, 0] + a.foot['R'][:, 0]) / 2, 7, True); a.hips[:, 1] = -.05 + .012 * np.cos(tw * 4 * t / 4.8); v = np.gradient(a.hips[:, 0], t); a.turn[:, 2] = -9 * v; a.chest[:, 2] = 7 * v; a.turn[:, 0] = 5; a.arms('LR', [(0, LOW)]); a.head[:, 1] = 14 * np.sign(v) * np.minimum(1, np.abs(v) * 3); a.head[:, 1] = smooth(a.head[:, 1], 5, True); g.done(a, 'Side Step', g.mix((0 * t, op)), ripple=lambda q: 6 * v)
    # ---- Hit
    a = g.act(2.2); t = a.t; h = jolt(t, [.1], .1, 1.0); s_ = hump(t, .15, 1.9, .2, .8); a.turn[:, 0] = -12 * h; a.chest[:, 0] = -16 * h + 5 * s_; a.chest[:, 1] = 20 * h; a.head[:, 0] = -14 * h + 9 * hump(t, .5, 1.8, .3, .6); a.hips[:, 2] = -.14 * s_; a.hips[:, 1] = -.07 * s_; a.foot['R'][:, 2] = -.24 * ease((t - .12) / .3) * (1 - ease((t - 1.35) / .6)); a.foot['R'][:, 1] = .07 * (hump(t, .1, .45, .15, .15) + hump(t, 1.3, 2., .25, .25)); a.arms('LR', [(0, None), (.25, WIDE), (.9, GUARD), (1.3, GUARD), (2.1, None)]); g.done(a, 'Hit', g.mix((h * .5, op)), ripple=lambda q: 9 * kick(t - .03 * q, .1, 1.8, 3), loop=False, sound='clank', soundAt=.1, glow=[(0, 1), (.15, .3), (.3, 1.4), (.5, .5), (.9, 1), (2.2, 1)])
    # ---- Kneel: one knee, fist to the ground, up again
    a = g.act(6.); t = a.t; k = hump(t, .3, 5.6, 1.5, 1.5); a.hips[:, 1] = -.5 * k; a.hips[:, 2] = -.02 * k; a.foot['L'][:, 2] = .26 * k; a.foot['R'][:, 2] = -.36 * k; a.pitch['R'] = 62 * k; a.foot['R'][:, 1] = .02 * k; a.foot['L'][:, 1] = .05 * (hump(t, .3, 1.2, .3, .3) + hump(t, 4.6, 5.5, .3, .3)); a.turn[:, 0] = 9 * k; a.chest[:, 0] = 13 * k; a.head[:, 0] = 8 * hump(t, 1.2, 3.2, .6, .6) - 16 * hump(t, 3., 5.2, .6, .8); a.arms('L', [(0, None), (1.7, ((.3, -.6, .7), (-.5, -.1, .8))), (4.2, ((.3, -.6, .7), (-.5, -.1, .8))), (5.7, None)]); a.arms('R', [(0, None), (1.7, ((.25, -.95, .2), (.0, -.97, .2))), (4.2, ((.25, -.95, .2), (.0, -.97, .2))), (5.7, None)]); g.done(a, 'Kneel', g.mix((k, (-.8, 6, 10))), ripple=lambda q: 1.5 * np.sin(tw * t / 3 - .3 * q) * k, loop=False, sound='servo', soundAt=.4)
    # ---- Shut Down: lights out, head and arms sink, wings fold
    a = g.act(6.5); t = a.t; k = ease((t - .6) / 2.4); up = 1 - ease((t - 5.2) / 1.1); k = k * up; a.hips[:, 1] = -.1 * k; a.turn[:, 0] = 7 * k; a.chest[:, 0] = 20 * k; a.head[:, 0] = 26 * ease((t - .9) / 1.4) * up; a.arms('LR', [(0, None), (2.8, ((.2, -.95, .28), (.05, -.98, .2))), (5.1, ((.2, -.95, .28), (.05, -.98, .2))), (6.4, None)]); g.done(a, 'Shut Down', g.mix((k, (-1, -14, REST.get(i, (0, 0, 0))[2] * .6))), ripple=lambda q: 4 * kick(t - .08 * q, 2.6, .9, 2), loop=False, sound='powerdown', soundAt=.5, glow=[(0, 1), (.7, .8), (1.1, 1.1), (1.7, .25), (2.6, .06), (5., .06), (5.4, .8), (5.6, .2), (5.9, 1.3), (6.5, 1)])
OLD = dict(Idle=lambda t, T: (0 * t, 0), Walk=None)
def old(g):
    """the clips from before get the new wings"""
    i, b, m = g.i, g.b, g.m; op, sw = OPEN[i], SWEPT[i]; tw = 2 * np.pi
    for A in m.J['animations']:
        n_ = A['name']; ex = A['extras']; T = max(float(m._val(s['input']).max()) for s in A['samplers']); n = int(T * 30) + 1; t = np.linspace(0, T, n); loop = bool(ex.get('loop', True)); w = tw * t / T; z = 0 * t; rip = lambda q: 1.2 * np.sin(w - .3 * q); pit = 0.
        if n_ == 'Display': W = g.mix((np.ones(n) * .0, op)); W[:] = 0; rip = None
        elif n_ == 'Guard': W = g.mix((.55 * hump(t, .15, T - .2, .5, .8), op))
        elif n_ == 'Power Up': W = g.mix((hump(t, .1, 1.9, .9, .15), (-1, 10, 24)), (hump(t, 1.8, T, .22, .9), op)); rip = lambda q: 7 * kick(t - .03 * q, 1.95, 2.2, 2.2)
        elif n_ == 'Boost': u = hump(t, .8, 3.7, .35, .7); W = g.mix((hump(t, .1, 1., .5, .2), (-.9, 20, 20)), (u, op)); W[:, 1] += 9 * u * np.sin(tw * t / 1.1); rip = lambda q: 4 * u * np.sin(tw * t / 1.1 - .4 * q)
        elif n_ in ('Run', 'Evade'): W = g.mix((np.ones(n) * .55 if loop else .55 * hump(t, .1, T - .1, .5, .6), sw)); W[:, 1] += 4 * np.sin(2 * w - .6); rip = lambda q: 3 * np.sin(2 * w - .5 - .3 * q)
        elif n_ == 'Jump': u = hump(t, T * .28, T * .72, .3, .35); W = g.mix((hump(t, .05, T * .32, .5, .2), (-.9, 12, 16)), (u, op)); rip = lambda q: 5 * kick(t - .03 * q, T * .68, 1.4, 2.4)
        elif n_ == 'Victory': W = g.mix((.9 * hump(t, .5, T - .2, .6, 1.), op)); rip = lambda q: 2 * np.sin(2 * w - .4 * q)
        elif n_ in ('Walk', 'Stalk'): W = g.mix((z, op)); W[:, 1] += 2.5 * np.sin(2 * w - .8); rip = lambda q: 2 * np.sin(2 * w - .6 - .3 * q)
        else: W = g.mix((z, op)); W[:, 1] += 1.2 * np.sin(w if n_ == 'Idle' else 2 * w)
        if not loop: e = hump(t, 0, T, .3, .3); r0 = rip; rip = (lambda q, r0=r0: r0(q) * e) if r0 else None
        if n_ != 'Display': ex.setdefault('power', [(0, 0), (T, 0)])
        tracks(b, A, g.w.pose(n, W[:, 0], W[:, 1], W[:, 2], pit, rip or 0.), t, loop)
        if n_ == 'Jump': ex['power'] = [(0, 0), (T * .3, 0), (T * .34, 1.6), (T * .55, .5), (T * .75, .8), (T * .8, 0), (T, 0)]
ORDER = 'Idle,Walk,Walk Back,Run,Side Step,Turn Left,Turn Right,Look Around,Take Off,Hover,Fly,Barrel Roll,Swoop,Air Strike,Land,Wing Check,Draw Sword,Sword Ready,Quick Combo,Rush Combo,Spin Combo,Dash Slash,Launcher Slam,Thrust Flurry,Parry Counter,Finisher,Sheathe Sword,Fists Ready,Punch Combo,Front Kick,Roundhouse Kick,Knee Strike,Leg Sweep,Block,Grab Throw,Fire Rifle,Twin Guns,Arm Gun,Full Burst,Strike,Guard,Evade,Hit,Jump,Stalk,Kneel,Shut Down,Power Up,Boost,Victory,Nod'.split(',')
def fight(g):
    op, sw = OPEN.get(g.i, (0, 0, 0)), SWEPT.get(g.i, (0, 0, 0))
    m_ = g.m
    def F(T, loop=False): a = sword.Fight(g.b, g.base, T, loop=loop); a.rigid = '003' in g.i; return a
    def go(a, name, flare, rush, **ex):
        if '003' in g.i and 'R' in a.K:      # a blade on each arm: the other arm answers, mirrored and a beat behind
            K = a.K['R']; a.K['L'] = [(t, (p[0] * .9, p[1] * .9 - .04, p[2] * .9), d) for t, p, d in K]; d_ = .09 if not a.loop else .0; a.K['L'] = [(0, *K[0][1:])] + [(min(t + d_, a.T), p, d) for t, p, d in a.K['L'][1:-1]] + [(a.T + 1e-3, *K[-1][1:])]; a.grip2[:] = 0
        arm = name in sword.NAMES; T = a.T; gk = {}
        if arm: gk = {'R': [(0, melee.FIST)] if name not in ('Draw Sword', 'Sheathe Sword') else [(0, melee.REL), (.12, melee.OPEN), (.3, melee.FIST), (T, melee.FIST)] if name[0] == 'D' else [(0, melee.FIST), (.95, melee.FIST), (1.12, melee.OPEN), (T, melee.REL)], 'L': [(x, tuple(np.array(melee.REL) + (np.array(melee.FIST) - melee.REL) * np.interp(x, a.t, a.grip2))) for x in np.linspace(0, T, int(T * 14) + 2)]}
        elif name == 'Grab Throw': gk = {s: [(0, melee.HALF_), (.2, melee.OPEN), (.3, melee.OPEN), (.42, melee.HALF_), (1.2, melee.HALF_), (1.3, melee.OPEN), (1.9, melee.HALF_), (T, melee.FIST)] for s in 'LR'}
        elif name == 'Knee Strike': gk = {s: [(0, melee.FIST), (.12, melee.OPEN), (.2, melee.OPEN), (.3, melee.HALF_), (.7, melee.HALF_), (1., melee.FIST), (T, melee.FIST)] for s in 'LR'}
        else: gk = {s: [(0, melee.FIST)] for s in 'LR'}
        if not arm: ex['draw'] = [(0, .001), (T, .001)]
        pw = np.clip(rush, 0, 1); q = np.linspace(0, a.T, int(a.T / .07) + 2); ex.setdefault('power', [(round(float(x), 2), round(float(np.interp(x, a.t, pw)) * 2., 2)) for x in q]); sn = ex.pop('sounds', None); W = g.mix((flare * (1 - .7 * pw), op), (pw * .9, sw)); A = g.done(a, name, W, grip=gk, ripple=lambda j: 5 * np.interp(a.t - .03 * j, a.t, np.gradient(pw, a.t)) * .12, loop=a.loop, **({'sounds': sn} if sn else {}), **ex)
        if getattr(a, 'kick', None): w_ = np.where(np.abs(a.t - a.kick) < .12)[0]; a.kick = float(a.t[w_[a.joints(a.o)(g.b.b['shin.R'] if 'Knee' in name else g.b.b['toe.R'])[w_, 2].argmax()]])
        hits = [(a.kick, 1.)] if getattr(a, 'kick', None) else a.hits if name not in ('Draw Sword', 'Sword Ready', 'Sheathe Sword', 'Block', 'Grab Throw', 'Fists Ready') else []
        if hits: A['extras']['hits'] = [[round(h, 3), round(p, 2), *a.lands(h, .62 * g.H, ('knee' if 'Knee' in name else getattr(a, 'kick', None)))] for h, p in hits]
        if name == 'Dash Slash': A['extras']['past'] = .5
        if hits or name == 'Grab Throw': melee.retime(m_, A, a.T, hits)
        A['extras']['fight'] = 'sword' if arm else 'fist'
    sword.attacks(F, go); melee.moves(F, go, arms='003' not in g.i)
def build(i, out=None):
    g = Mech(i); m = g.m; st, want, _ = cast.CAST[i]; c, ch = want['Walk'][:2]; had = set(m.clips()); back(g, cast.SRC.clip(c), st.but(**{**ch, **cast.TWEAK.get(i, {}).get('Walk', {}), **CLEAR.get(i, {})}))
    if g.wg: old(g); fly(g); shoot(g); stand(g)
    else:
        mine = {a['name']: a for a in m.J['animations']}; shoot(g) if g.rf else None; stand(g)
        for n in had & {'Side Step', 'Kneel', 'Strike', 'Hit', 'Look Around'}: k = next(k for k, a in enumerate(m.J['animations']) if a['name'] == n); m.J['animations'][k] = mine[n]      # what it had of its own stays
    fight(g); names = m.clips()
    for A in m.J['animations']:
        if A['name'] in ('Style Pose', 'Display') or any(m.J['nodes'][c['target']['node']].get('name', '').startswith('grip.') for c in A['channels']): continue
        T = max(float(m._val(x['input']).max()) for x in A['samplers']); melee.grips(g.b, A, np.linspace(0, T, max(int(T * 20), 2)), A['name'])
    m.order(*[n for n in ORDER if n in names], *[n for n in names if n not in ORDER]); bad = check.look(m, g.b); m.save(out); return bad
def back(g, o, st):
    """Walk, the other way round"""
    q = g.b.solve(o, st, src=cast.SRC); q.Q = {k: fixsign(v[::-1].copy()) for k, v in q.Q.items()}; q.H = q.H[::-1].copy(); q.hp = q.Q['hips']; q.t = q.t * 1.15; A = g.b.write(q, 'Walk Back', -q.speed / 1.15); return A
if __name__ == '__main__':
    av = sys.argv[1:]; out = av[av.index('--out') + 1] if '--out' in av else None; n = 0
    for i in [x for x in av if x not in ('--out', out)] or [*WG.WING, 'tl002_hornedmech_white', 'tl004_gundam_style_mech', 'tl005_mech_purple_white', 'mech']: print(i); n += build(i, out)
    print('wrong:', n); sys.exit(bool(n))
