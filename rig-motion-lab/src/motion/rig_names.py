"""Names for the bones of an automatic rig (UniRig, SkinTokens, Tripo, AccuRig ...: bone_0, bone_1 ...), so that every tool of the Lab can use it.
    python3 src/motion/rig_names.py rigged.glb [out.glb]      prints what it took each bone for and writes the renamed file
Read from shape alone: chains that end at the floor are legs (two: upright, four: beast), chains that leave the top of the trunk sideways are arms, the highest in the middle is neck and head, what trails behind is a tail.
Names given: hips spine chest neck head, arm/forearm/hand .L .R, thigh/shin/foot .L .R or .FL .FR .HL .HR, tail1.. ; fingers, toes and everything else get extraN and stay usable.
After that:  src/tripo (materials, LODs) as for any model,  python3 src/motion/cast.py --as soldier|robot|undead|mech <id>  for the clips, or add it to CAST in beast.py."""
import sys, os, json, struct; import numpy as np
def read(f): b = open(f, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; return json.loads(b[20:20 + n]), b[20 + n:]
def write(f, J, rest): j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f, 'wb').write(b'glTF' + struct.pack('<III4s', 2, 20 + len(j) + len(rest), len(j), b'JSON') + j + rest)
def places(J):
    N = J['nodes']; W = {}; kids = {c for n in N for c in n.get('children', [])}
    def m(n):
        if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
        x, y, z, w = n.get('rotation', [0, 0, 0, 1]); M = np.eye(4); M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
    def go(i, M): W[i] = M @ m(N[i]); [go(c, W[i]) for c in N[i].get('children', [])]
    [go(i, np.eye(4)) for i in range(len(N)) if i not in kids]; return {i: w[:3, 3] for i, w in W.items()}
