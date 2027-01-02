"""Fighting without a weapon, and what every blow shares: its timing and the hands.
  retime(m, clip, hits)   a blow gathers, goes through fast and stays a moment: the clip's clock is bent round each contact; all tracks and all times in the extras go with it
  grips(...)              what the fingers do, clip by clip: one small track a hand
  moves(F, go)            Punch Combo, Front Kick, Roundhouse Kick, Knee Strike, Leg Sweep, Block, Grab Throw.  Same language as sword.py: a.blade(side, keys) with the fist's own axis (thumb side) in place of the blade"""
from sword import *; from wings import put
def warp(T, hits, base=.88, load=.42, snap=.30, stay=.62):
    """old time -> new time"""
    x = np.linspace(0, T, max(int(T * 400), 2)); r = np.full(len(x), 1. if not hits else base)
    for h, p in hits: q = .55 + .45 * p; r += q * (load * np.exp(-((x - (h - .125)) / .04) ** 2) - snap * np.exp(-((x - (h - .02)) / .035) ** 2) + stay * np.exp(-((x - (h + .07)) / .032) ** 2))
    y = np.r_[0, np.cumsum((r[1:] + r[:-1]) / 2 * np.diff(x))]; return lambda t: np.interp(t, x, y), lambda t: np.interp(t, x, r)
def retime(m, A, T, hits):
    f, r = warp(T, hits); done = {}
    for s in A['samplers']:
        k = s['input']
        if k not in done: v = m._val(k).ravel(); done[k] = m._new(f(v)[:, None])
        s['input'] = done[k]
    ex = A['extras']
    for k in ('power', 'glow', 'sounds', 'hits'):
        if k in ex: ex[k] = [[round(float(f(q[0])), 3), *q[1:]] for q in ex[k]]
    if 'run' in ex: ex['run'] = [[round(float(f(q[0])), 3), round(float(q[1] / r(q[0])), 2)] for q in ex['run']]
    for k in ('soundAt', 'past'):
        if k in ex: ex[k] = round(float(f(ex[k])), 3)
    for k in ('grab', 'block'):
        if k in ex: ex[k] = [round(float(f(x)), 3) for x in ex[k]]
    return A
# ------------------------------------------------ fingers: (fingers, trigger finger, thumb), 0 open .. 1 closed (a hilt or a grip stops them earlier, lab-arms.js)
REL, OPEN, HALF_, FIST, TRIG = (.34, .26, .3), (.04, .0, .02), (.55, .5, .5), (1., 1., 1.), (1., .62, 1.)
HANDS = {'Idle': (REL, REL), 'Run': (HALF_, HALF_), 'Jump': (HALF_, HALF_), 'Boost': (FIST, FIST), 'Guard': (FIST, FIST), 'Power Up': (FIST, FIST), 'Strike': (FIST, FIST), 'Hover': (HALF_, HALF_), 'Fly': (HALF_, HALF_), 'Swoop': (HALF_, HALF_), 'Barrel Roll': (HALF_, HALF_), 'Take Off': (HALF_, HALF_), 'Land': (OPEN, OPEN), 'Victory': (FIST, FIST), 'Hit': (OPEN, OPEN), 'Kneel': (REL, FIST), 'Shut Down': ((.16, .12, .15), (.16, .12, .15)), 'Punch': (FIST, FIST), 'Hammer Smash': (FIST, FIST), 'Stomp': (HALF_, HALF_), 'Overload': (FIST, FIST), 'Evade': (HALF_, HALF_), 'Stalk': (HALF_, HALF_), 'March': (HALF_, HALF_)}
def grips(b, A, t, name, keys=None):
    """keys: {'L': [(time, pose)], 'R': ...} or the table above"""
    N = b.m.J['nodes']; names = {n.get('name') for n in N}
    for q, s in enumerate('LR'):
        if 'grip.' + s not in names: continue
        K = (keys or {}).get(s) or [(0, HANDS.get(name, (REL, REL))[q])]; v = curve(t, K); v = np.tile(v, (len(t), 1)) if v.ndim == 1 else v
        if not keys and name not in HANDS or name == 'Idle': v = v + .04 * np.sin(2 * np.pi * t / max(t[-1], .1) + q)[:, None] * [1, .7, .5]
        put(b, A, 'grip.' + s, 'translation', t, v, 4e-3)
