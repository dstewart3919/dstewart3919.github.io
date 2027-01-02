"""Skeletons and clips of the Tripo mechs tl001 to tl007: python3 tl_mechs.py [id ...]. Reads the repaired full-detail files, writes rigged ones (see _tripo_kit)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _tripo_kit import *
S = {}
# spine: hips, spine, chest, neck, head end; arm: shoulder, elbow, wrist, hand end; leg: hip, knee, ankle, toe (left side, +x; right mirrored about xc unless given)
S['tl001_wingedmech_dark'] = dict(sp=[(0, 5.5, 1.35), (0, 6.2, 1.3), (0, 6.9, 1.3), (0, 7.75, 1.35), (0, 8.6, 1.55)], arm=[(1.35, 7.35, 1.3), (2.35, 7.35, 1.3), (3.65, 7.3, 1.3), (4.6, 7.15, 1.3)], leg=[(.62, 5.35, 1.35), (1.0, 3.55, 1.3), (1.5, 1.2, 1.35), (1.65, .25, 2.3)],
    wing=dict(U=((.95, 8.1, .35), [[(1.3, 8.3, .1), (4.2, 10.4, -2.6)], [(1.4, 8.6, 0), (1.95, 9.7, -.6)], [(1.6, 8., -.3), (2.4, 8.05, -1.0)]]), D=((.95, 7.4, .1), [[(1.6, 6.6, -.3), (3.7, 3.2, -2.2)], [(1.9, 7.1, -.8), (4.1, 6.2, -2.6)], [(1.2, 6.6, -.05), (1.6, 5.4, -.3)]])), tpose=62)
S['tl002_hornedmech_white'] = dict(sp=[(0, 6.2, 0), (0, 7.1, .1), (0, 7.9, .1), (0, 8.9, .1), (.05, 10, .1)], arm=[(1.75, 8.3, .2), (2.5, 7.1, .5), (2.7, 6.2, 1.1), (2.65, 5.4, 1.6)], armR=[(-1.9, 8.3, .2), (-2.65, 7.1, .6), (-3.0, 6.2, 1.3), (-3.05, 5.4, 1.8)], leg=[(1.0, 4.8, .2), (2.1, 3.4, .3), (3.0, .9, .3), (3.4, .3, 1.8)], legR=[(-1.05, 4.8, .2), (-2.1, 3.4, .2), (-3.0, .9, .0), (-3.7, .3, .8)], hover=1,
    skirt=[[(1.2, 5.6, .9), (1.4, 4.7, 1.2)], [(-1.2, 5.6, .9), (-1.4, 4.7, 1.2)], [(0, 5.2, -1.2), (.2, 2.9, -1.8)], [(.9, 5, -1.2), (1.0, 2.9, -1.6)], [(1.7, 5.6, -.4), (1.9, 4.9, -.6)], [(-1.7, 5.6, -.4), (-1.9, 4.9, -.4)]], pods=[[(1.6, 9.0, -.4), (3.2, 10.0, -1.0)], [(-1.6, 9.0, -.4), (-3.0, 10.0, -.6)]])
S['tl003_wingedmech_black'] = dict(xc=-.25, el=.3, sp=[(-.25, 6.2, .4), (-.25, 6.9, .4), (-.25, 7.8, .4), (-.25, 8.9, .5), (-.25, 9.8, .7)], arm=[(1.45, 8.2, 1.0), (1.95, 7.0, 1.4), (2.5, 5.6, 1.8), (3.75, 2.4, 3.1)], armR=[(-1.95, 8.2, .9), (-2.45, 7.0, 1.2), (-3.0, 5.6, 1.5), (-4.1, 2.1, 2.8)], leg=[(.55, 5.5, .35), (1.4, 3.75, .5), (2.1, 1.25, -.25), (2.3, .2, .9)], skirt=[[(.4, 5.9, 1.2), (.5, 5.4, 1.3)], [(-.9, 5.9, 1.2), (-1.0, 5.4, 1.3)], [(-.25, 5.4, -.4), (-.2, 4.8, -.6)]],
    wing=dict(W=((1.35, 8.6, -.5), [[(2.6, 7.2, -.9), (4.9, 4, -1.65), (5.8, 2.6, -1.85)], [(2.4, 7.2, -1.3), (4.0, 4, -2.65), (4.75, 2.6, -3.1)], [(2.0, 7, -.7), (2.7, 4, -.9), (3.3, 2, -1.0)], [(1.7, 7, -1.1), (2.0, 4, -1.75), (2.6, 1.3, -2.35)], [(2.1, 9.4, -.8), (3.1, 10.3, -1.2)]])),
    wingR=dict(W=((-1.85, 8.6, -.5), [[(-3.0, 7.2, -.8), (-4.7, 4, -1.4), (-5.6, 2.3, -1.5)], [(-2.9, 7.2, -1.2), (-4.0, 4, -2.45), (-4.7, 2.3, -2.8)], [(-2.5, 7, -.6), (-2.9, 4, -.85), (-3.4, 1.6, -1.0)], [(-2.2, 7, -1.0), (-2.2, 4, -1.7), (-2.7, 1.3, -2.3)], [(-2.6, 9.4, -.8), (-3.5, 10.3, -1.2)]])))
S['tl004_gundam_style_mech'] = dict(sp=[(0, 6.2, 0), (0, 6.9, 0), (0, 7.8, 0), (0, 9.0, .1), (0, 9.9, .4)], arm=[(1.35, 8.5, 0), (1.95, 7.35, 0), (2.15, 5.9, .1), (2.15, 5.3, .15)], leg=[(.6, 5.8, 0), (1.3, 3.95, .25), (1.95, 1.3, -.1), (2.1, .25, .9)], skirt=[[(.5, 5.9, .7), (.75, 5.3, .9)], [(-.5, 5.9, .7), (-.75, 5.3, .9)], [(1.2, 6.3, 0), (1.5, 5.4, 0)], [(-1.2, 6.3, 0), (-1.5, 5.4, 0)], [(.35, 5.6, -.7), (.4, 4.7, -.9)], [(-.35, 5.6, -.7), (-.4, 4.7, -.9)]], pods=[[(1.2, 9.2, -.3), (2.6, 9.9, -.2)], [(-1.2, 9.2, -.3), (-2.6, 9.9, -.2)], [(1.2, 9, -1.1), (1.25, 10.2, -1.2)], [(-1.2, 9, -1.1), (-1.25, 10.2, -1.2)], [(.9, 7.6, -.9), (1, 7.2, -1.3)], [(-.9, 7.6, -.9), (-1, 7.2, -1.3)]])
S['tl005_mech_purple_white'] = dict(sp=[(0, 5.85, 0), (0, 6.5, 0), (0, 7.4, 0), (0, 8.45, .1), (0, 9.2, .3)], arm=[(1.35, 7.75, -.2), (1.75, 6.75, -.25), (1.9, 5.3, -.25), (1.9, 4.4, -.2)], leg=[(.5, 5.3, 0), (1.15, 3.55, -.05), (1.75, 1.0, -.2), (1.95, .25, .7)], skirt=[[(.4, 5.6, .6), (.6, 4.9, .7)], [(-.4, 5.6, .6), (-.6, 4.9, .7)], [(.95, 5.8, 0), (1.15, 5.0, -.1)], [(-.95, 5.8, 0), (-1.15, 5.0, -.1)], [(.4, 5.5, -.6), (.5, 4.8, -.8)], [(-.4, 5.5, -.6), (-.5, 4.8, -.8)]], pods=[[(1.3, 8.4, -.2), (1.4, 10.2, .3)], [(-1.3, 8.4, -.2), (-1.4, 10.2, .3)]])
S['tl006_wingedmech_black_orange'] = dict(sp=[(0, 5.35, 0), (0, 5.95, 0), (0, 6.6, 0), (0, 7.7, .2), (0, 8.5, .5)], arm=[(1.3, 7.1, 0), (1.75, 6.15, 0), (1.95, 4.95, .2), (1.95, 4.4, .3)], leg=[(.5, 4.85, 0), (1.15, 3.2, .15), (1.75, 1.0, -.1), (1.9, .2, .8)], skirt=[[(.35, 5.1, .6), (.6, 4.4, .8)], [(-.35, 5.1, .6), (-.6, 4.4, .8)], [(1.0, 5.3, 0), (1.3, 4.6, 0)], [(-1.0, 5.3, 0), (-1.3, 4.6, 0)], [(.3, 5, -.6), (.3, 3.8, -.9)], [(-.3, 5, -.6), (-.3, 3.8, -.9)]], pods=[[(1.3, 8, .1), (1.35, 9.9, .6)], [(-1.3, 8, .1), (-1.35, 9.9, .6)]],
    wing=dict(U=((1.75, 7.9, -.4), [[(2.8, 8.8, -.4), (6.6, 10.3, -.8)], [(2.6, 8.5, -.4), (3.3, 9.7, -.4)], [(2.9, 8.2, -.4), (5.2, 8.35, -.4)]]), D=((1.75, 7.5, -.4), [[(2.8, 7.7, -.4), (6.5, 6.35, -.4)], [(2.5, 7.0, -.4), (3.8, 4.6, -.7)], [(2.4, 7.2, -.4), (3.6, 6.3, -.4)]])))
S['tl007_wingedmech_white_gray'] = dict(sp=[(0, 5.5, 0), (0, 6.15, 0), (0, 6.9, 0), (0, 7.85, .1), (0, 8.6, .25)], arm=[(1.35, 7.25, 0), (1.65, 6.35, 0), (1.8, 5.2, 0), (1.8, 4.4, .1)], leg=[(.5, 5.0, 0), (1.05, 3.45, .1), (1.6, 1.1, -.1), (1.85, .25, .7)], skirt=[[(.4, 5.3, .5), (.6, 4.6, .6)], [(-.4, 5.3, .5), (-.6, 4.6, .6)], [(.95, 5.5, 0), (1.1, 4.8, 0)], [(-.95, 5.5, 0), (-1.1, 4.8, 0)], [(.35, 5.2, -.5), (.4, 4.4, -.7)], [(-.35, 5.2, -.5), (-.4, 4.4, -.7)]], pods=[[(1.35, 8, .1), (1.4, 9.9, .5)], [(-1.35, 8, .1), (-1.4, 9.9, .5)]],
    wing=dict(U=((1.7, 8.0, -.4), [[(3.0, 8.75, -.5), (7.4, 10.3, -.7)], [(2.8, 8.7, -.5), (3.7, 9.6, -.5)]]), D=((2.6, 8.3, -.4), [[(3.7, 8.4, -.5), (6.8, 8.4, -.5)], [(3.6, 8.0, -.5), (5.8, 7.1, -.5)], [(3.3, 7.9, -.5), (4.5, 6.1, -.5)], [(2.9, 7.9, -.5), (3.4, 5.2, -.5)]])))
def mir(q, xc): q = np.array(q, float); q[..., 0] = 2 * xc - q[..., 0]; return q
def build(i, look=False):
    s = S[i]; m = Tripo(i); xc = s.get('xc', 0.); sp = [np.array(p, float) for p in s['sp']]; H = sp[4][1]; B = {}
    ends = [sp[1]] + [np.array(q, float) for q in s.get('skirt', [])]; ch = [np.vstack([sp[2], sp[3]])] + [np.array(q, float) for q in s.get('pods', [])]
    L, R = s['leg'], s.get('legR') or mir(s['leg'], xc); al, ar = s['arm'], s.get('armR') or mir(s['arm'], xc); ch += [np.vstack([sp[2], (sp[2] + sp[3]) / 2, np.array(a[0]) * .8 + (sp[2] + sp[3]) / 2 * .2]) for a in (al, ar)]
    for e, a in ((ends, L), (ends, R)): e.append(np.vstack([sp[0], np.array(a[0])]))
    B['hips'] = ('body', sp[0], ends); B['spine'] = ('hips', sp[1], sp[2]); B['chest'] = ('spine', sp[2], ch); B['head'] = ('chest', sp[3], sp[4], .1)
    for n, a in (('L', al), ('R', ar)): B['arm.' + n] = ('chest', a[0], a[1]); B['forearm.' + n] = ('arm.' + n, a[1], a[2]); B['hand.' + n] = ('forearm.' + n, a[2], a[3])
    B.update(m.leg('L', *L, 'hips')); B.update(m.leg('R', *R, 'hips')); W = []
    for sd, w in (('L', s.get('wing', {})), ('R', s.get('wingR') or {k: (mir(p, xc), [mir(q, xc) for q in e]) for k, (p, e) in s.get('wing', {}).items()})):
        for k, (p, e) in w.items(): B[f'wing{k}.{sd}'] = ('chest', p, [np.array(q, float) for q in e]); W.append((k, sd))
    n = m.lay(B, .009); print(i, {k: v for k, v in n.items() if v < 200} or 'all bones hold'); m.picture(f'/tmp/f/rig/{i}.png')
    if look: return m
    clips(m, s, W, H); return m
def clips(m, s, W, H):
    u = H / 9.; G = m.grid; LG = ('L', 'R'); tp = s.get('tpose', 0); down = lambda f=1.: {'arm.' + n: np.array([0, 0, -tp * f * x]) for n, x in (('L', 1), ('R', -1))}
    def arms(t, sw=0., fw=0., el=0., out=0., f=1., d=0.):
        """sw: opposite swing, fw: both forward, el: elbows, out: away from the body; degrees over time"""
        o = {}
        for n, x in (('L', 1), ('R', -1)):
            a, e, q = -np.asarray(fw, float) + x * np.asarray(sw, float), -np.asarray(el, float), np.asarray(out, float) * x - tp * x * f; o['arm.' + n] = dict(rot=vec(a + 0 * t, 0 * t, q + 0 * t)); o['forearm.' + n] = dict(rot=vec(e + 0 * t, 0 * t, 0 * t)) if not tp else dict(rot=vec(0 * t, -np.asarray(el, float) * x * -1 * 0 + 0 * t, 0 * t) + vec(e * .6 + 0 * t, 0 * t, 0 * t))
        return o
    def wings(t, sp, fl=0., lag=0.): return {f'wing{k}.{sd}': dict(rot=vec(0 * t, (np.asarray(sp, float) * -.6) * (1 if sd == 'L' else -1) + 0 * t, ((np.asarray(sp, float) if k != 'D' else -.8 * np.asarray(sp, float)) + np.asarray(fl, float)) * (1 if sd == 'L' else -1) + 0 * t)) for k, sd in W}
    def legs(t, y, z=0., **k): o = {}; [o.update(m.step(n, 0., 0., 0., (z + 0 * t, y + 0 * t))) for n in LG]; return o
    go = lambda name, T, d, **k: m.play(name, T, m.tracks(d), **k)
    hov = s.get('hover'); ag = .5 if hov else 1.; m.keep('Display')
    # ---- Idle: weight settles, the head looks about, wings breathe
    T = 8.; t = G(T); y = -.10 * u * (.5 - .5 * np.cos(2 * np.pi * t / 4)) - .06 * u
    if hov: fl = .34 * u + .16 * u * np.sin(2 * np.pi * t / 4); d = {'body': dict(move=vec(0 * t, fl, 0 * t), rot=vec(1.2 * np.sin(2 * np.pi * t / 8), 0 * t, .9 * np.sin(2 * np.pi * t / 4 + 1))), **{f'thigh.{n}': dict(rot=vec(2 + 2 * np.sin(2 * np.pi * t / 4 + x), 0 * t, 0 * t)) for n, x in (('L', 0), ('R', 1.2))}, **{f'shin.{n}': dict(rot=vec(3 + 2 * np.sin(2 * np.pi * t / 4 + x - .8), 0 * t, 0 * t)) for n, x in (('L', 0), ('R', 1.2))}}
    else: d = {'hips': dict(move=vec(0 * t, y, 0 * t)), **legs(t, y)}
    look = 16 * (hump(t, .8, 3.4, .5, .6) - .9 * hump(t, 4.2, 6.8, .7, .6))
    go('Idle', T, {**d, 'chest': dict(rot=vec(.9 * np.sin(2 * np.pi * t / 4 + .6), look * .12, 0 * t)), 'head': dict(rot=vec(2 * hump(t, 1, 3.2) - 1.5 * hump(t, 4.6, 6.6), look, 0 * t)), **arms(t, sw=1.2 * np.sin(2 * np.pi * t / 8), fw=1.5 + 1.2 * np.sin(2 * np.pi * t / 4 + .9), el=5 + 1.5 * np.sin(2 * np.pi * t / 4 + .3), out=1.5), **wings(t, 1.5 + 1.8 * np.sin(2 * np.pi * t / 4 + 1.6))})
    # ---- Walk, or Glide for the one that floats
    if hov:
        T = 6.; t = G(T); w = 2 * np.pi * t / T; go('Glide', T, {'body': dict(move=vec(.35 * u * np.sin(w), .85 * u + .12 * u * np.sin(2 * w), 0 * t), rot=vec(9 + 1.5 * np.sin(2 * w), 0 * t, -4 * np.cos(w))), **{f'thigh.{n}': dict(rot=vec(10 + 3 * np.sin(w + x), 0 * t, 0 * t)) for n, x in (('L', 0), ('R', .9))}, **{f'shin.{n}': dict(rot=vec(9 + 3 * np.sin(w + x - .6), 0 * t, 0 * t)) for n, x in (('L', 0), ('R', .9))}, 'head': dict(rot=vec(-7 + 0 * t, 3 * np.sin(w), 0 * t)), **arms(t, fw=-9 + 2 * np.sin(2 * w), el=12, out=5)}, speed=6., glow=[(0, 1.2), (3, 1.5), (6, 1.2)])
    else:
        T = 1.7; m.heel = .29 * u; st = 2.3 * u; mid = {n: float(m.feet[n][0][2] - m.feet[n][2][2]) + .05 * u for n in LG}; t, d, y, v = m.gait(T, dict(L=0., R=.5), st, .42 * u, drop=.36 * u, bob=.07 * u, centre=mid); w = 2 * np.pi * t / T
        go('Walk', T, {**d, 'hips': dict(move=vec(0 * t, y, 0 * t)), 'spine': dict(rot=vec(3 + 0 * t, 0 * t, 1.2 * np.sin(w + .4))), 'chest': dict(rot=vec(0 * t, 4.5 * np.cos(w + .3), -1.2 * np.sin(w + .4))), 'head': dict(rot=vec(-2.5 + .8 * np.cos(2 * w), -4 * np.cos(w + .3), 0 * t)), **arms(t, sw=15 * np.cos(w - .25), fw=2, el=16 + 5 * np.cos(2 * w), out=2.5), **wings(t, 2 + 1.6 * np.cos(2 * w - .9))}, speed=v)
    # ---- Guard: drops into a stance, arms up, holds, relaxes
    T = 3.6; t = G(T); h = hump(t, .15, 3.4, .45, .8); y = -.55 * u * h - .1 * u * kick(t, .5, 1, 2.2, 5) * h; d = {'body': dict(move=vec(0 * t, .2 * u * h, 0 * t))} if hov else {'hips': dict(move=vec(0 * t, y, -.1 * u * h)), **legs(t, y, -.1 * u * h)}
    go('Guard', T, {**d, 'spine': dict(rot=vec(7 * h, 0 * t, 0 * t)), 'chest': dict(rot=vec(2 * h, 16 * h + 2 * np.sin(5 * t) * h * .5, 0 * t)), 'head': dict(rot=vec(-6 * h, -15 * h, 0 * t)), 'arm.L': dict(rot=vec(-38 * h * ag, 0 * t, (4 if not tp else 0) * h - tp)), 'forearm.L': dict(rot=vec(-62 * h * ag * s.get('el', 1), 0 * t, 0 * t)), 'arm.R': dict(rot=vec(-22 * h * ag, 0 * t, (-6 if not tp else 0) * h + tp)), 'forearm.R': dict(rot=vec(-74 * h * ag * s.get('el', 1), 0 * t, 0 * t)), **wings(t, 10 * h + 1.5 * kick(t, .55, 2, 3, 4))}, loop=False, sound='servo', soundAt=.15, glow=[(0, 1), (.6, 1.6), (3, 1.5), (3.6, 1)])
    # ---- Power Up: folds in, shakes, opens wide
    T = 4.4; t = G(T); a, b = hump(t, .1, 1.9, .7, .35), hump(t, 1.75, 4.2, .28, 1.0); q = a * (.5 + .5 * sm(t, .8, 1.8)); y = -.35 * u * a - .05 * u * b; sh = .5 * q * np.sin(2 * np.pi * 11 * t); d = {'body': dict(move=vec(0 * t, .3 * u * b, 0 * t))} if hov else {'hips': dict(move=vec(0 * t, y, 0 * t)), **legs(t, y)}
    go('Power Up', T, {**d, 'spine': dict(rot=vec(10 * a - 6 * b, 0 * t, sh)), 'chest': dict(rot=vec(5 * a - 6 * b, 0 * t, -sh)), 'head': dict(rot=vec(14 * a - 11 * b, 0 * t, 0 * t)), **arms(t, fw=18 * a - 10 * b, el=42 * a + 14 * b, out=20 * b - 1 * a), **wings(t, -5 * a + 17 * b + 2.5 * kick(t, 2.05, 1, 3, 3))}, loop=False, sound='charge', soundAt=.2, glow=[(0, 1), (1.6, .5), (1.85, 1.9), (3.4, 1.4), (4.4, 1)], power=[(0, 0), (1.7, .5), (1.9, 1.6), (4.4, 0)])
    # ---- Boost: crouch, jump, hang, land on bent knees
    T = 4.8; t = G(T); cr = hump(t, .1, 1.0, .5, .12); up = sm(t, .82, 1.9) * (1 - sm(t, 2.9, 3.75)); ld = kick(t, 3.72, 1, .9, 3.2); ld = np.maximum(ld, 0); R = 1.75 * u; air = np.clip(up * 6, 0, 1); y = -.6 * u * cr - .55 * u * ld; d = {'root': dict(move=vec(0 * t, R * up + .06 * u * np.sin(4 * t) * up, 0 * t))}
    tr = 0 * air + sm(t, .95, 1.6) * (1 - sm(t, 2.9, 3.6))
    if not hov:
        lg = legs(t, y); 
        for n, k in (('L', 1.), ('R', .55)): lg['thigh.' + n]['rot'] = lg['thigh.' + n]['rot'] + (-20 * k + 6) * tr; lg['shin.' + n]['rot'] = lg['shin.' + n]['rot'] + 38 * k * tr; lg['foot.' + n]['rot'] = lg['foot.' + n]['rot'] + 22 * tr
        d.update(lg); d['hips'] = dict(move=vec(0 * t, y, 0 * t))
    else: d.update({f'thigh.{n}': dict(rot=vec(9 * tr, 0 * t, 0 * t)) for n in LG}); d.update({f'shin.{n}': dict(rot=vec(10 * tr, 0 * t, 0 * t)) for n in LG})
    go('Boost', T, {**d, 'spine': dict(rot=vec(12 * cr + 5 * tr + 9 * ld, 0 * t, 0 * t)), 'head': dict(rot=vec(-8 * cr - 9 * tr - 6 * ld, 0 * t, 0 * t)), **arms(t, fw=-14 * cr - 16 * tr + 14 * ld, el=22 * cr + 14 * tr + 22 * ld, out=4 * tr), **wings(t, -4 * cr + 13 * tr + 2.2 * np.sin(6 * t) * tr + 4 * ld)}, loop=False, sound='jet', soundAt=.85, power=[(0, 0), (.8, .6), (.9, 2), (2.8, 1.3), (3.7, .4), (4.8, 0)], glow=[(0, 1), (.9, 1.6), (2.8, 1.35), (3.8, 1), (4.8, 1)])
    m.engines(0.); m.done(['Idle', 'Glide' if hov else 'Walk', 'Guard', 'Power Up', 'Boost'])
if __name__ == '__main__':
    os.makedirs('/tmp/f/rig', exist_ok=True); a = [x for x in sys.argv[1:] if x[0] != '-']
    for i in a or S: build(i, '--look' in sys.argv)