def guess(J):
    """-> {node: name}, kind"""
    N = J['nodes']; P = places(J); B = [j for j in J['skins'][0]['joints']]; S = set(B); up = {c: i for i, n in enumerate(N) for c in n.get('children', []) if i in S and c in S}; ch = {i: [c for c in N[i].get('children', []) if c in S] for i in B}; X = np.array([P[i] for i in B]); lo, hi = X.min(0), X.max(0); H = hi[1] - lo[1]; cx = np.median([P[i][0] for i in B if i not in up] + [(lo[0] + hi[0]) / 2]); out = {}
    def path(i): r = [i]; [r.append(up[r[-1]]) for _ in B if r[-1] in up]; return r[::-1]
    leaves = [i for i in B if not ch[i]]; size = lambda i: 1 + sum(size(c) for c in ch[i]); floor = lo[1]
    # legs: end near the floor, off the middle, and come down a long way
    L = {}
    for f in leaves:
        p = path(f); side = P[f][0] - cx
        if P[f][1] > floor + .24 * H or abs(side) < .02 * H: continue
        k = len(p) - 1
        while k > 0 and len(ch[p[k - 1]]) == 1 or (k > 0 and P[p[k - 1]][1] < floor + .25 * H and abs(P[p[k - 1]][0] - cx) > .02 * H): k -= 1      # up to where the leg leaves the trunk (toes may fork)
        if len(p) - k < 2 or P[p[k]][1] - P[f][1] < .18 * H: continue
        L.setdefault(p[k], []).append(p[k:])
    legs = [max(v, key=len) for v in L.values()]; legs = sorted(legs, key=lambda q: P[q[0]][1] - P[q[-1]][1], reverse=True); z = lambda q: P[q[0]][2]; quad = len(legs) >= 4; legs = legs[:4 if quad else 2]; assert len(legs) in (2, 4), f'{len(legs)} legs found: name this one by hand'
    mz = np.median([z(q) for q in legs]); tag = {}
    for q in legs: s = 'L' if P[q[-1]][0] > cx else 'R'; tag[q[0]] = ('F' if z(q) > mz else 'H') + s if quad else s
    def three(q, names, t):      # the joints that matter: top, the one in the middle, the one at the end part
        if names[0] == 'thigh': e = next((i for i, j in enumerate(q) if i >= 2 and P[j][1] < floor + .2 * (P[q[0]][1] - floor)), len(q) - 1); mid = min(range(1, e), key=lambda i: abs(P[q[i]][1] - (P[q[0]][1] + P[q[e]][1]) / 2)) if e > 1 else 1
        else: d = np.r_[0, np.cumsum([np.linalg.norm(P[b] - P[a]) for a, b in zip(q, q[1:])])]; e = min(len(q) - 1, next((i for i in range(2, len(q)) if len(ch[q[i]]) != 1), len(q) - 1)); mid = min(range(1, e), key=lambda i: abs(d[i] - d[e] / 2)) if e > 1 else 1
        for i, n in ((0, names[0]), (mid, names[1]), (e, names[2])): out[q[i]] = f'{n}.{t}'
    for q in legs: three(q, ('thigh', 'shin', 'foot'), tag[q[0]])
    used = {j for q in legs for j in q}; used |= {j for q in legs for t in L[q[0]] for j in t}; com = lambda A: [j for j in path(A[0]) if all(j in path(a) for a in A)]; hind = [q[0] for q in legs if not quad or tag[q[0]][0] == 'H']; hips = com(hind)[-1]; out[hips] = 'hips'
    rest = [f for f in leaves if f not in used]; mid = lambda f: abs(P[f][0] - cx) < .09 * H
    # head: for an upright the highest in the middle, for a beast the one furthest ahead of the shoulders
    fore = np.mean([P[q[0]] for q in legs if quad and tag[q[0]][0] == 'F'], 0) if quad else None; hd = max((f for f in rest if mid(f)), key=lambda f: P[f][1] if not quad else P[f][2] + .3 * P[f][1], default=None); assert hd is not None, 'no head found'; sp = path(hd); sp = sp[sp.index(hips) + 1:] if hips in sp else sp
    arms = []
    if not quad:
        for s in (1, -1):
            c = [f for f in rest if (P[f][0] - cx) * s > .09 * H and f != hd]
            if c: f = max(c, key=lambda f: (P[f][0] - cx) * s - .5 * abs(P[f][1] - P[hd][1]) * 0 + .001 * len(path(f))); q = path(f); k = next(i for i, j in enumerate(q) if j not in sp and j not in path(hips)); arms.append((s, q[k:]))
    top = [j for j in sp if any(path(a[0])[-2] == j for _, a in arms)] if arms else ([com([q[0] for q in legs if tag[q[0]][0] == 'F'])[-1]] if quad else []); ci = sp.index(top[-1]) if top and top[-1] in sp else max(0, len(sp) // 2 - 1); out.setdefault(sp[ci], 'chest')
    if ci > 0: out[sp[(ci - 1) // 2 if ci > 1 else 0]] = 'spine'
    after = sp[ci + 1:]; 
    if after: hi_ = after[-2] if len(after) > 2 and not ch[after[-1]] else after[-1]; out[hi_] = 'head'; r = [j for j in after if j != hi_ and after.index(j) < after.index(hi_)]; r and out.__setitem__(r[0], 'neck')
    for s, q in arms:
        t = 'L' if s > 0 else 'R'; d = [np.linalg.norm(P[b] - P[a]) for a, b in zip(q, q[1:])]
        if len(q) > 3 and d[0] < .7 * d[1]: out[q[0]] = 'collar.' + t; q = q[1:]
        three(q, ('arm', 'forearm', 'hand'), t)
    tl = [f for f in rest if f != hd and mid(f) and P[f][2] < P[hips][2] - .08 * H and hips in path(f)]
    if tl: q = path(min(tl, key=lambda f: P[f][2])); q = [j for j in q[q.index(hips) + 1:] if j not in out]; [out.__setitem__(j, f'tail{i + 1}') for i, j in enumerate(q)]
    root = path(hips)[0]; root != hips and out.setdefault(root, 'root'); n = 0
    for j in B:
        if j not in out: n += 1; out[j] = f'extra{n}'
    return out, 'beast' if quad else 'upright'
if __name__ == '__main__':
    f = sys.argv[1]; J, r = read(f); g, kind = guess(J); print(kind, *(f"{J['nodes'][i].get('name')}={n}" for i, n in g.items() if not n.startswith('extra')), f"+ {sum(n.startswith('extra') for n in g.values())} more")
    for i, n in g.items(): J['nodes'][i]['name'] = n
    o = sys.argv[2] if len(sys.argv) > 2 else f[:-4] + '_named.glb'; write(o, J, r); print('saved', o)