# ------------------------------------------------ poses of a leg (thigh, shin, toes down) in the hips' frame
CHAMB = ((.1, -.2, 1), (.04, -1, -.3), 12); PUSHK = ((.04, .14, 1), (.02, .10, 1), -78); KNEEK = ((-.02, .28, 1), (.02, -.9, -.62), 40); SIDEC = ((.72, .02, .62), (-.25, -.35, -.95), 45); SIDEK = ((.74, .16, .62), (.66, .18, .72), 58); SWEEPK = ((.9, -.34, .3), (.95, -.3, .16), 30)
GF = ((.30, .0, .47), (-.30, .92, .12)); DOWN = ((.5, -.55, -.1), (-.3, .6, .7))
def pf(t, p, d=None): return (t, p, (-.30, .92, .12) if d is None else d)
def lift(a, t0, t1, h=.2): a.wf['R'][:, 1] = np.maximum(a.wf['R'][:, 1], h * hump(a.t, t0, t1, .12, .16))      # the way back to the floor is through the air
def moves(F, go, arms=True):
    z = lambda a: 0 * a.t; flat = (-1, .08, .02)
    def U(T, guard=True):
        a = F(T); a.armed = 0.; a.fastest = 2.6
        if arms and guard: a.blade('L', [(0, *GF), (T, *GF)]); a.blade('R', [(0, *GF), (T, *GF)])
        return a
    if arms:
        # ---- on the balls of the feet, fists up
        a = F(1.6, True); a.armed = 0.; a.push = 0.; w = TAU * a.t / 1.6; k = np.linspace(0, 1.6, 9)
        for s, p in (('L', 0.), ('R', 1.2)): a.blade(s, [(x, np.array(GF[0]) + [.012 * np.sin(TAU * x / 1.6 + p), .022 * np.cos(TAU * x / 1.6 + p), .016 * np.sin(TAU * x / 1.6 + p)], GF[1]) for x in k])
        a.hips[:, 1] += -.014 + .014 * np.cos(2 * w); a.hips[:, 0] += .014 * np.sin(w); a.turn[:, 1] += 3 * np.sin(w); a.pitch['R'] += 9 + 5 * np.cos(2 * w); go(a, 'Fists Ready', z(a), z(a))
        # ---- jab, cross, hook, uppercut
        a = U(1.95); a.twist = 1.15
        a.blade('L', [(0, *GF), pf(.10, (.36, -.04, .32)), pf(.21, (-.04, .10, 1.), flat), pf(.33, GF[0]), pf(.56, (.34, .0, .42)), pf(.68, (.86, .04, .18), (-.15, .98, .1)), pf(.79, (-.05, .10, .80), (.0, 1, .05)), pf(.89, (-.52, .10, .50), (.1, 1, 0)), pf(1.08, GF[0]), (1.95, *GF)])
        a.blade('R', [(0, *GF), pf(.22, (.34, .0, .42)), pf(.34, (.44, -.06, .16)), pf(.46, (-.08, .09, 1.02), flat), pf(.60, GF[0]), pf(.86, (.34, -.1, .40)), pf(1.02, (.40, -.66, .12), (-.1, .2, .97)), pf(1.13, (.04, -.08, .74), (.85, .1, .3)), pf(1.21, (.0, .52, .62), (1, .1, .05)), pf(1.45, (.25, .2, .5)), pf(1.68, GF[0]), (1.95, *GF)])
        a.steps((.08, .21, 'L', .36), (.33, .46, 'R', -.02), (.92, 1.05, 'R', .05)).home(1.42); a.dash([(0, 0), (.1, .02), (.24, .22), (.34, .24), (.48, .40), (1.0, .46), (1.18, .62), (1.95, .64)]); d = hump(a.t, .88, 1.1, .12, .08); a.hips[:, 1] += -.10 * d + .05 * hump(a.t, 1.1, 1.5, .06, .3); a.turn[:, 0] += 6 * d; go(a, 'Punch Combo', .3 * hump(a.t, .1, 1.5, .2, .4), z(a), sounds=[[.17, 'whoosh'], [.42, 'whoosh'], [.75, 'whoosh'], [1.09, 'whoosh']])
        # ---- arms up, takes three
        a = U(2.4); G2 = ((.10, .22, .46), (.12, .98, .1)); H3 = [.55, .95, 1.4]; j = jolt(a.t, H3, .025, .25)
        for s in 'LR': a.blade(s, [(0, *GF), (.24, *G2), (1.75, *G2), (2.15, *GF), (2.4, *GF)])
        k = hump(a.t, .1, 2.0, .2, .4); a.hips[:, 1] -= .09 * k + .03 * j; a.hips[:, 2] -= .07 * j; a.turn[:, 0] += 9 * k; a.chest[:, 0] += 9 * k - 9 * j; a.head[:, 0] -= 5 * k; a.fastest = 99.; a.push = 0.; go(a, 'Block', .2 * k, z(a), sounds=[[x, 'clank'] for x in H3], block=H3)
    # ---- the knee comes up, the sole goes through
    a = U(1.45); a.push = 0.; a.legs('R', [(0, None), (.20, None), (.36, CHAMB), (.49, PUSHK), (.57, PUSHK), (.70, CHAMB), (.90, None), (1.45, None)]); k = hump(a.t, .2, .85, .2, .25); x = hump(a.t, .38, .68, .1, .12); a.turn[:, 0] -= 7 * k + 15 * x; a.chest[:, 0] += 5 * k; a.hips[:, 2] += .10 * x; a.hips[:, 1] += .05 * k; a.turn[:, 1] += 14 * x; a.steps((.06, .2, 'L', .12)); a.dash([(0, 0), (.3, .06), (.5, .34), (1.45, .36)]); a.home(.98); a.steps((.90, 1.02, 'R', -.15)); a.kick = .485; lift(a, .2, 1.03); go(a, 'Front Kick', .3 * k, x * .8, sounds=[[.40, 'whoosh']])
    # ---- over the standing foot, hips through, shin across
    a = U(1.7); a.push = 0.; k = hump(a.t, .16, 1.0, .24, .34); x = hump(a.t, .42, .84, .13, .2); yw = 78 * ease((a.t - .22) / .32) * (1 - ease((a.t - .80) / .42)); a.turn[:, 1] += yw * .8; a.yaw['L'] += yw * .95; a.pitch['L'] += 14 * hump(a.t, .2, .6, .1, .1) + 10 * hump(a.t, .78, 1.2, .1, .1); a.legs('R', [(0, None), (.16, None), (.36, SIDEC), (.52, SIDEK), (.62, SIDEK), (.80, SIDEC), (1.08, None), (1.7, None)]); a.turn[:, 2] += 30 * x; a.turn[:, 0] -= 6 * x; a.chest[:, 1] -= 16 * x; a.hips[:, 1] += .05 * k; a.steps((.04, .18, 'L', .22)); a.dash([(0, 0), (.2, .05), (.52, .28), (1.7, .3)]); a.home(1.2); a.kick = .515; lift(a, .16, 1.16); go(a, 'Roundhouse Kick', .35 * k, x * .7, sounds=[[.42, 'whoosh']])
    # ---- low, once round, one leg out
    a = U(1.75); a.push = 0.; k = hump(a.t, .08, 1.3, .22, .4); a.spin = 360 * ease((a.t - .26) / .72); a.hips[:, 1] -= .36 * k; a.turn[:, 0] += 16 * k; a.legs('R', [(0, None), (.12, None), (.32, SWEEPK), (.90, SWEEPK), (1.14, None), (1.75, None)]); a.pitch['L'] += 22 * hump(a.t, .2, 1.05, .14, .16); a.steps((.02, .14, 'L', .08)); a.home(1.24); a.kick = .58; go(a, 'Leg Sweep', .4 * k, .5 * hump(a.t, .3, .9, .1, .2), sounds=[[.45, 'whoosh']])
    if not arms: return
    # ---- both hands pull down, the knee goes up
    a = U(1.5); a.push = 0.
    for s in 'LR': a.blade(s, [(0, *GF), (.18, (.16, .22, .86), (-.5, .8, .2)), (.30, (.14, .18, .84), (-.5, .8, .2)), (.48, (.20, -.34, .40), (-.5, .5, .6)), (.62, (.22, -.34, .40), (-.5, .5, .6)), (.95, *GF), (1.5, *GF)])
    k = hump(a.t, .26, .8, .16, .22); a.legs('R', [(0, None), (.24, None), (.46, KNEEK), (.56, KNEEK), (.80, None), (1.5, None)]); a.hips[:, 2] += .13 * k; a.hips[:, 1] += .07 * k; a.turn[:, 0] -= 5 * k; a.chest[:, 0] += 16 * k; a.pitch['L'] += 22 * k; a.steps((.05, .2, 'L', .2)); a.dash([(0, 0), (.25, .1), (.48, .36), (1.5, .38)]); a.home(1.0); a.kick = .46; lift(a, .24, .92); go(a, 'Knee Strike', .25 * k, z(a), sounds=[[.38, 'whoosh']])
    # ---- takes hold with both hands, turns, throws
    a = U(2.5); a.push = .6; a.fastest = 99.
    a.blade('L', [(0, *GF), (.30, (.10, .02, .98), (-.3, .95, 0)), (.46, (.12, .02, .96), (-.3, .95, 0)), (.78, (.20, -.05, .55), (-.3, .9, .3)), (1.0, (.62, .30, .10), (-.2, .95, .1)), (1.22, (.10, .42, .75), (-.3, .9, .2)), (1.36, (-.50, .02, .78), (-.3, .9, .1)), (1.7, (-.3, -.2, .6), (-.3, .9, .2)), (2.15, *GF), (2.5, *GF)])
    a.blade('R', [(0, *GF), (.30, (.12, .02, .98), (-.3, .95, 0)), (.46, (.14, .02, .96), (-.3, .95, 0)), (.78, (.16, .0, .55), (-.3, .9, .3)), (1.0, (-.36, .34, .34), (-.3, .9, .1)), (1.22, (.22, .44, .72), (-.3, .9, .2)), (1.36, (.70, .04, .66), (-.3, .9, .1)), (1.7, (.55, -.2, .5), (-.3, .9, .2)), (2.15, *GF), (2.5, *GF)])
    k = hump(a.t, .5, 1.5, .25, .4); w = hump(a.t, .62, 1.12, .25, .16); q = hump(a.t, 1.12, 1.8, .14, .4); a.turn[:, 1] += 30 * w - 34 * q; a.chest[:, 1] += 26 * w - 20 * q; a.turn[:, 0] += 12 * q - 6 * w; a.hips[:, 1] -= .10 * k; a.steps((.1, .28, 'L', .34), (.7, .9, 'R', -.30), (1.1, 1.3, 'L', .40)).home(1.8); a.dash([(0, 0), (.1, 0), (.3, .22), (1.1, .2), (1.35, .42), (2.5, .44)]); go(a, 'Grab Throw', .4 * k, .5 * hump(a.t, 1.1, 1.5, .1, .2), sounds=[[.30, 'clank'], [1.15, 'whoosh']], grab=[.36, 1.27])
NAMES2 = ['Fists Ready', 'Punch Combo', 'Front Kick', 'Roundhouse Kick', 'Knee Strike', 'Leg Sweep', 'Block', 'Grab Throw']
