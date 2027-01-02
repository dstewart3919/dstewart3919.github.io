"""Hands, toes and shoulders for the mechs. Run right after the T-pose (arms straight out, palms down, feet flat), before any clip is made.   add(m) -> what was done
  hands      the scan's solid fists and loose fingers make way for built hands: palm, back plate, four fingers of three joints, a thumb of two. Curl is one number a clip sets (node grip.L / grip.R,
             translation = [fingers, trigger finger, thumb], 0 open .. 1 fist); every joint follows it by rule (extras.drive type 'curl', lab-anim.js), so a fist costs one track, not fourteen
  fit        grip.extras.fit: how far each group may close round a hilt of a given radius before it touches. lab-arms.js measures the hilt and stops the fingers there: any sword fits
  toes       the front of the foot on a joint of its own at the ball, hinge at the sole
  shoulders  clav.L / clav.R between chest and arm: the joint itself comes forward and up with the arm
Joint limits are in the numbers here (finger and thumb degrees) and in act.py (wrist, ankle, toe)."""
from motion import *; from sculpt import rotm; import tpose
from plates import sphere
W_, D_, G_ = (.60, .60, .62), (.07, .07, .08), (.16, .165, .18)
# x: where the hand starts (right, left: how far out); c: (up, ahead) of its middle there; s: size; gone: which triangles of the scan's hand go, a = how far out, y, z (the others stay, on the forearm)
HAND = {
    'tl001_wingedmech_dark': dict(x=(3.72, 3.72), c=((7.42, 1.17), (7.42, 1.17)), s=.98, plate=(.13, .14, .165), dark=D_, trim=(.33, .02, .025), gone=lambda a, y, z: a > 3.5),
    'tl002_hornedmech_white': dict(x=(5.12, 5.05), c=((8.66, -.1), (8.62, .12)), s=1.06, plate=(.62, .62, .74), dark=D_, trim=(.30, .31, .4), gone=lambda a, y, z: (a > 4.85) & (np.hypot(y - 8.66, z) < .44) | (a > 4.7) & (y < 8.42) | (y < 8.07)),
    'tl004_gundam_style_mech': dict(x=(4.36, 4.36), c=((8.68, .03), (8.68, .03)), s=1.06, plate=W_, dark=D_, trim=(.04, .085, .25), gone=lambda a, y, z: (a > 4.3) & (y < 9.17) | (a > 4.2) & (y < 8.95)),
    'tl005_mech_purple_white': dict(x=(3.98, 3.98), c=((7.86, .02), (7.86, .02)), s=1., plate=(.15, .11, .22), dark=D_, trim=W_, gone=lambda a, y, z: (a > 3.98) & (y < 8.14) | (a > 3.9) & (y < 8.02)),
    'tl006_wingedmech_black_orange': dict(x=(3.74, 3.74), c=((7.34, .2), (7.34, .2)), s=.98, plate=(.34, .35, .37), dark=D_, trim=(.34, .09, .018), gone=lambda a, y, z: (a > 3.62) & (y < 7.63)),
    'tl007_wingedmech_white_gray': dict(x=(3.56, 3.56), c=((7.45, .17), (7.45, .17)), s=.94, plate=W_, dark=(.085, .07, .11), trim=(.14, .10, .2), gone=lambda a, y, z: a > 3.4),
    'mech': dict(x=(7.42, 7.42), c=((8.41, -.32), (8.41, -.32)), s=1.75, plate=(.50, .27, .025), dark=(.085, .085, .09), trim=(.10, .10, .105), gone=lambda a, y, z: a > 7.36)}
FING = [(.185, .95), (.062, 1.), (-.062, .96), (-.185, .82)]; SEG = (.23, .165, .14); DEG = ((-5, 84), (4, 98), (2, 66)); HU = .385; HALF = .1; R0 = .085      # across, length; bones of a finger; open and closed; the hilt's place under the palm; half a palm; usual hilt
def who(p): A = p['A']; return A['JOINTS_0'][np.arange(len(A['POSITION'])), A['WEIGHTS_0'].argmax(1)].astype(int)
def retag(m, f):
    """f(bone number of each triangle, its middle) -> new numbers, -1 to remove. Plates stay whole triangles: shared points are parted"""
    for p in m.P:
        if not len(p['F']) or 'JOINTS_0' not in p['A']: continue
        L = who(p)[p['F'][:, 0]]; C = p['A']['POSITION'][p['F']].astype(float).mean(1); n = f(L.copy(), C); ch = n != L
        if not ch.any(): continue
        k = n >= 0; F = p['F'][k]; n = n[k]; uq, iv = np.unique(F.astype(np.int64) * 256 + n[:, None], return_inverse=True); p['A'] = {a: x[uq // 256] for a, x in p['A'].items()}; p['F'] = iv.reshape(-1, 3); J = np.zeros((len(uq), 4), np.uint16); J[:, 0] = uq % 256; W = np.zeros((len(uq), 4), np.float32); W[:, 0] = 1; p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J, W
    m._lab()
def turnm(a, d): return rotm(unit(a), d)
def hand(m, b, s, h, gun=False):
    sg = 1. if s == 'L' else -1.; hb, fb = b.b['hand.' + s], b.b['fore.' + s]; q = 'RL'.index(s); k = h['s']; x0 = h['x'][q]; yc, zc = h['c'][q]; H0 = m.bones.index(hb); F0 = m.bones.index(fb); old = [m.bones.index(x) for x in m.bones if x.startswith('finger') and x.endswith(s)]
    if gun: m.bone('armgun.' + s, fb, [sg * x0, yc + .5, zc])
    AG = m.bones.index('armgun.' + s) if gun else F0
    def f(L, C):
        a = C[:, 0] * sg; on = np.isin(L, [H0, *old]); go = on & h['gone'](a, C[:, 1], C[:, 2]); L[on] = np.where(C[on][:, 1] > yc + .22, AG, F0) if gun else F0; L[go] = -1; L[(L == F0) & (a > x0 + .04) & (np.hypot(C[:, 1] - yc, C[:, 2] - zc) < .42 * k)] = -1; return L
    retag(m, f); O = np.array([sg * x0, yc, zc]); tpose.place(m, {hb: O}); m.S[hb] = m.S[fb]; n = m.node(hb)
    for a in m.J['animations']: a['channels'] = [c for c in a['channels'] if c['target'].get('node') != n and m.J['nodes'][c['target']['node']].get('name') not in [m.bones[i] for i in old]]
    at = lambda u, v, w: O + k * np.array([sg * u, v, w]); dr = lambda u, v, w: np.array([sg * u, v, w], float); P, T, D = (dict(color=h[c], rough=r, metal=mt, wear=w) for c, r, mt, w in (('plate', .38, .55, .2), ('trim', .36, .6, .2), ('dark', .42, .85, .12))); box = lambda c, sz, bone, kw, bev=.02, rot=None: m.box(at(*c), np.array(sz) * k, bev=bev * k, rot=rot, bone=bone, **kw)
    # wrist, palm, back of the hand
    m.cyl(at(-.24, 0, 0), at(.06, 0, 0), .105 * k, segs=14, bone=hb, **D); m.cyl(at(.0, 0, 0), at(.07, 0, 0), .15 * k, segs=14, bone=hb, **T); box((.25, -.012, 0), (.40, .15, .44), hb, D, .03); box((.235, .078, 0), (.37, .075, .49), hb, P, .03); box((.235, .122, 0), (.22, .03, .26), hb, T, .012); box((.455, .075, 0), (.10, .10, .50), hb, P, .03, rotm('z', -sg * 16)); box((.30, -.09, 0), (.26, .03, .36), hb, D, .01)
    z = lambda d: turnm([0, 0, 1], -sg * d)      # curl: down and in
    for i, (w, l) in enumerate(FING):
        u = .47; pa = hb
        for j, L0 in enumerate(SEG):
            L = L0 * l; nm = f'finger{i + 1}{"abc"[j]}.{s}'; m.bone(nm, pa, at(u, 0, w)); m.J['nodes'][m.node(nm)]['extras'] = dict(drive={'type': 'curl', 'from': 'grip.' + s, 'ch': 1 if i == 0 else 0, 'axis': [0, 0, -sg], 'deg': list(DEG[j])}); t = (.1, .094, .086)[j]; m.cyl(at(u, 0, w - .05), at(u, 0, w + .05), (.056, .051, .046)[j] * k, segs=10, bone=nm, **D)
            box((u + L / 2 + .005, -.004, w), (L - .035, t, t + .004), nm, D, .016); j < 2 and box((u + L / 2 + .01, t / 2 + .004, w), (L * .62, .026, t + .012), nm, P, .009); j == 2 and box((u + L * .52, t / 2 - .006, w), (L * .8, .03, t + .002), nm, T, .01); u += L; pa = nm
    # thumb: from beside the palm, closes under the fingers
    d0, d1, d2 = unit(dr(.66, -.2, .72)), unit(dr(.50, -.86, .04)), unit(dr(.94, -.24, -.26)); p0 = at(.10, -.03, .235); L1, L2 = .265 * k, .19 * k; ax = np.cross(d0, d1); a1 = float(np.degrees(np.arccos(np.clip(d0 @ d1, -1, 1)))); R1 = turnm(ax, a1); g2 = R1.T @ d2; ax2 = np.cross(d0, g2); a2 = float(np.degrees(np.arccos(np.clip(d0 @ g2, -1, 1)))); y = unit(np.cross(np.cross(d0, [0, 1., 0]), d0)); fr = np.stack([d0, y, np.cross(d0, y)], 1); pa = hb
    for j, (L, a_, dg) in enumerate(((L1, ax, a1), (L2, ax2, a2))):
        nm = f'thumb{"ab"[j]}.{s}'; m.bone(nm, pa, p0); m.J['nodes'][m.node(nm)]['extras'] = dict(drive={'type': 'curl', 'from': 'grip.' + s, 'ch': 2, 'axis': [round(float(v), 4) for v in unit(a_)], 'deg': [0, round(dg, 1)]}); sphere(m, p0, (.07, .058)[j] * k, nm, 10); m.box(p0 + d0 * L * .52, np.array([L * .9, .098 * k, .112 * k]), bev=.018 * k, rot=fr, bone=nm, **D); m.box(p0 + d0 * L * .55 + y * .05 * k, np.array([L * .62, .03 * k, .12 * k]), bev=.01 * k, rot=fr, bone=nm, **(P if j == 0 else T)); p0 = p0 + d0 * L; pa = nm
    # how far the fingers close round a hilt
    def gap(ch, c, r):
        """least distance from the hilt's surface to the inside of the fingers, c: curl"""
        ctr = np.array([HU, -HALF - r]); o = 9.
        if ch < 2:
            for w, l in FING[:1] if ch else FING[1:]:
                p, an = np.array([.47, 0.]), 0.
                for L0, t, dg in zip(SEG, (.1, .094, .086), DEG): an -= np.radians(dg[0] + (dg[1] - dg[0]) * c); d = np.array([np.cos(an), np.sin(an)]); q = np.array([np.sin(an), -np.cos(an)]); S = p + np.outer(np.linspace(.15, 1, 9) * L0 * l, d) + q * t * .5; o = min(o, np.linalg.norm(S - ctr, axis=1).min() - r); p = p + d * L0 * l
            return o
        p = np.array([.10, -.03, .235]); u0 = np.array([sg, 1, 1]); R = np.eye(3)
        for L, a_, dg in ((.265, ax, a1), (.19, ax2, a2)): R = R @ turnm(a_, dg * c); d = (R @ d0) * u0; S = p + np.outer(np.linspace(.3, 1, 8) * L, d); o = min(o, (np.linalg.norm(S[:, :2] - ctr, axis=1) - .052 - r).min()); p = p + d * L
        return o
    fit = []
    for r in (.03, .05, .07, .09, .11, .14, .17, .21):
        row = [round(r * k, 4)]
        for ch in range(3):
            if ch == 2:      # the thumb comes from below: as far closed as it goes without running into the hilt
                C_ = np.linspace(1, .45, 56); g_ = np.array([gap(2, c, r) for c in C_]); ok = np.where(g_ > 0)[0]; c = float(C_[ok[0]] if len(ok) else C_[g_.argmax()])
            else:
                c = 0.
                while c < 1 and gap(ch, c + .01, r) > 0: c += .01
            row.append(round(c, 2))
        fit.append(row)
    N = m.J['nodes']; N.append(dict(name='grip.' + s, translation=[.3, .22, .25], extras=dict(fit=fit, r0=round(R0 * k, 4)))); N[n].setdefault('children', []).append(len(N) - 1); m.world(); return dict(fist=at(HU, -HALF - R0, 0), up=np.array([0, 1., 0]), size=k)
def toes(m, b, s):
    """the ball of the foot gets a joint; the scan's foot is cut there"""
    ft = b.b['foot.' + s]; j = m.bones.index(ft); V = np.vstack([p['A']['POSITION'][np.unique(p['F'])][who(p)[np.unique(p['F'])] == j] for p in m.P if len(p['F'])]); H = b.P0[b.b['head']][1]; lo = V[V[:, 1] < b.floor + .055 * H]; z0, z1 = lo[:, 2].min(), lo[:, 2].max(); tall = m.id.startswith('tl002'); zb = z1 - (.24 if tall else .34) * (z1 - z0); top = b.floor + (.062 if tall else .2) * H; x = lo[lo[:, 2] > zb][:, 0]; pv = np.array([(x.min() + x.max()) / 2, b.floor + .014 * H, zb]); inn = lambda p, e: (who(p) == j) & (p['A']['POSITION'][:, 2] > zb + e) & (p['A']['POSITION'][:, 1] < top) if len(p['F']) else np.zeros(len(p['A']['POSITION']), bool)
    m.slice(pv, [0, 0, 1], [inn(p, -.06 * H) for p in m.P]); m.part('toe.' + s, [inn(p, -1e-4) for p in m.P], pv, ft, cap=(.012, .012, .014), rough=.9, metal=1., inside=.01); w = np.ptp(x) * .36; r = .016 * H; m.cyl(pv + [-w, r * .9, 0], pv + [w, r * .9, 0], r, segs=12, bone=ft, color=(.07, .07, .075), rough=.35, metal=.85, wear=.1); return round(float(zb), 2)
def shoulder(m, b, s):
    """the arm hangs on a collarbone: same axes as the chest, so clips that turn the arm still fit"""
    N = m.J['nodes']; ch, ar = b.b['chest'], b.b['arm.' + s]; a = m.node(ar); u = m.par[a]; assert u == m.node(ch); A, C = m.W[a][:3, 3].copy(), m.W[u]; mid = b.P0[b.b['head']]; pv = np.array([mid[0] + (A[0] - mid[0]) * .3, A[1] - .01 * mid[1], A[2]]); nm = 'clav.' + s; m.bone(nm, ch, pv); i = m.node(nm); L = np.linalg.inv(C) @ np.r_[pv, 1]; N[i]['rotation'] = [0., 0., 0., 1.]; N[i].pop('scale', None); N[i]['translation'] = L[:3].tolist(); N[u]['children'].remove(a); N[i].setdefault('children', []).append(a); t0 = np.array(N[a].get('translation', [0, 0, 0]), float); N[a]['translation'] = (t0 - L[:3]).tolist()
    for c in m.J['animations']:
        for q in c['channels']:
            if q['target'] == dict(node=a, path='translation') or (q['target'].get('node') == a and q['target'].get('path') == 'translation'): sm = c['samplers'][q['sampler']]; c['samplers'].append(dict(sm, output=m._new(m._val(sm['output']) - L[:3]))); q['sampler'] = len(c['samplers']) - 1
    m.world(); sk = m.J['skins'][0]; ac = m.J['accessors'][sk['inverseBindMatrices']]; I = np.asarray(ac['_new'], float).reshape(-1, 4, 4).transpose(0, 2, 1).copy(); k = m.bones.index(nm); I[k] = np.linalg.inv(m.W[i]); sk['inverseBindMatrices'] = m._new(I.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32)); assert np.allclose(m.W[a][:3, 3], A, atol=1e-4); d = unit(A - pv); H = mid[1]; m.cyl(pv, A - d * .004 * H, .015 * H, segs=10, bone=nm, color=(.06, .06, .065), rough=.35, metal=.85, wear=.1)
def add(m, say=print):
    b = Body(m); o = dict(hands={}, toes={}); h = HAND.get(m.id)
    if h:
        for s in 'RL': o['hands'][s] = hand(m, b, s, h, gun='006' in m.id and s == 'L')
    for s in 'LR':
        if not b.has('toe.' + s): o['toes'][s] = toes(m, b, s)
        shoulder(m, b, s)
    say('  limbs: hands', {s: np.round(v['fist'], 2).tolist() for s, v in o['hands'].items()}, 'toes at', o['toes']); return o
